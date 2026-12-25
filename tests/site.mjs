import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const browser = await chromium.launch({ executablePath: execFileSync("which", ["google-chrome"], { encoding: "utf8" }).trim() });
const origin = "http://127.0.0.1:4000";
const page = await browser.newPage({ baseURL: origin });
page.setDefaultTimeout(7500);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (r.url().startsWith(origin) && r.status() >= 400) errors.push(r.status() + " " + r.url());
});
// Prove the main features work even when external widgets are unavailable.
await page.route("**/*", (route) => (new URL(route.request().url()).origin === origin ? route.continue() : route.abort()));
async function visit(path) {
  const res = await page.goto(path, { waitUntil: "load" });
  assert.equal(res.status(), 200, path);
  console.log("Loaded", path);
}
try {
  await visit("/");
  await page.keyboard.press("Control+k");
  await page.locator("#site-query").fill("publications");
  await page.locator("#search-results a[href='/publications/']").waitFor();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/publications/");
  const articles = page.locator("#publication-list ol.bibliography > li:visible");
  const count = await articles.count();
  assert(count > 1);
  await page.locator("#bibsearch").fill("Land-use intensification");
  assert.equal(await articles.count(), 1);
  await page.locator("#bibsearch").fill("");
  assert.equal(await articles.count(), count);
  await page.locator("#search-toggle").click();
  await page.locator("#site-query").fill("NOMAD");
  await page.locator("#search-results a").first().waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#site-search").waitFor({ state: "hidden" });
  await page.locator("#light-toggle").click();
  assert.equal(await page.locator("html").getAttribute("data-theme-setting"), "light");
  await page.locator("#light-toggle").click();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of ["/", "/blog/", "/blog/page/2/", "/publications/", "/projects/", "/cv/"]) {
      await visit(path);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), "Overflow at " + width + " on " + path);
    }
    await page.locator("#print-cv").waitFor();
    assert((await page.locator(".cv h2").count()) >= 4);
    if (width === 390) {
      await page.locator(".navbar-toggler").click();
      await page.locator("#navbarNav a[href='/projects/']").click();
      await page.waitForURL("**/projects/");
    }
  }
  let galleries = 0;
  for (const path of readdirSync("_site/blog", { recursive: true })) {
    if (!path.endsWith("index.html") || !readFileSync("_site/blog/" + path, "utf8").includes('class="photo-gallery"')) continue;
    await visit("/blog/" + path);
    const gallery = page.locator(".photo-gallery").first();
    const total = await gallery.locator("figure").count();
    assert(total > 1);
    await page.locator(".photo-controls button").last().click();
    await page.getByText("2 / " + total, { exact: true }).waitFor();
    await gallery.press("ArrowLeft");
    await page.getByText("1 / " + total, { exact: true }).waitFor();
    galleries++;
  }
  assert(galleries >= 6);
  assert.deepEqual(errors, []);
  console.log("Search, filtering, theme, print control, mobile navigation and", galleries, "galleries passed.");
} finally {
  if (errors.length) console.log(errors);
  await browser.close();
}
