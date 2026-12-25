---
permalink: /assets/js/search-data.js
sitemap: false
---
window.siteSearchItems = [
  { title: "About", url: {{ '/' | relative_url | jsonify }}, section: "Pages" },
  {% assign navigation = site.pages | sort: 'nav_order' %}
  {% for item in navigation %}
    {% if item.nav and item.autogen == null %}
      {% assign destination = item.permalink | remove: 'index.html' %}
      {% if destination contains '/blog/' %}{% assign destination = '/blog/' %}{% endif %}
      {% assign entry_title = item.title | capitalize %}
      {% if destination == '/cv/' %}{% assign entry_title = 'CV' %}{% endif %}
      { title: {{ entry_title | jsonify }}, url: {{ destination | relative_url | jsonify }}, section: "Pages" },
    {% endif %}
  {% endfor %}
  { title: "News", url: {{ '/news/' | relative_url | jsonify }}, section: "Pages" },
  {% for item in site.projects %}
    { title: {{ item.title | jsonify }}, url: {{ item.url | relative_url | jsonify }}, section: "Projects", keywords: {{ item.keywords | default: "" | jsonify }} },
  {% endfor %}
  {% for item in site.posts %}
    { title: {{ item.title | jsonify }}, url: {{ item.url | relative_url | jsonify }}, section: "Blog", keywords: {{ item.tags | join: ' ' | jsonify }} },
  {% endfor %}
  {% for item in site.news %}
    {% unless item.inline %}
      { title: {{ item.title | strip | jsonify }}, url: {{ item.url | relative_url | jsonify }}, section: "News" },
    {% endunless %}
  {% endfor %}
  {% if site.socials_in_search %}
    { title: "Lattes", url: "https://lattes.cnpq.br/{{ site.data.socials.lattes_id | url_encode }}", section: "Profiles" },
    { title: "Google Scholar", url: "https://scholar.google.com/citations?user={{ site.data.socials.scholar_userid | url_encode }}", section: "Profiles" },
    { title: "Bluesky", url: {{ site.data.socials.bluesky_url | jsonify }}, section: "Profiles" },
  {% endif %}
];
