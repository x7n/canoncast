import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyPR, verifyReview, verifyRun, branchDiff, diagnostic } from './review.mjs'

const page = (...nodes) => ({ pageInfo: { hasNextPage: false }, nodes })
const job = {
  name: 'pilot', status: 'COMPLETED', conclusion: 'SUCCESS',
  checkSuite: { workflowRun: { databaseId: 123456, event: 'pull_request', workflow: { databaseId: 468506264 } } },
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
  assert.equal(verifyPR(pr(), 'base', 'head'), 123456)
  for (const id of [undefined, -1, '123']) {
    const check = structuredClone(job)
    check.checkSuite.workflowRun.databaseId = id
    assert.throws(() => verifyPR(pr(check), 'base', 'head'))
  }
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
    { checkSuite: { workflowRun: { databaseId: 123456, event: 'pull_request', workflow: { databaseId: 1 } } } }]) {
    assert.throws(() => verifyPR(pr({ ...job, ...patch }), 'base', 'head'))
  }
})

import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('CI must belong to the same PR and revisions', () => {
  const id = verifyPR(pr(), 'base', 'head')
  const run = { id: 123456, head_sha: 'h', status: 'completed', conclusion: 'success',
    pull_requests: [{ number: 3, head: { sha: 'h' }, base: { sha: 'b' } }] }
  verifyRun(run, '3', 'h', 'b', id)
  assert.throws(() => verifyRun({ ...run, pull_requests: [] }, "3", "h", "b"))
  assert.throws(() => verifyRun(run, '4', 'h', 'b', id))
  assert.throws(() => verifyRun(run, '3', 'h', 'new', id))
})

test('symlink invocation still validates arguments', { skip: process.platform === "win32" }, t => {
  const dir = mkdtempSync(join(tmpdir(), 'review-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const link = join(dir, 'review.mjs')
  symlinkSync(join(import.meta.dirname, 'review.mjs'), link)
  for (const flags of [[], ['--preserve-symlinks-main']]) {
    assert.throws(() => execFileSync(process.execPath, [...flags, link, 'invalid'], { stdio: 'pipe' }),
      /Usage: node/)
  }
  assert.throws(() => execFileSync(process.execPath, [link], {
    stdio: 'pipe', env: { PATH: '/tmp/node_modules/.bin' },
  }), /trusted PATH/)
})

test('reject gitlinks despite diff.ignoreSubmodules=all', t => {
  const dir = mkdtempSync(join(tmpdir(), 'review-test-'))
  const original = process.cwd()
  t.after(() => { process.chdir(original); rmSync(dir, { recursive: true, force: true }) })
  process.chdir(dir)
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
  git('init', '-q')
  git('config', 'diff.ignoreSubmodules', 'all')
  const empty = git('write-tree')
  git('update-index', '--add', '--cacheinfo', '160000,' + empty + ',module')
  const first = git('write-tree')
  assert.throws(() => branchDiff(empty, first), /without submodules/)
  git('read-tree', empty)
  git('update-index', '--add', '--cacheinfo', '160000,' + empty + ',moved')
  assert.throws(() => branchDiff(first, git('write-tree')), /without submodules/)
})

test('use original trees and reject forced binary or CI edits', t => {
  const dir = mkdtempSync(join(tmpdir(), 'review-test-'))
  const original = process.cwd()
  t.after(() => { process.chdir(original); rmSync(dir, { recursive: true, force: true }) })
  process.chdir(dir)
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
  git('init', '-q')
  const empty = git('write-tree')
  writeFileSync('sample', Buffer.from([255]))
  git('add', 'sample')
  assert.throws(() => branchDiff(empty, git('write-tree')), /utf-8/i)
  writeFileSync('sample', 'original\uFFFD')
  git('add', 'sample')
  const head = git('write-tree')
  git('update-index', '--chmod=+x', 'sample')
  assert.match(branchDiff(head, git('write-tree')), /original/)
  git('update-index', '--chmod=-x', 'sample')
  git('replace', head, empty)
  assert.match(branchDiff(empty, head), /original/)
  writeFileSync('.gitattributes', 'sample diff\n')
  writeFileSync('sample', 'zero\0byte')
  git('add', '.')
  const binary = git('write-tree')
  assert.throws(() => branchDiff(empty, binary), /text diff/)
  git('update-index', '--chmod=+x', 'sample')
  assert.throws(() => branchDiff(binary, git('write-tree')), /text diff/)
  git('update-index', '--chmod=-x', 'sample')
  git('mv', 'sample', 'renamed')
  assert.throws(() => branchDiff(binary, git('write-tree')), /text diff/)
  git('read-tree', empty)
  const blob = git('hash-object', '-w', '.gitattributes')
  git('update-index', '--add', '--cacheinfo', '100644,' + blob + ',.github/workflows/ci.yml')
  const ci = git('write-tree')
  git('read-tree', empty)
  git('update-index', '--add', '--cacheinfo', '100644,' + blob + ',.github/workflows/new.yml')
  const other = git('write-tree')
  for (const [from, to] of [[empty, ci], [ci, empty], [ci, other], [empty, other]]) {
    assert.throws(() => branchDiff(from, to), /--quiet/)
  }
})

test('show actionable CLI failure without leaking stderr', () => {
  assert.throws(() => execFileSync(process.execPath, ['-e',
    'console.error("401 unauthorized private-data"); process.exit(1)'], { stdio: 'pipe' }),
  error => diagnostic(error) === 'Check CLI login.')
})

test('failed Git lookup cannot echo private stderr through the CLI', { skip: process.platform === 'win32' }, t => {
  const dir = mkdtempSync(join(tmpdir(), 'review-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'git'), '#!/bin/sh\necho "401 private-sentinel" >&2\nexit 1\n',
    { mode: 0o755 })
  assert.throws(() => execFileSync(process.execPath, [join(import.meta.dirname, 'review.mjs')],
    { env: { PATH: dir }, stdio: 'pipe' }), error =>
    error.status === 1 && error.stderr.toString().trim() === 'Review blocked. Check CLI login.')
})

test('ignore earlier prompt text when classifying CLI failures', () => {
  assert.equal(diagnostic({ stderr: '401 fixture\nunknown option --example\n' }),
    'Check CLI version and flags.')
})

test('hidden untracked files still block review', { skip: process.platform === 'win32' }, t => {
  const cwd = mkdtempSync(join(tmpdir(), 'review-test-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  execFileSync('git', ['init', '-q'], { cwd })
  execFileSync('git', ['config', 'status.showUntrackedFiles', 'no'], { cwd })
  writeFileSync(join(cwd, 'untracked'), 'example')
  const PATH = process.env.PATH.split(':').filter(dir => !dir.includes('node_modules')).join(':')
  assert.throws(() => execFileSync(process.execPath, [join(import.meta.dirname, 'review.mjs')],
    { cwd, env: { ...process.env, PATH }, stdio: 'pipe' }), /Commit or stash/)
})
