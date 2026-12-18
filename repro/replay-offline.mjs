#!/usr/bin/env node
// Replay the captured deterministic-benchmark requests through the distributed
// FewerOC artifact and report serialized-request changes.
//
//   node replay-offline.mjs [--plugin ../feweroc.js] [--out replay-results.json]
//
// This measures serialized JSON bytes, not provider tokens. It is a black-box
// check that the published transformations occur on the published requests.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const arg = (n, d = null) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const pluginArg = arg("plugin", "../feweroc.js");
const pluginPath = resolve(pluginArg);
const outPath = resolve(arg("out", "replay-results.json"));
const data = JSON.parse(readFileSync(new URL("./offline-requests.json", import.meta.url), "utf8"));
const { default: plugin } = await import(pathToFileURL(pluginPath).href);

const hooks = new Map();
const kv = new Map();
const ctx = {
  storage: { get: async (k) => kv.get(k), set: async (k, v) => void kv.set(k, v) },
  command: { transform: async (fn) => fn({ add: () => {} }) },
  tool: { transform: async (fn) => fn({ add: () => {} }) },
  session: {
    hook: async (name, fn) => void hooks.set(name, fn),
    context: async () => [],
    prompt: async () => {},
  },
  location: { directory: process.cwd() },
};
await plugin.setup(ctx);
const route = hooks.get("context");
if (!route) throw new Error("plugin did not register a context hook");

const serialize = (e) => JSON.stringify({ system: e.system, messages: e.messages, tools: e.tools, options: e.options });
const resultValues = (e) => e.messages.flatMap((m) => (m.content ?? []).filter((p) => p.type === "tool-result").map((p) => p.result?.value));
const summary = {};
for (const [name, scenario] of Object.entries(data.scenarios)) {
  const history = [{ role: "user", content: [{ type: "text", text: scenario.user }] }];
  let turns = 0, changedTurns = 0, byteGrowthTurns = 0;
  let before = 0, after = 0, handles = 0;
  for (const msg of scenario.turns) {
    history.push(msg);
    if (msg.role !== "tool") continue;
    turns++;
    const event = {
      sessionID: "repro", agent: "build",
      model: { providerID: "repro", id: "repro" },
      system: structuredClone(data.system),
      messages: structuredClone(history),
      tools: structuredClone(data.tools),
      options: {},
    };
    const b = serialize(event).length;
    const beforeVals = resultValues(event);
    await route(event);
    const a = serialize(event).length;
    const afterVals = resultValues(event);
    before += b; after += a;
    if (a > b) byteGrowthTurns++;
    if (JSON.stringify(beforeVals) !== JSON.stringify(afterVals)) changedTurns++;
    handles += (JSON.stringify(event).match(/fw_[0-9a-f]{16}_/g) ?? []).length;
  }
  summary[name] = {
    turns, changedTurns, byteGrowthTurns, handles,
    bytesBefore: before, bytesAfter: after,
    byteReductionPct: before ? +(((1 - after / before) * 100).toFixed(1)) : 0,
  };
  console.log(`${name}: turns=${turns} changed=${changedTurns} bytes ${before} -> ${after} (${summary[name].byteReductionPct}%)`);
}
const tot = Object.values(summary).reduce((a, s) => ({ before: a.before + s.bytesBefore, after: a.after + s.bytesAfter }), { before: 0, after: 0 });
const out = {
  note: "Serialized JSON bytes, not provider tokens. Captured requests are in offline-requests.json.",
  plugin: pluginArg,
  total: { ...tot, byteReductionPct: tot.before ? +(((1 - tot.after / tot.before) * 100).toFixed(1)) : 0 },
  scenarios: summary,
};
writeFileSync(outPath, JSON.stringify(out, null, 2));
console.log(`TOTAL bytes ${tot.before} -> ${tot.after} (${out.total.byteReductionPct}%)`);
console.log(`wrote ${outPath}`);
