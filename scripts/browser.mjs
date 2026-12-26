// Run on a disposable server. Creates synthetic workspaces and entries.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  page.setDefaultTimeout(5000);
  const base = "http://127.0.0.1:4174/";
  const ready = () => page.waitForSelector("body:not([inert])");
  async function click(name) {
    await page
      .getByRole("button", { name, exact: typeof name === "string" })
      .first()
      .click();
    await ready();
  }
  async function create(name) {
    await click("New workspace");
    await page.fill("input", name);
    await click("Create workspace");
    await page.waitForSelector("#request");
    assert.match(await page.innerText("main"), /workspace is empty/);
    return page.url();
  }
  const name = "Synthetic " + Date.now();
  await page.goto(base + "#missing");
  await click("Open last workspace");
  await page.waitForSelector("#request");
  const bookmark = await create(name);
  const peer = await context.newPage();
  await peer.goto(bookmark);
  await peer.waitForSelector("#request");
  await click(/Continue/);
  await click("Overview");
  await peer.fill("#request", "First edit");
  await peer.waitForSelector("#state:has-text('Saved · v2')");
  await peer.close();
  await page.reload();
  await click("Clear draft");
  await click("New initiative");
  await page.getByLabel("Request or title").fill("Export reliability");
  await click("Create in " + name);
  await click("Add linked task");
  await page.getByLabel("Request or title").fill("Fix CSV crash");
  await page.locator("form select").first().selectOption("Bug");
  await page.getByLabel(/affected behavior/).fill("CSV only");
  await click("Overview");
  await page.reload();
  await click(/Continue/);
  assert.equal(await page.locator("form select").first().inputValue(), "Bug");
  assert.equal(
    await page.getByLabel(/affected behavior/).inputValue(),
    "CSV only",
  );
  assert.equal(
    await page
      .locator("form select")
      .last()
      .locator("option:checked")
      .textContent(),
    "Initiative · Export reliability",
  );
  await click("Create in " + name);
  await click(/Export reliability/);
  await click(/Fix CSV crash/);
  await click("Brief");
  await page.fill("#notes", "Count retries once");
  const other = await create(name + " B");
  await page.goto(bookmark);
  await page.waitForSelector("h1:text-is('" + name + "')");
  await click(/Fix CSV crash/);
  await click("Plan");
  const plan = "x".repeat(10000) + "Review required";
  await page.fill("#plan", plan);
  await click("Handoff");
  await page.waitForSelector('#error:has-text("Shorten plan")');
  assert.equal(await page.inputValue("#plan"), plan);
  let writes = 0;
  const delayed = Promise.withResolvers();
  const first = Promise.withResolvers();
  await page.route("**/api", async (route) => {
    if (route.request().postDataJSON().action === "save" && ++writes === 1) {
      const response = await route.fetch();
      first.resolve();
      await delayed.promise;
      return route.fulfill({ response });
    }
    return route.continue();
  });
  await page.fill("#plan", "First edit");
  await Promise.race([first.promise, page.waitForTimeout(4000)]);
  assert.equal(writes, 1);
  await page.fill("#plan", "Review required");
  // Let the second debounce expire while the first response is held.
  await page.waitForTimeout(650);
  await page.getByRole("button", { name: "Handoff", exact: true }).click();
  delayed.resolve();
  await ready();
  await page.unroute("**/api");
  assert.equal(writes, 2);
  assert.equal(await page.innerText("#error"), "");
  const output = await page.textContent("#output");
  assert.match(output, /Count retries once/);
  assert.match(output, /Review required/);
  assert.doesNotMatch(output, /token counts/);
  const second = await context.newPage();
  await second.goto(bookmark);
  await second.getByRole("button", { name: /Fix CSV crash/ }).click();
  await second.getByRole("button", { name: "Brief", exact: true }).click();
  await second.waitForSelector("#notes");
  await second.getByRole("button", { name: "Plugins" }).click();
  const lastRun = await second.locator("#events article").first().textContent();
  await second.close();
  await click("Plugins");
  assert.equal(
    await page.locator("#events article").first().textContent(),
    lastRun,
  );
  await click("Overview");
  await click(/Fix CSV crash/);
  await page.fill("#problem", "Fix CSV crash safely");
  await click("Plugins");
  assert.match(
    await page.innerText("#events"),
    /Current title · Fix CSV crash safely/,
  );
  await click("Disable");
  await page.reload();
  await click(/Fix CSV crash/);
  await click("Brief");
  await page.waitForSelector('#events:has-text("denied")');
  await click("Enable");
  await click("Overview");
  await page.fill("#request", "Pending intake");
  await page.goto(other);
  await page.waitForSelector("h1:text-is('" + name + " B')");
  assert.equal(await page.inputValue("#request"), "");
  assert.doesNotMatch(await page.innerText("main"), /CSV crash/);
  await page.goto(base);
  await page.waitForSelector("h1:text-is('" + name + " B')");
  await page.selectOption("#switch", bookmark.split("#")[1]);
  await page.waitForSelector("h1:text-is('" + name + "')");
  assert.equal(await page.inputValue("#request"), "Pending intake");
  for (const width of [1360, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    for (const key of [
      "Overview",
      "Initiatives",
      "Work",
      "Operations",
      "Runbooks",
      "Knowledge",
      "Systems & repos",
      "Dependencies",
      "Plugins",
    ]) {
      await click(key);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        key + " at " + width,
      );
    }
  }
  const saved = await page.evaluate(async () => {
    const id = location.hash.slice(1);
    async function request(action, fields = {}) {
      const response = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, ...fields }),
      });
      return response.json();
    }
    const { revision, space } = await request("open");
    const { id: item, draft } = space.items.find(
      (entry) => entry.kind === "Bug",
    );
    const boundary = Object.fromEntries(
      Object.keys(draft).map((key) => [key, "\u001f".repeat(10000)]),
    );
    const result = await request("save", { revision, item, draft: boundary });
    await request("save", { revision: result.revision, item, draft });
    return result.space.items.find((entry) => entry.id === item).draft.notes
      .length;
  });
  assert.equal(saved, 10000);
  assert.deepEqual(errors, []);
  console.log("Passed", bookmark, name);
} finally {
  await browser.close();
}
