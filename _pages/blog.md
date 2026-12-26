---
layout: default
permalink: /blog/
title: Journal
description: Questions from the lab, fieldwork in the Amazon and life between Brazil and Germany.
nav: true
nav_order: 3
nav_label: Journal
nav_keywords: "blog research notes field notes academic life"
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
---

<div class="blog-index">
  {% include field-notes.liquid %}
</div>
