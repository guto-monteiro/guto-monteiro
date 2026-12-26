(() => {
  const tabs = document.querySelector(".blog-tabs");
  if (!tabs) return;
  const buttons = [...tabs.querySelectorAll("button[data-category]")];
  const entries = [...document.querySelectorAll(".blog-entry[data-section]")];
  const matches = (entry, section) => section === "All" || entry.dataset.section === section;
  const show = (section) => {
    let count = 0;
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.category === section));
    for (const entry of entries) {
      entry.hidden = !matches(entry, section);
      entry.classList.toggle("lead-entry", !entry.hidden && count === 0);
      if (!entry.hidden) count++;
    }
    document.getElementById("blog-count").textContent = count + (count === 1 ? " entry" : " entries");
  };
  for (const button of buttons) {
    const section = button.dataset.category;
    button.querySelector("small").textContent = String(entries.filter((entry) => matches(entry, section)).length);
    button.addEventListener("click", () => show(section));
  }
  show("All");
  tabs.hidden = false;
})();
