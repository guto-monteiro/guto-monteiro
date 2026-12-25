# Gabriel Monteiro

[Personal academic website](https://guto-monteiro.com/) about microbial ecology and soil biogeochemistry in the Amazon. Built with Jekyll and adapted from [al-folio](https://github.com/alshedivat/al-folio).

## Edit the site

| Content | Source |
| --- | --- |
| Biography, navigation and site settings | `_pages/about.md`, `_includes/header.liquid`, `_config.yml` |
| Papers and thesis | `_bibliography/papers.bib`, `assets/pdf/`, `assets/img/publication_preview/` |
| Public CV | `assets/json/resume.json` |
| Research projects | `_projects/` |
| News and blog | `_news/`, `_posts/` |
| Site search | `_scripts/search-data.liquid` |

Keep the full private CV and referees' details outside this public repository. The public CV page supports printing and saving as a PDF. When adding a paper, check its DOI, journal and publication date in both the bibliography and the CV. Preserve established post URLs when updating content.

For a new gallery, use the markup in the June 2024 NIOO post. Include meaningful descriptions for photos. Use a YAML array for multiword tags so Jekyll makes one archive for the whole phrase.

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
