// FewerOC public A/B harness.
// Runs identical tasks on pristine project copies, with and without the
// single-file plugin installed at .opencode/plugins/feweroc.js. Token counts
// are provider-reported step_finish totals from the JSON event stream.
//
//   node run-ab.mjs --suite material --repeat 5 \
//     --model provider/model --cli /path/to/opencode [--plugin ./feweroc.js]
//
// Run `node gen-fixtures.mjs ./fixtures` first. Requires OpenCode v2.5+ and
// credentials configured for the chosen model/provider.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";

const earlyArg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : null;
};

const CLI = earlyArg("cli") ?? process.env.OPENCODE_CLI ?? "opencode";
const BENCH = join(process.cwd(), earlyArg("fixtures") ?? "fixtures");
const REPO = process.cwd();
const PLUGIN = join(process.cwd(), earlyArg("plugin") ?? "feweroc.js");
const plugOnly = process.argv.includes("--plug-only");

const PROJECTS = {
  fresh: {
    prompt:
      "This project is empty except TASK.md. Create a small Node.js project from scratch: write math.mjs exporting add(a,b) and subtract(a,b), write math.test.mjs using node:assert covering both functions including edge cases (zero, negatives), run it with `node math.test.mjs` via bash, and fix anything failing. When every test passes, reply with exactly: DONE",
  },
  existing: {
    prompt:
      "Run the test suite with bash: node test/run.mjs. Fix the failing tests by editing files under src/ only (do not edit tests). Re-run the suite until it prints ALL PASS. Also count the records in data/big.json using a bash node -e command (do not read the whole file with the read tool). When done, reply with exactly: DONE",
  },
  logheavy: {
    prompt:
      "Run the test suite with bash: node test/run.mjs. It prints a long log; failures are at the end. Fix the bugs in src/calc.mjs (read its contract comments) so the suite passes. Do not edit the test file. Re-run until it prints ALL PASS, then reply with exactly: DONE",
  },
  gocli: {
    prompt:
      "Run `node check.mjs` via bash to see the failing contract, read main.go, then fix the normalize function so negative inputs wrap into [0, max). Re-run `node check.mjs` until it prints PASS. Reply with exactly: DONE",
  },
  rustlib: {
    prompt:
      "Run `node check.mjs` via bash to see the failing contract, read lib.rs, then fix the evict function so it removes the oldest entry (FIFO) when full. Re-run `node check.mjs` until it prints PASS. Reply with exactly: DONE",
  },
  jsonapi: {
    prompt:
      "Run the tests with bash: node test/run.mjs. Fix the failing tests by editing files under src/ only (do not edit tests). Re-run until it prints ALL PASS, then reply with exactly: DONE",
  },
  greenfieldxl: {
    prompt:
      "Read SPEC.md and implement all three modules under src/ exactly per the contract (plus src/index.mjs re-exports). Standard library only. When every module matches the SPEC including edge cases, reply with exactly: DONE",
  },
  longsession: {
    template: "existing",
    prompt:
      "Work through six phases in order, using bash/read/edit/write tools. Phase 1: run `node test/run.mjs` and fix all failures in src/ only; re-run until ALL PASS. Phase 2: extract clamp into src/clamp.mjs re-exported from src/stats.mjs; re-run tests. Phase 3: inspect data/big.json with the read tool, then count records and sum bytes via a bash node -e command; write SUMMARY.md with both numbers and the record shape. Phase 4: add src/report.mjs exporting buildReport(records) that returns {count,totalBytes,owners} and re-export it from src/index.mjs; verify with a bash node -e smoke check. Phase 5: rename follower helpers? No—instead run the full suite three times via bash and confirm ALL PASS each time (fresh runs). Phase 6: read src/stats.mjs and src/text.mjs fully once more, fix any remaining inconsistency you find, run the suite a final time. When all phases are complete, reply with exactly: DONE",
  },
  greenfieldlarge: {
    prompt:
      "Read SPEC.md and implement all four modules under src/ exactly per the contract (including src/index.mjs re-exports). Standard library only, no dependencies. When every module matches the SPEC including edge cases, reply with exactly: DONE",
  },
  existinglong: {
    template: "existing",
    prompt:
      "Work in phases, using bash/read/edit/write tools as needed. Phase 1: run `node test/run.mjs` via bash and fix all failures by editing files under src/ only (do not edit tests); re-run until it prints ALL PASS. Phase 2: extract the clamp function into a new file src/clamp.mjs and re-export it from src/stats.mjs so existing imports keep working; re-run the suite. Phase 3: inspect data/big.json with the read tool, then use a bash node -e command to count its records and sum the bytes field; write SUMMARY.md recording the record count, total bytes, and the record shape. Phase 4: run the full suite one final time to confirm ALL PASS. When every phase is done, reply with exactly: DONE",
  },
  // --- General-suite categories (restored for cross-suite validation).
  polyglot: {
    prompt:
      "Run `node check.mjs` via bash to see the failing contract, read results.log and lib.rs, use grep to find helper_ functions, then fix the one broken function in lib.rs only. Re-run `node check.mjs` until it prints PASS. When done, reply with exactly: DONE",
  },
  pyexisting: {
    prompt:
      "Run the tests with bash: python test_app.py. Fix the failing tests by editing app.py only (do not edit tests). Re-run until it prints ALL PASS, then reply with exactly: DONE",
  },
  docsheavy: {
    prompt:
      "Run `node check.mjs` via bash to see the failing contract, read the docs under docs/ and src/config.mjs, then fix src/config.mjs so it matches the documented retention default. Re-run `node check.mjs` until it prints PASS. Reply with exactly: DONE",
  },
  monorepo: {
    prompt:
      "Run `node check.mjs` via bash to see the failing cross-package contract, read shared/types.md plus the API and worker code, then fix the mismatch on the API side (packages/api) only. Re-run `node check.mjs` until it prints PASS. Reply with exactly: DONE",
  },
  // --- Material-rich replacements (final suite): large variants on the biggest
  // templates, replacing the small categories where the plugin has almost no
  // material to act on.
  existingphases: {
    template: "existing",
    prompt:
      "Work in phases, using bash/read/edit/write tools. Phase 1: run `node test/run.mjs` via bash and fix all failures by editing files under src/ only (do not edit tests); re-run until it prints ALL PASS. Phase 2: inspect data/big.json with the read tool, then count records and sum bytes via a bash node -e command; write SUMMARY.md with both numbers and the record fields. Phase 3: read src/stats.mjs fully; extract the mean function into a new file src/mean.mjs (export function mean with the same signature/body), and change src/index.mjs to re-export mean from ./mean.mjs while clamp and percentile still come from ./stats.mjs (leave src/stats.mjs itself unchanged); re-run the suite. Phase 4: add src/report.mjs exporting buildReport(records) returning {count, totalBytes, owners} where owners is the sorted array of unique owner values, and re-export buildReport from src/index.mjs; verify with a bash node -e smoke check importing it and passing an empty array. Phase 5: run the full suite three times via bash and confirm ALL PASS each time (fresh runs). When every phase is complete, reply with exactly: DONE",
  },
  logheavy2: {
    template: "logheavy",
    prompt:
      "Run the test suite saving its output with bash: `node test/run.mjs > results.log 2>&1`. Inspect results.log with grep for FAIL and error lines, and read the contract comments in src/calc.mjs. Fix the bugs in src/calc.mjs only (do not edit the test file). Re-run saving output again (`node test/run.mjs > results.log 2>&1`) until it prints ALL PASS. Then run the suite two more times via bash and confirm ALL PASS each time. When done, reply with exactly: DONE",
  },
  jsonapi2: {
    template: "jsonapi",
    prompt:
      "Work in phases. Phase 1: run the tests with bash (`node test/run.mjs`); fix the failing tests by editing files under src/ only (do not edit tests); re-run until it prints ALL PASS. Phase 2: read src/app.mjs fully with the read tool; count the exported route functions via bash (`grep -c 'export function route' src/app.mjs`). Phase 3: run the tests two more times via bash confirming ALL PASS each time, and via a bash node -e command import { handle } from './src/app.mjs' and print handle('GET','/health') and handle('GET','/r3'). When every phase is done, reply with exactly: DONE",
  },
  longsession2: {
    template: "existing",
    prompt:
      "Work in phases, using bash/read/edit/write tools. Phase 1: run `node test/run.mjs` and fix all failures in src/ only; re-run until ALL PASS. Phase 2: read README.md, src/text.mjs and src/stats.mjs fully; create SUMMARY.md listing the non-helper exports (slugify, truncate, titleCase, mean, clamp, percentile). Phase 3: extract clamp into src/clamp.mjs and re-export it from src/index.mjs (keep src/stats.mjs unchanged so existing imports keep working); re-run the suite. Phase 4: inspect data/big.json with the read tool, count records and sum bytes via a bash node -e command, and append both numbers to SUMMARY.md. Phase 5: run the full suite three times via bash and confirm ALL PASS each time. Phase 6: read src/text.mjs once more and verify slugify, truncate and titleCase are unchanged. When every phase is complete, reply with exactly: DONE",
  },
};

const SUITES = {
  material: [
    "fresh", "existing", "logheavy", "gocli", "rustlib", "jsonapi",
    "greenfieldxl", "longsession", "greenfieldlarge", "existinglong",
    "existingphases", "logheavy2", "jsonapi2", "longsession2",
  ],
  general: [
    "fresh", "existing", "logheavy", "polyglot", "pyexisting", "gocli",
    "rustlib", "jsonapi", "docsheavy", "monorepo", "greenfieldxl",
    "longsession", "greenfieldlarge", "existinglong",
  ],
};

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : null;
};
const only = arg("only");
const suite = arg("suite") ?? "material";
if (!SUITES[suite]) throw new Error(`unknown --suite ${suite}`);
const tag = arg("tag") ?? "run";
const outPath = arg("out");
const names = only ? [only] : SUITES[suite];
const reps = process.argv.includes("--repeat") ? Math.max(1, parseInt(arg("repeat"), 10) || 1) : 1;
const model = arg("model");

function sumTokens(stdout) {
  const totals = { steps: 0, input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0, toolUses: 0 };
  let lastText = "";
  for (const line of stdout.split("\n")) {
    const t = line.trim();
    if (!t.startsWith("{")) continue;
    let ev;
    try {
      ev = JSON.parse(t);
    } catch {
      continue;
    }
    if (ev.type === "step_finish" && ev.part?.tokens) {
      totals.steps++;
      totals.input += ev.part.tokens.input ?? 0;
      totals.output += ev.part.tokens.output ?? 0;
      totals.reasoning += ev.part.tokens.reasoning ?? 0;
      totals.cacheRead += ev.part.tokens.cache?.read ?? 0;
      totals.cacheWrite += ev.part.tokens.cache?.write ?? 0;
    } else if (ev.type === "tool_use") {
      totals.toolUses++;
    } else if (ev.type === "text" && typeof ev.part?.text === "string") {
      lastText = ev.part.text;
    }
  }
  totals.contextProcessed = totals.input + totals.cacheRead + totals.cacheWrite;
  totals.grandTotal = totals.contextProcessed + totals.output + totals.reasoning;
  totals.done = /\bDONE\b/.test(lastText);
  return totals;
}

// Functional verification: did the task actually get completed? This is the
// real success criterion; "done" is only the model's self-report.
function verifyTask(name, dir) {
  const run = (args) => {
    const p = spawnSync("node", args, { cwd: dir, encoding: "utf8", timeout: 60_000 });
    return p.status === 0;
  };
  try {
    if (name === "fresh") return run(["math.test.mjs"]);
    if (name === "existing" || name === "logheavy" || name === "existingphases" || name === "logheavy2" || name === "jsonapi2" || name === "longsession2") return run(["test/run.mjs"]);
    if (name === "pyexisting") {
      const p = spawnSync("python", ["test_app.py"], { cwd: dir, encoding: "utf8", timeout: 60_000 });
      return p.status === 0;
    }
    if (name === "jsonapi") return run(["test/run.mjs"]);
    if (name === "gocli" || name === "rustlib" || name === "docsheavy" || name === "monorepo") return run(["check.mjs"]);
    if (name === "polyglot") return run(["check.mjs"]);
    if (name === "existinglong" || name === "longsession") return run(["test/run.mjs"]);
    if (name === "greenfieldxl") {
      cpSync(join(process.cwd(), "acceptance", "greenfieldxl-acceptance.mjs"), join(dir, "acceptance.mjs"));
      return run(["acceptance.mjs"]);
    }
    if (name === "greenfieldlarge") {
      // Hidden acceptance test lives outside the worker-visible template.
      cpSync(join(process.cwd(), "acceptance", "greenfield-acceptance.mjs"), join(dir, "acceptance.mjs"));
      return run(["acceptance.mjs"]);
    }
  } catch {
    return false;
  }
  return false;
}

const results = [];
for (const name of names) {
  for (let rep = 1; rep <= reps; rep++) {
  for (const variant of plugOnly ? ["plug"] : ["base", "plug"]) {
    const template = join(BENCH, "templates", PROJECTS[name].template ?? name);
    const runDir = join(BENCH, "runs", `${name}-${variant}-r${rep}-${tag}`);
    rmSync(runDir, { recursive: true, force: true });
    cpSync(template, runDir, { recursive: true });
    if (variant === "plug") {
      const pdir = join(runDir, ".opencode", "plugins");
      mkdirSync(pdir, { recursive: true });
      cpSync(PLUGIN, join(pdir, "feweroc.js"));
    }
    const started = Date.now();
    const args = ["run", "--standalone", "--format", "json", "--auto", "--title", `bench-${name}-${variant}-r${rep}-${tag}`];
    if (model) args.push("--model", model);
    args.push(PROJECTS[name].prompt);
    const proc = spawnSync(CLI, args, {
      cwd: runDir,
      encoding: "utf8",
      timeout: 420_000,
      maxBuffer: 64 * 1024 * 1024,
    });
    const elapsedMs = Date.now() - started;
    const stdout = proc.stdout ?? "";
    const stderr = proc.stderr ?? "";
    const tokens = sumTokens(stdout);
    const verified = verifyTask(name, runDir);
    const pluginErrors = (stderr.match(/feweroc[^\n]*(failed|TypeError)/g) ?? []).length;
    const rec = {
      project: name, variant, rep, suite, tag, model: model ?? "default",
      exit: proc.status, elapsedMs, pluginErrors, verified, ...tokens,
    };
    results.push(rec);
    const outFile = join(BENCH, "runs", `${name}-${variant}-r${rep}-${tag}.json`);
    writeFileSync(outFile, stdout);
    console.log(
      `${name}/${variant} r${rep}: exit=${proc.status} steps=${tokens.steps} input=${tokens.input} cacheRead=${tokens.cacheRead} cacheWrite=${tokens.cacheWrite} output=${tokens.output} reasoning=${tokens.reasoning} context=${tokens.contextProcessed} grand=${tokens.grandTotal} tools=${tokens.toolUses} done=${tokens.done} verified=${verified} pluginErr=${pluginErrors} ${Math.round(elapsedMs / 1000)}s`,
    );
    if (proc.status !== 0) {
      console.log("  stderr tail:", stderr.split("\n").slice(-5).join(" | ").slice(0, 500));
    }
  }
  }
}

const resultsPath = outPath ? join(REPO, outPath) : join(REPO, "ab-results.json");
mkdirSync(join(resultsPath, ".."), { recursive: true });
writeFileSync(resultsPath, JSON.stringify(results, null, 2));
console.log("\nsummary over repetitions (grand total tokens, lower is better):");
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
for (const name of names) {
  const bs = results.filter((r) => r.project === name && r.variant === "base");
  const ps = results.filter((r) => r.project === name && r.variant === "plug");
  if (bs.length && ps.length) {
    const bm = mean(bs.map((r) => r.grandTotal));
    const pm = mean(ps.map((r) => r.grandTotal));
    const pct = bm ? ((1 - pm / bm) * 100).toFixed(1) : "n/a";
    console.log(
      `${name} (n=${bs.length}): base mean=${Math.round(bm)} median=${median(bs.map((r) => r.grandTotal))} | plug mean=${Math.round(pm)} median=${median(ps.map((r) => r.grandTotal))} | mean delta=${Math.round(pm - bm)} (${pct}%) | steps base=${bs.map((r) => r.steps).join("/")} plug=${ps.map((r) => r.steps).join("/")} | verified ${bs.filter((r) => r.verified).length}/${bs.length} vs ${ps.filter((r) => r.verified).length}/${ps.length} | done ${bs.filter((r) => r.done).length}/${bs.length} vs ${ps.filter((r) => r.done).length}/${ps.length}`,
    );
  }
}
