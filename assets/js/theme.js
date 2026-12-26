(() => {
  const root = document.documentElement;
  const preference = window.matchMedia("(prefers-color-scheme: dark)");
  const modes = ["system", "light", "dark"];
  let mode = "system";
  try {
    const saved = localStorage.getItem("theme");
    if (modes.includes(saved)) mode = saved;
  } catch {
    // The theme switch still works without persistent storage.
  }
  function apply() {
    const dark = mode === "dark" || (mode === "system" && preference.matches);
    const theme = dark ? "dark" : "light";
    root.dataset.theme = theme;
    root.dataset.bsTheme = theme;
    root.dataset.themeSetting = mode;
    const darkCode = document.getElementById("highlight_theme_dark");
    if (darkCode) {
      darkCode.media = dark ? "all" : "none";
      document.getElementById("highlight_theme_light").media = dark ? "none" : "all";
    }
    const button = document.getElementById("light-toggle");
    if (button) {
      const description = "Switch to " + (dark ? "light" : "dark") + " mode";
      button.setAttribute("aria-label", description);
      button.title = description + ". Shift-click to use system theme";
    }
  }
  apply();
  preference.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    apply();
    document.getElementById("light-toggle")?.addEventListener("click", (event) => {
      mode = event.shiftKey ? "system" : root.dataset.theme === "dark" ? "light" : "dark";
      apply();
      try {
        localStorage.setItem("theme", mode);
      } catch {
        // Storage is optional.
      }
    });
  });
  document.addEventListener(
    "error",
    (event) => {
      if (event.target instanceof HTMLImageElement) {
        event.target.closest("picture")?.querySelector("source.responsive-img-srcset")?.remove();
      }
    },
    true
  );
})();
