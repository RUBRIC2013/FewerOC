// Public verifier for the 1.5.1 two-model evidence.
// Usage: node benchmarks/verification/verify-v151.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "data", "v151");
const MODELS = {
  deepseek: { id: "deepinfra/deepseek-ai/DeepSeek-V4-Flash-0731", prices: { input: 0.06, output: 0.18, cache: 0.015 } },
  nemotron: { id: "deepinfra/nvidia/NVIDIA-Nemotron-3.5-Lightning", prices: { input: 0.06, output: 0.16, cache: 0.03 } },
};
const sum = (xs, f) => xs.reduce((a, x) => a + f(x), 0);
const pct = (b, p) => (b ? (1 - p / b) * 100 : 0);
const mean = (xs) => (xs.length ? sum(xs, (x) => x) / xs.length : 0);
const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
function bootstrap(records, clusterOf, draws = 10000, seed = 42) {
  const clusters = new Map();
  for (const r of records) {
    const key = clusterOf(r);
    const pair = clusters.get(key) ?? [0, 0];
    if (r.variant === "base") pair[0] += r.grandTotal;
    else pair[1] += r.grandTotal;
    clusters.set(key, pair);
  }
  const tot = [...clusters.values()];
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648), s / 2147483648);
  const out = [];
  for (let d = 0; d < draws; d++) {
    let a = 0, b = 0;
    for (let i = 0; i < tot.length; i++) {
      const [x, y] = tot[Math.floor(rnd() * tot.length)];
      a += x;
      b += y;
    }
    out.push(pct(a, b));
  }
  out.sort((x, y) => x - y);
  return { clusters: tot.length, p025: +out[250].toFixed(3), median: +out[5000].toFixed(3), p975: +out[9750].toFixed(3) };
}
function analyze(recs, pricesFor, clusterOf, pairKey, perCategoryKey = (r) => r.project) {
  const base = recs.filter((r) => r.variant === "base");
  const plug = recs.filter((r) => r.variant === "plug");
  const bTok = sum(base, (r) => r.grandTotal);
  const pTok = sum(plug, (r) => r.grandTotal);
  const cats = [...new Set(recs.map(perCategoryKey))];
  const perCategory = {};
  for (const c of cats) {
    const b = sum(base.filter((r) => perCategoryKey(r) === c), (r) => r.grandTotal);
    const p = sum(plug.filter((r) => perCategoryKey(r) === c), (r) => r.grandTotal);
    perCategory[c] = { baseTokens: b, plugTokens: p, savingsPct: +pct(b, p).toFixed(2) };
  }
  const bm = new Map(base.map((r) => [pairKey(r), r]));
  const pairs = plug.filter((r) => bm.has(pairKey(r))).map((p) => ({ b: bm.get(pairKey(p)), p }));
  const verified = pairs.filter((x) => x.b.verified && x.p.verified);
  const pairedCompletion = {
    bothVerified: verified.length,
    baseOnly: pairs.filter((x) => x.b.verified && !x.p.verified).length,
    pluginOnly: pairs.filter((x) => !x.b.verified && x.p.verified).length,
    neitherVerified: pairs.filter((x) => !x.b.verified && !x.p.verified).length,
  };
  const cost = (r) => {
    const p = pricesFor(r);
    return (r.input * p.input + r.cacheRead * p.cache + r.output * p.output) / 1e6;
  };
  const bCost = sum(base, cost);
  const pCost = sum(plug, cost);
  const baseVerified = base.filter((r) => r.verified).length;
  const plugVerified = plug.filter((r) => r.verified).length;
  return {
    episodes: recs.length,
    baseTokens: bTok,
    plugTokens: pTok,
    tokensSaved: bTok - pTok,
    pooledSavingsPct: +pct(bTok, pTok).toFixed(2),
    ci95: bootstrap(recs, clusterOf),
    unweightedMeanCategorySavingsPct: +mean(Object.values(perCategory).map((c) => c.savingsPct)).toFixed(2),
    verifiedPairs: verified.length,
    verifiedPairSavingsPct: +pct(sum(verified, (x) => x.b.grandTotal), sum(verified, (x) => x.p.grandTotal)).toFixed(2),
    medianPairSavingsPct: +median(verified.map((x) => pct(x.b.grandTotal, x.p.grandTotal))).toFixed(2),
    pairedCompletion,
    completion: {
      baseVerified,
      baseTotal: base.length,
      plugVerified,
      plugTotal: plug.length,
      pluginErrors: sum(recs, (r) => r.pluginErrors || 0),
      nonzeroExit: recs.filter((r) => r.exit !== 0).length,
    },
    means: {
      stepsBase: +mean(base.map((r) => r.steps)).toFixed(2),
      stepsPlug: +mean(plug.map((r) => r.steps)).toFixed(2),
      wallMsBase: Math.round(mean(base.map((r) => r.elapsedMs))),
      wallMsPlug: Math.round(mean(plug.map((r) => r.elapsedMs))),
      medianWallMsBase: Math.round(median(base.map((r) => r.elapsedMs))),
      medianWallMsPlug: Math.round(median(plug.map((r) => r.elapsedMs))),
    },
    costUsdEst: {
      base: +bCost.toFixed(4),
      plug: +pCost.toFixed(4),
      savedPct: +pct(bCost, pCost).toFixed(2),
      perVerifiedSuccess: {
        base: +(bCost / Math.max(1, baseVerified)).toFixed(5),
        plug: +(pCost / Math.max(1, plugVerified)).toFixed(5),
        savedPct: +pct(bCost / Math.max(1, baseVerified), pCost / Math.max(1, plugVerified)).toFixed(2),
      },
    },
    perCategory,
  };
}

const out = { generatedBy: "benchmarks/verification/verify-v151.mjs", models: {} };
const all = [];
for (const [key, m] of Object.entries(MODELS)) {
  const priceFor = () => m.prices;
  out.models[key] = { model: m.id, suites: {} };
  for (const suite of ["material", "general"]) {
    const recs = JSON.parse(readFileSync(join(DATA, `${suite}-${key}.json`), "utf8")).map((r) => ({ ...r, modelKey: key }));
    if (recs.length !== 560) throw new Error(`${suite}-${key}: expected 560 records, got ${recs.length}`);
    all.push(...recs);
    out.models[key].suites[suite] = analyze(
      recs,
      priceFor,
      (r) => r.project,
      (r) => `${r.project}|${r.rep}|${r.tag}`,
    );
  }
  const combined = all.filter((r) => r.modelKey === key);
  out.models[key].combined = analyze(
    combined,
    priceFor,
    (r) => r.project,
    (r) => `${r.project}|${r.rep}|${r.tag}`,
  );
}
const priceByModel = (r) => MODELS[r.modelKey].prices;
out.all = analyze(
  all,
  priceByModel,
  (r) => `${r.modelKey}|${r.suite}|${r.project}`,
  (r) => `${r.modelKey}|${r.project}|${r.rep}|${r.tag}`,
  (r) => `${r.modelKey}|${r.suite}|${r.project}`,
);
writeFileSync(join(HERE, "stats-v151.json"), JSON.stringify(out, null, 2));
for (const [key, m] of Object.entries(out.models)) {
  console.log(`\n== ${key} ==`);
  for (const suite of ["material", "general"]) {
    const s = m.suites[suite];
    console.log(`${suite}: pooled=${s.pooledSavingsPct}% CI=${s.ci95.p025}..${s.ci95.p975} verified=${s.completion.plugVerified}/${s.completion.plugTotal} errors=${s.completion.pluginErrors}`);
  }
  console.log(`combined: pooled=${m.combined.pooledSavingsPct}% CI=${m.combined.ci95.p025}..${m.combined.ci95.p975}`);
}
console.log(`\n== all ==`);
console.log(`episodes=${out.all.episodes} pooled=${out.all.pooledSavingsPct}% CI=${out.all.ci95.p025}..${out.all.ci95.p975} saved=${out.all.tokensSaved} cost=$${out.all.costUsdEst.base}/$${out.all.costUsdEst.plug}`);
