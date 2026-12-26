(() => {
  const toggle = document.querySelector(".navbar-toggler");
  const menu = document.getElementById("navbarNav");
  function expand(open) {
    menu.classList.toggle("show", open);
    toggle.classList.toggle("collapsed", !open);
    toggle.setAttribute("aria-expanded", String(open));
  }
  toggle.addEventListener("click", (event) => {
    const opening = !menu.classList.contains("show");
    expand(opening);
    if (opening && event.detail === 0) menu.querySelector("a")?.focus({ preventScroll: true });
  });
  const nav = document.getElementById("navbar");
  function dismiss(event) {
    if (menu.classList.contains("show") && !nav.contains(event.target)) expand(false);
  }
  document.addEventListener("focusin", dismiss);
  document.addEventListener("click", dismiss);
  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) expand(false);
  });
  matchMedia("(min-width: 768px)").addEventListener("change", () => expand(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.classList.contains("show")) {
      expand(false);
      toggle.focus();
    }
  });

  // The home page also contains the Research destination.
  const research = document.getElementById("research");
  const researchLink = menu.querySelector('a[href$="#research"]');
  if (research && researchLink && research.closest(".research-home")) {
    const last = document.querySelector(".research-home .spotlight") || research;
    const brand = nav.querySelector(".navbar-brand");
    function highlightResearch() {
      const marker = brand.getBoundingClientRect().bottom + 28;
      const active = research.getBoundingClientRect().top <= marker && last.getBoundingClientRect().bottom > marker;
      if (active === researchLink.hasAttribute("aria-current")) return;
      if (active) {
        brand.removeAttribute("aria-current");
        researchLink.setAttribute("aria-current", "location");
      } else {
        researchLink.removeAttribute("aria-current");
        brand.setAttribute("aria-current", "page");
      }
    }
    window.addEventListener("scroll", highlightResearch, { passive: true });
    window.addEventListener("resize", highlightResearch);
    window.addEventListener("load", highlightResearch);
    highlightResearch();
  }

  const dialog = document.getElementById("site-search");
  if (dialog) {
    const field = document.getElementById("site-query");
    const results = document.getElementById("search-results");
    const status = document.getElementById("search-status");
    const items = window.siteSearchItems || [];
    const normalize = (s) =>
      s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    const trigger = document.getElementById("search-toggle");
    const keys = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ K" : "Ctrl K";
    trigger.title = "Search site (" + keys + ")";

    function update() {
      const term = normalize(field.value.trim());
      const matches = items.filter((item) => normalize([item.title, item.keywords].join(" ")).includes(term));
      results.replaceChildren();
      status.textContent = matches.length === 1 ? "1 result" : matches.length + " results";
      for (const match of matches) {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.href = match.url;
        link.textContent = match.title;
        const section = document.createElement("small");
        section.textContent = match.section;
        link.append(section);
        li.append(link);
        results.append(li);
      }
      if (!matches.length) {
        const note = document.createElement("li");
        note.textContent = items.length ? "No matching pages. Try a different term." : "Search is unavailable. Use the navigation links.";
        results.append(note);
      }
      results.scrollTop = 0;
    }
    function open() {
      expand(false);
      field.value = "";
      update();
      dialog.showModal();
      field.focus();
    }
    trigger.addEventListener("click", open);
    document.getElementById("close-search").addEventListener("click", () => dialog.close());
    field.addEventListener("input", update);
    dialog.addEventListener("click", (event) => {
      if (event.target.closest("a")) dialog.close();
    });
    document.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialog.open) dialog.close();
        else open();
      }
    });
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        dialog.close();
        return;
      }
      if (event.key === "Enter" && event.target === field) {
        event.preventDefault();
        results.querySelector("a")?.click();
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      const links = Array.from(results.querySelectorAll("a"));
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const next = links.indexOf(document.activeElement) + direction;
      (links[next] || field).focus();
    });
  }

  for (const gallery of document.querySelectorAll(".photo-gallery")) {
    const photos = Array.from(gallery.querySelectorAll("figure"));
    if (!photos.length) continue;
    gallery.setAttribute("role", "region");
    gallery.setAttribute("aria-label", "Photo gallery");
    gallery.tabIndex = 0;
    const frame = document.createElement("div");
    frame.className = "gallery-frame";
    gallery.before(frame);
    const controls = document.createElement("div");
    controls.className = "photo-controls";
    const count = document.createElement("output");
    count.className = "visually-hidden";
    const position = () => Math.round(gallery.scrollLeft / gallery.clientWidth);
    function show(index) {
      gallery.scrollTo({ left: index * gallery.clientWidth });
    }
    function move(step) {
      show((position() + step + photos.length) % photos.length);
    }
    function button(label, className, action) {
      const node = document.createElement("button");
      node.type = "button";
      node.className = className;
      node.setAttribute("aria-label", label);
      node.addEventListener("click", action);
      return node;
    }
    const dots = document.createElement("div");
    dots.className = "photo-dots";
    photos.forEach((photo, i) => dots.append(button("Show photo " + (i + 1), "photo-dot", () => show(i))));
    controls.append(
      button("Previous photo", "photo-prev", () => move(-1)),
      count,
      dots,
      button("Next photo", "photo-next", () => move(1))
    );
    frame.append(gallery, controls);
    function announce() {
      const active = position();
      count.textContent = active + 1 + " / " + photos.length;
      Array.from(dots.children).forEach((dot, i) => dot.setAttribute("aria-current", String(i === active)));
    }
    gallery.addEventListener("scroll", announce, { passive: true });
    gallery.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
      }
    });
    announce();
  }

  const printCV = document.getElementById("print-cv");
  if (printCV) {
    printCV.hidden = false;
    printCV.addEventListener("click", () => window.print());
  }
  const toc = document.getElementById("toc-sidebar");
  if (toc) {
    for (const heading of document.querySelectorAll(".cv h2[id]")) {
      const link = document.createElement("a");
      link.className = "nav-link";
      link.textContent = heading.textContent;
      link.href = "#" + heading.id;
      toc.append(link);
    }
  }
  for (const button of document.querySelectorAll(".links [role=button]:not([href])")) {
    const type = ["abstract", "award", "bibtex"].find((name) => button.classList.contains(name));
    if (!type) continue;
    const panel = button.parentElement.parentElement.querySelector("." + type + ".hidden");
    if (!panel) continue;
    button.tabIndex = 0;
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => button.setAttribute("aria-expanded", String(panel.classList.toggle("open"))));
    button.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        button.click();
      }
    });
  }
  if (window.mediumZoom) window.mediumZoom("[data-zoomable]");
  const progress = document.getElementById("progress");
  const top = document.getElementById("back-to-top");
  function scrollProgress() {
    if (top) top.hidden = window.scrollY < 480;
    if (progress) {
      progress.max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      progress.value = Math.max(0, window.scrollY);
    }
  }
  if (progress)
    new ResizeObserver(() => {
      progress.style.top = document.getElementById("navbar").offsetHeight + "px";
      scrollProgress();
    }).observe(document.getElementById("navbar"));
  window.addEventListener("scroll", scrollProgress, { passive: true });
  window.addEventListener("resize", scrollProgress);
  window.addEventListener("load", scrollProgress);
  scrollProgress();
})();
