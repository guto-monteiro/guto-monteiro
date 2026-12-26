(() => {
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
