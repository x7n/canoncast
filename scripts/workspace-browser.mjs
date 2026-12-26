// Optional local Chrome checks against the running preview. See README.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1360]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    page.setDefaultTimeout(4000);
    const click = async (name) => {
      await page
        .getByRole("button", { name, exact: typeof name === "string" })
        .first()
        .click();
      await page.waitForSelector("body:not([inert])");
    };
    await page.goto("http://127.0.0.1:4174/#canon-cast");
    for (const [kind, request, scope, prompt] of [
      [
        "Bug",
        "Fix export crash",
        "Only cover CSV exports",
        "affected behavior",
      ],
      ["Feature", "Enable filters", "Include date filters", "capabilities"],
    ]) {
      await page.fill("#request", request);
      await click(/Continue/);
      const type = page.locator("form select").first();
      assert.equal(await type.inputValue(), kind);
      await page.getByLabel(new RegExp(prompt)).fill(scope);
      await page
        .getByRole("combobox", { name: "Initiative" })
        .selectOption("trial");
      await click("Overview");
      page.once("dialog", (dialog) => dialog.dismiss());
      await click("Plan a rollout");
      await click(/Continue/);
      assert.equal(await type.inputValue(), kind);
      assert.equal(
        await page.getByRole("combobox", { name: "Initiative" }).inputValue(),
        "trial",
      );
      await click("Create in Canon Cast");
      await click("Handoff");
      const output = await page.textContent("#output");
      assert.ok(output.includes("Problem: " + request));
      assert.ok(output.includes("Scope: " + scope));
      assert.ok(!output.includes("token"));
      await click("Overview");
    }
    await page.fill("#request", "Fix export");
    await click(/Continue/);
    const choice = page.locator("form select").first();
    await choice.selectOption("Task");
    await click("Overview");
    await page.fill("#request", "Fix CSV export");
    await click(/Continue/);
    assert.equal(await choice.inputValue(), "Task");
    await click("Create in Canon Cast");
    await page.fill("#problem", "Keep CSV export");
    await click("Handoff");
    const revised = await page.textContent("#output");
    assert.match(revised, /Task \/ Keep CSV export/);
    assert.doesNotMatch(revised, /Fix CSV export/);
    await click("Overview");
    await click("New initiative");
    const title = page.getByLabel("Request or title");
    await title.fill("Rehearse read-only refinement");
    await click("Create in Canon Cast");
    assert.ok(await title.evaluate((node) => node.validity.customError));
    const standalone = "Standalone " + Date.now();
    await title.fill(standalone);
    await click("Create in Canon Cast");
    await click("Add linked task");
    assert.equal(
      await page
        .locator("form select")
        .last()
        .evaluate((node) => node.selectedOptions[0].text),
      "Initiative · " + standalone,
    );
    await title.fill("Linked example");
    await click("Create in Canon Cast");
    await click(new RegExp(standalone));
    assert.match(await page.innerText("main"), /Linked example/);
    await click("New workspace");
    await page.fill("input", "Canon  Cast");
    await page.press("input", "Enter");
    assert.match(await page.innerText("main"), /unique workspace/);
    const name = "Empty " + Date.now();
    await page.fill("input", name);
    await page.press("input", "Enter");
    await page.waitForSelector("#request");
    assert.match(await page.innerText("main"), /workspace is empty/);
    await page.fill("#request", "Private to this tab workspace");
    await page.selectOption("#switch", "canon-cast");
    await page.waitForSelector('h1:has-text("Canon Cast")');
    assert.equal(await page.inputValue("#request"), "");
    await click("All workspaces");
    await click(new RegExp(name + " ·"));
    assert.equal(
      await page.inputValue("#request"),
      "Private to this tab workspace",
    );
    await page.waitForSelector("#save:disabled");
    await page.selectOption("#switch", "canon-cast");
    await page.waitForSelector('h1:has-text("Canon Cast")');
    const refs = new Set();
    for (const scope of ["First scope", "Second scope"]) {
      await page.reload();
      await click("Work");
      await click(/Track AI token/);
      await page.fill("#scope", scope);
      await page.fill("#acceptance", "Keep A  B");
      await click("Brief");
      assert.match(await page.innerText("#assessment"), /Keep A  B/);
      await click("Handoff");
      const text = await page.textContent("#output");
      assert.ok(text.includes(scope));
      assert.ok(text.includes("Keep A  B"));
      refs.add(text.match(/request-[\w-]+@\d+#Scope/)[0]);
    }
    assert.equal(refs.size, 2);
    await page.close();
    console.log("Passed at", width);
  }
} finally {
  await browser.close();
}
