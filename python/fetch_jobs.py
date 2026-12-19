#!/usr/bin/env python3
"""Fetch open jobs from Greenhouse, Lever, Ashby and SmartRecruiters boards in one normalized list
via cobaltfern/ats-job-feed.

Usage:
    export APIFY_TOKEN=your_apify_api_token
    python3 fetch_jobs.py                                   # 4 example boards, up to 100 jobs
    python3 fetch_jobs.py --companies greenhouse:discord lever:wealthfront --role engineer
    python3 fetch_jobs.py --companies ashby:linear --remote-only --csv linear.csv

Standard library only (Python 3.8+). Built by Cobaltfern Tools.
Actor: https://apify.com/cobaltfern/ats-job-feed
"""
import argparse
import csv
import json
import os
import sys
import urllib.error
import urllib.request

ENDPOINT = (
    "https://api.apify.com/v2/acts/cobaltfern~ats-job-feed"
    "/run-sync-get-dataset-items?timeout=300&format=json"
)

DEFAULT_COMPANIES = [
    "greenhouse:discord",
    "lever:wealthfront",
    "ashby:linear",
    "smartrecruiters:Canva",
]

COLUMNS = [
    "ats", "company", "title", "department", "location", "remote", "workplaceType",
    "employmentType", "salaryMin", "salaryMax", "salaryCurrency", "postedAt",
    "jobUrl", "applyUrl", "id",
]


def fetch_jobs(run_input, token, timeout=320):
    req = urllib.request.Request(
        ENDPOINT,
        data=json.dumps(run_input).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": "Bearer " + token,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            return json.loads(res.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", "replace")[:500]
        raise SystemExit("Apify API error {}: {}".format(err.code, detail))


def salary(job):
    lo, hi = job.get("salaryMin"), job.get("salaryMax")
    if lo is None and hi is None:
        return ""
    cur = job.get("salaryCurrency") or ""
    fmt = lambda n: "{:,.0f}".format(n) if isinstance(n, (int, float)) else "?"
    return "{}-{} {}".format(fmt(lo), fmt(hi), cur).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--companies", nargs="*", default=DEFAULT_COMPANIES,
                        help="boards as ats:slug, bare slug, or careers URL "
                             "(default: greenhouse:discord lever:wealthfront ashby:linear smartrecruiters:Canva)")
    parser.add_argument("--role", nargs="*", default=[],
                        help="keep jobs whose title contains any of these keywords, e.g. --role engineer designer")
    parser.add_argument("--exclude", nargs="*", default=[],
                        help="drop jobs whose title contains any of these keywords")
    parser.add_argument("--location", nargs="*", default=[],
                        help="keep jobs whose location or country contains any of these")
    parser.add_argument("--remote-only", action="store_true", help="keep only remote jobs")
    parser.add_argument("--since", help='only jobs posted/updated on or after a date ("2026-12-01") or age ("7 days")')
    parser.add_argument("--max-jobs", type=int, default=100, help="cap on jobs returned (and billed)")
    parser.add_argument("--new-only", metavar="STATE_KEY",
                        help="incremental mode: return only jobs not delivered before under this state key")
    parser.add_argument("--no-description", action="store_true", help="skip description text for lighter output")
    parser.add_argument("--csv", help="also write the rows to this CSV file")
    parser.add_argument("--json", dest="json_out", help="write the raw JSON rows to this file")
    args = parser.parse_args()

    token = os.environ.get("APIFY_TOKEN")
    if not token:
        sys.exit("Set APIFY_TOKEN first (Apify Console > Settings > API & Integrations).")

    run_input = {"companies": args.companies, "maxJobs": args.max_jobs}
    if args.role:
        run_input["includeKeywords"] = args.role
    if args.exclude:
        run_input["excludeKeywords"] = args.exclude
    if args.location:
        run_input["locations"] = args.location
    if args.remote_only:
        run_input["remoteOnly"] = True
    if args.since:
        run_input["since"] = args.since
    if args.new_only:
        run_input["incremental"] = True
        run_input["stateStoreName"] = args.new_only
    if args.no_description:
        run_input["includeDescriptionText"] = False

    rows = fetch_jobs(run_input, token)
    rows = [r for r in rows if isinstance(r, dict) and r.get("ats") and r.get("title")]

    print("{:<16} {:<14} {:<48} {:<30} {}".format("ATS", "COMPANY", "TITLE", "LOCATION", "SALARY"))
    for r in rows:
        print("{:<16} {:<14} {:<48} {:<30} {}".format(
            r.get("ats", "")[:16],
            (r.get("company") or "")[:14],
            r["title"][:48],
            (r.get("location") or "")[:30],
            salary(r),
        ))
    print("{} jobs".format(len(rows)), file=sys.stderr)

    if args.csv:
        with open(args.csv, "w", newline="", encoding="utf-8") as fh:
            writer = csv.DictWriter(fh, fieldnames=COLUMNS, extrasaction="ignore")
            writer.writeheader()
            writer.writerows(rows)
    if args.json_out:
        with open(args.json_out, "w", encoding="utf-8") as fh:
            json.dump(rows, fh, indent=2, ensure_ascii=False)


if __name__ == "__main__":
    main()
