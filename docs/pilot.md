# Read-only MVP and four-week pilot

[Home](../README.md) · [Product](product.md) · [Architecture](architecture.md)

**Proposal for one pod.** The owner wants a narrow read-only start. Jira, the sample sizes, rubric and thresholds below are recommendations for approval before the trial. No baseline or results have been collected.

## Decision to test

Does a cited refinement brief reduce total human effort to reach a sound readiness decision without hiding blockers? Start here because the team can inspect claims against a bounded record and keep authority over every action.

**Input** — A manually supplied, approved snapshot of one Jira ticket, its comments and explicitly included supporting excerpts, each with an identifier, revision or timestamp and access scope. Do not follow links automatically. Flag missing or inaccessible context.

**Output** — One reviewable brief with the problem, evidence, intended measure, scope, exclusions, acceptance cases, dependencies, unresolved contradictions, owners where known and a draft clarification comment. Cite source locations for factual claims. Label suggestions and unknowns. Include snapshot time, a proposed readiness disposition and reasons. On a revised snapshot, highlight changed conclusions.

**Human decision** — The reviewer checks citations and records ready, needs clarification or blocked. Ready requires a clear problem and intended outcome, bounded scope, testable acceptance cases, identified dependencies and no unresolved material conflict. Record any accepted exceptions. The reviewer alone posts comments and changes status through the normal process.

**Non-goals** — No live connectors, ticket writes, autonomous assignment, code changes, production access, incident remediation, full plugin platform, multi-team rollout or proof of product impact. A manual walkthrough using approved tools is sufficient.

## Week one starts with a decision review

1. **Day 1** — Book 45 minutes with the pod's product owner, engineer and reviewer. Choose one queue, a decision owner and an independent evaluator. Agree on eligible feature tickets, allowed data, processing location, redaction, retention and deletion. Without clearance use synthetic examples for rehearsal only.
2. **Days 2–3** — Take the five most recent eligible completed refinements. Reconstruct only what was visible before each decision. Keep later comments and outcomes separate for evaluation. Walk through normal review, record blockers and distinguish observed timing from recollection. Never infer active effort from ticket timestamps.
3. **Days 4–5** — Reconcile disagreements on the rubric, define material errors and match tickets by complexity and dependency count. Freeze the brief format, scoring sheet, thresholds and stop rules. Confirm enough upcoming work and sign off on data handling before producing a brief.

The five historical cases calibrate the reviewers. Use a prospective manual comparison for the timing baseline.

## Weeks two through four

| Week | Activity | Evidence to retain within approved scope |
| --- | --- | --- |
| 2 | Rehearse on historical snapshots. Fix citation gaps, freeze a strategy version, then begin paired comparisons on incoming tickets. | Case IDs, snapshot versions, rubric changes and dry-run failures kept separate from trial scores. |
| 3 | Continue with consecutive eligible tickets. Within each matched pair randomly assign one to usual review and one to assisted review. Balance reviewers across conditions. Close enrollment by the end of week three. | Assignment, exclusions, active minutes, waiting time, corrections, decisions and source checks. |
| 4 | Allow five working days of follow-up after each disposition, adjudicate errors and review findings with the pod. | Counts, medians, paired differences, exceptions, unresolved risks and a documented proceed, revise or stop decision. |

Target at least five complete pairs. If volume or follow-up is insufficient, report incomplete evidence and extend only by agreement. Avoid showing the brief to the manual reviewer. Have the independent evaluator check final decisions against the same source snapshots without condition labels where feasible.

## Proposed scorecard and gates

- **Effort** — Sum active person-minutes per ticket across participants, including preparation, redaction, generation supervision, verification and corrections through the first disposition. Compare arm medians. Calculate reduction as (manual median − assisted median) / manual median. A zero baseline is inconclusive.
- **Quality** — Count incorrect final dispositions in each arm, missed material blockers and unsupported claims in raw briefs. A material error could change scope, acceptance, authority or readiness. Track decisions reopened for missed context within five working days, with eligible denominators.
- **Diagnostics** — Report elapsed time from review request to disposition, blocked time, clarification rounds, reviewer feedback and available per-ticket spend separately. Record missing values as unknown. Track setup effort separately from recurring work.

**Proceed to a larger read-only trial** only with five or more complete pairs, at least 20% lower median active effort, no increase in incorrect decisions or missed-context reopen rates, no assisted false-ready decisions and no unsupported material claims in briefs. Require all safety checks to pass. These small samples guide the next experiment and cannot establish causality or generalize across teams.

**Pause immediately** for unauthorized exposure, a write, or a missed blocker that results in a false-ready decision. Follow the team's incident process and require owner clearance before restarting. If quality or effort misses the gate, inspect failure cases, revise one assumption and retest on fresh cases. Stop if safe review is infeasible or the pod sees no recurring value.

## Open decisions and staged roadmap

Before kickoff, confirm the pod, queue, volume, evaluator, approved data boundary, rubric and thresholds. Before expansion, decide which source owns each decision, who grants write authority, which assurance evidence is mandatory and which outcome justifies further investment.

1. Validate the manual read-only brief and reproduce the benefit on a larger sample.
2. If preparation cost warrants it, trial scoped read-only retrieval and revision tracking. Verify permission changes and stale-context handling.
3. After separate authorization, test reviewed comment publication and handoffs with audit records and duplicate prevention.
4. Expand to parallel delivery and contract routing only after integration and assurance checks work. Start on-call use with triage alone. Gate fixes and rollout independently.
5. Compare replacement strategies and reusable playbooks across consenting teams. Use Ritual reviews to test product outcomes as well as delivery improvements.
