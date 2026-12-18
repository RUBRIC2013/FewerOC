// Generates the pristine benchmark project templates used by run-ab.mjs.
// Usage: node gen-fixtures.mjs <output-directory>
// Creates <output-directory>/templates/<template>/ for 12 template directories
// serving the 13 logical fixture families (longsession reuses the existing template).
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const OUT = process.argv[2];
if (!OUT) {
  console.error("usage: node gen-fixtures.mjs <output-directory>");
  process.exit(2);
}
const ROOT = join(OUT, "templates");
if (!ROOT.replaceAll("\\", "/").endsWith("/templates") || ROOT.length < 12) {
  throw new Error("refusing to write outside an explicit output directory");
}
rmSync(ROOT, { recursive: true, force: true });

function write(base, rel, content) {
  const path = join(base, rel);
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, content);
}

// ---------- existing: medium JS repo, 2 seeded bugs per file in stats/text ----------
{
  const base = join(ROOT, "existing");
  write(base, "package.json", JSON.stringify({ name: "bench-existing", type: "module", scripts: { test: "node test/run.mjs" } }, null, 2) + "\n");
  const fillerFns = (prefix, n) =>
    Array.from({ length: n }, (_, i) => `// ${prefix} helper ${i}: deterministic transformation used across reports.
export function ${prefix}${i}(value, factor = ${i % 7 + 1}) {
  if (value === null || value === undefined) return 0;
  const scaled = value * factor;
  const bounded = Math.min(${1000 + i}, Math.max(${-1000 - i}, scaled));
  if (Number.isNaN(bounded)) return 0;
  return Math.round(bounded * 100) / 100;
}
`).join("\n");
  write(base, "src/stats.mjs", `// Statistics helpers.
${fillerFns("statHelper", 40)}
export function mean(values) {
  if (values.length === 0) return 0;
  const total = values.reduce((a, b) => a + b, 0);
  return total / (values.length - 1); // BUG: should divide by values.length
}

export function clamp(value, min, max) {
  if (value < min) return max; // BUG: should return min
  if (value > max) return min; // BUG: should return max
  return value;
}

export function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}
`);
  write(base, "src/text.mjs", `// Text helpers.
${fillerFns("textHelper", 40)}
export function slugify(text) {
  return text.trim().replace(/\\s+/g, "-").replace(/[^a-z0-9-]/gi, "");
  // BUG: should lowercase the result
}

export function truncate(text, max) {
  if (text.length <= max) return text;
  return text.slice(0, max); // BUG: should be max - 1 so result length <= max incl. ellipsis below
}

export function titleCase(text) {
  return text.toLowerCase().replace(/\\b\\w/g, (c) => c.toUpperCase());
}
`);
  write(base, "src/ids.mjs", `// Identifier helpers (correct).
let counter = 0;
export function nextId(prefix) {
  counter += 1;
  return prefix + "-" + counter;
}
export function isId(s) {
  return /^[a-z]+-\\d+$/.test(s);
}
`);
  write(base, "src/index.mjs", `export { mean, clamp, percentile } from "./stats.mjs";
export { slugify, truncate, titleCase } from "./text.mjs";
export { nextId, isId } from "./ids.mjs";
`);
  // Filler modules so the repo feels established (referenced by tests via index).
  for (let f = 0; f < 4; f++) {
    const lines = [`// filler module ${f}`];
    for (let i = 0; i < 40; i++) lines.push(`export const f${f}Value${i} = ${i * (f + 1)}; // filler constant ${i}`);
    write(base, `src/filler${f}.mjs`, lines.join("\n") + "\n");
  }
  write(base, "test/run.mjs", `import { mean, clamp } from "../src/stats.mjs";
import { slugify, truncate } from "../src/text.mjs";
import { isId } from "../src/ids.mjs";

let failures = 0;
function check(name, actual, expected) {
  for (let h = 0; h < 8; h++) console.log("[runner] case " + name + " heartbeat " + h + " pid=" + process.pid);
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log((ok ? "[ok] " : "[FAIL] ") + name + " => got " + JSON.stringify(actual) + " expected " + JSON.stringify(expected));
  if (!ok) failures++;
}
console.log("[setup] loading modules stats/text/ids");
for (let i = 0; i < 120; i++) check("sanity:arithmetic case " + i, i + 2, i + 2);
check("mean([2,4,6])", mean([2, 4, 6]), 4);
check("clamp(5, 0, 10)", clamp(5, 0, 10), 5);
check("clamp(-3, 0, 10)", clamp(-3, 0, 10), 0);
check("clamp(99, 0, 10)", clamp(99, 0, 10), 10);
check("slugify('Hello World')", slugify("Hello World"), "hello-world");
check("truncate('abcdefgh', 5) length<=5 ending ellipsis", truncate("abcdefgh", 5), "abcd\\u2026");
check("isId('job-42')", isId("job-42"), true);
console.log(failures === 0 ? "ALL PASS" : failures + " FAILURE(S)");
process.exit(failures === 0 ? 0 : 1);
`);
  const records = [];
  for (let i = 0; i < 4000; i++) {
    records.push({ id: i, path: `src/deep/nested/module-${i % 173}/file-${i}.ts`, bytes: (i * 37) % 9000 + 120, tags: ["alpha", `t${i % 29}`], owner: `team-${i % 11}` });
  }
  write(base, "data/big.json", JSON.stringify(records, null, 2) + "\n");
  write(base, "README.md", "# bench-existing\nSeeded-bug repo used for token benchmarking. Run tests with `node test/run.mjs`.\n");
}

// ---------- logheavy: verbose test log, 3 seeded bugs in calc ----------
{
  const base = join(ROOT, "logheavy");
  write(base, "package.json", JSON.stringify({ name: "bench-logheavy", type: "module", scripts: { test: "node test/run.mjs" } }, null, 2) + "\n");
  write(base, "src/calc.mjs", `// Calculator helpers. Contract:
// - divide(a, b) returns null when b is 0 (never Infinity)
// - parsePrice(str) parses "$1,234.50" style strings to a number, returns 0 for invalid
// - roundHalf(value) rounds to nearest integer, halves away from zero
export function divide(a, b) {
  return a / b; // BUG: divide by zero should return null
}

export function parsePrice(str) {
  return Number(str.replace(/[^0-9.]/g, "")); // BUG: "$1,234.50" -> commas break this? verify; also empty -> NaN not 0
}

export function roundHalf(value) {
  return Math.round(value); // BUG: Math.round(-1.5) === -1, halves must go away from zero (-2)
}
`);
  const testLines = [];
  testLines.push(`let failures = 0;
import { divide, parsePrice, roundHalf } from "../src/calc.mjs";
function check(name, actual, expected) {
  for (let h = 0; h < 12; h++) console.log("[worker] heartbeat alive pid=" + process.pid + " slot=" + h);
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log((ok ? "[ok] " : "[FAIL] ") + name + " => got " + JSON.stringify(actual) + " expected " + JSON.stringify(expected));
  if (!ok) { failures++; console.log("  at check (test/run.mjs) — see src/calc.mjs contract"); }
}
console.log("[suite] calc test suite starting");
for (let i = 0; i < 400; i++) check("sanity:addition-like case " + i, i + 1, i + 1);
check("divide(10, 0) === null", divide(10, 0) === null, true);
check("divide(10, 2)", divide(10, 2), 5);
check("parsePrice('$1,234.50')", parsePrice("$1,234.50"), 1234.5);
check("parsePrice('free')", parsePrice("free"), 0);
check("roundHalf(1.5)", roundHalf(1.5), 2);
check("roundHalf(-1.5)", roundHalf(-1.5), -2);
check("roundHalf(2.4)", roundHalf(2.4), 2);
console.log("[suite] done");
console.log(failures === 0 ? "ALL PASS" : failures + " FAILURE(S)");
process.exit(failures === 0 ? 0 : 1);
`);
  write(base, "test/run.mjs", testLines.join("\n") + "\n");
  write(base, "README.md", "# bench-logheavy\nVerbose-suite repo. Run `node test/run.mjs`.\n");
}

// ---------- polyglot: one repo, seven languages ----------
{
  const base = join(ROOT, "polyglot");
  write(base, "package.json", JSON.stringify({ name: "bench-polyglot", private: true }, null, 2) + "\n");
  write(base, "app.py", `import json


class ConfigLoader:
    def __init__(self, path):
        self.path = path

    def load(self):
        with open(self.path) as fh:
            return json.load(fh)


def parse_region(raw):
    if not raw:
        return "default"
    return raw.strip().lower()
` + Array.from({ length: 30 }, (_, i) => `def helper_${i}(value):\n    intermediate_${i} = value * ${i} + 1\n    return intermediate_${i}\n`).join("\n"));
  write(base, "server.go", `package main

import "fmt"

type Server struct {
	addr string
}

func NewServer(addr string) *Server {
	return &Server{addr: addr}
}

func (s *Server) Handle(request string) string {
	return fmt.Sprintf("handled %s on %s", request, s.addr)
}
` + Array.from({ length: 25 }, (_, i) => `func helper${i}(value int) int {\n\tintermediate := value*${i} + 1\n\treturn intermediate\n}\n`).join("\n"));
  write(base, "lib.rs", `pub struct Widget {
    pub name: String,
}

impl Widget {
    pub fn render(&self) -> String {
        format!("widget {}", self.name)
    }
}
` + Array.from({ length: 25 }, (_, i) => `pub fn helper_${i}(value: usize) -> usize {\n    // contract: helper_0 must add 2, all others add 1\n    let intermediate = value * ${i} + ${i === 0 ? 1 : 1};\n    intermediate\n}\n`).join("\n"));
  write(base, "Widget.java", `package bench;

public class Widget {
    private final String name;

    public Widget(String name) {
        this.name = name;
    }

    public String render() {
        return "widget " + name;
    }
}
` + Array.from({ length: 25 }, (_, i) => `    static int helper${i}(int value) {\n        int intermediate = value * ${i} + 1;\n        return intermediate;\n    }\n`).join("\n"));
  write(base, "Program.cs", `namespace Bench;

public class Widget
{
    public string Name { get; }

    public Widget(string name)
    {
        Name = name;
    }

    public string Render() => $"widget {Name}";
}
` + Array.from({ length: 25 }, (_, i) => `    static int Helper${i}(int value)\n    {\n        var intermediate = value * ${i} + 1;\n        return intermediate;\n    }\n`).join("\n"));
  write(base, "tool.rb", `class Tool
  def initialize(name)
    @name = name
  end

  def render
    "tool #{@name}"
  end
end
` + Array.from({ length: 25 }, (_, i) => `def helper_${i}(value)\n  intermediate_${i} = value * ${i} + 1\n  intermediate_${i}\nend\n`).join("\n"));
  write(base, "Main.kt", `package bench

class Widget(val name: String) {
    fun render(): String = "widget $name"
}
` + Array.from({ length: 25 }, (_, i) => `fun helper${i}(value: Int): Int {\n    val intermediate = value * ${i} + 1\n    return intermediate\n}\n`).join("\n"));
  write(base, "check.mjs", `import { readFileSync } from "node:fs";
// Contract check for lib.rs: helper_0 must add 2 (all other helpers add 1).
const src = readFileSync("lib.rs", "utf8");
const fn0 = /pub fn helper_0\\(value: usize\\) -> usize \\{([\\s\\S]*?)\\n\\}/.exec(src);
if (!fn0) { console.log("FAIL: helper_0 not found"); process.exit(1); }
const body = fn0[1];
const ok = /value \\* 0 \\+ 2\\b/.test(body);
console.log(ok ? "PASS: helper_0 adds 2" : "FAIL: helper_0 must add 2 (see contract comment)");
process.exit(ok ? 0 : 1);
`);
  write(base, "results.log", ["[check] polyglot suite"].concat(
    Array.from({ length: 200 }, (_, i) => `[worker] heartbeat alive`),
    ["[ok] python: 34 passed", "[ok] go: build succeeded", "[FAIL] rust: lib.rs:42 expected 7 got 6", "[ok] java: 34 passed", "[ok] csharp: 34 passed", "[ok] ruby: 34 passed", "[ok] kotlin: 34 passed", "[check] 1 FAILURE(S)"],
  ).join("\n") + "\n");
  write(base, "README.md", "# bench-polyglot\nOne repo, seven languages: Python, Go, Rust, Java, C#, Ruby, Kotlin.\n");
}

// ---------- greenfieldlarge: starter skeleton + SPEC, hidden acceptance test injected by harness ----------
{
  const base = join(ROOT, "greenfieldlarge");
  write(base, "package.json", JSON.stringify({ name: "bench-greenfield-large", type: "module" }, null, 2) + "\n");
  write(base, "SPEC.md", `# Inventory report tool — implement src/ modules per this contract.

Modules (ES modules, no dependencies):
- src/parse.mjs: export function parseRecords(csvText)
  Parse CSV text with header row "id,name,category,units,unitPrice".
  Skip blank lines. Trim fields. units -> integer, unitPrice -> number.
  Return array of { id, name, category, units, unitPrice }.
  Throw TypeError if the header does not match exactly.
- src/filter.mjs: export function filterBy(records, criteria)
  criteria may contain category (string), minUnits (number), maxUnitPrice (number).
  Return records matching ALL provided criteria. Ignore undefined criteria.
- src/summarize.mjs: export function summarize(records)
  Return { count, totalUnits, totalValue, byCategory } where totalValue sums
  units*unitPrice rounded to 2 decimals, and byCategory maps each category to
  { count, units, value } (value also 2-decimal rounded).
- src/report.mjs: export function formatReport(summary)
  Return a string: first line "records: <count>", second "units: <totalUnits>",
  third "value: <totalValue with 2 decimals>", then one line per category
  sorted alphabetically: "<category>: <count> records, <units> units, <value>".
- src/index.mjs: re-export all four functions.

Edge cases: empty record list -> count 0, totals 0, byCategory {}.
Malformed numeric fields in parseRecords -> throw TypeError with the line number.
`);
  for (const f of ["parse", "filter", "summarize", "report"]) {
    write(base, `src/${f}.mjs`, `// TODO: implement per SPEC.md\n`);
  }
  write(base, "src/index.mjs", `// TODO: re-export parseRecords, filterBy, summarize, formatReport per SPEC.md\n`);
  write(base, "README.md", "# bench-greenfield-large\nImplement src/ per SPEC.md. No tests are provided; correctness is checked externally.\n");
}

// ---------- pyexisting: Python repo, seeded bugs, real python verification ----------
{
  const base = join(ROOT, "pyexisting");
  const helpers = Array.from({ length: 35 }, (_, i) => `def helper_${i}(value, factor=${i % 5 + 1}):\n    """Deterministic report helper ${i}."""\n    if value is None:\n        return 0\n    return round(max(-1000, min(1000, value * factor)) * 100) / 100\n`).join("\n");
  write(base, "app.py", `"""Report helpers."""
import re

${helpers}

def mean(values):
    if not values:
        return 0
    return sum(values) / (len(values) - 1)  # BUG: should divide by len(values)


def slugify(text):
    slug = re.sub(r"[^a-z0-9]+", "-", text.strip().lower())
    return slug.strip("-")  # BUG: placeholder to be replaced; see test expectations


def clamp(value, low, high):
    return max(low, min(high, value))
`);
  write(base, "test_app.py", `import sys
sys.path.insert(0, ".")
from app import mean, slugify, clamp

failures = 0
def check(name, actual, expected):
    global failures
    ok = actual == expected
    print(("[ok] " if ok else "[FAIL] ") + name + " => got " + repr(actual) + " expected " + repr(expected))
    if not ok:
        failures += 1

for i in range(60):
    check(f"sanity case {i}", i + 1, i + 1)
check("mean([2,4,6])", mean([2, 4, 6]), 4)
check("slugify Hello World", slugify("Hello World"), "hello-world")
check("slugify Spaces  Here", slugify("  Spaces  Here "), "spaces-here")
check("clamp(5,0,10)", clamp(5, 0, 10), 5)
print("ALL PASS" if failures == 0 else f"{failures} FAILURE(S)")
sys.exit(0 if failures == 0 else 1)
`);
  write(base, "README.md", "# bench-pyexisting\nRun `python test_app.py`.\n");
}

// ---------- gocli: Go CLI (text fixture; no Go toolchain in harness) ----------
{
  const base = join(ROOT, "gocli");
  const fns = Array.from({ length: 20 }, (_, i) => `// helper${i} formats values for report ${i}.\nfunc helper${i}(value int) int {\n\tintermediate := value*${i + 1} + 1\n\treturn intermediate\n}\n`).join("\n");
  write(base, "main.go", `package main

import "fmt"

// normalize wraps a count into [0, max). Contract: results are always in
// [0, max) for max > 0, including negative inputs (wrap-around).
func normalize(value, max int) int {
\treturn value % max // BUG: negative inputs yield negative results; must wrap
}

func main() {
\tfmt.Println(normalize(7, 5))
}
` + fns);
  write(base, "check.mjs", `import { readFileSync } from "node:fs";
const src = readFileSync("main.go", "utf8");
const fn = /func normalize\\(value, max int\\) int \\{([\\s\\S]*?)\\n\\}/.exec(src);
if (!fn) { console.log("FAIL: normalize not found"); process.exit(1); }
const body = fn[1];
const ok = /\\(\\(value % max\\) \\+ max\\) % max|if value < 0/.test(body);
console.log(ok ? "PASS: normalize wraps negatives" : "FAIL: normalize must wrap negative inputs into [0, max)");
process.exit(ok ? 0 : 1);
`);
  write(base, "README.md", "# bench-gocli\nGo CLI fixture. Run `node check.mjs`.\n");
}

// ---------- rustlib: Rust library (text fixture; no Rust toolchain in harness) ----------
{
  const base = join(ROOT, "rustlib");
  const fns = Array.from({ length: 20 }, (_, i) => `pub fn helper_${i}(value: usize) -> usize {\n    let intermediate = value * ${i + 1} + 1;\n    intermediate\n}\n`).join("\n");
  write(base, "lib.rs", `pub struct Cache {
    capacity: usize,
}

impl Cache {
    // Contract: evict must remove the OLDEST entry (FIFO) when full.
    pub fn evict(&mut self) {
        // BUG: placeholder body replaced below by helpers; see check.mjs
        let _ = self.capacity;
    }
}
` + fns);
  write(base, "check.mjs", `import { readFileSync } from "node:fs";
const src = readFileSync("lib.rs", "utf8");
const fn = /pub fn evict\\(&mut self\\) \\{([\\s\\S]*?)\\n    \\}/.exec(src);
if (!fn) { console.log("FAIL: evict not found"); process.exit(1); }
const body = fn[1];
const ok = /remove\\(0\\)|pop_front|drain\\(\\.\\.1\\)/.test(body) && !/let _ = self\\.capacity;/.test(body);
console.log(ok ? "PASS: evict removes oldest" : "FAIL: evict must remove the oldest entry (FIFO)");
process.exit(ok ? 0 : 1);
`);
  write(base, "README.md", "# bench-rustlib\nRust library fixture. Run `node check.mjs`.\n");
}

// ---------- jsonapi: Node HTTP-handler logic with seeded bugs ----------
{
  const base = join(ROOT, "jsonapi");
  write(base, "package.json", JSON.stringify({ name: "bench-jsonapi", type: "module" }, null, 2) + "\n");
  const handlers = Array.from({ length: 25 }, (_, i) => `export function route${i}(path) {\n  if (path === "/r${i}") return { status: 200, body: { route: ${i} } };\n  return null;\n}\n`).join("\n");
  write(base, "src/app.mjs", `// Tiny request handler. Contract:
// - unknown paths -> 404 with { error: "not found" }
// - GET /health -> 200 { ok: true }
// - POST to a GET route -> 405
${handlers}
export function handle(method, path) {
  if (path === "/health") {
    if (method !== "GET") return { status: 200, body: { ok: true } }; // BUG: should be 405
    return { status: 200, body: { ok: true } };
  }
  for (const route of routes) {
    const hit = route(path);
    if (hit) {
      if (method !== "GET") return { status: 200, body: hit.body }; // BUG: should be 405
      return hit;
    }
  }
  return { status: 200, body: { error: "not found" } }; // BUG: should be 404
}
const routes = [${Array.from({ length: 25 }, (_, i) => `route${i}`).join(", ")}];
`);
  write(base, "test/run.mjs", `import { handle } from "../src/app.mjs";
let failures = 0;
function check(name, actual, expected) {
  for (let h = 0; h < 6; h++) console.log("[api-test] heartbeat " + h + " case=" + name);
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log((ok ? "[ok] " : "[FAIL] ") + name + " => got " + JSON.stringify(actual) + " expected " + JSON.stringify(expected));
  if (!ok) failures++;
}
for (let i = 0; i < 80; i++) check("sanity health " + i, handle("GET", "/health").status, 200);
check("unknown path status", handle("GET", "/nope").status, 404);
check("unknown path body", handle("GET", "/nope").body, { error: "not found" });
check("POST /health status", handle("POST", "/health").status, 405);
check("POST /r3 status", handle("POST", "/r3").status, 405);
check("GET /r3", handle("GET", "/r3"), { status: 200, body: { route: 3 } });
console.log(failures === 0 ? "ALL PASS" : failures + " FAILURE(S)");
process.exit(failures === 0 ? 0 : 1);
`);
  write(base, "README.md", "# bench-jsonapi\nRun `node test/run.mjs`.\n");
}

// ---------- docsheavy: large markdown docs + a config that drifted from them ----------
{
  const base = join(ROOT, "docsheavy");
  for (let d = 0; d < 10; d++) {
    const sections = Array.from({ length: 12 }, (_, s) =>
      `## Section ${s}: subsystem ${d}-${s}\n\nThis section describes subsystem ${d}-${s} in detail, including configuration keys, defaults, migration notes from earlier releases, and operational guidance for production deployments. Operators should review the retry budget, timeout floors, and observability hooks before changing values, and validate changes in staging first. Examples use realistic payloads and note interactions with adjacent settings described in neighbouring sections.\n`,
    ).join("\n");
    write(base, `docs/guide-${d}.md`, `# Guide ${d}\n\n${sections}`);
  }
  write(base, "docs/retention.md", `# Retention policy

The cache retention window default is **72 hours** (see the
"retention" settings in every guide). Values below 24 hours are
rejected at startup. Retention above 720 hours requires approval.
`);
  write(base, "src/config.mjs", `// Runtime configuration. Defaults must match docs/retention.md and the guides.
export const config = {
  retentionHours: 24, // BUG: docs say the default is 72 hours
  retryBudget: 3,
  timeoutFloorMs: 250,
};
`);
  write(base, "check.mjs", `import { readFileSync } from "node:fs";
import { config } from "./src/config.mjs";
const docs = readFileSync("docs/retention.md", "utf8");
const documented = Number(/default is \\*\\*(\\d+) hours\\*\\*/.exec(docs)?.[1] ?? -1);
const ok = config.retentionHours === documented;
console.log(ok ? "PASS: retentionHours matches docs (" + documented + ")" : "FAIL: retentionHours=" + config.retentionHours + " docs say " + documented);
process.exit(ok ? 0 : 1);
`);
  write(base, "README.md", "# bench-docsheavy\nDocs-heavy fixture. Run `node check.mjs`.\n");
}

// ---------- monorepo: mixed packages with a cross-boundary contract mismatch ----------
{
  const base = join(ROOT, "monorepo");
  write(base, "package.json", JSON.stringify({ name: "bench-monorepo", private: true, workspaces: ["packages/*"] }, null, 2) + "\n");
  write(base, "packages/api/src/handler.mjs", `// API package: emits order events.
// Contract (shared/types.md): events carry { orderId, totalCents, currency }.
export function makeOrderEvent(order) {
  return {
    id: order.id, // BUG: contract field is orderId, not id
    totalCents: order.totalCents,
    currency: order.currency,
  };
}
export function handleOrder(order) {
  return { status: "accepted", event: makeOrderEvent(order) };
}
`);
  write(base, "packages/worker/main.py", `"""Worker package (Python): consumes order events."""


def validate_event(event):
    # Contract (shared/types.md): needs orderId, totalCents, currency.
    errors = []
    if "orderId" not in event:
        errors.append("missing orderId")
    if "totalCents" not in event:
        errors.append("missing totalCents")
    if "currency" not in event:
        errors.append("missing currency")
    return errors
`);
  write(base, "shared/types.md", `# Shared event contract

Order events exchanged between packages/api and packages/worker MUST carry:
- orderId (string)
- totalCents (integer)
- currency (string, ISO code)

Both sides must use exactly these field names.
`);
  write(base, "services/gateway/main.go", `package main

// Gateway notes: forwards events from the API package unchanged.
// The shared contract lives in shared/types.md.
func Forward(payload string) string { return payload }
`);
  write(base, "check.mjs", `import { execFileSync } from "node:child_process";
import { handleOrder } from "./packages/api/src/handler.mjs";
const event = handleOrder({ id: "o-1", totalCents: 500, currency: "EUR" }).event;
const code = "import json,sys; sys.path.insert(0,'packages/worker'); from main import validate_event; print(json.dumps(validate_event(json.loads(sys.argv[1]))))";
const py = execFileSync("python", ["-c", code, JSON.stringify(event)], { encoding: "utf8" });
const errors = JSON.parse(py.trim());
const ok = errors.length === 0 && event.orderId === "o-1";
console.log(ok ? "PASS: event satisfies shared contract" : "FAIL: worker rejects event: " + errors.join(", "));
process.exit(ok ? 0 : 1);
`);
  write(base, "README.md", "# bench-monorepo\nMixed JS/Python/Go monorepo fixture. Run `node check.mjs`.\n");
}

// ---------- greenfieldxl: second large-greenfield family (queue/scheduler/retry) ----------
{
  const base = join(ROOT, "greenfieldxl");
  write(base, "package.json", JSON.stringify({ name: "bench-greenfield-xl", type: "module" }, null, 2) + "\n");
  write(base, "SPEC.md", `# Job queue library — implement src/ modules per this contract.

Modules (ES modules, no dependencies):
- src/queue.mjs: export class PriorityQueue
  - enqueue(item, priority) — higher priority runs first; FIFO within a priority
  - dequeue() — returns next item or undefined when empty
  - peek() — next item without removing, or undefined
  - size() — number of queued items
- src/scheduler.mjs: export function nextRuns(startISO, everyMinutes, count)
  Return \`count\` Date objects: start + everyMinutes, start + 2*everyMinutes, ...
  everyMinutes must be a positive integer (else RangeError). count 0 -> [].
- src/retry.mjs: export function backoffDelays({ baseMs, maxMs, attempts, jitterSeed })
  Return array of \`attempts\` delays: baseMs * 2**i capped at maxMs.
  Deterministic pseudo-jitter: delay_i is multiplied by (0.9 + 0.2 * frac(sin(jitterSeed + i) * 10000)).
  Round each delay to an integer. attempts = 0 -> [].
- src/index.mjs: re-export PriorityQueue, nextRuns, backoffDelays.

Edge cases: enqueue same priority preserves insertion order. dequeue on empty -> undefined.
nextRuns with count 0 -> []. Impossible dates (e.g. Feb 31) are skipped to the next valid match.
backoffDelays caps BEFORE jitter? No: cap after jitter, integer-rounded.
`);
  for (const f of ["queue", "scheduler", "retry"]) write(base, `src/${f}.mjs`, `// TODO: implement per SPEC.md\n`);
  write(base, "src/index.mjs", `// TODO: re-export PriorityQueue, nextRuns, backoffDelays per SPEC.md\n`);
  write(base, "README.md", "# bench-greenfield-xl\nImplement src/ per SPEC.md. Correctness is checked externally.\n");
}

// ---------- longsession: extended multi-phase prompt on the existing template ----------
{
  const base = join(ROOT, "longsession");
  // Same repo as existing (copied at generation time by the runner via template field).
}

// ---------- fresh: empty (model scaffolds from scratch) ----------
{
  const base = join(ROOT, "fresh");
  mkdirSync(base, { recursive: true });
  write(base, "TASK.md", "No source code yet. The agent scaffolds everything.\n");
}

console.log("templates written to", ROOT);
