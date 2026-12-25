import type { Snapshot } from "../src/domain.js";

export const snapshot: Snapshot = {
  scope: "demo-pod",
  revision: "2",
  capturedAt: "2026-06-03T12:00:00Z",
  ticket: {
    id: "DEMO-17", revision: "4", scope: "demo-pod",
    facts: {
      Problem: "Reviewers retype filtered rows into a spreadsheet.",
      Measure: "Reduce median transfer time from ten minutes to two.",
      Scope: "Export filtered rows to CSV for editors.",
      Exclusions: "No scheduled exports.",
      Acceptance: "With two of five rows visible, an editor downloads exactly two rows.",
      Dependencies: "Export permission check",
      Owner: "Reporting pod"
    }
  },
  supporting: [
    {
      id: "comment-6", revision: "1", scope: "demo-pod",
      facts: { Scope: "Allow viewers to export too." }
    },
    {
      id: "study-2", revision: "3", scope: "demo-pod",
      facts: { Evidence: "Four of five observed reviewers copied rows by hand." }
    }
  ]
};
