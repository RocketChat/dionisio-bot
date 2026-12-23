import register = require('../src');

const on = jest.fn();
register({ on } as never);
const handleComment = on.mock.calls.find(([events]) => events.includes('issue_comment.created'))![1];

const repo = { owner: 'RocketChat', repo: 'Rocket.Chat' };

async function comment({ body = '/recheck', state = 'open', isPR = true, member = true, bot = false } = {}) {
	const pr = {
		number: 42,
		state,
		head: { sha: 'abc123', ref: 'feature' },
		base: { ref: 'main' },
		title: 'feat: new feature',
		labels: [],
		milestone: { title: '1.0.0' },
		mergeable: true,
	};
	const octokit = {
		orgs: { checkMembershipForUser: member ? jest.fn() : jest.fn().mockRejectedValue({ status: 404 }) },
		pulls: { get: jest.fn().mockResolvedValue({ data: pr }) },
		paginate: jest.fn().mockResolvedValue([]),
		request: jest.fn().mockResolvedValue({ data: '{"version":"1.0.0"}' }),
		checks: {
			listForRef: jest.fn().mockResolvedValue({ data: { check_runs: [{ id: 1, conclusion: 'success' }] } }),
			update: jest.fn().mockResolvedValue({ data: { id: 1 } }),
		},
		reactions: { createForIssueComment: jest.fn() },
	};
	await handleComment({
		payload: {
			comment: { id: 7, body, user: bot ? { login: 'app[bot]', type: 'Bot' } : { login: 'alice', type: 'User' } },
			issue: { number: pr.number, pull_request: isPR ? {} : undefined },
		},
		repo: () => repo,
		issue: () => ({ ...repo, issue_number: pr.number }),
		octokit,
	});
	return octokit;
}

describe('/recheck', () => {
	test('refreshes a stale Dionisio QA result on the current PR head and acknowledges the request', async () => {
		const { checks, reactions } = await comment();
		expect(checks.listForRef).toHaveBeenCalledWith({ ...repo, ref: 'abc123', check_name: 'Dionisio QA' });
		expect(checks.update).toHaveBeenCalledWith(
			expect.objectContaining({
				...repo,
				check_run_id: 1,
				conclusion: 'neutral',
				output: expect.objectContaining({ title: 'Waiting for reviews' }),
			}),
		);
		expect(reactions.createForIssueComment).toHaveBeenCalledWith(expect.objectContaining({ comment_id: 7, content: '+1' }));
	});

	test.each([{ isPR: false }, { state: 'closed' }, { member: false }, { bot: true }, { body: '/recheck other' }])(
		'ignores %j',
		async (input) => {
			const { checks, reactions } = await comment(input);
			expect(checks.listForRef).not.toHaveBeenCalled();
			expect(reactions.createForIssueComment).not.toHaveBeenCalled();
		},
	);
});
