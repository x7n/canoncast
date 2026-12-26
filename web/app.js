import { groups, suggest, sources } from "/dist/src/workspace.js";
const $ = (s) => document.querySelector(s);
const all = (s) => document.querySelectorAll(s);
const main = $("main");
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(text, action, cls) {
  const node = el("button", text, cls);
  if (action) node.onclick = () => act(action);
  return node;
}
function select(values, value, change) {
  const node = el("select");
  for (const [key, label] of values) node.add(new Option(label, key));
  node.value = value;
  node.onchange = () => change(node.value);
  return node;
}
let savedIntake;
let spaces = [],
  current,
  revision,
  dirty,
  timer,
  writing;
const state = $("#state");
const errorBox = $("#error");
async function api(action, params = {}) {
  const response = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, id: current?.id, revision, ...params }),
  });
  if (!response.ok)
    throw Error(
      response.status === 400
        ? "Request rejected. Check the workspace name or a newer revision. Copy unsaved edits before reloading."
        : "Storage unavailable. Keep this tab open and retry.",
    );
  return response.json();
}
function report(error) {
  errorBox.textContent = error.message;
  errorBox.scrollIntoView({ block: "nearest" });
}
function saved(data) {
  savedIntake = JSON.stringify(data.space.intake);
  revision = data.revision;
  state.textContent = "Saved · v" + revision;
  $("#save").disabled = true;
}
function mark(item) {
  if (!item && !dirty && JSON.stringify(current.intake) === savedIntake) return;
  dirty = { item };
  state.textContent = "Unsaved";
  $("#save").disabled = false;
  clearTimeout(timer);
  timer = setTimeout(() => flush().catch(report), 500);
}
async function flush() {
  clearTimeout(timer);
  // Another waiter may start a write as soon as this one settles.
  while (writing) await writing;
  if (!dirty) return;
  const edit = dirty;
  const { item } = edit;
  const values = item ? item.draft : current.intake;
  for (const [name, value] of Object.entries(values))
    if (value.length > 10000)
      throw Error(
        "Shorten " +
          name +
          " to 10,000 UTF-16 units before saving. Your edit remains in this tab.",
      );
  writing = (async () => {
    const data = await (item
      ? api("save", { item: item.id, draft: item.draft })
      : api("intake", { intake: current.intake }));
    revision = data.revision;
    if (item) {
      const updated = data.space.items.find((entry) => entry.id === item.id);
      item.revision = updated.revision;
      item.capturedAt = updated.capturedAt;
    }
    if (dirty === edit) {
      dirty = null;
      saved(data);
      errorBox.textContent = "";
    }
  })().finally(() => {
    writing = null;
  });
  await writing;
}
window.onbeforeunload = (event) => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = true;
  }
};
let queue = Promise.resolve();
function act(work) {
  queue = queue.then(async () => {
    const focused = document.activeElement;
    const previous = main.firstElementChild;
    document.body.inert = true;
    errorBox.textContent = "";
    try {
      await flush();
      await work();
    } catch (error) {
      report(error);
    } finally {
      document.body.inert = false;
      if (current) {
        $("#switch").value = current.id;
        history.replaceState(null, "", "#" + current.id);
        if (previous !== main.firstElementChild)
          (main.querySelector("form input, form textarea") || main).focus({
            preventScroll: true,
          });
        else if (focused?.isConnected) focused.focus({ preventScroll: true });
        else main.focus({ preventScroll: true });
      } else {
        $("aside").hidden = true;
        $("header").hidden = true;
        errorBox.append(
          " ",
          button("Open last workspace", () => {
            history.replaceState(null, "", "/");
            location.reload();
          }),
        );
      }
    }
  });
}
$("#save").onclick = () => act(() => {});
function hydrate(data) {
  spaces = data.spaces;
  current = data.space;
  saved(data);
  $("#switch").replaceChildren(...spaces.map((s) => new Option(s.name, s.id)));
  $("#switch").value = current.id;
}
async function activate(id) {
  hydrate(await api("open", { id }));
  home();
}
window.onhashchange = (event) => {
  if (!current) return location.reload();
  act(() => activate(new URL(event.newURL).hash.slice(1) || undefined));
};
async function plugins(data) {
  data ??= await api("open");
  hydrate(data);
  page("Plugins");
  main.append(
    el("h1", "Plugins"),
    el("small", "API v1 · Trusted local code"),
    el("h2", "Cited fields · " + (data.enabled ? "Enabled" : "Disabled")),
    el(
      "p",
      "Render saved work with brief.render. The required Manual snapshot plugin uses snapshot.read. Open a work item and select Brief to run both.",
    ),
    button(data.enabled ? "Disable" : "Enable", async () =>
      plugins(await api("toggle")),
    ),
    el("h2", "Event history"),
    el("p", "Latest 50 events in this workspace · newest first"),
  );
  const history = el("div");
  history.id = "events";
  for (const event of data.events) {
    const row = el("article");
    const item = current.items.find((i) => i.id === event.item);
    row.append(
      el(
        "strong",
        event.plugin +
          " · " +
          event.transition +
          " · workspace v" +
          event.revision,
      ),
    );
    if (item)
      row.append(
        el(
          "p",
          "Current title · " +
            item.title +
            " · " +
            item.id +
            " · item v" +
            event.itemRevision,
        ),
      );
    row.append(
      el(
        "div",
        new Date(event.time).toLocaleString() +
          " · " +
          event.actor +
          " · API " +
          event.api +
          " · Run " +
          event.execution,
        "meta",
      ),
    );
    history.append(row);
  }
  main.append(history);
}

const sections = Object.keys(groups);
const groupOf = (item) =>
  sections.find((key) => groups[key].includes(item.kind));
const entries = (key) => current.items.filter((item) => groupOf(item) === key);
$("#switch").onchange = (e) => {
  const id = e.target.value;
  act(() => activate(id));
};
$("#start").onclick = () => act(home);
$("#list").onclick = () =>
  act(async () => {
    hydrate(await api("open"));
    page("All workspaces");
    main.append(
      el("h1", "All workspaces"),
      el("p", "Saved on this device. Use synthetic information only."),
      button("New workspace", newSpace),
    );
    for (const s of spaces)
      main.append(
        button(
          s.name +
            " · " +
            s.count +
            " items" +
            (s.id === current.id ? " · Current" : ""),
          () => activate(s.id),
          "entry",
        ),
      );
  });
$("#new").onclick = () => act(newSpace);
function newSpace() {
  page("New workspace");
  const form = el("form");
  const label = el("label", "Workspace name");
  const name = el("input");
  name.required = true;

  label.append(name);
  const error = el("p");
  error.role = "alert";
  form.append(label, error, button("Create workspace"));
  form.onsubmit = (e) => {
    e.preventDefault();
    const value = name.value.trim().replace(/\s+/g, " ");
    if (
      !value ||
      value.length > 64 ||
      spaces.some(
        (s) =>
          s.name.trim().replace(/\s+/g, " ").toLowerCase() ===
          value.toLowerCase(),
      )
    ) {
      error.textContent =
        "Enter a unique workspace name of up to 64 characters.";
      name.focus();
      return;
    }
    act(async () => {
      hydrate(await api("create", { name: value }));
      home();
    });
  };
  main.append(
    el("h1", "New workspace"),
    el("p", "Start empty. Use synthetic information only."),
    form,
  );
  name.focus();
}
function page(key) {
  $("#crumb").textContent = current.name + "  /  " + key;
  main.replaceChildren();
  $("nav").replaceChildren(
    ...["Overview", ...sections, "Plugins"].map((name) => {
      const node = button(name, () =>
        name === "Overview"
          ? home()
          : name === "Plugins"
            ? plugins()
            : list(name),
      );
      if (name === key) node.setAttribute("aria-current", "page");
      return node;
    }),
  );
  document.title = key + " · " + current.name;
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
const prompts = {
  Task: "Which changes should this task cover?",
  Bug: "Which affected behavior should this fix cover?",
  Feature: "Which capabilities should the first version include?",
  Initiative: "What outcome should the team aim for?",
  Incident: "What is affected and what needs checking?",
  "On-call": "Who covers the shift and what needs handing over?",
  Runbook: "Which steps and stop conditions should someone follow?",
  Dependency: "What relies on this and what could block it?",
  Repository: "What does this repository contain?",
  System: "What does this system do?",
  Note: "What should teammates know?",
};
function home() {
  page("Overview");
  const draft = current.intake;
  const box = el("article", null, "composer");
  const label = el("label", "What do you want to work on?");
  const input = el("textarea");
  input.id = "request";
  input.rows = 2;
  input.value = draft.title;
  input.placeholder = "Describe a task, idea or problem…";
  input.oninput = () => {
    draft.title = input.value;
    mark();
  };
  label.append(input);
  const paths = el("div", null, "actions");
  for (const [text, kind] of [
    ["New task", "Task"],
    ["New initiative", "Initiative"],
    ["Fix a bug", "Bug"],
  ])
    paths.append(button(text, () => compose(kind), "secondary"));
  paths.append(button("Continue →", () => compose(draft.kind)));
  box.append(
    label,
    el(
      "p",
      "Local guided simulation · Type suggestions use keywords. Synthetic text only.",
    ),
    paths,
  );
  if (current.sample) {
    const examples = el("div", null, "actions");
    examples.append("Try an example");
    for (const text of ["Fix a broken export", "Plan a rollout"])
      examples.append(
        button(
          text,
          () => {
            if (
              (draft.title || draft.detail || draft.parent || draft.kind) &&
              !window.confirm(
                "Replace the current draft, including its details and initiative?",
              )
            )
              return;
            Object.assign(draft, { detail: "", parent: "", kind: "" });
            input.value = text;
            input.oninput();
            input.focus();
          },
          "link",
        ),
      );
    box.append(examples);
  }
  if (draft.title || draft.detail || draft.parent || draft.kind)
    box.append(
      button(
        "Clear draft",
        () => {
          Object.assign(draft, { title: "", detail: "", kind: "", parent: "" });
          mark();
          home();
          $("#request").focus();
        },
        "link",
      ),
    );
  main.append(el("h1", current.name), box);
  if (!current.items.length)
    main.append(
      el(
        "p",
        "This workspace is empty. Start above or open a section below to add its first entry.",
      ),
    );
  else if (current.sample)
    main.append(
      el(
        "p",
        "Sample items for exploration · Knowledge includes pinned repository sources.",
      ),
    );
  const grid = el("div", null, "grid");
  for (const key of sections) {
    const block = el("div");
    const items = entries(key);
    block.append(button(key + " →", () => list(key), "heading"));
    for (const item of items.slice(0, 3)) block.append(row(item));
    if (!items.length)
      block.append(
        button(
          "＋ Add " + groups[key][0].toLowerCase(),
          () => compose(groups[key][0]),
          "entry",
        ),
      );
    if (items.length > 3)
      block.append(button("View all " + items.length, () => list(key), "link"));
    grid.append(block);
  }
  main.append(grid);
}
function compose(kind, parent) {
  page("New work");
  const d = current.intake;
  d.kind = kind;
  if (parent) d.parent = parent.id;
  mark();
  main.append(
    el("h1", "New work"),
    el(
      "p",
      "Local guided simulation · Change the suggested type or create with just a title.",
    ),
  );
  const form = el("form");
  const title = el("textarea");
  title.rows = 2;
  title.value = d.title;
  title.required = true;
  const answer = el("textarea");
  answer.value = d.detail;
  const preview = el("article");
  preview.role = "status";
  const question = el("label");
  const prompt = el("span");
  question.append(prompt, answer);
  const parentLabel = el("label", "Initiative");
  const parentSelect = select(
    [
      ["", "Standalone"],
      ...entries("Initiatives").map((i) => [i.id, "Initiative · " + i.title]),
    ],
    d.parent,
    (v) => {
      d.parent = v;
      mark();
      update();
    },
  );
  parentLabel.append(parentSelect);
  const type = select(
    Object.keys(prompts).map((k) => [k, k]),
    kind || suggest(d.title),
    (v) => {
      title.setCustomValidity("");
      d.kind = v;
      mark();
      update();
    },
  );
  function update() {
    prompt.textContent = prompts[type.value] + " (optional)";
    parentLabel.hidden = !groups.Work.includes(type.value);
    preview.replaceChildren(
      el("small", type.value + " · " + current.name),
      el("h2", d.title.trim() || "Untitled draft"),
      el("p", d.detail.trim() || "No additional details"),
    );
    if (!parentLabel.hidden && d.parent)
      preview.append(parentSelect.selectedOptions[0].text);
  }
  title.oninput = () => {
    d.title = title.value;
    mark();
    if (!d.kind) type.value = suggest(d.title);
    title.setCustomValidity("");
    update();
  };
  answer.oninput = () => {
    d.detail = answer.value;
    mark();
    preview.querySelector("p").textContent =
      d.detail.trim() || "No additional details";
  };
  const titleLabel = el("label", "Request or title");
  titleLabel.append(title);
  const typeLabel = el("label", "Type");
  typeLabel.append(type);
  form.append(
    titleLabel,
    typeLabel,
    question,
    parentLabel,
    preview,
    button("Create in " + current.name),
  );
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!d.title.trim()) {
      title.setCustomValidity("Enter a title.");
      title.reportValidity();
      return;
    }
    if (
      type.value === "Initiative" &&
      entries("Initiatives").some(
        (entry) =>
          entry.title.toLowerCase().replace(/\s+/g, " ") ===
          d.title.trim().toLowerCase().replace(/\s+/g, " "),
      )
    ) {
      title.setCustomValidity("Choose a unique initiative title.");
      title.reportValidity();
      return;
    }
    act(async () => {
      hydrate(
        await api("add", {
          intake: {
            ...d,
            kind: type.value,
            parent: parentLabel.hidden ? "" : d.parent,
          },
        }),
      );
      return detail(current.items[0]);
    });
  };
  main.append(form);
  update();
  if (!d.title) title.focus();
}
function row(item) {
  const node = button("", () => detail(item), "entry");
  node.append(el("small", item.kind), el("span", item.title), "›");
  return node;
}
function list(key) {
  page(key);
  main.append(el("h1", key));
  const paths = el("div", null, "actions");
  for (const kind of groups[key])
    paths.append(button("New " + kind.toLowerCase(), () => compose(kind)));
  main.append(paths);
  const items = entries(key);
  if (!items.length)
    main.append(el("p", "Nothing here yet. Add the first entry above."));
  if (current.sample)
    main.append(el("small", "Sample collection · includes local additions"));
  for (const item of items) main.append(row(item));
  if (key === "Knowledge" && current.sample) {
    main.append(
      el("h2", "Project sources · 478f3ac"),
      el(
        "p",
        "Pinned GitHub links open in a new tab. Orca and Codex were the build tools.",
      ),
    );
    sourceList(main, sources);
  }
}
function detail(item) {
  const key = groupOf(item);
  const example = current.sample && item.id === "tokens";
  if (key === "Work") {
    return flow(item, 2, example);
  }
  page(key);
  main.append(
    button("← " + key, () => list(key), "link"),
    el("h1", item.title),
    el(
      "small",
      item.kind + (current.sample ? " · Sample workspace" : " · Local"),
    ),
    el("article", item.draft.scope || "No additional details.", "description"),
  );
  if (
    current.sample &&
    ["pilot", "repo", "runtime", "demo", "guide"].includes(item.id)
  ) {
    sourceList(
      main,
      item.id === "pilot"
        ? [sources[1]]
        : [
            [
              "README",
              "Project setup and demo",
              sources[0][2].split("VISION.md")[0] + "README.md",
            ],
          ],
    );
  }
  main.append(
    button(
      item.kind === "Initiative" ? "Add linked task" : "Start a task",
      () => {
        if (item.kind !== "Initiative" && !current.intake.title)
          current.intake.title = "Review " + item.title;
        compose("Task", item.kind === "Initiative" ? item : null);
      },
    ),
  );
  related(item);
}
function related(item) {
  const links = current.items.filter(
    (i) => item.links.includes(i.id) || i.links.includes(item.id),
  );
  if (links.length) main.append(el("h2", "Related"));
  for (const i of links) main.append(row(i));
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

async function flow(item, step, example) {
  let result;
  if ([3, 4, 5].includes(step)) {
    const data = await api("run", { item: item.id });
    if (data.failure) {
      await plugins(data);
      report(Error(data.failure));
      return;
    }
    result = data.result;
  }
  page("Work");
  main.append(
    button("← Work", () => list("Work"), "link"),
    el("h1", item.title),
  );
  main.append(
    el(
      "small",
      item.kind +
        (current.sample && ["conflict", "wrap", "tokens"].includes(item.id)
          ? " · Sample"
          : " · Local draft"),
    ),
  );
  if (example)
    main.append(
      el(
        "p",
        "Optional example · Propose a plugin to compare token counts across workflow steps and find where to investigate. No live usage is collected. The runner preview compares two ways to review this idea.",
      ),
    );
  const actions = el("div", null, "actions");
  const labels = ["Request", "Brief", "Plan", "Handoff"];
  if (example) labels.push("Runner preview");
  labels.forEach((name, i) =>
    actions.append(
      button(
        name,
        () => flow(item, i + 2, example),
        step === i + 2 ? "" : "secondary",
      ),
    ),
  );
  actions.children[step - 2].setAttribute("aria-current", "step");
  main.append(actions, $("#flow").content.cloneNode(true));
  all("section").forEach((node, i) => (node.hidden = i + 2 !== step));
  if (!example) {
    $(".constraints").remove();
    $(".docs").remove();
    $("[data-page='6']").remove();
  } else sourceList($(".docs"), sources.slice(0, 3));
  const draft = item.draft;
  const status = $("[role=status]");
  const derivedTitle =
    !example &&
    (item.title === draft.problem.trim() || item.title === "Untitled work");
  for (const field of all("textarea")) {
    field.value = draft[field.id];
    field.oninput = () => {
      draft[field.id] = field.value;
      mark(item);
      if (field.id === "problem" && derivedTitle) {
        item.title = field.value.trim() || "Untitled work";
        $("main > h1").textContent = item.title;
      }
    };
  }
  all("[data-page]").forEach(
    (node) =>
      (node.onclick = () =>
        act(() => flow(item, Number(node.dataset.page), example))),
  );
  if (step === 2) related(item);
  if (!result) return;
  all(".questions").forEach((node) => (node.textContent = result.questions));
  $("#assessment").replaceChildren();
  for (const line of result.text.split("\n")) {
    if (!line) continue;
    const item = document.createElement("p");
    const cite = line.match(
      / \[((?:request-[\w-]+|Pilot|proposal-[\w-]+)@\w+#\w+)\]$/,
    );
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

  const output = result.handoff;
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(output);

      status.textContent = "Copied. Paste into Orca for manual review.";
    } catch {
      status.textContent =
        "Clipboard unavailable. Download the text or select it below.";
    }
  };
  $("#download").onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([output], { type: "text/plain;charset=utf-8" }),
    );
    link.download = "canon-cast-brief.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
}
act(() => activate(location.hash.slice(1) || undefined));
