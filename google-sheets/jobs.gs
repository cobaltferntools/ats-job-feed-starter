// Google Sheets: pull open jobs from Greenhouse, Lever, Ashby and SmartRecruiters boards with Apps Script.
// 1. Create tabs named "Jobs" and "New jobs".
// 2. Extensions > Apps Script, paste this file.
// 3. Project Settings > Script properties: add APIFY_TOKEN = your Apify API token.
// 4. Run refreshJobs once and approve permissions; run createDailyTrigger once to refresh daily.
// Built by Cobaltfern Tools. Actor: https://apify.com/cobaltfern/ats-job-feed

const ACTOR = "cobaltfern~ats-job-feed";

const COMPANIES = [
  "greenhouse:discord",
  "lever:wealthfront",
  "ashby:linear",
  "smartrecruiters:Canva",
];

// Snapshot of every open job on the boards above (up to MAX_JOBS).
const INPUT = {
  companies: COMPANIES,
  includeDescriptionText: false,
  maxJobs: 200,
};

// New-jobs feed: the actor remembers delivered job ids under this state key
// and returns only jobs it has not delivered before. Only new jobs are billed.
const NEW_INPUT = {
  companies: COMPANIES,
  includeDescriptionText: false,
  incremental: true,
  stateStoreName: "sheet-new-jobs",
  maxJobs: 200,
};

const HEADER = ["ATS", "Company", "Title", "Department", "Location", "Remote", "Salary min", "Salary max", "Currency", "Posted", "Link"];

function callActor_(input) {
  const token = PropertiesService.getScriptProperties().getProperty("APIFY_TOKEN");
  if (!token) throw new Error("Add APIFY_TOKEN in Project Settings > Script properties.");
  const url = "https://api.apify.com/v2/acts/" + ACTOR + "/run-sync-get-dataset-items?timeout=300";
  const res = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + token },
    payload: JSON.stringify(input),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() >= 300) {
    throw new Error("Apify returned " + res.getResponseCode() + ": " + res.getContentText().slice(0, 300));
  }
  return JSON.parse(res.getContentText()).filter(function (j) { return j && j.ats && j.title; });
}

function toRow_(j) {
  return [j.ats, j.company || "", j.title, j.department || "", j.location || "", j.remote === true,
    j.salaryMin == null ? "" : j.salaryMin, j.salaryMax == null ? "" : j.salaryMax,
    j.salaryCurrency || "", j.postedAt ? new Date(j.postedAt) : "", j.jobUrl || ""];
}

// Jobs tab: overwrite with the latest snapshot.
function refreshJobs() {
  const rows = callActor_(INPUT).map(toRow_);
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Jobs");
  sheet.clearContents();
  sheet.getRange(1, 1, 1, HEADER.length).setValues([HEADER]);
  if (rows.length) sheet.getRange(2, 1, rows.length, HEADER.length).setValues(rows);
}

// New jobs tab: append only jobs not seen by earlier runs (newest at the bottom, with the date found).
function appendNewJobs() {
  const now = new Date();
  const jobs = callActor_(NEW_INPUT);
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("New jobs");
  if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, HEADER.length + 1).setValues([["Found"].concat(HEADER)]);
  const rows = jobs.map(function (j) { return [now].concat(toRow_(j)); });
  if (rows.length) sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADER.length + 1).setValues(rows);
}

function refreshAll() {
  refreshJobs();
  appendNewJobs();
}

function createDailyTrigger() {
  ScriptApp.newTrigger("refreshAll").timeBased().everyDays(1).atHour(8).create();
}
