// The chart filters by citation year. The list always groups works by publication year.
(() => {
  const el = (s) => document.querySelector(s),
    all = (s) => Array.from(document.querySelectorAll(s));
  const q = el("#bibsearch"),
    kind = el("#kind"),
    year = el("#year"),
    scope = el("#scope"),
    reset = el("#reset"),
    download = el("#allbib");
  if (!q || !el(".dashboard")) return;
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  const list = all("#publication-list .pubrow").map((row) => {
    // Dates in the badges and chart labels are separate from year of publication.
    const content = row.cloneNode(true);
    content.querySelectorAll(".citation-metrics, .received, .pubtag").forEach((node) => node.remove());
    return { row, text: norm(content.textContent + " " + row.dataset.find), annual: JSON.parse(row.dataset.annual) };
  });
  const buttons = all(".dashboard [data-filter]"),
    regions = all(".geo [data-region]");
  const bibURL = download.getAttribute("href");
  const citations = (n) => n + (n === 1 ? " citation" : " citations");
  let temporary;
  function updateDownload(filtered, visible) {
    if (temporary) {
      URL.revokeObjectURL(temporary);
      temporary = null;
    }
    download.hidden = !visible.length;
    if (!filtered || !visible.length) {
      download.href = bibURL;
      download.download = "";
      download.textContent = "Download all BibTeX";
      return;
    }
    const text = visible.map((row) => row.querySelector(".refpanel pre").textContent.trim()).join("\n\n");
    temporary = URL.createObjectURL(new Blob([text + "\n"], { type: "application/x-bibtex;charset=utf-8" }));
    download.href = temporary;
    download.download = "Monteiro-publications.bib";
    download.textContent = "Download filtered BibTeX";
  }
  function highlight(code) {
    const active = code || scope.value.split(":")[1];
    regions.forEach((element) => element.classList.toggle("hilite", element.dataset.region === active));
  }
  function apply() {
    const terms = norm(q.value.trim()).split(/\s+/);
    const s = scope.value,
      cited = year.value.startsWith("cited:") ? year.value.slice(6) : "";
    const visible = [];
    let total = 0;
    for (const { row, text, annual } of list) {
      const d = row.dataset;
      const matches =
        s === "all" ||
        (s === "oa" && d.oa === "1") ||
        (s === "first" && d.first === "1") ||
        (s.startsWith("country:") && d.country.split(" ").includes(s.slice(8)));
      const n = annual[cited] || 0;
      const inYear = cited ? n > 0 : !year.value || year.value === d.year;
      row.parentElement.hidden = !matches || !inYear || !!(kind.value && kind.value !== d.kind) || !terms.every((t) => text.includes(t));
      const badge = row.querySelector(".received");
      badge.hidden = !n;
      badge.textContent = n ? citations(n) + " in " + cited : "";
      if (!row.parentElement.hidden) {
        visible.push(row);
        total += n;
      }
    }
    for (const section of all("#publication-list .yeargroup")) {
      section.hidden = !section.querySelector("li:not([hidden])");
      section.querySelector(".year-prefix").hidden = !cited;
    }
    const n = visible.length;
    reset.hidden = !(s !== "all" || kind.value || year.value || q.value);
    const quantity = n === 1 ? "1 work" : n + " works";
    el("#count").textContent = n ? (cited ? citations(total) + " in " + cited + " across " + quantity : quantity) : "No matching works";
    updateDownload(!reset.hidden, visible);
    for (const button of buttons) {
      const f = button.dataset.filter;
      button.setAttribute("aria-pressed", f === "all" ? reset.hidden : f.startsWith("cited:") ? year.value === f : s === f);
    }
    highlight();
  }
  function select(filter) {
    q.value = kind.value = year.value = "";
    scope.value = "all";
    if (filter.startsWith("cited:")) year.value = filter;
    else scope.value = filter;
    apply();
    el("#catalog").scrollIntoView();
    q.focus({ preventScroll: true });
  }
  for (const button of buttons) {
    button.onclick = () => select(button.dataset.filter);
    if (button.dataset.location) {
      button.onmouseenter = button.onfocus = () => highlight(button.dataset.location);
      button.onmouseleave = button.onblur = () => highlight();
    }
  }
  for (const region of regions) {
    region.onclick = () => select("country:" + region.dataset.region);
    region.onmouseenter = () => highlight(region.dataset.region);
    region.onmouseleave = () => highlight();
  }
  el(".dir-filters").onsubmit = (e) => e.preventDefault();
  q.oninput = kind.onchange = year.onchange = scope.onchange = apply;
  reset.onclick = () => select("all");
  apply();
})();
