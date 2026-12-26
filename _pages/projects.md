---
layout: default
title: projects
permalink: /projects/
description: I study how water, plants and microorganisms shape carbon and nutrient cycling in Amazonian forests, agroforests and floodplains.
nav: true
nav_order: 1
nav_label: Research
nav_target: "/#research"
groups:
  - main research projects
  - research collaborations
  - earlier research
---
<div class="post" id="projects">
  <header class="post-header">
    <h1 class="post-title">{{ page.title }}</h1>
    <p class="post-description">{{ page.description }}</p>
  </header>
  <div class="projects">
    {% for group in page.groups %}
      {% assign items = site.projects | where: 'group', group | sort: 'importance' %}
      {% if items.size > 0 %}
        <section>
          <h2 class="category">{{ group }}</h2>
          <div class="row row-cols-1 {% if group == 'earlier research' %}row-cols-md-3 small-projects{% else %}row-cols-md-2{% endif %}">
            {% for project in items %}
              {% include projects.liquid %}
            {% endfor %}
          </div>
        </section>
      {% endif %}
    {% endfor %}
  </div>
</div>
