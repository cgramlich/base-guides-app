// pages-guard.mjs: keeps the GitHub Pages copy of the app on the latest commit of main.
//
// WHY THIS EXISTS (2026-12-13): GitHub Pages publishes each push to main with its own job. A late job
// for an older commit can finish after a newer one and put the older app back on the Pages address
// (https://cgramlich.github.io/base-guides-app/). That day, a re-run of job 49163643731 (commit
// 1b31ae5f, from before the 0.50.1 offline fix) sat in "queued"; GitHub refused cancel, force-cancel and
// delete. Chief, card "Pages guard", 2026-12-13: "Build the auto-fix (Recommended)".
// RULE: after any Pages job, the last published commit must be the head of main. If it is not, and no
// fresh Pages job for the head of main is still running, re-run the newest Pages job for the head of main.
//
// What this file owns: the decision (decide, pure, tested by checks/pages-guard.mjs) and the GitHub calls
// that read the state and start the re-run. It does not publish anything itself; GitHub's own Pages job
// does the publishing, so the guard cannot publish something that was never on main.
//
// Road not taken: a 2-hour check from a Claude session (wakes a session 12 times a day, covers one job
// only, repairs up to 2 hours late). Also not taken: retiring the Pages address (people who installed
// the app from it would have to move; that is Chief's decision, not a fix).
//
// How to run by hand: GITHUB_TOKEN=... GITHUB_REPOSITORY=owner/repo node .github/scripts/pages-guard.mjs
// Add GUARD_DRY_RUN=1 to log the decision without re-running anything.
// Add GUARD_TEST_RERUN=1 to re-run the newest good job for main even when Pages is current: it publishes
// the same commit again, which proves the workflow's token is allowed to start a re-run.

export const PAGES_WORKFLOW_PATH = "dynamic/pages/pages-build-deployment";

// Since the move page (Chief, card "github.io", 2026-12-14; audit #142) the Pages address can be published by the
// repository's own workflow instead: once the Pages source is "GitHub Actions" (build_type "workflow"), the
// built-in job above stops running and .github/workflows/pages.yml publishes pages-site/. The guard reads the
// source on every run and watches the job that really publishes; without this it would see no built-in job for
// main after the switch and fail every hour. Before the switch the move workflow also runs (its deploy skipped),
// so its runs must NOT count as a publish then.
export const MOVE_PAGE_WORKFLOW_PATH = ".github/workflows/pages.yml";
export function pagesPathFor(buildType) {
  return buildType === "workflow" ? MOVE_PAGE_WORKFLOW_PATH : PAGES_WORKFLOW_PATH;
}

// A Pages job normally finishes in about 1 minute (runs on 2026-12-13 took 40 to 70 seconds). A job for
// the head of main that has claimed to be in flight for longer than this is treated as stuck, like
// 49163643731, so the guard repairs instead of waiting for it forever.
export const IN_FLIGHT_LIMIT_MINUTES = 30;

const IN_FLIGHT_STATES = new Set(["queued", "in_progress", "waiting", "pending", "requested"]);

// decide: pure. Takes the head of main, the Pages jobs (newest first or in any order) and the time now.
// Returns { action: "ok" | "wait" | "rerun" | "alarm", reason, runId? }.
export function decide({ mainSha, runs, now, pagesPath = PAGES_WORKFLOW_PATH }) {
  const pagesRuns = runs.filter((run) => run.path === pagesPath);
  const byNewestUpdate = (a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at);

  // The last publish is the successful job that finished most recently. updated_at, not created_at:
  // a late or re-run job keeps its old created_at but its updated_at is when it published.
  const published = pagesRuns
    .filter((run) => run.status === "completed" && run.conclusion === "success")
    .sort(byNewestUpdate)[0];

  if (published && published.head_sha === mainSha) {
    return { action: "ok", reason: `Pages shows ${short(mainSha)}, the head of main.` };
  }

  const forMain = pagesRuns.filter((run) => run.head_sha === mainSha);
  const freshInFlight = forMain.find(
    (run) =>
      IN_FLIGHT_STATES.has(run.status) &&
      now - Date.parse(run.updated_at) < IN_FLIGHT_LIMIT_MINUTES * 60 * 1000,
  );
  if (freshInFlight) {
    return {
      action: "wait",
      reason: `Job ${freshInFlight.id} for ${short(mainSha)} is ${freshInFlight.status}; it will publish.`,
    };
  }

  // Prefer a job that once succeeded for this commit: its re-run is known to build.
  const candidate =
    forMain.filter((run) => run.conclusion === "success").sort(byNewestUpdate)[0] ??
    forMain.filter((run) => run.status === "completed").sort(byNewestUpdate)[0];
  const shown = published ? short(published.head_sha) : "nothing";
  if (candidate) {
    return {
      action: "rerun",
      runId: candidate.id,
      reason: `Pages shows ${shown}, but main is ${short(mainSha)}. Re-running job ${candidate.id}.`,
    };
  }

  // WARNING: no finished Pages job exists for the head of main, so there is nothing safe to re-run.
  // The workflow fails on purpose so the red run is seen; a person pushes to main or re-runs by hand.
  return {
    action: "alarm",
    reason: `Pages shows ${shown}, main is ${short(mainSha)}, and no finished Pages job exists for main.`,
  };
}

function short(sha) {
  return sha ? sha.slice(0, 8) : "unknown";
}

// ---------------------------------------------------------------- GITHUB CALLS

async function github(path, options = {}) {
  const url = `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      "x-github-api-version": "2022-11-28",
    },
  });
  if (!response.ok) {
    throw new Error(`[GITHUB] ${options.method ?? "GET"} ${path} answered ${response.status}: ${await response.text()}`);
  }
  return response.status === 204 || response.status === 201 ? null : response.json();
}

async function main() {
  const dryRun = process.env.GUARD_DRY_RUN === "1";
  console.log(`[START] Pages guard for ${process.env.GITHUB_REPOSITORY}, dry run: ${dryRun}`);

  const head = await github("/commits/main");
  const mainSha = head.sha;
  console.log(`[MAIN] head of main is ${short(mainSha)}`);

  const pages = await github("/pages");
  const pagesPath = pagesPathFor(pages.build_type);
  console.log(`[SOURCE] Pages source is ${pages.build_type}; watching ${pagesPath}`);

  // 50 newest jobs cover far more than a day of pushes to main.
  const list =
    pagesPath === PAGES_WORKFLOW_PATH
      ? await github("/actions/runs?event=dynamic&per_page=50")
      : await github("/actions/workflows/pages.yml/runs?branch=main&per_page=50");
  const runs = list.workflow_runs;
  console.log(`[RUNS] read ${runs.length} Pages jobs`);

  let decision = decide({ mainSha, runs, now: Date.now(), pagesPath });
  console.log(`[DECIDE] ${decision.action}: ${decision.reason}`);

  if (process.env.GUARD_TEST_RERUN === "1" && decision.action === "ok") {
    const sameCommit = runs
      .filter((run) => run.path === pagesPath && run.head_sha === mainSha && run.conclusion === "success")
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0];
    if (sameCommit) {
      decision = { action: "rerun", runId: sameCommit.id, reason: "test re-run of the current commit" };
      console.log(`[TEST] re-running job ${sameCommit.id}, which publishes ${short(mainSha)} again`);
    }
  }

  if (decision.action === "rerun") {
    if (dryRun) {
      console.log(`[DRY-RUN] would re-run job ${decision.runId}`);
    } else {
      await github(`/actions/runs/${decision.runId}/rerun`, { method: "POST" });
      console.log(`[RERUN] started a re-run of job ${decision.runId}`);
    }
  }
  if (decision.action === "alarm") process.exitCode = 1;
  console.log(`[DONE] ${decision.action}`);
}

// Run only when started as a script, so the check can import decide without calling GitHub.
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(`[ERROR] ${error.message}`);
    process.exitCode = 1;
  });
}
