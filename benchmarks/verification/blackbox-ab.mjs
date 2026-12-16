#!/usr/bin/env node
// FewerOC black-box A/B harness.
// Runs the same task in a pristine project copy, with and without the plugin,
// using your installed OpenCode CLI, and reports provider-reported token totals.
// No FewerOC implementation source is required.
//
// Usage:
//   node blackbox-ab.mjs --template <dir> --prompt "<task>" --model <provider/model> [--repeat 3]
//                        [--cli <path-to-opencode>] [--plugin <path-to-feweroc.js>] [--out results.json]
//
// Notes:
// - The template directory is copied fresh for every episode.
// - Verification is up to you: run your project's tests after each episode.
// - This measures your workload; it will not reproduce the published fixtures.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_PLUGIN = resolve(HERE, "..", "..", "feweroc.js");

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const template = arg("template");
const prompt = arg("prompt");
const model = arg("model");
const repeat = Number(arg("repeat", "3"));
const cli = arg("cli", process.platform === "win32" ? "opencode.cmd" : "opencode");
const plugin = arg("plugin", DEFAULT_PLUGIN);
const out = arg("out", "blackbox-results.json");

if (!template || !prompt || !model) {
  console.error("Required: --template <dir> --prompt \"<task>\" --model <provider/model>");
  process.exit(2);
}
if (!existsSync(plugin)) {
  console.error(`Plugin file not found: ${plugin}`);
  process.exit(2);
}

const TMP = join(process.cwd(), ".feweroc-blackbox");
const parse = (stdout) => {
  const t = { steps: 0, input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 };
  for (const line of stdout.split("\n")) {
    const s = line.trim();
    if (!s.startsWith("{")) continue;
    let ev;
    try { ev = JSON.parse(s); } catch { continue; }
    if (ev.type === "step_finish" && ev.part?.tokens) {
      t.steps++;
      t.input += ev.part.tokens.input ?? 0;
      t.output += ev.part.tokens.output ?? 0;
      t.reasoning += ev.part.tokens.reasoning ?? 0;
      t.cacheRead += ev.part.tokens.cache?.read ?? 0;
      t.cacheWrite += ev.part.tokens.cache?.write ?? 0;
    }
  }
  t.grandTotal = t.input + t.output + t.reasoning + t.cacheRead + t.cacheWrite;
  return t;
};

const results = [];
for (let rep = 1; rep <= repeat; rep++) {
  for (const variant of ["base", "plug"]) {
    const dir = join(TMP, `${variant}-r${rep}`);
    rmSync(dir, { recursive: true, force: true });
    cpSync(template, dir, { recursive: true });
    if (variant === "plug") {
      const pdir = join(dir, ".opencode", "plugins");
      mkdirSync(pdir, { recursive: true });
      cpSync(plugin, join(pdir, "feweroc.js"));
    }
    const args = ["run", "--standalone", "--format", "json", "--auto",
      "--title", `feweroc-blackbox-${variant}-r${rep}`, "--model", model, prompt];
    const started = Date.now();
    const p = spawnSync(cli, args, { cwd: dir, encoding: "utf8", timeout: 600_000, maxBuffer: 64 * 1024 * 1024, shell: process.platform === "win32" });
    const tokens = parse(p.stdout ?? "");
    const rec = { variant, rep, exit: p.status, elapsedMs: Date.now() - started, ...tokens };
    results.push(rec);
    console.log(`${variant} r${rep}: exit=${p.status} steps=${tokens.steps} input=${tokens.input} cacheRead=${tokens.cacheRead} output=${tokens.output} reasoning=${tokens.reasoning} grand=${tokens.grandTotal} ${Math.round(rec.elapsedMs / 1000)}s`);
    if (p.status !== 0) console.log("  stderr:", (p.stderr ?? "").split("\n").slice(-3).join(" | ").slice(0, 300));
  }
}
const base = results.filter((r) => r.variant === "base");
const plug = results.filter((r) => r.variant === "plug");
const sum = (xs, f) => xs.reduce((a, x) => a + f(x), 0);
const b = sum(base, (r) => r.grandTotal);
const p = sum(plug, (r) => r.grandTotal);
const savings = b ? (1 - p / b) * 100 : 0;
console.log(`\nPOOLED: base=${b} plug=${p} savings=${savings.toFixed(1)}% (n=${repeat} pairs)`);
writeFileSync(out, JSON.stringify({ template, model, repeat, results, pooled: { base: b, plug: p, savingsPct: +savings.toFixed(2) } }, null, 2));
console.log(`Wrote ${out}`);
