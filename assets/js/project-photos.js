// Keep full-size image links usable when scripting or native dialogs are unavailable.
(() => {
  const box = document.getElementById("lightbox");
  if (!box || typeof box.showModal !== "function") return;
  const image = box.querySelector("img");
  const caption = document.getElementById("big-caption");

  for (const link of document.querySelectorAll(".detail figure a.photo")) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      image.src = link.href;
      image.alt = link.querySelector("img").alt;
      const source = link.closest("figure").querySelector("figcaption");
      caption.replaceChildren(...Array.from(source.childNodes, (node) => node.cloneNode(true)));
      box.showModal();
    });
  }
  box.querySelector("button").addEventListener("click", () => box.close());
  box.addEventListener("click", (event) => {
    if (event.target === box || event.target === image) box.close();
  });
})();
