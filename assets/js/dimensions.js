// Display live counts for the author's own articles. Leave the DOI link intact
// if Dimensions cannot resolve a record or the visitor blocks the request.
(() => {
  const links = [...document.querySelectorAll(".dimensions-link[data-doi]")];
  const pending = new Set();
  const requested = new Set();
  let active = false;

  async function update(doi) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7500);
    try {
      const response = await fetch("https://metrics-api.dimensions.ai/doi/" + encodeURIComponent(doi), {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      });
      if (!response.ok) return;
      const result = await response.json();
      const count = result.times_cited;
      if (typeof result.doi !== "string" || result.doi.toLowerCase() !== doi || !Number.isSafeInteger(count) || count < 0) return;
      const label = count + (count === 1 ? " citation" : " citations");
      for (const link of links) {
        if (link.dataset.doi.toLowerCase() !== doi) continue;
        link.querySelector(".value").textContent = String(count);
        link.querySelector(".badge-hint span").textContent = label;
        link.setAttribute("aria-label", "Dimensions, " + label);
      }
    } catch {
      // A missing count is distinct from a measured zero.
    } finally {
      clearTimeout(timeout);
    }
  }

  // One shared queue, at most one request per second across the page.
  async function drain() {
    if (active) return;
    active = true;
    while (pending.size) {
      const link = pending.values().next().value;
      pending.delete(link);
      const doi = link.dataset.doi.toLowerCase();
      if (requested.has(doi)) continue;
      requested.add(doi);
      await Promise.all([update(doi), new Promise((resolve) => setTimeout(resolve, 1100))]);
    }
    active = false;
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) pending.add(entry.target);
          else pending.delete(entry.target);
        }
        drain();
      },
      { rootMargin: "200px 0px" }
    );
    links.forEach((link) => observer.observe(link));
  } else {
    links.forEach((link) => pending.add(link));
    drain();
  }
})();
