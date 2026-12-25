import { fields, type Brief, type Context } from "../domain.js";
import type { Plugin } from "../kernel.js";

export const briefing: Plugin<Context, Brief> = {
  api: 1,
  id: "cited-fields",
  capability: "brief.render",
  run({ ticketId, capturedAt, revision, sources, scope, gaps }) {
    if (sources.some(source => source.scope !== scope)) throw new Error("Scope changed");
    const lines = [`Refinement draft · ${ticketId} · snapshot ${revision} · ${capturedAt}`];
    const blockers = [...gaps];
    const questions: string[] = [];
    for (const field of fields) {
      const values = new Set<string>();
      for (const source of sources) {
        const value = source.facts[field]?.trim();
        if (!value) continue;
        values.add(value);
        lines.push(`${field}: ${value} [${source.id}@${source.revision}#${field}]`);
      }
      if (!values.size) {
        lines.push(`${field}: unknown`);
        questions.push(`Confirm ${field.toLowerCase()}`);
      }
      // Each field represents one agreed statement in this fixture format.
      if (values.size > 1) blockers.push(`Possible conflict in ${field.toLowerCase()}`);
    }

    const proposal = blockers.length ? "blocked" : questions.length ? "needs clarification" : "ready";
    const reasons = [...blockers, ...questions];
    lines.push("", `Proposed readiness: ${proposal} (human review required)`,
      reasons.length ? reasons.join(" / ") : "All fields supplied with no visible disagreements.",
      reasons.length ? `Draft comment: Please resolve or clarify — ${reasons.join(" / ")}.`
                     : "Draft comment: Can you verify the cited acceptance case and dependencies?");
    return { proposal, text: lines.join("\n") };
  }
};
