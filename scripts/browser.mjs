const { chromium } = await import(
  process.env.PLAYWRIGHT_CORE || "playwright-core"
);
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on("pageerror", console.error);
  page.setDefaultTimeout(4000);
  const click = (s) => page.click(s);
  const go = (n) => click('nav [data-page="' + n + '"]');
  await page.goto("http://127.0.0.1:4174/#missing");
  await page.waitForSelector('#error:has-text("Workspace unavailable")');
  await click("#error button");
  await page.waitForSelector('#name:has-text("Canon Cast")');
  const home = page.url();
  const name = "Synthetic review " + Date.now();
  page.once("dialog", (d) => d.accept(name));
  await click("#create");
  await page.waitForSelector('#name:has-text("' + name + '")');
  const bookmark = page.url();
  await go(2);
  await page.fill("#scope", "Check retries");
  await go(3);
  await page.fill("#notes", "Count retries once");
  await click("#save");
  await page.waitForSelector('#state:has-text("Saved · v3")');
  await page.waitForSelector('#assessment:has-text("request@3#Scope")');
  await page.fill("#notes", "Count retries once per step");
  await page.goto(home);
  await page.waitForSelector('#name:has-text("Canon Cast")');
  await page.goto(bookmark);
  await page.waitForSelector('#name:has-text("' + name + '")');
  await go(4);
  const longPlan = "x".repeat(10000) + "Review required";
  await page.fill("#plan", longPlan);
  await go(5);
  await page.waitForSelector('#error:has-text("Shorten plan")');
  assert.equal(await page.inputValue("#plan"), longPlan);
  await page.fill("#plan", "Review required");
  await go(5);
  await page.waitForSelector('#output:has-text("Count retries once per step")');
  await page.waitForSelector('#output:has-text("Count retries once")');
  const second = await page.context().newPage();
  await second.goto(bookmark);
  await second.waitForSelector("#state:has-text('Saved')");
  await second.click('nav [data-page="3"]');
  await second.waitForSelector("#notes:visible");
  const lastRun = await second.locator("#events article").first().textContent();
  await second.close();
  await go(7);
  await page.waitForSelector("#events article:visible");
  assert.equal(
    await page.locator("#events article").first().textContent(),
    lastRun,
  );
  await click("#toggle");
  await page.waitForSelector('#setting:has-text("Disabled")');
  await page.reload();
  await go(3);
  await page.waitForSelector('#events:has-text("denied")');
  await click("#toggle");
  await page.waitForSelector('#setting:has-text("Enabled")');
  await page.selectOption("#spaces", { index: 0 });
  await page.waitForSelector('#name:has-text("Canon Cast")');
  await go(3);
  assert.equal(
    (await page.inputValue("#notes")) === "Count retries once per step",
    false,
  );
  await page.selectOption("#spaces", { label: name });
  await page.waitForSelector('#name:has-text("' + name + '")');
  await go(5);
  await page.waitForSelector('#output:has-text("Count retries once")');
  for (const width of [1360, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    for (let n = 0; n < 8; n++) {
      await go(n);
      await page.waitForSelector(
        "section:nth-of-type(" + (n + 1) + "):visible",
      );
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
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
    const { revision, draft } = await request("open");
    const boundary = Object.fromEntries(
      Object.keys(draft).map((key) => [key, "\u001f".repeat(10000)]),
    );
    const result = await request("save", { revision, draft: boundary });
    await request("save", { revision: result.revision, draft });
    return result.draft.notes.length;
  });
  assert.equal(saved, 10000);
  console.log("passed", page.url(), name);
} finally {
  await browser.close();
}
