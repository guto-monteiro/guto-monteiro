---
layout: page
title: projects
permalink: /projects/
description: My research on soil recovery and carbon cycling in Amazonian agroforestry systems.
nav: true
nav_order: 3
---

<div class="projects">
  <div class="row row-cols-1 row-cols-md-2">
    {% assign sorted_projects = site.projects | sort: "importance" %}
    {% for project in sorted_projects %}
      {% include projects.liquid %}
    {% endfor %}
  </div>
</div>
