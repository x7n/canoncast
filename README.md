# Canon Cast

**[Vision, principles and non-goals](VISION.md)** · [Contributing and proposing features](CONTRIBUTING.md)

Canon Cast aims to turn individual AI productivity into repeatable team delivery. A team should be able to trace a problem through decisions, coordinated work and rollout, then use evidence to improve both the product and how the team delivers it.

This repository contains product discovery and a runnable rehearsal of one read-only refinement brief. It uses synthetic data only. There are no connected integrations or pilot results.

| Start here | What it covers |
| --- | --- |
| [Product direction](docs/product.md) | Owner requirements, team workflows and three illustrative scenarios |
| [Architecture notes](docs/architecture.md) | Design constraints, proposed boundaries, assurance and replaceable workflows |
| [MVP and pilot](docs/pilot.md) | Read-only refinement brief, four-week evaluation, decision gates and roadmap |

**Recommended next step** — In week one, convene one pod, choose a Jira queue and reconstruct five recent refinement decisions from approved snapshots. Agree on the readiness rubric and baseline before generating any briefs.

For future contributors and agents, keep owner requirements separate from design proposals. Record a decision with its rationale, evidence, approver and date when a proposal is accepted. Keep raw team data out of this repository.

## Run the rehearsal

Install Node.js 22.17+ on 22.x or 24+ with npm. From the repository root run

```sh
npm ci
npm run check
npm run build
npm test
npm run demo
```

The last two commands rebuild automatically. The demo needs no credentials or network. Look for **blocked**. Compare the ticket's editor-only scope with the viewer request in the comment. Each citation such as `[comment-6@1#Scope]` gives the source ID, revision and field in [the fixture](fixtures/export.ts). A human verifies the claims, decides readiness and handles any posting or status change separately.

## Where things live

```text
docs/                   Product, architecture and pilot plan
fixtures/export.ts      Synthetic ticket, comment and study excerpt
src/
  demo.ts               Host that supplies the grant and wires two calls
  kernel.ts             Versioned plugin contract and invocation checks
  domain.ts             Snapshot, scoped context and brief types
  plugins/
    intake.ts           Integration and knowledge context
    brief.ts            Refinement rules and reporting
test/pilot.test.ts      End-to-end examples and denial cases
```

This single npm package uses strict TypeScript and the Node test runner, with no runtime dependencies. The kernel checks a supplied actor, scope, revision and capability on each call. Both first-party plugins use the same interface. The domain has no runtime or plugin dependencies. The remaining [architecture responsibilities](docs/architecture.md) can wait until a trial shows a need.

The host and compiled plugins are trusted. Scope labels simulate access checks in memory. There is no authentication, plugin isolation, persistent audit history or live retrieval. Use only synthetic fixtures. Each field holds one statement per source. Different strings flag a possible conflict, and missing fields prompt clarification. Presence cannot establish factual accuracy or testability.

## Try another plugin

For a plain-text preview, add this after the existing imports and calls in `src/demo.ts` and rerun `npm run demo`. It reuses the existing rendering grant and shows only the proposed disposition. Reviewers still need the full cited brief.

```ts
import type { Plugin } from "./kernel.js";
import type { Context } from "./domain.js";

const preview: Plugin<Context, string> = {
  api: 1,
  id: "preview",
  capability: "brief.render",
  run(input) {
    return invoke(reviewer, briefing, input).proposal;
  }
};
console.log(invoke(reviewer, preview, context));
```

## Next MVP slice

Add a second synthetic snapshot that resolves the export conflict. Show the changed conclusion with both revisions and test that newly restricted evidence stays hidden. Keep the human decision and the [pilot clearance and measurement gates](docs/pilot.md) in place.

## Preview the Canon Cast workspace

With Node 22.17+ on 22.x or 24+ (built-in experimental SQLite) and `npm ci` complete, run `npm start` and open
[the local workspace](http://127.0.0.1:4174/). Restart after source changes.
Stop with Ctrl+C. Use a trusted single-user machine. The loopback API
checks Host and browser Origin but local programs can access every workspace.
Only use public-safe synthetic data. No external writes or live connectors.

The base URL opens the last selected workspace. Bookmark the URL including
the workspace ID to open a specific one. Repeated spaces in names collapse
to one. Intake and work fields allow 10,000 UTF-16 units. They autosave
after a short pause and before navigation. Wait for Saved before closing.
Oversized fields stay editable until shortened. If another tab saved first,
copy your edits elsewhere, reload and reconcile manually.

1. Start on Overview. Type “Fix a broken export” and continue. Check the
   suggested Bug type, change it to Task, and answer the optional question.
   Confirm the preview updates. Create the item and review its request.
   Explicit types survive title edits. For new work items the problem also sets the title. Direct actions use the same draft. Suggestions
   are local keyword matches. One pending draft is shared by paths within
   each workspace. Clear it on Overview before starting a different idea.
2. Use New workspace with a unique name (spaces are normalized) and verify all sections start empty. Create an
   initiative with a unique title, add a linked task and check Related in both directions.
   Try a standalone bug too. Use All workspaces or the switcher to return
   to Canon Cast. Check that the first request remains isolated.
3. Open Operations and follow the sample incident to on-call and the runbook.
   Explore Systems & repos and Dependencies. Knowledge links to a fixed
   GitHub snapshot at 478f3ac and may require access. Orca and Codex credits
   describe the build tools. Dates and revisions identify merges.
4. In Work, open Track AI token use by workflow. This optional example has
   fixed plugin assumptions and a simulated runner comparison. Edit the
   scope, check the cited Brief and edit Plan. Compare both edits in Handoff
   with the downloaded text and Copy brief in a local editor. Review before
   manually pasting into Orca. Clipboard access depends on browser settings.
   Other tasks, features and bugs use only their local request fields.
   The plugins collapse line breaks in facts and cannot infer contradictions.
5. Repeat at phone width and use Tab, Shift+Tab and Enter to test navigation.
   Add Brief notes. In Plugins disable Cited fields. Try Brief and inspect
   the denial. Restart, reopen the workspace and verify drafts, links and
   settings. Enable Cited fields and verify notes in Handoff and both runs
   in Plugins. Reopen Plugins to refresh activity from other tabs.
   Copies and downloads survive independently of local storage.
   No telemetry, live operations, connected runners or dispatch.

Compare transferring edits, sources and unresolved decisions against manually
assembling the demo output and notes. Stop if any blocker or citation disappears.
No effort or product impact has been measured.

### Storage and plugin contract

SQLite lives in `~/.canoncast/workspace.sqlite` (override the directory
with `CANONCAST_HOME` outside the checkout). Schema 2 stores workspaces,
intake, linked items, append-only changes, selection and events atomically.
The migration from schema 1 keeps each existing workspace as a sample with
its token draft, history, settings and ID. Fresh installs seed one Canon Cast
sample. Additional workspaces start empty.
Unknown versions stop startup. Data is unencrypted and history grows without
pruning. Stop before backing up the whole directory. On damage preserve it,
restore a known good copy or start with a fresh directory. No history restore UI.

The [SDK](src/kernel.ts) uses synchronous Plugin API 1. Only reviewed,
statically imported code runs in process, without a sandbox. The [host](src/local.ts)
binds local-reviewer to one workspace and revision. Manual snapshot always
has snapshot.read. Cited fields gets brief.render only while enabled.
Opening Brief, Plan or Handoff invokes the pipeline. Disabling stops new
renders, leaving prior copies and history intact. Plugins shows the latest
50 events with execution ID, actor, API, revision and outcome. Titles show the current name. Handoffs distinguish workspace and item revisions and include the item ID. Sample citations also carry a stable workspace source prefix. Failed runs
can be retried. A storage failure rolls back the transaction including events.

For optional Chrome checks use a disposable instance with a fresh
`CANONCAST_HOME`. These scripts add synthetic workspaces and change data.

```sh
tools=$(mktemp -d)
npm install --prefix "$tools" playwright-core
NODE_PATH="$tools/node_modules" node scripts/workspace-browser.mjs
NODE_PATH="$tools/node_modules" node scripts/browser.mjs
```
The Chrome checks cover edits and navigation during a delayed autosave.
