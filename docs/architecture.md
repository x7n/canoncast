# Architecture notes

[Home](../README.md) · [Product](product.md) · [Pilot](pilot.md)

## Owner constraints

Keep a lightweight microkernel with stable APIs, events, identity, scoped access, state and lifecycle management. First-party features use the same plugin boundaries as extensions. Expect entire workflows to become obsolete. Preserve the requested outcome, evidence and authority boundaries while changing how the work happens.

Support configurable assurance throughout delivery, audience-specific reporting, reuse of validated practices and optional economics. The following design is a proposal. No runtime, storage, provider, deployment model or live connector has been selected.

## Proposed responsibilities

These ten logical responsibilities can share a process. They do not prescribe ten services or a build order.

| Responsibility | Boundary |
| --- | --- |
| Integration | Translate source records and revisions, preserve permissions and mediate authorized writes. |
| Automation | Match events and schedules to explicit triggers, suppress duplicates and request work. |
| Knowledge and context | Assemble scoped snapshots, source references, decisions and reusable guidance. |
| Planning | Decompose work, map dependencies and alternatives, estimate the critical path. |
| Collaboration | Publish intent, track claims and handoffs, flag conflicts and notify affected people. |
| Orchestration | Select a strategy, coordinate executions, retries, cancellation and integration. |
| Governance | Enforce action policies, evidence requirements, approval scope and expiry. |
| Intelligence | Interpret evidence, surface uncertainty and propose explanations or experiments. |
| Reporting | Render traceable changes, risks, decisions and asks for a permitted audience. |
| Evolution | Compare strategies independently, manage trials, promotion and rollback. |

### State and authority

A workspace references systems, repositories and work items. An initiative optionally groups related items. Each item can link to children and dependencies. An execution binds an item to an actor, strategy version, context snapshot and allowed actions. Its artifacts reference source revisions. Decisions link alternatives and evidence to an approver and scope. Preserve prior versions when evidence changes.

Plugins declare capabilities and compatible contracts at registration. The kernel checks identity and scope at invocation, records transitions and publishes versioned events with an execution ID and source revision. Consumers deduplicate retries. Recheck access before retrieval, rendering and side effects. Treat imported content as data. If authority is missing, surface the gap and withhold the action. Disabling a plugin should revoke further calls while retaining authorized audit history.

### Change propagation

1. Record an engineer's claim with intended files, contracts, base revisions and expected outputs. Compare parallel intentions across independent workspaces. Coordinate overlap with owners before merging.
2. Link delivery dependencies to system edges carrying producer, consumer, owner and contract version. A changed producer contract can affect downstream work even when no files overlap.
3. On revision, trace affected items, invalidate dependent evidence and approvals, notify claimants and refresh the critical path. Distinguish blocked work from independent work that can continue. Route requests externally only with explicit permission.
4. Hand off the snapshot difference and unresolved obligations. Validate the integrated revisions together before the authorized owner accepts them.

## Replaceable strategies and independent evaluation

Define a stable outcome contract with required inputs, permitted actions, expected artifacts, acceptance criteria and failure states. For example, a refinement brief must cite each material claim and flag unresolved blockers. A versioned strategy may implement this with a simple procedure, a provider-native single agent or an entire multi-agent workflow. Keep provider-specific steps inside the strategy.

- Replay representative, permission-cleared cases including missing context and contradictory sources. Hold back evaluation cases. Pin inputs and evaluator versions and compare against the incumbent.
- Run in shadow with side effects disabled, then conduct an approved A/B trial on comparable groups when volume permits. Use independent scoring and human adjudication. The candidate cannot change its own tests or authorize promotion.
- Compare quality, human correction effort, elapsed time and cost per accepted outcome. Predefine privacy, security, reliability and spend guardrails. Reject violations regardless of speed.
- Roll out gradually, retain the last accepted version and revert routing if thresholds fail. Review in-flight work before resuming. Reverting a strategy does not undo external actions.

## Assurance plugins

Teams configure checks at discovery, design, implementation, release and operation. For example, privacy may constrain input data, legal may require review of terms, and security may require threat analysis and patch evidence. Record applicability, required evidence, result, reviewer, exceptions and expiry. Missing required evidence blocks the covered action.

An operational readiness review (ORR) can require team-defined service metrics, monitors, actionable alarms, expected transactions per second (TPS), load-test evidence, scale-out and scale-in behavior, downstream quotas, failure handling and demonstrated recovery. Owners set thresholds and rollback triggers per service.

Bind approval to action, artifact revision, environment, policy version and validity window. Revalidate on relevant changes to scope, dependencies, evidence, access or policy. A test against yesterday's downstream limit cannot establish readiness after that limit changes.

## Reporting and reuse

- Generate leadership updates from changes since the prior snapshot. Include impact, risk, owner, decision needed and deadline with provenance. Apply audience templates and writing profiles derived from approved documents. Filter underlying evidence to audience permissions before summarizing.
- Share scoped knowledge packs for facts and playbooks for procedures. Pin inherited versions, allow local overrides and forks, show update differences and require local validation before adoption. Inheritance never expands source access.
- An optional economics plugin can attribute tokens, provider spend, labor and infrastructure to unique execution records. Roll up retries once, exclude bundled charges already counted and state rate assumptions. Track elapsed time and blocked intervals separately from active labor. Overlapping runs do not add wall-clock duration.
