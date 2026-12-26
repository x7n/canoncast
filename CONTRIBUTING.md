# Contributing to Canon Cast

Start with the [vision, principles and non-goals](VISION.md). This repository is in discovery. Keep owner requirements, hypotheses, proposals and observed results clearly distinguished. Use synthetic examples or cleared summaries. Keep raw team data, secrets and restricted links out of issues, commits and pull requests.

## Choose the smallest review

- **Routine fix** — For a typo, broken link or correction that preserves agreed behavior and authority, open a PR with a short reason and the check you ran. No proposal needed.
- **Feature or scope change** — Search existing discussions first. Use the [feature proposal](.github/ISSUE_TEMPLATE/feature_proposal.md) in a GitHub issue or equivalent discussion before implementation. A change to permissions or automation counts even if the diff is small. Link the decision in the [PR](.github/pull_request_template.md) and describe any differences.

Explain the recurring team problem and evidence gaps. Compare doing nothing, adapting an existing tool and using a plugin. Justify any kernel change with a shared need that plugins cannot meet. Define a bounded test with a baseline, target, quality and safety limits, and a stop or recovery plan. For experiments, distinguish what you expect from what you measured.

## Review decisions

Check for a scope change first. If the proposal would revise the vision, non-goals, pilot boundary, shared kernel responsibilities, safeguards or automation authority, pause for an explicit maintainer decision before proceeding. Identify the old and proposed boundaries and affected owners. For example, posting a drafted Jira comment requires a separate proposal specifying who may trigger it, permitted targets, audit evidence and how to stop it. Keep the pilot read-only.

For work within agreed boundaries, use these illustrative decisions.

| Decision | When | Example |
| --- | --- | --- |
| Accept | Evidence supports a bounded step, with a measurable test and safeguards intact. | Add a synthetic conflicting-access case to check that the reviewer sees both citations and a blocker. |
| Defer | A plausible benefit depends on missing evidence or prerequisites. Record what would reopen review. | Revisit a new brief format if reviewers report recurring trouble finding blockers. |
| Decline | The request conflicts with a non-goal, duplicates an existing tool without team benefit or bypasses a required check. | Decline a built-in team chat room. Link the authorized discussion instead. |

Record the disposition, rationale, evidence, scope, decision maker and date in the issue or PR. For an accepted change, name the approver, update affected guidance and link the record. Return material deviations for review. Acceptance covers only the recorded step. It cannot confer external access or waive required checks.

These are review expectations. Templates prompt contributors and reviewers. They do not enforce merge gates or runtime permissions.

## Review every check-in

We adapt [no-mistakes](https://github.com/kunchenguid/no-mistakes/tree/aa57143a5bd0dc10fdf4b7e1b85bbe78176b32fc)
locally. Its remote, daemon and signed pipeline attestations are optional upstream
infrastructure we do not install or claim here. We use a separate ephemeral
Codex reviewer and live GitHub state. No hooks or new CI credentials are needed.

1. Use Node 22.17+ on 22.x or 24+, Git with authenticated origin, GitHub CLI and an existing
   authorized OpenAI Codex CLI login. Review sends the committed text diff to
   OpenAI. Inspect for sensitive content first. Stop if access is unapproved.
   Run only trusted tooling. For external changes use a trusted copy of the
   verifier outside the checkout with Node from the repository root, inspect
   changes first and keep untrusted builds in isolated environments without
   credentials. Never run review in privileged PR workflows.
2. Fetch and integrate current origin/main. Commit in a clean branch. Run
   `node scripts/review.mjs` before push. It checks the full delta with context in a
   fresh session. No cached verdict, checkbox or GitHub approval replaces it.
   For unavailable review, binary or oversized changes, stop and consult the
   maintainer. Split large changes where possible.
3. Verify each finding. Fix confirmed issues and add regression coverage.
   Explain rejected findings with evidence and escalate disputed intent.
   Update docs and repeat review until clean. Run `npm ci`, `npm run check`,
   `npm test` and `npm run demo`. Push and open the PR with results.
4. Watch CI and feedback. Record every finding and disposition, including
   general comments, and resolve threads only after verification. For any
   change including a moving base or CI repair repeat steps 2–4.
5. Immediately before an authorized merge run `node scripts/review.mjs NUMBER`
   with the numeric PR number. Omitting it runs **only** local review.
   This repeats review and checks live main and PR revisions, mergeability,
   outstanding change requests, threads, check rollup and the existing
   successful CI / pilot workflow. Incomplete pages block. Record the SHA and
   result. Inspect general comments manually. Use GitHub CLI's
   `--match-head-commit` with that SHA when merging and restart if main moves.

The private plan cannot enforce this local policy. It depends on trusted tooling
and operator compliance. AI review may miss issues or lack context and is no
human approval. GitHub state can change after verification. The verifier does
not merge, post reviews, attest to local tests or judge comment resolutions.

The automatic path covers text changes up to the Node child process output
limit (1 MiB per changed file version and for the combined diff), with unchanged CI workflow and no submodule edits. CI workflow
changes need separate maintainer review and a trusted validation plan before
proceeding. Inspect package scripts and test changes for weakened checks.
If GitHub omits PR associations (possible for forks), stop. A maintainer can
inspect and republish the branch internally after establishing trust, then
repeat all steps on a new PR. Never copy a prior verdict.

Invoke Node directly from a trusted shell at the checkout root. Use a trusted
PATH for Node, Git, gh and Codex, outside the checkout and dependency trees.
Avoid npm wrappers which prepend node_modules/.bin. The verifier assumes an
uncompromised local machine, CLI configuration, Git metadata and credentials.

Use macOS or Linux for the verifier. The symlink and shell stub tests are
POSIX-specific and skipped on Windows.
