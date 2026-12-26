#!/usr/bin/env python3
"""Refresh the dashboard's DOI snapshot using the public Dimensions badge charts."""

import argparse
from datetime import date, datetime, timezone
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
from time import sleep
from urllib.request import build_opener, HTTPRedirectHandler, Request

DATA = Path("_data/dimensions.json")
DOI = re.compile(r"10\.\d{4,9}/[-._;()/:A-Za-z0-9]+")
MAX_BYTES = 1_000_000


def catalog(folder):
    result = []
    for path in sorted(folder.glob("*.html")):
        fields = path.read_text(encoding="utf-8").split("---", 2)
        if len(fields) != 3 or fields[0].strip():
            raise ValueError(f"{path}: missing front matter")
        entries = re.findall(r"^doi:[ \t]*([^\n#]+)", fields[1], re.MULTILINE)
        doi = entries[0].strip().strip("'\"") if len(entries) == 1 else ""
        if not DOI.fullmatch(doi) or doi.lower() in result:
            raise ValueError(f"{path}: missing, invalid or duplicate DOI")
        result.append(doi.lower())
    if not result:
        raise ValueError("Empty publication catalog")
    return result


def checked_record(total, years):
    if (type(total) is not int or total < 0 or not isinstance(years, dict)
            or not all(re.fullmatch(r"[12][0-9]{3}", year) and type(n) is int and n >= 0
                       for year, n in years.items())
            or sum(years.values()) != total):
        raise ValueError("Invalid annual counts or inconsistent total")
    return {"total": total, "years": years}


def load_snapshot(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    stamp = date.fromisoformat(data["as_of"]).isoformat()
    records = data["records"]
    if not isinstance(records, dict) or not records:
        raise ValueError("Invalid Dimensions snapshot")
    clean = {}
    for doi, item in records.items():
        if not DOI.fullmatch(doi) or doi != doi.lower():
            raise ValueError("Invalid cached DOI")
        clean[doi] = checked_record(item["total"], item["years"])
    return {"as_of": stamp, "records": clean}


def parse_chart(html, doi):
    # The badge details page embeds its chart in a JSON string split across
    # script tags. Decode only JSON, never execute a script from the page.
    decoder = json.JSONDecoder()
    chunks = []
    for match in re.finditer(r"self\.__next_f\.push\((?=\[1,)", html):
        chunk, _ = decoder.raw_decode(html, match.end())
        chunks.append(chunk[1])
    payload = "".join(chunks)
    records = [decoder.raw_decode(payload, m.end())[0]
               for m in re.finditer(r'"publication":(?=\{)', payload)]
    if len(records) != 1 or records[0].get("doi", "").lower() != doi:
        raise ValueError("Missing or mismatched publication")
    publication = records[0]
    rows = publication["citationsYearlyAggregation"]
    if not isinstance(rows, list):
        raise ValueError("No annual chart")
    years = {}
    for row in rows:
        year = str(row["id"])
        if year in years:
            raise ValueError("Duplicate citation year")
        years[year] = row["count"]
    return checked_record(publication["totalCitations"], years)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(doi):
    request = Request("https://badge.dimensions.ai/details/doi/" + doi, headers={
        "User-Agent": "MonteiroResearchSite/1.0 (+https://guto-monteiro.com/)",
        "Accept": "text/html",
    })
    with build_opener(NoRedirect).open(request, timeout=15) as response:
        if response.status != 200 or response.headers.get_content_type() != "text/html":
            raise ValueError("Unexpected badge response")
        raw = response.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError("Badge response too large")
    return raw.decode("utf-8")


def refresh(dois, previous, today, get=fetch, pause=sleep):
    # Publish one coherent observation date. A missing paper, a rate limit
    # or a layout change must never turn last week's counts into zeros.
    fresh = {}
    for doi in dois:
        if fresh:
            pause(1.1)
        try:
            fresh[doi] = parse_chart(get(doi), doi)
        except (OSError, HTTPException, ValueError, TypeError, KeyError, IndexError,
                AttributeError, RecursionError) as error:
            print(f"::warning::Dimensions refresh incomplete for {doi} ({type(error).__name__}).")
            return previous
    return {"as_of": today, "records": fresh}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--previous", type=Path, required=True)
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()
    dois = catalog(Path("_papers"))
    saved = load_snapshot(args.previous)
    seed = load_snapshot(DATA)
    previous = saved if saved["as_of"] >= seed["as_of"] else seed
    today = datetime.now(timezone.utc).date().isoformat()
    if previous["as_of"] > today:
        raise ValueError("Invalid snapshot date")
    snapshot = refresh(dois, previous, today) if args.refresh else previous
    state = "Refreshed" if snapshot is not previous else "Retained"
    records = snapshot["records"]
    total = sum(item["total"] for item in records.values())
    message = (f"Dimensions — {state} {snapshot['as_of']} snapshot. "
               f"{total} citations across {len(records)} publications.")
    print(message)
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as output:
            print(message, file=output)
    DATA.write_text(json.dumps(snapshot, indent=2, sort_keys=True) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
