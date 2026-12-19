# ATS Job Feed Starter: Greenhouse, Lever, Ashby and SmartRecruiters jobs in Python, Node.js, Google Sheets and n8n

Quickstart code for pulling **open jobs from company career boards on Greenhouse, Lever, Ashby and SmartRecruiters into one normalized list**: company, title, department, location, remote flag, employment type, listed salary range, posted date, description and apply link, whichever applicant tracking system (ATS) the company uses.

It uses [`cobaltfern/ats-job-feed`](https://apify.com/cobaltfern/ats-job-feed), a pay-per-result Apify actor built by **Cobaltfern Tools**. The actor reads the public, logged-out job-board endpoints behind each company's careers page. No ATS login or API key is needed.

## Supported ATS providers

| ATS | Careers URL looks like | Company slug |
|---|---|---|
| Greenhouse | `boards.greenhouse.io/<slug>` or `job-boards.greenhouse.io/<slug>` | `<slug>` |
| Lever | `jobs.lever.co/<slug>` (EU: `jobs.eu.lever.co/<slug>`) | `<slug>` |
| Ashby | `jobs.ashbyhq.com/<slug>` | `<slug>` |
| SmartRecruiters | `jobs.smartrecruiters.com/<CompanyId>` or `careers.smartrecruiters.com/<CompanyId>` | `<CompanyId>` (case-sensitive) |

Pass boards as `"ats:slug"` strings (for example `"greenhouse:discord"`), as `{"ats": ..., "slug": ...}` objects, or as full careers URLs. A bare slug also works: the actor checks the four systems in order and uses the first public board with jobs.

## What you need

- An [Apify account](https://console.apify.com/sign-up). The actor runs on your Apify account.
- Your Apify API token: Apify Console, **Settings**, **API & Integrations**.
- Keep the token in an environment variable or script property. Never commit it.

## Cost

Pay per result: **$0.003 per job returned** plus **$0.001 per run**.

| Run | Cost |
|---|---|
| 100 jobs | $0.301 |
| 1,000 jobs | $3.001 |
| Daily new-jobs feed, 30 runs, about 10 new jobs a day | about $0.93 per month |

Jobs removed by filters, duplicates, and (in incremental mode) jobs already delivered are not billed as job results. `maxJobs` caps how many rows a run can return (and bill).

## One API call

Every example below calls the same synchronous endpoint, which starts the actor and returns the dataset rows as JSON:

```bash
curl -X POST "https://api.apify.com/v2/acts/cobaltfern~ats-job-feed/run-sync-get-dataset-items?timeout=300" \
  -H "Authorization: Bearer $APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"companies": ["greenhouse:discord", "lever:wealthfront", "ashby:linear", "smartrecruiters:Canva"], "includeKeywords": ["engineer"], "maxJobs": 100}'
```

### Useful input fields

| Field | Default | What it does |
|---|---|---|
| `companies` | none | Boards as `"ats:slug"`, `{"ats","slug"}` objects, careers URLs or bare slugs |
| `careersUrls` | none | Careers-page URLs; the ATS and slug are read from the URL |
| `includeKeywords` / `excludeKeywords` | none | Case-insensitive substring match on the job title (or title and description with `keywordScope`) |
| `locations` | all | Keep jobs whose location text or country contains any of these |
| `remoteOnly` | false | Keep only remote jobs |
| `departments` | all | Keep jobs whose department or team contains any of these |
| `employmentTypes` | all | `full_time`, `part_time`, `contract`, `intern`, `temporary`, `other` |
| `requireSalary` | false | Only jobs whose posting lists pay |
| `since` | none | Only jobs posted/updated on or after a date (`"2026-12-01"`) or age (`"7 days"`) |
| `incremental`, `stateStoreName` | false, `ats-feed-seen` | Remember delivered job ids under a named state key and return only new jobs next time |
| `includeDescriptionText` | true | Set to false for lighter output |
| `maxJobs` | 1000 | Hard cap on jobs returned (and billed) |

## Python

Standard library only, Python 3.8+.

```bash
export APIFY_TOKEN=your_apify_api_token
python3 python/fetch_jobs.py
python3 python/fetch_jobs.py --companies greenhouse:discord lever:wealthfront --role engineer --csv eng.csv
python3 python/fetch_jobs.py --companies ashby:linear --remote-only --json linear.json
```

Filters: `--role` (title keywords), `--exclude`, `--location`, `--remote-only`, `--since`, `--max-jobs`, and `--new-only STATE_KEY` for only jobs not delivered before. See [`python/fetch_jobs.py`](python/fetch_jobs.py).

## Node.js

Node.js 18+, no dependencies.

```bash
export APIFY_TOKEN=your_apify_api_token
node node/fetch_jobs.mjs
node node/fetch_jobs.mjs --companies greenhouse:discord lever:wealthfront --role engineer --out eng.json
```

Same flags as the Python script. See [`node/fetch_jobs.mjs`](node/fetch_jobs.mjs).

## Google Sheets

[`google-sheets/jobs.gs`](google-sheets/jobs.gs) is an Apps Script that:

1. Overwrites a **Jobs** tab with the latest snapshot of every open job on your boards (ATS, company, title, department, location, remote, salary, posted date, link).
2. Appends only jobs it has not delivered before to a **New jobs** tab, using the actor's incremental mode, so you get a running list of newly posted roles.
3. Can run daily with a time trigger (`createDailyTrigger`).

Store the token in **Project Settings, Script properties** as `APIFY_TOKEN`, not in the code. Edit `COMPANIES` at the top to use your own list of boards.

## n8n

[`n8n/workflow.json`](n8n/workflow.json) is a daily new-jobs workflow: schedule at 08:00, call the actor with an HTTP Request node in incremental mode (so only jobs not delivered before come back), format each new role, then append it to Google Sheets and post a Slack alert.

1. In n8n, create a new workflow and import the file (or paste its contents).
2. On the **Apify: ATS Job Feed** node, add a Header Auth credential with name `Authorization` and value `Bearer <your Apify token>`.
3. Edit the `companies` list in the same node, then pick your spreadsheet in the Google Sheets node and your channel in the Slack node (or delete the node you don't need).

The first run returns the current open jobs (it has nothing to compare against). Later runs return only newly posted jobs.

## Sample output

Eight real rows from a live run on Dec 19, 2026 (Discord on Greenhouse, Wealthfront on Lever, Linear on Ashby, Canva on SmartRecruiters), two per ATS. Full rows, including descriptions: [`sample-output/jobs.sample.json`](sample-output/jobs.sample.json).

| `ats` | `company` | `title` | `department` | `location` | `remote` | `salaryMin` – `salaryMax` |
|---|---|---|---|---|---|---|
| `greenhouse` | Discord | [Data Engineer](https://job-boards.greenhouse.io/discord/jobs/8942144002) | Data Science & Engineering | San Francisco Bay Area | `false` | $160,000 – $200,000 USD |
| `greenhouse` | Discord | [Engineering Manager, Platform Security](https://job-boards.greenhouse.io/discord/jobs/8649856002) | Security Engineering | Remote (West Coast) | `true` | $248,000 – $310,000 USD |
| `lever` | Wealthfront | [Backend Engineer](https://jobs.lever.co/wealthfront/f5a0963a-ca1a-4140-b9e6-dbf6072093fe) | Engineering | Palo Alto, CA | `false` | — |
| `lever` | Wealthfront | [Client Services Representative](https://jobs.lever.co/wealthfront/35cbe2ef-d92b-40cf-84c2-c51d8647782c) | Product Support | Palo Alto, CA (Open to US-based Remote) | `true` | — |
| `ashby` | Linear | [Senior / Staff Fullstack Engineer](https://jobs.ashbyhq.com/linear/cd5ae036-0223-427a-b038-ba16ef9dcb32) | Product | North America | `true` | — |
| `ashby` | Linear | [Senior / Staff Product Engineer](https://jobs.ashbyhq.com/linear/12f8f208-0b9c-4569-bb3d-41c8a197029e) | Product | North America | `true` | $240,000 – $320,000 USD |
| `smartrecruiters` | Canva | [Staff Software Engineer - Export](https://jobs.smartrecruiters.com/Canva/6000000001591054-staff-software-engineer-export) | Information Technology | Sydney, , Australia | `false` | — |
| `smartrecruiters` | Canva | [Principal Production Engineer](https://jobs.smartrecruiters.com/Canva/6000000001379035-principal-production-engineer) | Information Technology | Sydney, , Australia | `false` | — |

Other fields in each row: `id` (stable id, a hash of ATS + company + job id), `companySlug`, `jobId`, `team`, `locations`, `country`, `workplaceType`, `employmentType`, `salaryCurrency`, `salaryInterval`, `descriptionText`, `applyUrl`, `postedAt`, `updatedAt` (Greenhouse only) and `scrapedAt`.

## Notes

- Salary is filled only when the posting itself lists pay. SmartRecruiters does not expose salary through its public board API, so those rows have `null` salary fields.
- Greenhouse has no workplace-type field, so `remote` is inferred from the location text there.
- Snapshots only: each run is a point in time. Schedule runs, or use incremental mode, to track new jobs.
- Not affiliated with or endorsed by Greenhouse, Lever, Ashby or SmartRecruiters.

## About

Built and maintained by **Cobaltfern Tools**. Actor page: https://apify.com/cobaltfern/ats-job-feed. More background: [Scrape Greenhouse, Lever, Ashby and SmartRecruiters job boards without an API key](https://dev.to/cobaltfern/scrape-greenhouse-and-lever-ashby-smartrecruiters-job-boards-without-an-api-key-1ab).

*Maintained by Cobaltfern Tools.*

## License

[MIT](LICENSE), copyright Cobaltfern Tools.
