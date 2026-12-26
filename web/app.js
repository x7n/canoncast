import { sources } from "/dist/src/workspace.js";
const $ = (selector) => document.querySelector(selector);
const all = (selector) => document.querySelectorAll(selector);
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

let current,
  dirty = false;
const status = $("[role=status]");
async function api(action, params = {}) {
  const response = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action,
      id: current?.id,
      revision: current?.revision,
      ...params,
    }),
  });
  if (!response.ok)
    throw Error(
      response.status === 400
        ? "Check for a duplicate name or newer revision. Copy unsaved text before reloading."
        : "Storage unavailable. Keep this tab open and retry.",
    );
  return response.json();
}
let focusMain = false;
let pending = Promise.resolve();
function act(work) {
  pending = pending.then(() => perform(work));
}
async function perform(work) {
  const focused = document.activeElement;
  document.body.inert = true;
  $("#error").textContent = "";
  try {
    await work();
  } catch (error) {
    $("#error").textContent = error.message;
    window.scrollTo(0, 0);
  } finally {
    document.body.inert = false;
    if (focusMain) $("main").focus({ preventScroll: true });
    else focused?.focus({ preventScroll: true });
    focusMain = false;
    if (current) {
      $("#spaces").value = current.id;
      history.replaceState(null, "", "#" + current.id);
    } else {
      for (const element of all("header,aside,main")) element.hidden = true;
      const retry = document.createElement("button");
      retry.textContent = "Open default workspace";
      retry.onclick = () => {
        history.replaceState(null, "", "/");
        location.reload();
      };
      $("#error").append(" ", retry);
    }
  }
}
window.onbeforeunload = (event) => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = true;
  }
};
for (const field of all("textarea")) {
  field.oninput = () => {
    current.draft[field.id] = field.value;
    dirty = true;
    $("#error").textContent = sizeError();
    $("#state").textContent = "Unsaved";
    $("#save").disabled = false;
  };
}
function update(data) {
  current = data;
  dirty = false;
  $("#state").textContent = "Saved · v" + data.revision;
  $("#save").disabled = true;
  $("#spaces").replaceChildren(
    ...data.spaces.map((space) => new Option(space.name, space.id)),
  );
  $("#name").textContent = data.spaces.find(
    (space) => space.id === data.id,
  ).name;
  for (const field of all("textarea")) field.value = data.draft[field.id];
  $("#setting").textContent = data.enabled ? "Enabled" : "Disabled";
  $("#toggle").textContent = data.enabled ? "Disable" : "Enable";
  $("#events").replaceChildren(
    ...data.events.map((event) => {
      const item = document.createElement("article");
      const title = document.createElement("strong");
      title.textContent =
        event.plugin + " · " + event.transition + " · v" + event.revision;
      const detail = document.createElement("div");
      detail.textContent =
        new Date(event.time).toLocaleString() +
        " · " +
        event.actor +
        " · API " +
        event.api +
        " · Run " +
        event.execution;
      item.append(title, detail);
      return item;
    }),
  );
}
function sizeError() {
  const field = Object.keys(current.draft).find(
    (key) => current.draft[key].length > 10000,
  );
  return field
    ? "Shorten " +
        field +
        " to 10,000 UTF-16 units before saving. Your edit is still in this tab."
    : "";
}
async function save() {
  if (dirty && sizeError()) throw Error(sizeError());
  if (dirty) {
    update(await api("save", { draft: current.draft }));
    $("#assessment").textContent =
      "Reopen Brief to refresh the saved snapshot.";
  }
}
async function openSpace(action, params) {
  await save();
  update(await api(action, params));

  await show(0);
}
window.onhashchange = (event) => {
  if (!current) return location.reload();
  const id = new URL(event.newURL).hash.slice(1);
  act(() => openSpace("open", { id: id || current.spaces[0].id }));
};
$("#save").onclick = () =>
  act(() => ($("#notes").closest("section").hidden ? save() : show(3)));
$("#spaces").onchange = (event) =>
  act(() => openSpace("open", { id: event.target.value }));
$("#create").onclick = () =>
  act(async () => {
    const name = prompt(
      "New workspace name (1–48 characters, synthetic data only)",
    );
    if (name !== null) await openSpace("create", { name });
  });
$("#toggle").onclick = () => act(async () => update(await api("toggle")));
async function show(page) {
  await save();
  if (page === 7) update(await api("open"));
  status.textContent = "";
  $("#goal").textContent =
    "Scope · " + (current.draft.scope.trim() || "Unknown");
  if ([3, 4, 5].includes(page)) {
    const data = await api("run");
    update(data);
    if (data.failure) {
      $("#error").textContent = data.failure;
      page = 7;
    } else render(data.result);
  }
  all("section").forEach((section, index) => (section.hidden = index !== page));
  all("nav button").forEach((button, index) => {
    button.setAttribute("aria-current", index === page ? "page" : "false");
  });
  focusMain = true;
  window.scrollTo(0, 0);
}
function render(result) {
  $("#output").textContent = result.handoff;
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
}
all("[data-page]").forEach(
  (button) =>
    (button.onclick = () => act(() => show(Number(button.dataset.page)))),
);
$("#copy").onclick = async () => {
  const snapshot = current;
  try {
    await navigator.clipboard.writeText($("#output").textContent);
    if (snapshot === current)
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
act(async () => {
  const { spaces } = await api("list");
  const id = location.hash.slice(1) || spaces[0].id;
  if (!spaces.some((space) => space.id === id))
    throw Error("Workspace unavailable in this data directory.");
  await openSpace("open", { id });
});
