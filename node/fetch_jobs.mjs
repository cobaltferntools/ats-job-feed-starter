#!/usr/bin/env node
// Fetch open jobs from Greenhouse, Lever, Ashby and SmartRecruiters boards in one normalized list
// via cobaltfern/ats-job-feed.
//
//   export APIFY_TOKEN=your_apify_api_token
//   node fetch_jobs.mjs                                   # 4 example boards, up to 100 jobs
//   node fetch_jobs.mjs --companies greenhouse:discord lever:wealthfront --role engineer
//   node fetch_jobs.mjs --companies ashby:linear --remote-only --out linear.json
//
// Node.js 18+ (built-in fetch), no dependencies. Built by Cobaltfern Tools.
// Actor: https://apify.com/cobaltfern/ats-job-feed
import { writeFile } from "node:fs/promises";

const ENDPOINT =
  "https://api.apify.com/v2/acts/cobaltfern~ats-job-feed/run-sync-get-dataset-items?timeout=300&format=json";

const DEFAULT_COMPANIES = [
  "greenhouse:discord",
  "lever:wealthfront",
  "ashby:linear",
  "smartrecruiters:Canva",
];

function parseArgs(argv) {
  const opts = {
    companies: null, role: [], exclude: [], location: [], remoteOnly: false,
    since: null, maxJobs: 100, newOnly: null, noDescription: false, out: null,
  };
  const collect = (i) => {
    const vals = [];
    while (argv[i + 1] && !argv[i + 1].startsWith("--")) vals.push(argv[++i]);
    return [vals, i];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--companies") [opts.companies, i] = collect(i);
    else if (a === "--role") [opts.role, i] = collect(i);
    else if (a === "--exclude") [opts.exclude, i] = collect(i);
    else if (a === "--location") [opts.location, i] = collect(i);
    else if (a === "--remote-only") opts.remoteOnly = true;
    else if (a === "--since") opts.since = argv[++i];
    else if (a === "--max-jobs") opts.maxJobs = Number(argv[++i]);
    else if (a === "--new-only") opts.newOnly = argv[++i];
    else if (a === "--no-description") opts.noDescription = true;
    else if (a === "--out") opts.out = argv[++i];
    else if (a === "--help" || a === "-h") {
      console.log("node fetch_jobs.mjs [--companies ats:slug ...] [--role kw ...] [--exclude kw ...] [--location loc ...] [--remote-only] [--since 7 days] [--max-jobs 100] [--new-only state-key] [--no-description] [--out file.json]");
      process.exit(0);
    }
  }
  if (!opts.companies || !opts.companies.length) opts.companies = DEFAULT_COMPANIES;
  return opts;
}

const token = process.env.APIFY_TOKEN;
if (!token) {
  console.error("Set APIFY_TOKEN first (Apify Console > Settings > API & Integrations).");
  process.exit(1);
}

const opts = parseArgs(process.argv.slice(2));
const input = { companies: opts.companies, maxJobs: opts.maxJobs };
if (opts.role.length) input.includeKeywords = opts.role;
if (opts.exclude.length) input.excludeKeywords = opts.exclude;
if (opts.location.length) input.locations = opts.location;
if (opts.remoteOnly) input.remoteOnly = true;
if (opts.since) input.since = opts.since;
if (opts.newOnly) { input.incremental = true; input.stateStoreName = opts.newOnly; }
if (opts.noDescription) input.includeDescriptionText = false;

const res = await fetch(ENDPOINT, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
  body: JSON.stringify(input),
});

if (!res.ok) {
  console.error("Apify API error " + res.status + ": " + (await res.text()).slice(0, 500));
  process.exit(1);
}

const salary = (j) => {
  if (j.salaryMin == null && j.salaryMax == null) return "";
  const fmt = (n) => (typeof n === "number" ? n.toLocaleString("en-US") : "?");
  return (fmt(j.salaryMin) + "-" + fmt(j.salaryMax) + " " + (j.salaryCurrency || "")).trim();
};

const rows = (await res.json()).filter((r) => r && typeof r.ats === "string" && typeof r.title === "string");
console.log("ATS".padEnd(16) + " " + "COMPANY".padEnd(14) + " " + "TITLE".padEnd(48) + " " + "LOCATION".padEnd(30) + " SALARY");
for (const r of rows) {
  console.log(
    r.ats.padEnd(16) + " " +
    String(r.company || "").slice(0, 14).padEnd(14) + " " +
    r.title.slice(0, 48).padEnd(48) + " " +
    String(r.location || "").slice(0, 30).padEnd(30) + " " +
    salary(r),
  );
}
console.error(rows.length + " jobs");

if (opts.out) await writeFile(opts.out, JSON.stringify(rows, null, 2));
