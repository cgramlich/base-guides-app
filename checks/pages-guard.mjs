// pages-guard.mjs: the Pages guard re-publishes the head of main only when Pages shows something else
// (rule in .github/scripts/pages-guard.mjs, 2026-12-13). Runs the real decide() on stand-in job lists;
// no network. Case 2 is the real event of 2026-12-13 (job 49163643731).
// How to run: node checks/pages-guard.mjs

import { decide, pagesPathFor, PAGES_WORKFLOW_PATH, MOVE_PAGE_WORKFLOW_PATH, IN_FLIGHT_LIMIT_MINUTES } from "../.github/scripts/pages-guard.mjs";

let failures = 0;
let passes = 0;
function expect(name, ok) {
  if (ok) passes += 1;
  else {
    failures += 1;
    console.log(`[FAIL] ${name}`);
  }
}

const NOW = Date.parse("2026-12-13T23:00:00Z");
const minutesAgo = (m) => new Date(NOW - m * 60 * 1000).toISOString();
const MAIN = "34f29fc7aaaa";
const OLD = "1b31ae5faaaa";
const MID = "8e42c3c6aaaa";
function job(id, sha, status, conclusion, updatedMinutesAgo, path = PAGES_WORKFLOW_PATH) {
  return { id, head_sha: sha, status, conclusion, updated_at: minutesAgo(updatedMinutesAgo), path };
}

// 1. Normal: the newest publish is the head of main.
let d = decide({ mainSha: MAIN, now: NOW, runs: [job(3, MAIN, "completed", "success", 5), job(2, MID, "completed", "success", 20)] });
expect("1 head of main published: ok", d.action === "ok");

// 2. The 2026-12-13 case: an old commit's job finishes last. Re-run main's job.
d = decide({
  mainSha: MAIN,
  now: NOW,
  runs: [job(3, MAIN, "completed", "success", 30), job(2, MID, "completed", "success", 45), job(1, OLD, "completed", "success", 2)],
});
expect("2 late old publish: rerun", d.action === "rerun");
expect("2 reruns main's job", d.runId === 3);

// 3. A stuck job for an old commit stays queued: it published nothing, so Pages is still current.
d = decide({ mainSha: MAIN, now: NOW, runs: [job(1, OLD, "queued", null, 90), job(3, MAIN, "completed", "success", 30)] });
expect("3 stuck old job: ok", d.action === "ok");

// 4. Just after a push: main's job is running. Wait, do not start a second one.
d = decide({ mainSha: MAIN, now: NOW, runs: [job(4, MAIN, "in_progress", null, 1), job(3, MID, "completed", "success", 10)] });
expect("4 fresh job for main: wait", d.action === "wait");

// 5. Main's job claims to run for longer than the limit: treat as stuck and repair.
d = decide({
  mainSha: MAIN,
  now: NOW,
  runs: [job(5, MAIN, "queued", null, IN_FLIGHT_LIMIT_MINUTES + 5), job(4, MAIN, "completed", "success", 60), job(3, MID, "completed", "success", 50)],
});
expect("5 stuck job for main: rerun", d.action === "rerun" && d.runId === 4);

// 6. Main's only job failed and nothing for main ever succeeded: re-run the failed one.
d = decide({ mainSha: MAIN, now: NOW, runs: [job(6, MAIN, "completed", "failure", 40), job(3, MID, "completed", "success", 50)] });
expect("6 failed job for main: rerun it", d.action === "rerun" && d.runId === 6);

// 7. Prefer a job that once succeeded over a newer failed one for the same commit.
d = decide({
  mainSha: MAIN,
  now: NOW,
  runs: [job(8, MAIN, "completed", "failure", 3), job(7, MAIN, "completed", "success", 60), job(1, OLD, "completed", "success", 2)],
});
expect("7 prefers the good job", d.action === "rerun" && d.runId === 7);

// 8. No finished job for main at all: alarm, never re-run an older commit.
d = decide({ mainSha: MAIN, now: NOW, runs: [job(1, OLD, "completed", "success", 2)] });
expect("8 nothing for main: alarm", d.action === "alarm" && d.runId === undefined);

// 9. Other dynamic workflows (not Pages) are ignored.
d = decide({ mainSha: MAIN, now: NOW, runs: [job(9, OLD, "completed", "success", 1, "dynamic/other"), job(3, MAIN, "completed", "success", 30)] });
expect("9 other workflows ignored: ok", d.action === "ok");

// 10. The newest publish is judged by when it finished (updated_at), not by list order.
d = decide({ mainSha: MAIN, now: NOW, runs: [job(3, MAIN, "completed", "success", 30), job(1, OLD, "completed", "success", 2)].reverse() });
expect("10 order of the list does not matter", d.action === "rerun" && d.runId === 3);

// 11. A cancelled job for main does not count as published.
d = decide({ mainSha: MAIN, now: NOW, runs: [job(4, MAIN, "completed", "cancelled", 1), job(3, MID, "completed", "success", 10)] });
expect("11 cancelled is not published", d.action !== "ok");

// 12. The move page (card "github.io", 2026-12-14): the Pages source picks which job publishes.
expect("12 legacy source watches the built-in job", pagesPathFor("legacy") === PAGES_WORKFLOW_PATH);
expect("12 Actions source watches pages.yml", pagesPathFor("workflow") === MOVE_PAGE_WORKFLOW_PATH);

// 13. Before the switch, the move workflow runs for main too (deploy skipped); it must not hide a late old publish.
d = decide({
  mainSha: MAIN,
  now: NOW,
  runs: [job(21, MAIN, "completed", "success", 1, MOVE_PAGE_WORKFLOW_PATH), job(3, MAIN, "completed", "success", 30), job(1, OLD, "completed", "success", 2)],
});
expect("13 legacy: move workflow runs ignored, rerun built-in job", d.action === "rerun" && d.runId === 3);

// 14. After the switch, the move workflow's runs are the publishes, and the built-in job no longer runs.
d = decide({
  mainSha: MAIN,
  now: NOW,
  pagesPath: MOVE_PAGE_WORKFLOW_PATH,
  runs: [job(22, MAIN, "completed", "success", 3, MOVE_PAGE_WORKFLOW_PATH), job(3, MID, "completed", "success", 300)],
});
expect("14 Actions source: move workflow for main is ok", d.action === "ok");
d = decide({
  mainSha: MAIN,
  now: NOW,
  pagesPath: MOVE_PAGE_WORKFLOW_PATH,
  runs: [job(22, MAIN, "completed", "success", 30, MOVE_PAGE_WORKFLOW_PATH), job(20, OLD, "completed", "success", 2, MOVE_PAGE_WORKFLOW_PATH)],
});
expect("14 Actions source: late old move publish is re-run for main", d.action === "rerun" && d.runId === 22);

console.log(`[RESULT] ${passes} passed, ${failures} failed`);
if (failures > 0) process.exit(1);
