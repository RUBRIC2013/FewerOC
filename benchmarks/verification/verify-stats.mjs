#!/usr/bin/env node
// FewerOC public evidence verifier.
// Recomputes every published benchmark statistic from the raw episode records
// shipped in ../data/. No dependencies; Node 20+ (builtins only).
//
//   node verify-stats.mjs            # prints a summary and writes stats.json
//
// Method notes:
// - Pooled savings = 1 - (sum plug grandTotal / sum base grandTotal).
// - "grandTotal" is the provider-reported per-episode total: input + cache.read
//   + cache.write + output + reasoning, summed from step_finish events.
// - 95% CI is a project-cluster bootstrap (10,000 draws, seeded LCG) so repeated
//   tasks within a project are not treated as independent samples.
// - Median paired saving uses base/plug pairs matched by project+repeat+batch.
// - Monetary figures are ESTIMATES from recorded provider list prices, not invoices.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "data");

// Recorded DeepInfra list prices for deepseek-ai/DeepSeek-V4-Flash-0731 at
// validation time, USD per 1M tokens. Reasoning is billed as output.
const PRICE = { input: 0.06, cacheRead: 0.015, cacheWrite: 0.06, output: 0.18 };

const load = (name) => JSON.parse(readFileSync(join(DATA, name), "utf8"));
const sum = (xs, f) => xs.reduce((a, x) => a + f(x), 0);
const mean = (xs) => (xs.length ? sum(xs, (x) => x) / xs.length : 0);
const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (base, plug) => (base ? (1 - plug / base) * 100 : 0);

function bootstrapCI(records, draws = 10000, seed = 12345) {
  const cats = [...new Set(records.map((r) => r.project))];
  const tot = cats.map((c) => {
    const rs = records.filter((r) => r.project === c);
    return [sum(rs.filter((r) => r.variant === "base"), (r) => r.grandTotal),
            sum(rs.filter((r) => r.variant === "plug"), (r) => r.grandTotal)];
  });
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648), s / 2147483648);
  const out = [];
  for (let d = 0; d < draws; d++) {
    let a = 0, b = 0;
    for (let i = 0; i < cats.length; i++) { const [x, y] = tot[Math.floor(rnd() * cats.length)]; a += x; b += y; }
    out.push(pct(a, b));
  }
  out.sort((x, y) => x - y);
  return { p025: out[Math.floor(draws * 0.025)], median: out[Math.floor(draws * 0.5)], p975: out[Math.floor(draws * 0.975)] };
}

function suite(records) {
  const base = records.filter((r) => r.variant === "base");
  const plug = records.filter((r) => r.variant === "plug");
  const bTok = sum(base, (r) => r.grandTotal);
  const pTok = sum(plug, (r) => r.grandTotal);
  const cats = [...new Set(records.map((r) => r.project))];
  const perCategory = Object.fromEntries(cats.map((c) => {
    const b = sum(base.filter((r) => r.project === c), (r) => r.grandTotal);
    const p = sum(plug.filter((r) => r.project === c), (r) => r.grandTotal);
    return [c, { episodes: records.filter((r) => r.project === c).length, baseTokens: b, plugTokens: p, savingsPct: +pct(b, p).toFixed(2) }];
  }));
  const key = (r) => `${r.project}|${r.rep}|${r.batch}`;
  const bm = new Map(base.map((r) => [key(r), r]));
  const pairs = plug.filter((r) => bm.has(key(r))).map((p) => ({ base: bm.get(key(p)), plug: p }));
  const verified = pairs.filter((p) => p.base.verified && p.plug.verified);
  const pairSavings = verified.map((p) => pct(p.base.grandTotal, p.plug.grandTotal));
  const vBase = sum(verified, (p) => p.base.grandTotal);
  const vPlug = sum(verified, (p) => p.plug.grandTotal);
  const cost = (rs) => sum(rs, (r) => (r.input * PRICE.input + r.cacheRead * PRICE.cacheRead + r.cacheWrite * PRICE.cacheWrite + r.output * PRICE.output + r.reasoning * PRICE.output) / 1e6);
  const bCost = cost(base), pCost = cost(plug);
  return {
    episodes: records.length,
    requests: sum(records, (r) => r.steps),
    baseTokens: bTok,
    plugTokens: pTok,
    totalTokens: bTok + pTok,
    pooledSavingsPct: +pct(bTok, pTok).toFixed(2),
    ci95: Object.fromEntries(Object.entries(bootstrapCI(records)).map(([k, v]) => [k, +v.toFixed(2)])),
    unweightedMeanCategorySavingsPct: +mean(Object.values(perCategory).map((c) => c.savingsPct)).toFixed(2),
    pairedVerified: {
      pairs: verified.length,
      baseTokens: vBase,
      plugTokens: vPlug,
      savingsPct: +pct(vBase, vPlug).toFixed(2),
      medianPairSavingsPct: +median(pairSavings).toFixed(2),
    },
    completion: {
      baseVerified: base.filter((r) => r.verified).length,
      baseTotal: base.length,
      plugVerified: plug.filter((r) => r.verified).length,
      plugTotal: plug.length,
      baseDoneMarker: base.filter((r) => r.done).length,
      plugDoneMarker: plug.filter((r) => r.done).length,
      pluginErrors: sum(records, (r) => r.pluginErrors || 0),
      nonzeroExit: records.filter((r) => r.exit !== 0).length,
    },
    means: {
      steps: { base: +mean(base.map((r) => r.steps)).toFixed(2), plug: +mean(plug.map((r) => r.steps)).toFixed(2) },
      toolCalls: { base: +mean(base.map((r) => r.toolUses)).toFixed(2), plug: +mean(plug.map((r) => r.toolUses)).toFixed(2) },
      wallMs: { base: Math.round(mean(base.map((r) => r.elapsedMs))), plug: Math.round(mean(plug.map((r) => r.elapsedMs))) },
      outputTokens: { base: Math.round(mean(base.map((r) => r.output))), plug: Math.round(mean(plug.map((r) => r.output))) },
      cacheReadTokens: { base: Math.round(mean(base.map((r) => r.cacheRead))), plug: Math.round(mean(plug.map((r) => r.cacheRead))) },
    },
    costUsdEst: {
      base: +bCost.toFixed(4),
      plug: +pCost.toFixed(4),
      savedPct: +pct(bCost, pCost).toFixed(2),
      perVerifiedSuccess: {
        base: +(bCost / Math.max(1, base.filter((r) => r.verified).length)).toFixed(5),
        plug: +(pCost / Math.max(1, plug.filter((r) => r.verified).length)).toFixed(5),
      },
      priceBasis: "DeepInfra list prices recorded during validation (USD/1M): input 0.06, cache read 0.015, cache write 0.06, output 0.18; reasoning billed as output. ESTIMATES, not invoices.",
    },
    perCategory,
    notRecorded: ["per-episode admission counts", "per-episode recovery/expand counts", "per-reducer savings attribution (only aggregate ablation evidence exists)"],
  };
}

const general = suite(load("general.json"));
const material = suite(load("material.json"));
const offline = load("offline.json");
const deterministic = {
  scenarios: Object.keys(offline.scenarios).length,
  baseEstTokens: offline.total.baseEst,
  plugEstTokens: offline.total.plugEst,
  savingsPct: +pct(offline.total.baseEst, offline.total.plugEst).toFixed(2),
  baseBytes: offline.total.baseBytes,
  plugBytes: offline.total.plugBytes,
  bytesSavingsPct: +pct(offline.total.baseBytes, offline.total.plugBytes).toFixed(2),
  invariantViolations: offline.violations,
  scenariosDetail: offline.scenarios,
  estimatorNote: "Estimated with FewerOC's internal interval estimator and a bytes/4 cross-check; not provider-reported counts.",
};

const combined = {
  episodes: general.episodes + material.episodes,
  totalTokens: general.totalTokens + material.totalTokens,
  pluginErrors: general.completion.pluginErrors + material.completion.pluginErrors,
  requests: general.requests + material.requests,
};

const out = {
  schemaVersion: 1,
  generatedBy: "benchmarks/verification/verify-stats.mjs",
  method: "Recomputed directly from benchmarks/data/{general,material}.json (provider-reported step_finish totals). Pooled = ratio of totals. CI = project-cluster bootstrap, 10,000 seeded draws.",
  combined,
  general,
  material,
  deterministic,
};
writeFileSync(join(HERE, "stats.json"), JSON.stringify(out, null, 2));
console.log(JSON.stringify({
  combined,
  general: { pooled: general.pooledSavingsPct, ci: general.ci95, episodes: general.episodes },
  material: { pooled: material.pooledSavingsPct, ci: material.ci95, episodes: material.episodes },
  deterministic: { savingsPct: deterministic.savingsPct, violations: deterministic.invariantViolations },
}, null, 2));
