# Canon Cast vision

[Home](README.md) · [Contribution decisions](CONTRIBUTING.md)

**Help teams turn individual AI work into repeatable delivery.** Anyone taking over a piece of work should be able to explain whose problem it solves, see the evidence and decisions, coordinate the next step and check what changed for users after rollout.

Use this page as the authority on product fit. [Product direction](docs/product.md) explains the longer-term workflows. Examples illustrate possibilities and carry no commitment to ship.

## Enduring principles

- **Start with a user outcome.** Name the decision a team can improve and the signal that would show a benefit. Measure delivery effort separately from product impact.
- **Make work transferable.** Preserve source revisions, uncertainty, intent, dependencies and decision history across people, agents and retries. Make parallel work and handoffs visible to authorized collaborators.
- **Work where teams already work.** Link to existing sources of truth. Respect their ownership, permissions and review processes.
- **Keep workflows replaceable.** Prefer existing tools and simple procedures. When software is justified, put integrations and workflows in plugins, including first-party features. Keep the microkernel small and reserve it for shared contracts and controls.
- **Keep authority explicit.** Require scoped access, traceable actions and applicable privacy, security, legal and operational checks. Block covered actions when evidence or authorization is missing or stale. Recheck on relevant changes. Teams can add checks and configure how they meet obligations.

## Non-goals

- Replacing ticket trackers, chat systems or other authoritative team tools.
- Prescribing a staffing model, fixed role sequence, agent count or provider.
- Adding standalone personal productivity features with no shared decision or handoff.
- Letting a plugin bypass mandatory safeguards or an agent grant itself broader powers. New triggers, data access, writes and autonomous actions require explicit review before expansion.

## Current boundary

The [proposed pilot](docs/pilot.md) tests one read-only refinement brief from an approved, manually supplied snapshot. Humans decide, post and change status. Live retrieval and writes are outside this trial. Success would inform another decision, never grant new permissions.

The [architecture notes](docs/architecture.md) distinguish owner constraints from tentative components and strategies. Neither a diagram nor a roadmap entry authorizes implementation. Use the [decision process](CONTRIBUTING.md#review-decisions) to propose a change.
