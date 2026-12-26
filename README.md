# Gabriel Monteiro

[Personal academic website](https://guto-monteiro.com/) about biogeochemistry and complex environmental integration in the Amazon. Built with Jekyll and adapted from [al-folio](https://github.com/alshedivat/al-folio).

## Edit the site

| Content | Source |
| --- | --- |
| Biography, navigation and site settings | `_pages/about.md`, `_includes/header.liquid`, `_config.yml` |
| Spotlight and current research | `_layouts/about.liquid`, `_papers/pgpg-finder.html`, `_projects/` |
| Articles, thesis and book chapters | `_papers/`, `assets/bib/`, `assets/pdf/`, `assets/figures/` |
| Public CV | `_data/career.yml`, `assets/json/resume.json`, `assets/pdf/Gabriel-Monteiro-*.pdf` |
| Research projects | `_projects/` |
| Field notes, news and dated posts | `_notes/`, `_news/`, `_posts/` |
| Page links and social cards | `_data/post_projects.yml`, `_data/share.yml`, `assets/share/` |
| Light and dark themes | `assets/css/research.css`, `assets/js/theme.js` |
| Site search | `_scripts/search-data.liquid` |

Keep the full private CV and referees' details outside this public repository. The public CV page supports printing and saving as a PDF. When adding a paper, check its DOI, journal and publication date in both the bibliography and the CV. Preserve established post URLs when updating content.

Each record in `_papers/` supplies the web CV, publications index, search and individual page. The author index in `me` starts at zero. Keep the published byline, preserve citation keys, and update the static files in `assets/bib/` and `_bibliography/papers.bib` alongside the record. Use a year and month in `released` when a journal supplies only a month. The homepage selects records marked `selected: true`.

Light mode uses warm paper and dark mode follows the system on first visit. Use the header button to switch and Shift-click to restore the system setting. The favicon and header share the file specified by `icon` in `_config.yml`.

For a new gallery, use the markup in the June 2024 NIOO post. Include meaningful descriptions for photos. Use a YAML array for multiword tags so Jekyll makes one archive for the whole phrase.

## Citation metrics

The homepage, publications list and paper pages share a citation row. The official Dimensions badge uses the paper DOI and falls back to a details link. The site's content security policy allows the badge script only on these pages.

For Google Scholar, set the author profile in `_data/socials.yml`. Add a verified `google_scholar_id` to a paper when its title differs from the profile. Production builds on the main branch read the public author page once, match unique titles or curated IDs and publish dated counts to `/assets/json/google-scholar.json`. If a refresh fails, the build reuses the most recent dated counts from the previous release or _data/scholar_archive.yml. That file preserves citation counts recovered from the June 2026 deployment. Keep its source reference, paper IDs and dates with any manually verified updates. Papers without a count link to their Scholar record or a title search. Local builds and pull requests skip the remote lookups.

## Typography

The site uses the original Roboto typeface at weight 300 for body text and headings. The locally hosted WOFF2 comes from [Google Fonts](https://github.com/google/fonts/tree/main/ofl/roboto), version 3.015, with normal width and variable weights. The license is in `assets/fonts/Roboto-OFL.txt`. The theme rules live in `_sass/_typography.scss`. In blog paragraphs, escape a literal vertical bar or use punctuation so Markdown does not interpret it as a table.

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

With the server running, run `node tests/site.mjs` in a second terminal. The test blocks third-party requests to exercise the core site without external badges. To update dependencies, refresh the matching lockfile and test the complete output before merging. Do not edit the generated branch by hand.

## Publishing

[Build and publish](https://github.com/guto-monteiro/guto-monteiro/actions/workflows/deploy.yml) checks the source, renders Jekyll, validates internal references and crawler files, then exercises the output in Chrome. Only a successful build from `main` can pass an artifact to the separate publisher. The public domain is recorded in `CNAME`. If a release needs to be reversed, revert the source change on `main` and let the same checks run again. Keep personal contact data out of any revert.

[CodeQL](https://github.com/guto-monteiro/guto-monteiro/actions/workflows/security.yml) runs on pushes and pull requests. Dependabot checks for version updates weekly. The theme uses a local copy of [Bootstrap 5.3.9 CSS](https://github.com/twbs/bootstrap/releases/tag/v5.3.9). Check its upstream integrity value when updating. The navigation, search, theme controls and galleries use native browser APIs.
