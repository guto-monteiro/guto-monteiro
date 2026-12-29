# Gabriel Monteiro

[Personal academic website](https://guto-monteiro.com/) about molecular biogeochemistry & ecology in the Amazon. Built with Jekyll and adapted from [al-folio](https://github.com/alshedivat/al-folio).

## Edit the site

| Content | Source |
| --- | --- |
| Biography, navigation and site settings | `_pages/about.md`, `_includes/header.liquid`, `_config.yml` |
| Spotlight and current research | `_layouts/about.liquid`, `_papers/pgpg-finder.html`, `_projects/` |
| Articles, thesis and book chapters | `_papers/`, `assets/bib/`, `assets/pdf/`, `assets/img/publication_preview/` |
| Public CV | `_data/career.yml`, `assets/json/resume.json`, `assets/pdf/Gabriel-Monteiro-*.pdf` |
| Research projects | `_projects/` |
| Research notes, field notes, academic life and news | `_notes/`, `_news/`, `_posts/`, `_data/blog_previews.json` |
| Page links and social cards | `_data/post_projects.yml`, `_data/share.yml`, `assets/share/` |
| Light and dark themes | `assets/css/research.css`, `assets/js/theme.js` |
| Site search | `_scripts/search-data.liquid` |

Keep the full private CV and referees' details outside this public repository. The public CV page supports printing and saving as a PDF. When adding a paper, check its DOI, journal and publication date in both the bibliography and the CV. Preserve established post URLs when updating content.

Each record in `_papers/` supplies the web CV, publications index, search and individual page. The author index in `me` starts at zero. Keep the published byline, preserve citation keys, and update the static files in `assets/bib/` and `_bibliography/papers.bib` alongside the record. Use a year and month in `released` when a journal supplies only a month. The homepage selects records marked `selected: true`.

The locally hosted Oswald variable font sets page and section headings. Roboto sets body copy and the paper lists. Font licenses are under `assets/fonts/`. Light mode uses warm paper and dark mode follows the system on first visit. Use the header button to switch and Shift-click to restore the system setting. The circular genome map uses a simplified favicon (`icon`) and a detailed navigation image (`header_icon`). Both filenames in `_config.yml` resolve under `assets/img/`.

Link previews are 1200 × 630 JPEGs. The custom homepage artwork in `assets/share/profile.jpg` is maintained separately. Update it when changing the tagline in `_data/career.yml`. The card renderer skips this image. After changing the header icon or a title, build the site locally, install the optional renderer with `npm install --no-save --package-lock=false sharp@0.35.6` and run `node bin/render_share_cards.cjs`. Review the changed files in `assets/share/` and commit them with the source change. The next build gives each updated image a new URL based on its contents. Pages without a card in `_data/share.yml` use the profile card.

For a new note, set `section` to Research notes, Field notes or Academic life. Use a unique `position` for publication links and `index_order` for the blog. Set `published: false` to hold a draft. The blog lists all current entries, while the older archive URLs continue to work.

For a new gallery, use the markup in the June 2024 NIOO post. Include meaningful descriptions for photos. Use a YAML array for multiword tags so Jekyll makes one archive for the whole phrase.

For a publication thumbnail, use the actual figure or graphical abstract. Add a `figure` block to its file in `_papers/` with the original path, pixel dimensions, figure label, author credit, alt text and any applicable license and URL. See `_papers/phosphorus-amazonian-soils.html`. Use the source DOI for attribution. Omit the block if the source or reuse terms are unclear. Listings use smaller WebP copies and the paper links to the full-size figure. Dataset URLs stay in the source records and are omitted from the public action buttons.

## Citation metrics

The homepage, publications list and paper pages share a citation row. Named badges link to the relevant records. Scholar shows the last observed count and its date on hover or keyboard focus. Without a verified count, the arrow links to the record or a title search. The local script `assets/js/dimensions.js` requests [Dimensions metrics](https://platform.digital-science.com/api-reference/dimensions-metrics) by DOI as papers approach the viewport. It queues at most one request per second per page, links to Dimensions for attribution and keeps the link when no count is available. See the [terms for personal, non-commercial display of the author’s work](https://www.dimensions.ai/policies-terms-metrics/).

The **Build and publish** workflow runs every Sunday at 08:17 in Europe/Berlin. It also runs on pushes and can be launched manually from Actions. Production builds on `main` read the published snapshot from `gh-pages`, then request the public Google Scholar author profile once. No external account or API key is required. Local builds and pull requests skip the lookups.

On Sunday and manual runs, `bin/refresh_dimensions.py` reads each listed DOI’s [Dimensions citation chart](https://help.dimensions.ai/en/articles/9785537) with a pause between requests. The output groups citations by the citing paper’s publication year. Future-dated citations count toward the total and appear below the bars. The workflow retains the last complete snapshot if any DOI fails validation or the annual counts disagree with its total. See the warning and snapshot date in the Actions summary.

The first run uses `_data/dimensions.json`. Later production builds recover the published file from `gh-pages` at `assets/json/dimensions.json` before building. The dashboard and offline badge fallback use this snapshot. The live badges can update between weekly runs. For new works, add the verified access classification, short title and coauthor affiliation countries to `_data/publication_context.json`, keyed by lowercase DOI. Unknown classifications and unverified affiliations are excluded from those summaries.

Set the author profile in `_data/socials.yml`. A verified `google_scholar_id` on a paper takes priority over title matching. Other papers match only a unique normalized title on the first profile page (up to 100 records). Missing counts retain their previous dates and values. The June 2026 records in `_data/scholar_archive.yml` seed the archive. Keep source references and dates with any manually verified updates.

Check the Actions run summary for the number of counts read and retained. The published data is in `/assets/json/google-scholar.json`. A failed Scholar request preserves the saved counts. A missing or unreadable previous snapshot stops deployment to protect the live copy. Scheduled runs skip publication only if both citation snapshots are unchanged. If GitHub disables the schedule after 60 days of repository inactivity, re-enable the workflow from Actions.

## Typography

Body text uses Roboto at weight 300. Page and section headings use Oswald. The locally hosted WOFF2 comes from [Google Fonts](https://github.com/google/fonts/tree/main/ofl/roboto), version 3.015, with normal width and variable weights. The license is in `assets/fonts/Roboto-OFL.txt`. The theme rules live in `_sass/_typography.scss`. In blog paragraphs, escape a literal vertical bar or use punctuation so Markdown does not interpret it as a table.

## Preview

Run `docker compose up --build` and open [the local preview](http://127.0.0.1:8080/). The container reads the checkout and writes the generated site to a temporary directory. Restart it after editing the configuration.

For a native build, use the Ruby version in `.ruby-version`, Bundler from `Gemfile.lock`, ImageMagick, Node 24, Python 3.9+ and Chrome. On Linux the browser tests use the `google-chrome` executable.

```sh
bundle install
npm ci --ignore-scripts
JEKYLL_ENV=production bundle exec jekyll build
python3 tests/check_site.py _site
node --check _site/assets/js/search-data.js
python3 -m http.server 4000 --bind 127.0.0.1 --directory _site
```

With the server running, run `node tests/site.mjs` in a second terminal. The test blocks third-party requests to exercise the core site with and without simulated citation responses. To update dependencies, refresh the matching lockfile and test the complete output before merging. Do not edit the generated branch by hand.

## Publishing

[Build and publish](https://github.com/guto-monteiro/guto-monteiro/actions/workflows/deploy.yml) checks the source, renders Jekyll, validates internal references and crawler files, then exercises the output in Chrome. Only a successful build from `main` can pass an artifact to the separate publisher. The public domain is recorded in `CNAME`. If a release needs to be reversed, revert the source change on `main` and let the same checks run again. Keep personal contact data out of any revert.

[CodeQL](https://github.com/guto-monteiro/guto-monteiro/actions/workflows/security.yml) runs on pushes and pull requests. Dependabot checks for version updates weekly. The theme uses a local copy of [Bootstrap 5.3.9 CSS](https://github.com/twbs/bootstrap/releases/tag/v5.3.9). Check its upstream integrity value when updating. The navigation, search, theme controls and galleries use native browser APIs.
