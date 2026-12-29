import { checkProjects } from "./projects.mjs";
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
// Prove the main features work even when external services are unavailable.
await page.route("**/*", (route) => (new URL(route.request().url()).origin === origin ? route.continue() : route.abort()));
async function visit(path) {
  const res = await page.goto(path, { waitUntil: "load" });
  assert.equal(res.status(), 200, path);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const typography = await page.evaluate(() => {
    const firstFamily = (el) => getComputedStyle(el).fontFamily.split(",")[0].replace(/["']/g, "");
    const body = getComputedStyle(document.body);
    const heading = document.querySelector("h1");
    return {
      family: firstFamily(document.body),
      loaded: Array.from(document.fonts).some((font) => font.family === "Roboto" && font.status === "loaded"),
      weight: body.fontWeight,
      size: body.fontSize,
      line: body.lineHeight,
      title: heading && getComputedStyle(heading).fontWeight,
      headingFamily: heading && firstFamily(heading),
      paperTitles: Array.from(document.querySelectorAll(".pubrow h3, .article-link"), firstFamily),
    };
  });
  assert.equal(typography.family, "Roboto", path);
  assert(typography.loaded, "Roboto did not load at " + path);
  assert.equal(typography.weight, "300", path);
  assert.equal(typography.size, "16px", path);
  assert.equal(typography.line, "24px", path);
  if (typography.title) {
    assert.equal(typography.title, "355", path);
    assert.equal(typography.headingFamily, "Oswald", path);
  }
  assert(
    typography.paperTitles.every((font) => font === "Roboto"),
    path
  );
  console.log("Loaded", path);
}
const badgeScript = 'script[src^="/assets/js/dimensions.js"]';
const metricsHost = "https://metrics-api.dimensions.ai";
const dimensions = (await (await page.request.get("/assets/json/dimensions.json")).json()).records;
async function checkMetrics(expected) {
  const groups = page.locator(".citation-metrics");
  assert.equal(await groups.count(), expected);
  assert.equal(await page.locator(badgeScript).count(), 1);
  assert((await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content")).includes(metricsHost));
  assert.equal(await groups.locator("a.scholar-link:visible").count(), expected);
  assert.equal(await groups.locator("a.dimensions-link:visible").count(), expected);
  assert.equal(await groups.locator(".citation-badge .source:visible").count(), 2 * expected);
  for (const badge of await groups.locator(".dimensions-link").all()) {
    const record = dimensions[(await badge.getAttribute("data-doi")).toLowerCase()];
    if (record) assert.equal((await badge.locator(".value").textContent()).trim(), String(record.total));
    else assert.equal(await badge.locator(".value svg").count(), 1);
  }
  assert.equal(await page.locator('script[src*="badge.dimensions.ai"]').count(), 0);
  assert.equal(
    await page
      .locator(".act a")
      .filter({ hasText: /^(Data|MG-RAST)$/ })
      .count(),
    0
  );
  assert.equal(await page.locator('img[src*="/assets/figures/"]').count(), 0);
  const links = await groups.evaluateAll((items) =>
    items.map((group) => ({
      doi: group.querySelector(".dimensions-link").dataset.doi,
      details: group.querySelector(".dimensions-link").href,
      scholar: group.querySelector(".scholar-link").href,
      text: group.querySelector(".scholar-link").getAttribute("aria-label"),
      count: group.querySelector(".scholar-link .value").textContent.trim(),
      names: Array.from(group.querySelectorAll(".source"), (n) => n.textContent.trim()),
      date: group.querySelector(".scholar-link time")?.dateTime,
    }))
  );
  for (const link of links) {
    assert.deepEqual(link.names, ["Scholar", "Dimensions"]);
    assert.match(link.doi, /^10\./);
    assert.equal(link.details, "https://badge.dimensions.ai/details/doi/" + link.doi);
    assert.equal(new URL(link.scholar).origin, "https://scholar.google.com");
    assert.doesNotMatch(link.text, /N\/A|undefined/);
  }
  return links;
}

try {
  await visit("/");
  const identity = (await (await page.request.get("/assets/json/resume.json")).json()).basics.label;
  assert.equal(await page.locator(".nameplate .identity").innerText(), identity);
  assert((await page.locator('meta[property="og:image:alt"]').getAttribute("content")).includes(identity));
  const navigation = page.locator("#navbarNav a");
  assert.deepEqual(await navigation.allTextContents(), ["Research", "Publications", "Journal", "CV"]);
  assert.deepEqual(await navigation.evaluateAll((links) => links.map((a) => a.getAttribute("href"))), [
    "/#research",
    "/publications/",
    "/blog/",
    "/cv/",
  ]);
  assert.equal(await page.locator(".navbar-brand").getAttribute("href"), "/");
  const homeMetrics = await checkMetrics(1 + (await page.locator(".pubrow").count()));
  assert.equal(homeMetrics[0].doi, "10.1016/j.rhisph.2024.100905");
  const background = () => page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor);
  const checkLogo = page.locator('link[rel="icon"]');
  assert.match(await checkLogo.getAttribute("href"), /monteiro\.svg/);
  const headerIcon = page.locator(".navbar-brand img");
  assert.match(await headerIcon.getAttribute("src"), /monteiro-header\.svg/);
  await headerIcon.evaluate((img) => img.decode());
  assert.equal(await background(), "rgb(248, 243, 231)");
  assert.equal(await page.locator(".spotlight h2 a").getAttribute("href"), "/publications/pgpg-finder/");
  assert.match(await page.locator(".spotlight").innerText(), /PGPg_finder/);
  assert.match(await page.locator(".featured").innerText(), /João M\. Rosa/);
  await page.locator('img[src*="amazonface-rosa.webp"]').evaluate((img) => img.decode());
  assert.equal(await page.locator(".idblock h1").innerText(), "Gabriel G. Monteiro");
  const destinations = await page.evaluate(() => window.siteSearchItems.map((item) => item.url));
  for (const url of destinations.filter((item) => item.startsWith("/"))) {
    assert.equal(new URL(url, origin).origin, origin);
    const response = await page.request.get(url, { maxRedirects: 0 });
    assert.equal(response.status(), 200, "Search result " + url);
  }
  console.log("Checked", destinations.length, "search entries for local destinations.");
  await page.keyboard.press("Control+k");
  for (const query of ["journal", "blog", "notes"]) {
    await page.locator("#site-query").fill(query);
    await page.locator('#search-results a[href="/blog/"]').waitFor();
  }
  await page.locator("#site-query").fill("cv");
  assert.equal(await page.locator("#search-status").textContent(), "1 result");
  assert.equal(await page.locator("#search-results a").first().getAttribute("href"), "/cv/");
  await page.locator("#site-query").fill("publications");
  await page.locator("#search-results a[href='/publications/']").waitFor();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/publications/");
  const articles = page.locator("#publication-list ol.bibliography > li:visible");
  const count = await articles.count();
  assert(count >= 19);
  const allMetrics = await checkMetrics(count);
  const annual = new Map();
  for (const { doi } of allMetrics) {
    for (const [year, n] of Object.entries(dimensions[doi.toLowerCase()]?.years || {})) {
      annual.set(year, (annual.get(year) || 0) + n);
    }
  }
  const filters = page.locator('.dashboard [data-filter^="cited:"]');
  assert((await filters.count()) > 0);
  let aggregate = 0;
  for (const button of await filters.all()) {
    const year = (await button.getAttribute("data-filter")).split(":")[1];
    const total = annual.get(year) || 0;
    aggregate += total;
    await button.click();
    assert.equal(await page.locator("#year").inputValue(), "cited:" + year);
    const received = await page.locator("#publication-list .received:visible").allTextContents();
    assert.equal(
      received.reduce((sum, text) => sum + parseInt(text, 10), 0),
      total
    );
    if (total) assert.equal(await articles.count(), received.length);
    await page.locator("#reset").click();
  }
  assert.equal(
    aggregate,
    [...annual.values()].reduce((a, b) => a + b, 0)
  );
  assert.equal(await articles.count(), count);
  await page.locator('.dashboard [data-filter="country:BR"]').click();
  assert((await articles.count()) > 0);
  await page.locator("#reset").click();
  assert.equal(new Set(allMetrics.map((row) => row.doi)).size, count);
  assert((await page.locator(".pubrow .aart img").count()) >= 14);
  assert(
    (await page
      .locator(".pubrow .act a")
      .filter({ hasText: /^Code$/ })
      .count()) >= 3
  );
  assert.equal(
    await page.locator('a[href="/publications/phosphorus-amazonian-soils/#paper-figure"] img').getAttribute("src"),
    "/assets/img/publication_preview/martins-et-al-2026-480.webp"
  );
  assert.equal(await page.locator(".scholar-summary a").count(), 1);
  const snapshot = await (await page.request.get("/assets/json/google-scholar.json")).json();
  assert.equal(snapshot.profile, "bzC-S7MAAAAJ");
  for (const [doi, archived] of Object.entries({ "10.1016/j.rhisph.2024.100905": 42, "10.1093/ismeco/ycag027": 1 })) {
    const record = snapshot.records[doi];
    assert(record.as_of >= "2026-06-26");
    assert(Number.isInteger(record.count));
    if (record.as_of === "2026-06-26") assert.equal(record.count, archived);
  }
  for (const [doi, id] of Object.entries({
    "10.1093/ismeco/ycag027": "-f6ydRqryjwC",
    "10.11606/D.64.2025.tde-09122025-102309": "IWHjjKOFINEC",
    "10.1016/j.rhisph.2024.100905": "hFOr9nPyWt4C",
  })) {
    const row = allMetrics.find((item) => item.doi === doi);
    const article = snapshot.records[doi]?.id || id;
    assert.equal(new URL(row.scholar).searchParams.get("citation_for_view"), snapshot.profile + ":" + article);
  }
  for (const row of allMetrics) {
    const citations = snapshot.records[row.doi]?.count;
    if (citations != null) {
      assert(Number.isInteger(citations) && citations >= 0);
      assert.equal(row.count, String(citations));
      assert(row.text.includes(citations + " citation"));
      assert.equal(row.date, snapshot.records[row.doi].as_of);
      assert.match(row.text, /as of \d+ \w+ \d{4}/i);
    } else assert.doesNotMatch(row.text, /\d+ citation/);
  }
  // The citation date belongs to the metric, not the paper's publication year.
  await page.locator("#bibsearch").fill("2026");
  assert(await page.locator(".article-link[href='/publications/phosphorus-amazonian-soils/']").isVisible());
  assert(await page.locator(".article-link[href='/publications/pgpg-finder/']").isHidden());
  await page.locator("#reset").click();
  await page.locator("#kind").selectOption("mastersthesis");
  assert.equal(await articles.count(), 1);
  await page.locator("#reset").click();
  await page.locator("#year").selectOption("2024");
  assert((await articles.count()) >= 7);
  await page.locator("#reset").click();
  const authors = page.locator("details.more-authors").first();
  await authors.locator("summary").press("Enter");
  await authors.locator(".allnames").waitFor();
  await authors.locator("summary").press("Enter");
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
  assert.equal(await page.locator("html").getAttribute("data-theme-setting"), "dark");
  assert.equal(await background(), "rgb(25, 29, 27)");
  await visit("/publications/pgpg-finder/");
  assert.deepEqual(await checkMetrics(1), [homeMetrics[0]]);
  assert.equal(await background(), "rgb(25, 29, 27)");
  assert.equal(await page.locator('meta[name="citation_doi"]').getAttribute("content"), "10.1016/j.rhisph.2024.100905");
  assert.equal(JSON.parse(await page.locator('script[type="application/ld+json"]').first().textContent())["@type"], "ScholarlyArticle");
  assert.equal(await page.locator("#paper-figure > a").getAttribute("href"), "/assets/img/publication_preview/pellegrinetti-et-al-2024.jpg");
  assert.match(await page.locator("#paper-figure figcaption").innerText(), /Figure 1/);
  // Fixtures prove zero, case normalization, bad values and the last verified snapshot without calling Dimensions.
  const metricsRoute = metricsHost + "/doi/**";
  let payload;
  await page.route(metricsRoute, (route) => route.fulfill({ json: payload, headers: { "Access-Control-Allow-Origin": "*" } }));
  for (const [slug, doi, returned, visible] of [
    ["pgpg-finder", "10.1016/j.rhisph.2024.100905", 21, "21"],
    ["amazonian-agroforestry", "10.11606/d.64.2025.tde-09122025-102309", 0, "0"],
    ["pgpg-finder", "10.1016/j.rhisph.2024.100905", -1, ""],
    ["pgpg-finder", "10.1000/unrelated", 12, ""],
  ]) {
    payload = { doi, times_cited: returned };
    const response = page.waitForResponse(metricsRoute);
    await visit("/publications/" + slug + "/");
    await page.locator(".dimensions-link").scrollIntoViewIfNeeded();
    await (await response).finished();
    if (visible) {
      await page.locator(".dimensions-link .value").filter({ hasText: visible }).waitFor();
      assert.equal((await page.locator(".dimensions-link .value").innerText()).trim(), visible);
    } else {
      const current = page.locator(".dimensions-link");
      const key = (await current.getAttribute("data-doi")).toLowerCase();
      assert.equal((await current.locator(".value").textContent()).trim(), String(dimensions[key].total));
    }
  }
  await page.unroute(metricsRoute);
  await visit("/blog/");
  assert.equal(await page.locator("h1").innerText(), "journal");
  assert.equal(await page.locator("#navbarNav a[aria-current=page]").textContent(), "Journal");
  const fieldNotePaths = await page.locator('.blog-entry[data-section="Field notes"] h2 a').evaluateAll((links) => links.map((a) => a.pathname));
  for (const [category, minimum] of [
    ["Research notes", 1],
    ["Field notes", fieldNotePaths.length],
    ["Academic life", 10],
  ]) {
    const tab = page.locator('.blog-tabs [data-category="' + category + '"]');
    if (minimum === 0) {
      assert.equal(await tab.count(), 0, "Empty field notes tab");
      continue;
    }
    await tab.click();
    assert((await page.locator(".blog-entry:visible").count()) >= minimum);
    assert.equal(await page.locator(".blog-entry:visible:not([data-section='" + category + "'])").count(), 0);
  }
  await page.locator('.blog-tabs [data-category="Research notes"]').click();
  await page.locator('.blog-entry:visible h2 a[href="/blog/pgpg-finder/"]').click();
  await page.waitForURL("**/blog/pgpg-finder/");
  assert.equal(await page.locator('.nextread a[href="/publications/pgpg-finder/"]').count(), 1);
  const bib = await page.request.get("/assets/bib/pgpg-finder.bib");
  assert.match(await bib.text(), /@article\{pellegrinetti2024pgpg_finder/);
  await page.locator("#light-toggle").click();
  assert.equal(await background(), "rgb(248, 243, 231)");
  await page.locator("#light-toggle").click();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of [
      "/",
      "/blog/",
      "/blog/page/2/",
      "/publications/",
      "/projects/",
      "/publications/pgpg-finder/",
      ...fieldNotePaths,
      "/blog/starting-my-phd/",
      "/blog/pgpg-finder/",
      "/cv/",
    ]) {
      await visit(path);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), "Overflow at " + width + " on " + path);
      if (path === "/") {
        const numbers = page.locator(".theme-number");
        assert.deepEqual(await numbers.allTextContents(), ["01.", "02.", "03."]);
        const size = await page.getByRole("heading", { name: "research themes", exact: true }).evaluate((h) => getComputedStyle(h).fontSize);
        assert(
          await numbers.evaluateAll(
            (items, expected) => items.every((n) => getComputedStyle(n).fontSize === expected && getComputedStyle(n, "::after").content === "none"),
            size
          )
        );
      }
      if (path === "/" || path === "/cv/") {
        const profiles = page.locator(".profiles a");
        assert.deepEqual(await profiles.allInnerTexts(), ["Email", "ORCID", "Google Scholar", "Lattes", "GitHub", "Bluesky"]);
        assert.equal(await profiles.locator('i[aria-hidden="true"]:visible').count(), 6);
        assert(
          await profiles.evaluateAll((links) =>
            links.every((link) => {
              const label = document.createRange();
              label.selectNodeContents(link.lastChild);
              return (
                getComputedStyle(link).fontFamily.startsWith("Roboto") &&
                link.scrollWidth <= link.clientWidth + 1 &&
                label.getClientRects().length === 1
              );
            })
          )
        );
      }
    }
    await page.locator("#print-cv").waitFor();
    assert.equal(await page.locator(".cvtitle a[download]").count(), 2);
    assert(await page.locator("#light-toggle").isVisible());
    assert((await page.locator(".cv h2").count()) >= 4);
    await visit("/blog/2024/blog-post-6/");
    assert.equal(await page.locator(badgeScript).count(), 0);
    assert(!(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content")).includes(metricsHost));
    const intro = page.locator("#markdown-content > p").first();
    assert.match(await intro.innerText(), /Jena, Germany/);
    assert.match(await intro.evaluate((p) => getComputedStyle(p).fontFamily), /^"?Roboto"?,/);
    assert.equal(await page.locator("#markdown-content table").count(), 0);
    assert.equal(await page.locator(".post-title").evaluate((h) => getComputedStyle(h).fontSize), "40px");
    if (width === 390) {
      assert(await page.locator("#search-toggle").isVisible());
      await page.locator(".navbar-toggler").click();
      assert.equal(await page.locator("#navbarNav a[aria-current=location]").textContent(), "Journal");
      await page.locator("#navbarNav a[href='/#research']").click();
      await page.waitForURL("**/#research");
      await page.locator("#navbarNav a[href='/#research'][aria-current=location]").waitFor({ state: "attached" });
      assert(await page.locator("#navbarNav").isHidden());
      await page.locator("#research a[href='/projects/']").click();
      await page.waitForURL("**/projects/");
    }
  }
  await visit("/cv/");
  assert.equal(await page.locator("#basics .job").innerText(), identity);
  assert.equal(await page.locator(".cvnav a").first().getAttribute("href"), "#cv-education");
  assert.match(await page.locator("#mpi-stay h3").innerText(), /Guest researcher at the Max Planck Institute/);
  assert.match(await page.locator("#nioo h3").innerText(), /Student exchange/);
  assert.equal(await page.locator("#cv-positions .cv-project").count(), 2);
  assert.deepEqual(await page.locator("#cv-grants .grant-number").allInnerTexts(), ["2024/02443-1", "2023/07080-1", "167188/2022-4"]);
  assert.deepEqual(await page.locator("#cv-languages h3").allInnerTexts(), ["Portuguese", "English", "French", "German"]);
  await page.emulateMedia({ media: "print" });
  assert(await page.locator("#print-cv").isHidden());
  assert(await page.locator("#navbar").isHidden());
  assert(await page.locator(".cv #publications").isVisible());
  assert.equal(await page.locator(".profiles i:visible").count(), 0);
  assert.equal(await page.locator(".profiles a:visible").count(), 6);
  const pdf = await page.pdf({ format: "A4" });
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  await page.emulateMedia({ media: "screen" });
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
    await page.locator(".photo-dot").last().click();
    await page.getByText(total + " / " + total, { exact: true }).waitFor();
    galleries++;
  }
  assert(galleries >= 6);
  await checkProjects(page, visit);
  console.log("Extra author controls, four viewport widths and CV PDF rendering passed.");
  assert.deepEqual(errors, []);
  console.log("Search, filtering, theme, print control, mobile navigation and", galleries, "galleries passed.");
} finally {
  if (errors.length) console.log(errors);
  await browser.close();
}
