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
