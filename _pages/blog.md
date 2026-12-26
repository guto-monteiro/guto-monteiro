---
layout: default
permalink: /blog/
title: blog
description: Field notes, conference stories and the questions behind my research.
nav: true
nav_order: 1
pagination:
  enabled: true
  collection: posts
  permalink: /page/:num/
  per_page: 5
  sort_field: date
  sort_reverse: true
  trail:
    before: 1 # The number of links before the current page
    after: 3 # The number of links after the current page
# Preserve the lead photos and illustrations for older posts without editing their original metadata.
archive_covers:
  blog-post-1: /assets/img/publication_preview/monteiro-et-al-2022-480.webp
  blog-post-2: /assets/img/publication_preview/pellegrinetti-et-al-2024-480.webp
  bolg-post-4: /assets/img/Image17-800.webp
  blog-post-6: /assets/img/Image10-800.webp
  blog-post-7: /assets/img/Image5-800.webp
---

<div class="blog-index">
  {% include field-notes.liquid %}
</div>
