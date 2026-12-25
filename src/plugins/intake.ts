import type { Plugin } from "../kernel.js";
import type { Context, Snapshot, Source } from "../domain.js";

export const intake: Plugin<Snapshot, Context> = {
  api: 1,
  id: "manual-snapshot",
  capability: "snapshot.read",
  run({ ticket, supporting, scope, capturedAt, revision }) {
    if (ticket.scope !== scope) throw new Error("Ticket unavailable");
    if (!Number.isFinite(Date.parse(capturedAt))) throw new Error("Invalid snapshot time");

    const sources: Source[] = [];
    const gaps: string[] = [];
    const seen = new Set<string>();
    for (const source of [ticket, ...supporting]) {
      if (source.scope !== scope) {
        gaps.push("Supporting context inaccessible");
        continue;
      }
      if (!source.id.trim() || !source.revision.trim() || seen.has(source.id)) {
        throw new Error("Missing or ambiguous source reference");
      }
      seen.add(source.id);
      sources.push(source);
    }
    return { ticketId: ticket.id, capturedAt, revision, scope, sources, gaps };
  }
};
