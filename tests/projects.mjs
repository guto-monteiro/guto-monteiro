import assert from "node:assert/strict";

export async function checkProjects(page, visit) {
  await visit("/projects/");
  const cards = page.locator("#projects .card");
  assert.equal(await cards.count(), 9);
  const links = await page.locator("#projects .projects a").evaluateAll((nodes) => nodes.map((node) => node.pathname));
  assert.equal(new Set(links).size, 9);
  const grants = {
    "/projects/agroforestry/": ["2022/13186-4", "2023/07080-1", "2024/02443-1"],
    "/projects/floodplains/": ["2016/16687-3"],
  };
  assert.deepEqual(links.slice(0, 4), ["/projects/atto/", "/projects/amazonface/", "/projects/agroforestry/", "/projects/floodplains/"]);
  await page.locator("#search-toggle").click();
  await page.locator("#site-query").fill("AGROBIOFOR");
  await page.locator('#search-results a[href="/projects/agroforestry/"]').waitFor();
  await page.keyboard.press("Escape");
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    for (const [index, path] of links.entries()) {
      await visit(path);
      assert.equal(await page.locator(".detail .locator").count(), 1);
      assert.equal(await page.locator(".detail .endnav a").last().getAttribute("href"), links[(index + 1) % links.length]);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), "Overflow at " + width + " on " + path);
      if (width !== 390) continue;
      for (const number of grants[path] || []) {
        const grant = page.locator('a[href^="https://bv.fapesp.br/"]').filter({ hasText: number });
        assert.equal(await grant.count(), 1, number);
      }
      if (grants[path]) await page.locator(".sampling summary").click();
      await page.locator(".intro .photo").click();
      await page.locator("#lightbox[open]").waitFor();
      await page.keyboard.press("Escape");
      await page.locator("#lightbox").waitFor({ state: "hidden" });
      await page.locator(".detail img").evaluateAll((imgs) => Promise.all(imgs.map((image) => {
        image.loading = "eager";
        return image.decode();
      })));
    }
  }
  console.log("Project routes, image decoding, layouts, grant search and photo dialogs passed.");
}
