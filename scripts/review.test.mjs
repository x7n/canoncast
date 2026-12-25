import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyPR, verifyReview } from './review.mjs'

const page = (...nodes) => ({ pageInfo: { hasNextPage: false }, nodes })
const job = {
  name: 'pilot', status: 'COMPLETED', conclusion: 'SUCCESS',
  checkSuite: { workflowRun: { event: 'pull_request', workflow: { databaseId: 468506264 } } },
}
function pr(check = job) {
  return {
    state: 'OPEN', isDraft: false, mergeable: 'MERGEABLE',
    baseRefName: 'main', baseRefOid: 'base', headRefOid: 'head',
    latestOpinionatedReviews: page(), reviewThreads: page({ isResolved: true }),
    commits: page({ commit: { oid: 'head', statusCheckRollup: {
      state: 'SUCCESS', contexts: page(check),
    } } }),
  }
}

test('only complete, clean, revision-bound results pass', () => {
  const result = { base: 'base', head: 'head', summary: 'Checked behavior', verdict: 'clean', findings: [] }
  verifyReview(result, 'base', 'head')
  for (const patch of [{ head: 'old' }, { base: 'old' }, { summary: ' ' },
    { verdict: 'incomplete' }, { verdict: 'changes' }, { findings: ['bug'] }, { findings: null }]) {
    assert.throws(() => verifyReview({ ...result, ...patch }, 'base', 'head'))
  }
})

test('PR must be current, mergeable and clear of objections', () => {
  verifyPR(pr(), 'base', 'head')
  const truncated = page()
  truncated.pageInfo.hasNextPage = true
  for (const patch of [{ state: 'CLOSED' }, { isDraft: true }, { mergeable: 'UNKNOWN' },
    { headRefOid: 'old' }, { baseRefOid: 'old' }, { baseRefName: 'release' },
    { latestOpinionatedReviews: page({ state: 'CHANGES_REQUESTED' }) },
    { reviewThreads: page({ isResolved: false }) }, { reviewThreads: truncated },
    { commits: page({ commit: { oid: 'head', statusCheckRollup: null } }) }]) {
    assert.throws(() => verifyPR({ ...pr(), ...patch }, 'base', 'head'))
  }
})

test('require actual successful pilot, even with green rollup', () => {
  for (const patch of [{ name: 'other' }, { conclusion: 'SKIPPED' }, { status: 'QUEUED' },
    { conclusion: 'FAILURE' }, { checkSuite: null },
    { checkSuite: { workflowRun: { event: 'pull_request', workflow: { databaseId: 1 } } } }]) {
    assert.throws(() => verifyPR(pr({ ...job, ...patch }), 'base', 'head'))
  }
})
