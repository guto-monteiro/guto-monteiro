#!/usr/bin/env python3
"""Read-only post-build checks for the root-hosted Jekyll site guto-monteiro.com.

Run with Python 3.9+ from the repository root after building:
    python3 tests/check_site.py _site
No network, package installs or writes. Exits 1 for failed checks, 2 for bad input.
Checks the site's own HTML pages, not third-party demos under assets/.
"""
from collections import Counter, defaultdict
from datetime import date
from hashlib import sha256
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree
import argparse
import re
import sys


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refs = []
        self.canonicals = []
        self.cards = defaultdict(list)
        self.images_without_alt = 0
        self.ids = Counter()
        self.targets = set()

    def handle_starttag(self, tag, attrs):
        values = {k: v or '' for k, v in attrs}
        if 'id' in values:
            self.ids[values['id']] += 1
            self.targets.add(values['id'])
        if tag == 'a' and 'name' in values:
            self.targets.add(values['name'])
        if tag == 'link' and 'canonical' in values.get('rel', '').lower().split():
            self.canonicals.append(values.get('href', ''))
        if tag == 'meta':
            kind = values.get('property') or values.get('name')
            if kind in ('og:image', 'twitter:image'):
                self.cards[kind].append(values.get('content', ''))
        if tag == 'img' and 'alt' not in values:
            self.images_without_alt += 1
        for key in ('href', 'src', 'srcset', 'poster', 'action', 'data-src', 'data-srcset'):
            if key not in values:
                continue
            raw = values[key].strip()
            if raw.lower().startswith('data:'):
                continue
            urls = ([item.split()[0] for item in raw.split(',') if item.strip()]
                    if key.endswith('srcset') else [raw])
            for url in urls:
                self.refs.append((tag, key, url))


def route(path):
    return '/' + path.removesuffix('index.html')


def check(root, host):
    """Run on a build directory without following directory symlinks."""
    files = {f.relative_to(root).as_posix() for f in root.rglob('*')
             if not f.is_symlink() and f.is_file()}
    pages = {}
    for key in sorted(files):
        if key.endswith('.html') and not key.startswith('assets/'):
            doc = Page()
            doc.feed((root / key).read_text(encoding='utf-8'))
            doc.close()
            pages[key] = doc
    if 'index.html' not in pages:
        print('No site index.html found. Supply the complete build directory.', file=sys.stderr)
        return 2
    fail = defaultdict(list)
    warnings = defaultdict(list)
    base = 'https://' + host
    local = 0
    missing = Counter()
    for path, doc in pages.items():
        page = route(path)
        images = doc.cards['og:image']
        if len(images) != 1 or images != doc.cards['twitter:image']:
            fail['Missing or inconsistent social preview'].append(page)
        else:
            image = urlsplit(images[0])
            if image.scheme != 'https' or not image.netloc:
                fail['Social preview needs an absolute HTTPS URL'].append(page)
            if image.hostname == host and image.path.startswith('/assets/share/'):
                asset = image.path.lstrip('/')
                if asset not in files:
                    fail['Missing social preview'].append(page)
                elif image.query != 'v=' + sha256((root / asset).read_bytes()).hexdigest()[:16]:
                    fail['Outdated social preview URL'].append(page)
        # One canonical URL, same origin and path. Ignore the final slash.
        if len(doc.canonicals) != 1:
            fail['Expected one canonical URL'].append(page)
        else:
            c = doc.canonicals[0]
            if '//' in urlsplit(c).path or c.rstrip('/') != (base + page).rstrip('/'):
                fail['Malformed or mismatched canonical'].append(page)
        if doc.images_without_alt:
            fail['Images without alt'].extend([page] * doc.images_without_alt)
        if any(n > 1 for n in doc.ids.values()):
            fail['Duplicate HTML id'].append(page)
        for tag, attr, ref in doc.refs:
            url = urlsplit(urljoin(base + page, ref))
            if url.scheme not in ('http', 'https'):
                continue
            if url.scheme == 'http':
                report = warnings if tag == 'a' else fail
                report['HTTP reference in ' + tag].append(page)
            if url.hostname != host:
                continue
            local += 1
            # Canonical formatting is checked separately above.
            key = unquote(url.path).lstrip('/')
            possible = [key] if key else []
            if not key or key.endswith('/'):
                possible.append(key + 'index.html')
            elif '.' not in key.rsplit('/', 1)[-1]:
                possible.extend([key + '/index.html', key + '.html'])
            hit = next((name for name in possible if name in files), None)
            if not hit:
                missing[key] += 1
                fail['Missing /' + key].append(page)
            elif (hit in pages and url.fragment and not url.fragment.startswith(':~:')
                  and unquote(url.fragment) not in pages[hit].targets):
                fail['Missing fragment on ' + route(hit) + '#' + url.fragment].append(page)
    for name in ('sitemap.xml', 'feed.xml'):
        try:
            xml = ElementTree.parse(root / name)
        except (ElementTree.ParseError, OSError):
            fail['Missing or invalid XML'].append(name)
            continue
        urls = ([e.text or '' for e in xml.findall('.//{*}loc')] if name == 'sitemap.xml'
                else [e.get('href', '') for e in xml.findall('.//{*}link')])
        if not urls:
            fail['No URLs in ' + name].append(name)
        for target in urls:
            url = urlsplit(target)
            if name == 'sitemap.xml' and url.hostname != host:
                fail['Unexpected sitemap origin'].append(name)
            if url.hostname == host and (url.scheme != 'https' or '//' in url.path):
                fail['Malformed first-party URLs in ' + name].append(name)
    if 'assets/pdf/example_pdf.pdf' in files:
        fail['Obsolete CV published'].append('/assets/pdf/example_pdf.pdf')
    try:
        resume = json.loads((root / 'assets/json/resume.json').read_text(encoding='utf-8'))
        basics = resume['basics']
        if ('references' in resume or {'phone', 'birthDate', 'birthdate'} & basics.keys()
                or {'address', 'postalCode'} & basics.get('location', {}).keys()):
            fail['Private CV fields published'].append('/assets/json/resume.json')
        for paper in resume['publications']:
            date.fromisoformat(paper['releaseDate'])
    except (OSError, KeyError, TypeError, ValueError):
        fail['Invalid CV data or publication date'].append('/assets/json/resume.json')
    robots = root / 'robots.txt'
    lines = robots.read_text(encoding='utf-8').splitlines() if 'robots.txt' in files else []
    if not (any(re.fullmatch(r'User-agent:\s*\*', s.strip(), re.I) for s in lines)
            and any(re.fullmatch(r'Sitemap:\s*' + re.escape(base + '/sitemap.xml'),
                                 s.strip(), re.I) for s in lines)):
        fail['Expected separate User-agent and Sitemap lines'].append('robots.txt')
    print(f'{len(pages)} pages | {local} local HTML references | '
          f'{len(missing)} missing paths | {sum(missing.values())} missing references')
    for label, results in [('FAIL', fail), ('WARN', warnings)]:
        for msg, locations in sorted(results.items()):
            places = list(dict.fromkeys(locations))
            suffix = ' ...' if len(places) > 3 else ''
            print(f'{label} [{len(locations)}] {msg}  ' + ', '.join(places[:3]) + suffix)
    if not fail:
        print('All blocking checks passed.')
    return int(bool(fail))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', nargs='?', default='_site', type=Path)
    parser.add_argument('--host', default='guto-monteiro.com', help='Hostname without scheme or path')
    args = parser.parse_args()
    if not args.directory.is_dir() or not re.fullmatch(r'[A-Za-z0-9.-]+', args.host):
        parser.error('Supply a build directory and a hostname without scheme or path.')
    sys.exit(check(args.directory, args.host.lower()))
