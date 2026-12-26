(() => {
  const el = (s) => document.querySelector(s),
    all = (s) => Array.from(document.querySelectorAll(s));
  function filters() {
    const q = el("#bibsearch"),
      kind = el("#kind"),
      year = el("#year"),
      reset = el("#reset");
    if (!q) return;
    const norm = (s) =>
      s
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const list = all("#publication-list .pubrow").map((row) => {
      // Citation dates and asynchronous widget text are not publication metadata.
      const content = row.cloneNode(true);
      content.querySelector(".citation-metrics")?.remove();
      return [row, norm(content.textContent + " " + row.dataset.find)];
    });
    function apply() {
      let count = 0,
        terms = norm(q.value.trim()).split(/\s+/);
      for (const [row, text] of list) {
        row.parentElement.hidden = !!(
          (kind.value && row.dataset.kind !== kind.value) ||
          (year.value && row.dataset.year !== year.value) ||
          !terms.every((t) => text.includes(t))
        );
        if (!row.parentElement.hidden) count++;
      }
      all(".yeargroup").forEach((section) => (section.hidden = !section.querySelector("li:not([hidden])")));
      el("#count").textContent = count === 0 ? "No matching works" : count + (count === 1 ? " work" : " works");
      reset.hidden = !(kind.value || year.value || q.value);
    }
    el(".dir-filters").onsubmit = (e) => e.preventDefault();
    q.oninput = kind.onchange = year.onchange = apply;
    reset.onclick = () => {
      kind.value = year.value = q.value = "";
      apply();
      q.focus();
    };
    apply();
  }

  filters();
  document.addEventListener("click", async (e) => {
    const a = e.target.closest("button");
    if (!a) return;
    if (a.classList.contains("reveal")) {
      let panel = document.getElementById(a.getAttribute("aria-controls"));
      panel.hidden = !panel.hidden;
      a.setAttribute("aria-expanded", String(!panel.hidden));
    } else if (a.classList.contains("clip")) {
      const pre = a.closest(".refpanel").querySelector("pre");
      try {
        await navigator.clipboard.writeText(pre.textContent);
        a.textContent = "Copied";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(pre);
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        a.textContent = document.execCommand("copy") ? "Copied" : "Selected for copying";
      }
      setTimeout(() => (a.textContent = "Copy BibTeX"), 2500);
    }
  });
})();
