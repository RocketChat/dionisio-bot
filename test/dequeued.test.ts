import register = require('../src');

const on = jest.fn();
register({ on } as never);

const head = { oid: 'abc123' };
const commit = { commit: head };
const failure = { reason: 'failed_checks' };
const pr = {
	number: 42,
	node_id: 'PR_42',
	state: 'open',
	merged: false,
	draft: false,
	head: { sha: head.oid, ref: 'feature' },
	base: { ref: 'main' },
	title: 'feat: new feature',
	labels: [{ name: 'stat: QA assured' }],
	milestone: { title: '1.0.0' },
	mergeable: true,
	mergeable_state: 'clean',
};
const queue = {
	isInMergeQueue: false,
	headRefOid: head.oid,
	timelineItems: { nodes: [commit, failure] },
};

async function dequeue({ reason = 'CI_FAILURE', current = pr, status = queue, approved = true, graphql = jest.fn() } = {}) {
	const handle = on.mock.calls.find(([events]) => events.includes('pull_request.dequeued'))![1];
	graphql.mockResolvedValueOnce({ node: status });
	const listReviews = jest.fn();
	const reviews = approved ? [{ state: 'APPROVED', user: { login: 'alice' } }] : [];
	const octokit = {
		graphql,
		pulls: { get: jest.fn().mockResolvedValue({ data: current }), listReviews },
		paginate: async (method: unknown) => (method === listReviews ? reviews : []),
		request: jest.fn().mockResolvedValue({ data: '{"version":"1.0.0"}' }),
	};
	await handle({
		payload: { action: 'dequeued', reason, pull_request: pr, number: pr.number },
		repo: () => ({ owner: 'RocketChat', repo: 'Rocket.Chat' }),
		octokit,
	});
	return graphql;
}

describe('pull_request.dequeued', () => {
	test.each([
		['CI_FAILURE', 'failed_checks'],
		['CI_TIMEOUT', 'checks_timed_out'],
	])('requeues the checked head once for %s', async (reason, timelineReason) => {
		const graphql = await dequeue({ reason, status: { ...queue, timelineItems: { nodes: [commit, { reason: timelineReason }] } } });
		expect(graphql).toHaveBeenCalledTimes(2);
		expect(graphql).toHaveBeenNthCalledWith(1, expect.stringContaining('timelineItems'), { id: pr.node_id });
		expect(graphql).toHaveBeenLastCalledWith(expect.stringContaining('enqueuePullRequest'), {
			input: { pullRequestId: pr.node_id, expectedHeadOid: head.oid },
		});
	});

	test.each(['MERGE_CONFLICT', 'MERGE', 'MANUAL', 'BRANCH_PROTECTIONS', 'QUEUE_CLEARED', 'UNKNOWN'])('ignores %s', async (reason) => {
		expect(await dequeue({ reason })).not.toHaveBeenCalled();
	});

	test.each([
		{ isInMergeQueue: true },
		{ headRefOid: 'new-head' },
		{ timelineItems: { nodes: [failure, failure] } },
		{ timelineItems: { nodes: [commit, { reason: 'manual' }] } },
		{ timelineItems: { nodes: [] } },
	])('skips stale or repeated removals %j', async (status) => {
		expect(await dequeue({ status: { ...queue, ...status } })).toHaveBeenCalledTimes(1);
	});

	test.each([
		{ state: 'closed' },
		{ draft: true },
		{ merged: true },
		{ base: { ref: 'release' } },
		{ mergeable: false },
		{ mergeable_state: 'dirty' },
		{ labels: [] },
		{ head: { ...pr.head, sha: 'new-head' } },
	])('checks current PR state before requeueing %j', async (overrides) => {
		expect(await dequeue({ current: { ...pr, ...overrides } })).toHaveBeenCalledTimes(1);
	});

	test('requires a current approval', async () => {
		expect(await dequeue({ approved: false })).toHaveBeenCalledTimes(1);
	});

	test('stops when GitHub refuses the enqueue', async () => {
		const graphql = jest.fn().mockRejectedValue(new Error('queue refused'));
		await dequeue({ graphql });
		expect(graphql).toHaveBeenCalledTimes(2);
		expect(graphql).toHaveBeenLastCalledWith(expect.stringContaining('enqueuePullRequest'), expect.anything());
	});

	test('skips the retry if queue history is unavailable', async () => {
		const graphql = jest.fn().mockRejectedValueOnce(new Error('queue history unavailable'));
		await dequeue({ graphql });
		expect(graphql).toHaveBeenCalledTimes(1);
	});
});
