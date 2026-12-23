import type { Context } from 'probot';

interface QueueStatus {
	isInMergeQueue: boolean;
	headRefOid: string;
	timelineItems: { nodes: { commit?: { oid: string }; reason?: string }[] };
}

// The first removal follows the head commit. A second removal follows another removal,
// so GitHub's timeline keeps the retry limit across restarts and webhook redeliveries.
export const isFirstQueueRemoval = async (
	octokit: Context['octokit'],
	nodeId: string,
	headSha: string,
	reason: 'CI_FAILURE' | 'CI_TIMEOUT',
): Promise<boolean> => {
	const { node } = await octokit.graphql<{ node: QueueStatus | null }>(
		`query ($id: ID!) {
			node(id: $id) {
				... on PullRequest {
					isInMergeQueue
					headRefOid
					timelineItems(last: 2, itemTypes: [PULL_REQUEST_COMMIT, REMOVED_FROM_MERGE_QUEUE_EVENT]) {
						nodes {
							... on PullRequestCommit { commit { oid } }
							... on RemovedFromMergeQueueEvent { reason }
						}
					}
				}
			}
		}`,
		{ id: nodeId },
	);
	if (node?.isInMergeQueue !== false || node.headRefOid !== headSha) {
		return false;
	}

	const [previous, removal] = node.timelineItems.nodes;
	const expectedReason = reason === 'CI_FAILURE' ? 'failed_checks' : 'checks_timed_out';
	return previous?.commit?.oid === headSha && removal?.reason === expectedReason;
};
