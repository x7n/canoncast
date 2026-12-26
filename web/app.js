import { initial, prepare, sources } from "/dist/src/workspace.js";
const $ = (selector) => document.querySelector(selector);
const all = (selector) => document.querySelectorAll(selector);
for (let i = 0; i < 38; i++) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute(
    "d",
    `M0 ${210 + i * 2} C130 ${210 - i * 6},180 ${-140 + i * 11},420 ${170 - i * 5}`,
  );
  $("#waves").append(path);
}
function sourceList(node, entries) {
  for (const [name, summary, url, sha] of entries) {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noreferrer";
    const title = document.createElement("strong");
    title.textContent = name;
    const body = document.createElement("div");
    body.textContent = summary;
    if (sha) {
      const meta = document.createElement("div");
      meta.className = "meta";
      meta.textContent =
        "Merged 25 Dec 2026 · " + sha.slice(0, 7) + " · Orca + Codex";
      body.append(meta);
    }
    link.append(title, body, "↗");
    node.append(link);
  }
}
all(".docs").forEach((node) => sourceList(node, sources.slice(0, 3)));
for (const node of all("#recent,#history")) sourceList(node, sources.slice(3));

const draft = { ...initial };
let revision = 1;
let captured = new Date().toISOString();
const status = $("[role=status]");
for (const field of all("textarea")) {
  field.value = draft[field.id];
  field.oninput = () => {
    draft[field.id] = field.value;
    revision++;
    captured = new Date().toISOString();
  };
}
function show(page) {
  status.textContent = "";
  const result = prepare(draft, String(revision), captured);
  all(".questions").forEach((node) => (node.textContent = result.questions));
  $("#assessment").replaceChildren();
  for (const line of result.text.split("\n")) {
    if (!line) continue;
    const item = document.createElement("p");
    const cite = line.match(/ \[((?:request|Pilot|proposal)@\w+#\w+)\]$/);
    item.textContent = cite ? line.slice(0, cite.index) : line;
    const split = item.textContent.indexOf(": ");
    if (split > 0 && split < 24) {
      const label = document.createElement("strong");
      label.textContent = item.textContent.slice(0, split);
      item.replaceChildren(label, item.textContent.slice(split + 2));
    }
    if (cite) {
      const ref = document.createElement("code");
      ref.textContent = cite[1];
      item.append(ref);
    }
    $("#assessment").append(item);
  }
  $("#goal").textContent = "Scope · " + (draft.scope.trim() || "Unknown");
  $("#output").textContent = result.handoff;
  all("section").forEach((section, index) => (section.hidden = index !== page));
  all("nav button").forEach((button, index) => {
    button.setAttribute("aria-label", button.textContent.split("　")[1]);
    button.setAttribute("aria-current", index === page ? "page" : "false");
  });
  $("main").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
all("[data-page]").forEach(
  (button) => (button.onclick = () => show(Number(button.dataset.page))),
);
$("#copy").onclick = async () => {
  const snapshot = revision;
  try {
    await navigator.clipboard.writeText($("#output").textContent);
    if (snapshot === revision)
      status.textContent = "Copied. Paste into Orca for manual review.";
  } catch {
    status.textContent =
      "Clipboard unavailable. Download the text or select it below.";
  }
};
$("#download").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([$("#output").textContent], { type: "text/plain;charset=utf-8" }),
  );
  link.download = "canon-cast-brief.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
show(0);
