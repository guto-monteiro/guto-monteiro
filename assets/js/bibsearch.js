(() => {
  const input = document.getElementById("bibsearch");
  const list = document.getElementById("publication-list");
  if (!input || !list) return;

  // Include collapsed authors and DOI links, and match accented names without their diacritics.
  const normalize = (value) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  const groups = Array.from(list.querySelectorAll("ol.bibliography"), (group) => {
    const heading = group.previousElementSibling;
    const items = Array.from(group.children, (item) => {
      const doi = item.querySelector('a[href^="https://doi.org/"]');
      const text = normalize([item.textContent, doi ? doi.href : "", heading ? heading.textContent : ""].join(" "));
      return { item, text };
    });
    return { group, heading, items };
  });

  function filter() {
    const term = normalize(input.value);
    let count = 0;
    for (const { group, heading, items } of groups) {
      let visible = false;
      for (const { item, text } of items) {
        item.hidden = !text.includes(term);
        if (!item.hidden) {
          visible = true;
          count++;
        }
      }
      group.hidden = !visible;
      if (heading && heading.matches("h2.bibliography")) heading.hidden = !visible;
    }
    const status = document.getElementById("bibsearch-status");
    status.textContent = term ? (count ? count + (count === 1 ? " publication" : " publications") : "No matching publications.") : "";
  }

  function applyFragment() {
    const fragment = window.location.hash.slice(1);
    let value;
    try {
      value = decodeURIComponent(fragment);
    } catch {
      value = fragment;
    }
    // Preserve normal links to individual publications and page controls.
    input.value = document.getElementById(value) ? "" : value;
    filter();
  }

  input.addEventListener("input", filter);
  window.addEventListener("hashchange", applyFragment);
  document.getElementById("bibsearch-controls").hidden = false;
  applyFragment();
})();
