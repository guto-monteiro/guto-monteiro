// Rebuild the static link previews from a local Jekyll build with Node and sharp.
const { readFileSync, writeFileSync, existsSync } = require("node:fs");
const { resolve } = require("node:path");
const sharp = require("sharp");

const read = (file) => readFileSync(file, "utf8");
const icon = read("_config.yml").match(/^header_icon:\s*([\w.-]+)/m)[1];
const labels = { blog: "Journal", projects: "Research", publications: "Publications", cv: "Profile" };
const headings = {
  "/blog/": "From the field and the laboratory",
  "/projects/": "Research projects in the Amazon",
  "/publications/": "Publications and research outputs",
  "/cv/": "Curriculum vitae",
};

// Work at twice the output resolution. The site's own SVG and typefaces stay sharp at thumbnail size.
const paper = "#f8f3e7";
const ink = "#093e3a";
const fonts = { Oswald: "oswald-latin.woff2", Roboto: "roboto-v3.015.woff2" };
function text(content, family, size, color, width, align = "left") {
  return sharp({
    text: {
      text: `<span foreground="${color}">${content}</span>`,
      font: family + " " + size,
      fontfile: resolve("assets/fonts", fonts[family]),
      dpi: 144, width: width * 2, align, wrap: "word", rgba: true,
      spacing: family === "Oswald" ? -Math.round(size * 0.28) : 0,
    },
  }).png().toBuffer({ resolveWithObject: true });
}

function backdrop(profile) {
  const size = profile ? 300 : 334;
  const cx = profile ? 600 : 980;
  const cy = profile ? 188 : 315;
  const color = profile ? paper : "#e8eee1";
  const rings = Array.from({ length: 19 }, (_, i) =>
    `<circle cx="${cx}" cy="${cy}" r="${size / 2 + 17 + i * 19}" fill="none" stroke="#07534d" stroke-opacity="${0.17 - i * 0.008}"/>`
  ).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="1260" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="${color}"/>
    ${rings}
    ${profile ? '<defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#f8f3e7" stop-opacity="0"/><stop offset="1" stop-color="#f8f3e7"/></linearGradient></defs><rect y="177" width="1200" height="210" fill="url(#fade)"/><rect y="386" width="1200" height="244" fill="#f8f3e7"/>' : '<rect width="760" height="630" fill="#f8f3e7"/>'}
    </svg>`;
  return { svg, size, cx, cy };
}

async function card(route, title) {
  const profile = route === "/";
  const { svg, size, cx, cy } = backdrop(profile);
  const map = await sharp("assets/img/" + icon, { density: 600 }).resize(size * 2).png().toBuffer();
  const layers = [{ input: map, left: cx * 2 - size, top: cy * 2 - size }];
  function place({ data, info }, x, y, centered = false) {
    layers.push({ input: data, left: Math.round(x * 2 - (centered ? info.width / 2 : 0)), top: Math.round(y * 2 - info.height / 2) });
  }
  if (profile) {
    // All essential content fits inside the center 630px square.
    place(await text(title, "Oswald", 78, ink, 580), 600, 397, true);
    place(await text("Biogeochemistry and complex\nenvironmental integration", "Roboto", 35, "#354c42", 580, "center"), 600, 514, true);
  } else {
    const section = labels[route.split("/")[1]];
    const author = await text("Gabriel G. Monteiro", "Roboto", 32, ink, 375);
    place(author, 66, 81);
    place(await text("·  " + section, "Roboto", 32, "#96385b", 290), 86 + author.info.width / 2, 81);
    place(await text("guto-monteiro.com", "Roboto", 29, "#635e53", 390), 66, 548);
    for (let pt = 78; ; pt -= 2) {
      if (pt < 32) throw new Error("Title does not fit: " + route);
      const heading = await text(title, "Oswald", pt, ink, 650);
      if (heading.info.width <= 1300 && heading.info.height <= 706) {
        place(heading, 66, 315);
        break;
      }
    }
  }
  const image = await sharp(Buffer.from(svg)).composite(layers).png().toBuffer();
  return sharp(image).resize(1200, 630).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer();
}

async function render() {
  if (!existsSync("_site/index.html")) throw new Error("Run the Jekyll build before rendering previews.");
  for (const [, route, path] of read("_data/share.yml").matchAll(/^(\/[\w/-]*): +\/(assets\/share\/[\w-]+\.jpg)$/gm)) {
    const file = "_site" + route + "index.html";
    if (!existsSync(file)) continue; // Ignore drafts and removed pages.
    const title = headings[route] || read(file).match(/<meta property="og:title" content="([^"]+)"/)?.[1];
    if (!title) throw new Error("Missing title for " + route);
    writeFileSync(path, await card(route, title));
    console.log(path);
  }
}
render().catch((error) => { console.error(error); process.exitCode = 1; });
