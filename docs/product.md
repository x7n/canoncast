# Product direction

[Home](../README.md) · [Architecture](architecture.md) · [Pilot](pilot.md)

## Owner requirements

Canon Cast should help a cross-functional pod turn a useful individual AI session into work others can understand, continue, verify and improve. Preserve the rationale when people, agents, tools and strategies change. Meet teams in their existing sources of truth.

| Stage | Questions the team should be able to answer |
| --- | --- |
| Why | Whose problem are we solving? What evidence supports it, what is uncertain and how will we measure success? |
| What | What is in scope, excluded or required? Which alternatives did we consider and why did we choose this one? |
| How | Who can do each piece, what depends on it, how will changes integrate, and what evidence permits rollout? |
| Ritual | What happened to the product measure and delivery process? Which analysis or experiment should change the next decision? |

Ritual closes two loops. For example, a team could investigate checkout abandonment by cohort and test a clearer payment prompt. It could also inspect blocked time and test earlier contract review. Track each hypothesis, comparison, result and follow-up separately. Faster delivery alone cannot establish product impact.

### Workspace and work

- A persistent product or service workspace, such as **Wishlist**, spans systems and repositories. Keep its context after a temporary initiative closes. A bug, feature or incident can stand alone or contain smaller work items.
- Separate the work requested from executions that attempt it. Retain artifacts, decisions and supporting or contradicting evidence across retries. Make it possible to reconstruct what a person or agent knew when acting.
- Link Jira or Linear work, Figma prototypes, Slack or Teams discussions, GitHub changes, documents, on-call records and monitoring signals. Respect each system's authority and visibility. A discussion may explain a choice without approving it.
- Organize work by type and required capability. A pod can combine research, design, implementation, operational review and other contributions without a fixed role sequence. Claiming a task confers no extra permissions.

### Coordination across boundaries

Multiple engineers need independent agent workspaces and a shared, versioned view of intent. Allow people to claim, share, release or hand off work. Surface overlapping files, conflicting assumptions and incompatible contracts before integration. A handoff should identify completed work, unresolved questions, evidence, current versions and the next responsible party.

Connect the delivery graph of tasks and blockers to the system graph of producers, consumers and contracts. Show the critical path, upstream prerequisites and downstream effects. Route cross-team requests to the owning queue under its authority. Track acceptance and completion separately. Propagate changed decisions to affected work and recheck integration against the current versions.

## Illustrative scenarios

These examples describe desired behavior. They imply no deployed capabilities, observed results or delivery guarantees.

### Jira refinement

A Wishlist ticket asks for a sharing link. A design suggests public access, while a later comment asks for invited viewers only. Surface both references and draft a question for the ticket owner. A reviewer posts the comment, the owner clarifies access, and the team adds acceptance cases for revoked links. Refresh the brief and show what changed. The authorized reviewer marks the ticket ready to build once blockers are resolved. The [first slice](pilot.md) leaves all Jira actions with humans.

### On-call triage

An alarm follows a deployment. Link the alert window, service owner, recent changes, runbook and downstream symptoms. Label a suspected regression as a hypothesis. The responder can request additional evidence or authorize a bounded fix in the affected repository. Check the patch against the runbook, tests and applicable approvals. Deployment or rollback requires its own authority. Verify recovery against monitors, record remaining uncertainty and feed gaps into the next review.

### Two weeks of split-payment delivery

| Illustrative window | Work and decisions |
| --- | --- |
| Days 1–2 | Review a Figma prototype against checkout evidence. Choose a success measure such as completion rate and a guardrail such as duplicate charges. Agree on partial failure, retry and cancellation semantics. |
| Days 3–5 | Map client, checkout, payments and ledger repositories. Route an idempotency contract request to the payments team. Put contract acceptance on the critical path. Engineers claim client and service work in separate agent workspaces using agreed examples. |
| Days 6–8 | A changed retry rule alerts client and ledger owners. Reconcile conflicting assumptions, update fixtures and rerun contract and integration checks against the combined revisions. Review reconciliation and recovery evidence. |
| Days 9–10 | Check operational readiness and release authority. If cleared, stage exposure, watch guardrails and roll back on agreed triggers. If blocked, report the owner and decision needed. Schedule outcome analysis when enough observations exist. |

## Unvalidated assumptions

Teams may lose more time reconstructing decisions than drafting work. Ticket history may contain enough evidence to help, and reviewers may trust a cited brief enough to save effort after verification. Missing context, restricted sources or expensive review could reverse the benefit. The [pilot](pilot.md) tests this narrow question before investing in coordinated execution.
