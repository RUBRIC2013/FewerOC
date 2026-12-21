/*! FewerOC 1.5.6 | FewerOC Proprietary Freeware — Free for personal and commercial use.
 * Not open source. Full terms: LICENSE.txt in this release (or the project's Releases page).
 * Redistribution, resale, sublicensing, and competing-product incorporation are restricted.
 * Provided "AS IS", without warranty. All rights not expressly granted are reserved. */

// src/index.ts
import { readFile, realpath, stat } from "node:fs/promises";
import * as path2 from "node:path";

// src/artifacts.ts
import { createHash } from "node:crypto";
import * as path from "node:path";
var MAX_ARTIFACT_CHARS = 1e6;
var MAX_TOTAL_CHARS = 4e6;
var MAX_ARTIFACTS = 200;
var ARTIFACT_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
function digestOf(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
function makeHandle(text, toolName) {
  const clean = toolName.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 24) || "tool";
  return `fw_${digestOf(text).slice(0, 16)}_${text.length}_${clean}`;
}
function parseHandle(handle) {
  const m = /^(?:fw|tw)_([0-9a-f]{16})_(\d+)_(.+)$/.exec(handle.trim());
  if (!m) return null;
  return { digest16: m[1], length: Number(m[2]), toolName: m[3] };
}
function normDir(p) {
  const r = path.resolve(p);
  return process.platform === "win32" ? r.toLowerCase() : r;
}
function isAuthorized(artifact, auth) {
  if (!auth || typeof auth.sessionID !== "string" || !auth.sessionID) return false;
  if (typeof auth.projectDir !== "string" || !auth.projectDir) return false;
  if (artifact.sessionID !== auth.sessionID) return false;
  return normDir(artifact.projectDir) === normDir(auth.projectDir);
}
var ArtifactStore = class {
  map = /* @__PURE__ */ new Map();
  totalChars = 0;
  /** Optional durable layer (ctx.storage). Fire-and-forget writes; reads verify. */
  persist = null;
  loadDurable = null;
  put(text, meta) {
    if (!meta.sessionID || !meta.projectDir) return null;
    if (typeof text !== "string" || text.length > MAX_ARTIFACT_CHARS) return null;
    const handle = makeHandle(text, meta.toolName);
    const existing = this.map.get(handle);
    if (existing) {
      return isAuthorized(existing, meta) ? handle : null;
    }
    while (this.map.size >= MAX_ARTIFACTS || this.totalChars + text.length > MAX_TOTAL_CHARS) {
      const oldest = this.map.keys().next().value;
      if (!oldest) break;
      const old = this.map.get(oldest);
      if (old) this.totalChars -= old.text.length;
      this.map.delete(oldest);
    }
    const artifact = { ...meta, text, storedAt: Date.now() };
    this.map.set(handle, artifact);
    this.totalChars += text.length;
    try {
      this.persist?.(handle, artifact);
    } catch {
    }
    return handle;
  }
  /** Authorized lookup; expired entries are removed. */
  get(handle, auth) {
    const a = this.map.get(handle);
    if (!a) return null;
    if (Date.now() - a.storedAt > ARTIFACT_TTL_MS) {
      this.map.delete(handle);
      this.totalChars -= a.text.length;
      return null;
    }
    return isAuthorized(a, auth) ? a : null;
  }
  async getAsync(handle, auth) {
    const local = this.get(handle, auth);
    if (local) return local;
    if (!this.loadDurable) return null;
    try {
      const durable = await this.loadDurable(handle);
      if (!durable || !isAuthorized(durable, auth)) return null;
      if (Date.now() - durable.storedAt > ARTIFACT_TTL_MS) return null;
      if (!verify(handle, durable.text)) return null;
      this.put(durable.text, durable);
      return this.get(handle, auth);
    } catch {
      return null;
    }
  }
  size() {
    return this.map.size;
  }
  chars() {
    return this.totalChars;
  }
  /** Test/diagnostics: purge everything. */
  clear() {
    this.map.clear();
    this.totalChars = 0;
  }
};
function verify(handle, text) {
  const parsed = parseHandle(handle);
  if (!parsed) return false;
  return parsed.length === text.length && digestOf(text).startsWith(parsed.digest16);
}
function sliceLines(text, startLine, endLine, capChars = 16e3) {
  const lines = text.split("\n");
  const total = lines.length;
  let from = startLine && startLine > 0 ? Math.floor(startLine) : 1;
  let to = endLine && endLine >= from ? Math.floor(endLine) : total;
  from = Math.min(from, total);
  to = Math.min(to, total);
  let slice = lines.slice(from - 1, to).join("\n");
  let truncated = false;
  if (slice.length > capChars) {
    truncated = true;
    const cut = slice.lastIndexOf("\n", capChars);
    slice = cut > 0 ? slice.slice(0, cut) : slice.slice(0, capChars);
    to = from - 1 + slice.split("\n").length;
  }
  return { text: slice, totalLines: total, fromLine: from, toLine: to, truncated };
}
function pathFromToolInput(input) {
  if (!input || typeof input !== "object") return void 0;
  const o = input;
  for (const key of ["filePath", "file_path", "path", "file", "target"]) {
    const v = o[key];
    if (typeof v === "string" && v.length > 0 && v.length < 1024) return v;
  }
  return void 0;
}

// src/config.ts
var ROUTER_CONFIG = {
  policy: "guarded",
  toolPruning: true,
  reasonThrottle: true,
  recentProtected: 4,
  minGainTokens: 128,
  minGainFraction: 0.05,
  thresholdTextSource: 768,
  thresholdResult: 512,
  deadlineMs: 1500,
  debug: false
};
function parseConfig(_options) {
  return { ...ROUTER_CONFIG };
}

// src/estimate.ts
var LOWER_FACTOR = 0.8;
var UPPER_FACTOR = 1.22;
var BLOCK_SLACK = 6;
function intervalFor(est, blocks = 1) {
  return {
    est,
    lower: Math.floor(est * LOWER_FACTOR),
    upper: Math.ceil(est * UPPER_FACTOR) + BLOCK_SLACK * Math.max(1, blocks)
  };
}
function wordTokensAt(text, start, end) {
  let total = 0;
  let segStart = start;
  for (let i = start; i <= end; i++) {
    if (i !== end && text.charCodeAt(i) !== 95) continue;
    const len = i - segStart;
    if (len > 0) {
      let humps = 1;
      let prev = text.charCodeAt(segStart);
      for (let j = segStart + 1; j < i; j++) {
        const c = text.charCodeAt(j);
        if (c >= 65 && c <= 90 && prev >= 97 && prev <= 122) humps++;
        if (c >= 48 && c <= 57 && (prev >= 65 && prev <= 90 || prev >= 97 && prev <= 122)) humps++;
        if (c >= 65 && c <= 90 && prev >= 48 && prev <= 57) humps++;
        prev = c;
      }
      const byLen = Math.ceil(len / 5);
      total += humps > byLen ? humps : byLen;
    }
    segStart = i + 1;
  }
  return total > 0 ? total : 1;
}
function isAsciiWhitespace(c) {
  return c === 32 || c >= 9 && c <= 13;
}
function isNonAsciiWhitespace(cp) {
  return cp > 127 && /\s/u.test(String.fromCodePoint(cp));
}
function estimateTokens(text) {
  if (!text) return 0;
  let tokens = 0;
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text.charCodeAt(i);
    const cp = c > 127 ? text.codePointAt(i) : c;
    const whitespace = isAsciiWhitespace(c) || c > 127 && isNonAsciiWhitespace(cp);
    if (whitespace) {
      const start = i;
      let newlines = 0;
      while (i < n) {
        const d = text.charCodeAt(i);
        if (isAsciiWhitespace(d)) {
          if (d === 10) newlines++;
          i++;
        } else if (d > 127) {
          const dcp = text.codePointAt(i);
          if (isNonAsciiWhitespace(dcp)) i += dcp > 65535 ? 2 : 1;
          else break;
        } else break;
      }
      tokens += (i - start) / 10 + newlines * 0.4;
    } else if (c >= 65 && c <= 90 || c >= 97 && c <= 122) {
      const start = i;
      i++;
      while (i < n) {
        const d = text.charCodeAt(i);
        if (d >= 65 && d <= 90 || d >= 97 && d <= 122 || d >= 48 && d <= 57 || d === 95) i++;
        else break;
      }
      tokens += wordTokensAt(text, start, i);
    } else if (c >= 48 && c <= 57) {
      const start = i;
      i++;
      while (i < n) {
        const d = text.charCodeAt(i);
        if (d >= 48 && d <= 57) i++;
        else break;
      }
      tokens += Math.max(1, Math.ceil((i - start) / 3));
    } else {
      i += cp > 65535 ? 2 : 1;
      if (cp >= 4352 && cp <= 4607 || cp >= 11904 && cp <= 42191 || cp >= 44032 && cp <= 55203 || cp >= 63744 && cp <= 64255 || cp >= 65072 && cp <= 65135 || cp >= 65280 && cp <= 65376 || cp >= 131072) {
        tokens += 1;
      } else if (cp > 127) {
        tokens += 0.7;
      } else {
        tokens += 1;
      }
    }
  }
  return Math.ceil(tokens);
}
function textOfValue(value) {
  if (typeof value === "string") return value;
  if (value == null) return "";
  try {
    return JSON.stringify(value) ?? "";
  } catch {
    return String(value);
  }
}

// src/lines.ts
var ANSI = /\x1b(?:\[[0-9;?]*[ -\/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|\([0-9A-B])/g;
function stripAnsi(text) {
  return text.includes("\x1B") ? text.replace(ANSI, "") : text;
}
function toLines(text) {
  const raw = text.replace(/\r\n/g, "\n").split("\n");
  return raw.map((line) => {
    if (!line.includes("\r")) return line;
    const segments = line.split("\r").filter((s) => s.length > 0);
    return segments.length ? segments[segments.length - 1] : line;
  });
}
function joinLines(lines) {
  return lines.join("\n");
}
var PROGRESS = /^(?:\s*(?:\d{1,3}%\s*$|[⠁⠂⠄⡀⢀⠠⠐⠈⣾⣽⣻⣟⡿⣿⣯⣷]+\s*$|\d+%\s*[-=<>*#]{3,}.*$|\d+\s*\/\s*\d+\s+\[\s*[-=<>*#]*\]\s*$|[-=<>*#]{4,}\s*\d+%.*$))/;
function isProgressLine(line) {
  const t = line.trim();
  if (!t) return false;
  if (/^(error|warn|failed|fail|traceback|exception)/i.test(t)) return false;
  return PROGRESS.test(line) || /[⠁⠂⠄⡀⢀⠠⠐⠈⣾⣽⣻⣟⡿⣿⣯⣷]/.test(t) && t.length < 80 && !/[A-Za-z]{4,}/.test(t);
}
var ERRORISH = /\b(error|exception|traceback|assert(?:ion)?|panic|fatal|failed|FAIL(?:ED|URE)?\b|✗|✘|×)\b|:\d+(?::\d+)?\s*[:\-]\s*(error|warning)/i;
var LOCATION = /\b[\w./\\-]+\.[A-Za-z]{1,10}:\d+(?::\d+)?\b|\b[\w./\\-]+:\d+:\d+\b/;
var DIAGNOSTIC_VALUE = /\b(expected|actual|want|got)\b[^.\n]{0,60}\b\d|expected[^.\n]{0,60}\bgot\b|\b\d+\s*(?:!=|==|<=|>=|<|>)\s*\d+/;
var CODE_TOKEN = /\b[A-Z][A-Z0-9]+(?:[-_][A-Z0-9]+)+\b|\b0x[0-9a-fA-F]{4,}\b|\b[0-9a-f]{12,}\b/;
function isImportantLine(line) {
  if (ERRORISH.test(line)) return true;
  if (/\b(warning|warn)\b/i.test(line)) return true;
  if (LOCATION.test(line)) return true;
  if (DIAGNOSTIC_VALUE.test(line)) return true;
  if (CODE_TOKEN.test(line)) return true;
  if (/\bexit(?:ed)?\b[^.\n]{0,20}\b(?:code|status)\b/i.test(line)) return true;
  if (/^\s*at\s+\S+\s*\(/.test(line)) return true;
  if (/^\s*File\s+"[^"]+",\s*line\s+\d+/.test(line)) return true;
  if (/\b\d+\s+(failed|failing|errors?)\b/i.test(line) && /\b\d+\s+(passed|passing|tests?)\b/i.test(line)) return true;
  if (/\b\d+\s+(passed|skipped|todo)\b/i.test(line)) return true;
  return false;
}
function firstMeaningfulLine(text, max = 140) {
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (t) return t.length > max ? t.slice(0, max - 1) + "\u2026" : t;
  }
  return "";
}
function statusLine(text) {
  for (const line of text.split("\n")) {
    if (/\bexit(?:ed)?\s+(?:code|status)\s*[:=]?\s*-?\d+/i.test(line)) return line.trim().slice(0, 140);
  }
  return "";
}

// src/history.ts
function foldRecord(toolName, original, estTokens) {
  const parts = [`[feweroc: ${toolName} result, ${estTokens} tok in original, folded in this view]`];
  const status = statusLine(original);
  if (status) parts.push(status);
  const first = firstMeaningfulLine(original);
  if (first) parts.push(first);
  return parts.join(" \xB7 ");
}

// src/record.ts
function tryParseJson(text) {
  const t = text.trim();
  if (!(t.startsWith("[") || t.startsWith("{"))) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(t) };
  } catch {
    return { ok: false };
  }
}
function isPlainObject(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function schemaOnceRows(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 2e4) return null;
  if (!value.every(isPlainObject)) return null;
  const cols = Object.keys(value[0]);
  if (cols.length === 0 || cols.length > 24) return null;
  const colSet = new Set(cols);
  for (const row of value) {
    const keys = Object.keys(row);
    if (keys.length !== cols.length || !keys.every((k) => colSet.has(k))) return null;
  }
  const lines = [`rows=${value.length} cols=${cols.join(",")} (tab-separated JSON values; empty=missing)`];
  for (const row of value) {
    lines.push(cols.map((c) => c in row ? JSON.stringify(row[c]) : "").join("	"));
  }
  return lines.join("\n");
}
function jsonlSchemaOnce(text) {
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length < 20 || lines.length > 2e4) return null;
  const rows = [];
  for (const line of lines) {
    try {
      const v = JSON.parse(line);
      if (!isPlainObject(v)) return null;
      rows.push(v);
    } catch {
      return null;
    }
  }
  return schemaOnceRows(rows);
}
function recordLoom(text) {
  const parsed = tryParseJson(text);
  if (!parsed.ok) return jsonlSchemaOnce(text);
  const candidates = [];
  const rows = schemaOnceRows(parsed.value);
  if (rows) candidates.push(rows);
  candidates.push(JSON.stringify(parsed.value));
  let best = null;
  for (const c of candidates) {
    if (c.length < text.length && (!best || c.length < best.length)) best = c;
  }
  return best;
}

// src/shell.ts
var MIN_FREQUENT = 4;
var SEVERITY = (l) => {
  const m = /^\s*(?:\[[^\]]*\]\s*)?(TRACE|DEBUG|INFO|NOTICE|WARN(?:ING)?|ERROR|FATAL|CRITICAL)\b/i.exec(l);
  return m ? m[1].toUpperCase().replace("WARNING", "WARN") : "";
};
function lineShape(l) {
  return l.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z?/g, "#T").replace(/\b\d+(?:\.\d+)?\b/g, "#").replace(/[0-9a-f]{8,}/gi, "#").replace(/\b(pid|worker|slot|thread|task|case|step|batch|id)=?\s?\S+/gi, "$1=#");
}
function cullPatternRepetition(lines, minShape = 5) {
  const out = [];
  let culled = 0;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || isImportantLine(line)) {
      out.push(line);
      i++;
      continue;
    }
    const shape = lineShape(line);
    const sev = SEVERITY(line);
    let j = i + 1;
    while (j < lines.length && lines[j].trim() !== "" && !isImportantLine(lines[j]) && SEVERITY(lines[j]) === sev && lineShape(lines[j]) === shape) {
      j++;
    }
    const run = j - i;
    if (run >= minShape) {
      out.push(line);
      out.push(`[\u2026 ${run - 1} similar ${sev || "lines"} \u2026]`);
      culled += run - 1;
    } else {
      for (let k = i; k < j; k++) out.push(lines[k]);
    }
    i = j;
  }
  return { lines: out, culled };
}
function cullRepetition(lines) {
  const out = [];
  let blanks = 0;
  let culled = 0;
  for (const line of lines) {
    if (line.trim() === "") {
      blanks++;
      if (blanks > 1) {
        culled++;
        continue;
      }
    } else {
      blanks = 0;
    }
    out.push(line);
  }
  const consec = [];
  for (let i = 0; i < out.length; i++) {
    const line = out[i];
    let run = 1;
    while (i + 1 < out.length && out[i + 1] === line && line.trim() !== "") {
      run++;
      i++;
    }
    consec.push(line);
    if (run > 1) {
      consec.push(`[feweroc: repeated \xD7${run} total]`);
      culled += run - 1;
    }
  }
  const counts = /* @__PURE__ */ new Map();
  for (const l of consec) if (l.trim()) counts.set(l, (counts.get(l) ?? 0) + 1);
  const frequent = new Set([...counts].filter(([, n]) => n >= MIN_FREQUENT).map(([l]) => l));
  if (frequent.size) {
    const seen = /* @__PURE__ */ new Set();
    const result = [];
    const footer = [];
    for (const l of consec) {
      if (frequent.has(l)) {
        if (seen.has(l)) {
          culled++;
          continue;
        }
        seen.add(l);
      }
      result.push(l);
    }
    for (const l of frequent) footer.push(`[feweroc: \xD7${counts.get(l)} ${truncate(l, 120)}]`);
    result.push(...footer);
    return { lines: result, culled };
  }
  return { lines: consec, culled };
}
function truncate(s, n) {
  const t = s.trim();
  return t.length > n ? t.slice(0, n - 1) + "\u2026" : t;
}
function shellSieve(raw, allowOmission) {
  let text = stripAnsi(raw);
  let lines = toLines(text);
  const before = lines.length;
  lines = lines.filter((l) => !isProgressLine(l));
  const { lines: exactCulled } = cullRepetition(lines);
  const looksStructured = /^\s*[[{]/.test(text) && lines.length > 0 && lines.filter((l) => l.trim()).slice(0, 20).every((l) => /^\s*[[{]/.test(l));
  const culledResult = looksStructured ? { lines: exactCulled, culled: 0 } : cullPatternRepetition(exactCulled);
  const { lines: culledLines } = culledResult;
  lines = culledLines;
  let omission = false;
  if (allowOmission && lines.length > 120) {
    const head = lines.slice(0, 25);
    const tail = lines.slice(-25);
    const middle = lines.slice(25, -25);
    const keptMiddle = middle.filter((l) => isImportantLine(l));
    const status = statusLine(text);
    const omitted = middle.length - keptMiddle.length;
    if (omitted > 0) {
      omission = true;
      const marker = `[feweroc: omitted ${omitted} middle lines in this view]`;
      lines = [...head, marker, ...keptMiddle, ...status && !tail.some((l) => l.includes(status)) ? [status] : [], ...tail];
    }
  }
  const out = joinLines(lines);
  void before;
  return { text: out, omission };
}

// src/source.ts
var DECLARATION = /^\s{0,80}(?:(?:@[\w.]+|(?:export|declare|default|async|pub(?:\([^)]*\))?|public|private|protected|internal|static|final|abstract|sealed|open|override|suspend|inline|extern|virtual|unsafe|constexpr|partial|local))\s+)*(?:#(?:include|define|pragma|if|endif|import)\b|function|class|interface|type|enum|struct|trait|impl|module|namespace|protocol|extension|record|object|union|def(?:module|protocol|impl|macro|p)?|fn|func|fun|sub|method|proc|macro|template|typedef|using|import|from|require|include|package|library|data|newtype|val|var|let|const|event|delegate|operator|constructor|init|companion|case|exports?)\b|^\s*(?:SELECT|INSERT|CREATE|ALTER|DROP)\s/i;
function isDeclarationLine(line) {
  const t = line.replace(/^\s*\d+\s*[:|]\s?/, "");
  const indent = t.length - t.trimStart().length;
  const stripped = t.trimStart();
  if (/^(const|let|var|val)\b/.test(stripped)) return indent <= 1;
  if (DECLARATION.test(t)) return true;
  if (/^\s{0,12}(?:[A-Za-z_][\w<>.,[\] ]*\s+)?[A-Za-z_]\w*\s*\([^)]*\)\s*(?::\s*[\w<>.,[\]]+\s*)?\{/.test(t)) return true;
  if (/^\s*[\w.']+\s*(?:<-|=)\s*function\b/.test(t)) return true;
  if (/^\s*[\w']+\s*::/.test(t)) return true;
  return false;
}
function declarationLines(text, max = 12) {
  const out = [];
  for (const line of text.split("\n")) {
    if (isDeclarationLine(line)) {
      const clean = line.replace(/^\s*\d+\s*[:|]\s?/, "").trim();
      if (clean) out.push(clean.slice(0, 160));
      if (out.length >= max) break;
    }
  }
  return out;
}
function isCommentLine(line) {
  const t = line.replace(/^\s*\d+\s*[:|]\s?/, "").trimStart();
  return t.startsWith("//") || t.startsWith("#") || t.startsWith("/*") || t.startsWith("*");
}
function syntaxShear(text) {
  const lines = text.split("\n");
  const total = lines.length;
  if (total < 30 || lines.some((l) => l.length > 4e3)) {
    return { text, changed: false, keptLines: total, totalLines: total };
  }
  const keep = /* @__PURE__ */ new Set();
  lines.forEach((l, i) => {
    if (isDeclarationLine(l)) keep.add(i);
  });
  if (keep.size === 0) return { text, changed: false, keptLines: total, totalLines: total };
  lines.forEach((l, i) => {
    if (keep.has(i) || !isCommentLine(l)) return;
    for (let j = i + 1; j <= Math.min(i + 3, total - 1); j++) {
      if (keep.has(j)) {
        keep.add(i);
        break;
      }
      if (lines[j].trim() !== "") break;
    }
  });
  const out = [];
  let omitted = 0;
  for (let i = 0; i < total; i++) {
    if (keep.has(i)) {
      if (omitted > 0) {
        out.push(`[\u2026 ${omitted} lines omitted \u2026]`);
        omitted = 0;
      }
      out.push(lines[i]);
    } else {
      omitted++;
    }
  }
  if (omitted > 0) out.push(`[\u2026 ${omitted} lines omitted \u2026]`);
  const joined = joinLines(out);
  const changed = joined.length < text.length * 0.6;
  return changed ? { text: joined, changed: true, keptLines: keep.size, totalLines: total } : { text, changed: false, keptLines: total, totalLines: total };
}

// src/stats.ts
function emptyStats() {
  return {
    seen: 0,
    admitted: 0,
    rejected: {},
    baselineEst: 0,
    committedEst: 0,
    committedRequests: 0,
    expandCalls: 0,
    byModule: {},
    lastReason: "init",
    updatedAt: 0,
    viewLog: [],
    readCounts: {}
  };
}
function moduleStat(stats, name) {
  let m = stats.byModule[name];
  if (!m) {
    m = { parts: 0, gainedEst: 0, expansions: 0 };
    stats.byModule[name] = m;
  }
  return m;
}
function isSuspended(stats, module) {
  const m = stats.byModule[module];
  if (!m) return false;
  if (m.parts >= 8 && m.expansions >= 3 && m.expansions / m.parts > 0.3) return true;
  if (m.parts >= 3 && m.expansions >= 2 && m.expansions / m.parts >= 0.5) return true;
  return false;
}
function formatStatus(stats, policy) {
  const seen = Math.max(0, stats.seen);
  const admitted = Math.max(0, stats.admitted);
  const committed = Math.max(0, stats.committedRequests);
  const saved = stats.baselineEst - stats.committedEst;
  const savedPct = stats.baselineEst > 0 ? saved / stats.baselineEst * 100 : 0;
  const admittedPct = seen > 0 ? admitted / seen * 100 : 0;
  const avgSaved = committed > 0 ? saved / committed : 0;
  const n = (v) => Math.round(v).toLocaleString("en-US");
  const lines = [
    `FewerOC status \u2014 local estimate since last reset (not provider-reported tokens)`,
    `policy=${policy} \xB7 counters are shared across sessions in this profile`,
    `requests seen=${n(seen)} \xB7 optimized=${n(admitted)} (${admittedPct.toFixed(1)}%) \xB7 committed=${n(committed)}`,
    `estimated tokens saved\u2248${n(saved)} (${savedPct.toFixed(1)}% of baseline on optimized requests)`,
    `baseline on optimized requests\u2248${n(stats.baselineEst)} \xB7 committed\u2248${n(stats.committedEst)} \xB7 average saved/optimized request\u2248${n(avgSaved)}`,
    `expand calls=${n(stats.expandCalls)} \xB7 last decision=${stats.lastReason}`
  ];
  const mods = Object.entries(stats.byModule).sort((a, b) => b[1].gainedEst - a[1].gainedEst || a[0].localeCompare(b[0])).map(([k, v]) => `${k}: parts=${v.parts} gained\u2248${n(v.gainedEst)} expansions=${v.expansions}${isSuspended(stats, k) ? " (suspended)" : ""}`);
  if (mods.length) lines.push("modules (top span contributors first):", ...mods.map((m) => `  ${m}`));
  const rej = Object.entries(stats.rejected).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, v]) => `${k}=${v}`);
  if (rej.length) lines.push(`rejections: ${rej.join(" ")}`);
  lines.push("Note: OpenCode exposes no exact tokenizer to plugins; figures are conservative same-request estimates, not provider-reported counts or whole-task guarantees.");
  return lines.join("\n");
}

// src/textquarry.ts
var STOP = /* @__PURE__ */ new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "have",
  "will",
  "your",
  "you",
  "are",
  "what",
  "when",
  "which",
  "then",
  "than",
  "into",
  "about",
  "need",
  "want",
  "please",
  "using",
  "use",
  "code",
  "file",
  "task"
]);
var PROTECTED = /\b(must|never|required|warning|error|deprecated|caution|note:|important|do not|don't|always|only if)\b/i;
function queryTerms(userText) {
  const words = userText.toLowerCase().match(/[a-z0-9][a-z0-9_-]{3,}/g) ?? [];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const w of words) {
    if (STOP.has(w) || seen.has(w)) continue;
    seen.add(w);
    out.push(w);
  }
  return out.slice(0, 24);
}
function textQuarry(text, terms, budgetChars) {
  if ((text.match(/```/g) ?? []).length > 1) return { text, changed: false };
  const paragraphs = text.split(/\n\n+/).filter((p) => p.trim().length > 0);
  if (paragraphs.length < 4) return { text, changed: false };
  const scored = paragraphs.map((p, i) => {
    const lower = p.toLowerCase();
    let score = 0;
    for (const t of terms) if (lower.includes(t)) score += 2;
    if (/^#{1,6}\s/.test(p.trim())) score += 3;
    if (PROTECTED.test(p)) score += 2;
    if (/\d/.test(p)) score += 1;
    if (i === 0) score += 1;
    return { p, i, score };
  });
  const ranked = [...scored].sort((a, b) => b.score - a.score || a.i - b.i);
  const keep = /* @__PURE__ */ new Set();
  let used = 0;
  if (/^#{1,6}\s/.test(paragraphs[0].trim())) {
    keep.add(0);
    used += paragraphs[0].length + 2;
  }
  for (const s of ranked) {
    if (keep.has(s.i)) continue;
    const cost = s.p.length + 2;
    if (used + cost <= budgetChars || keep.size === 0) {
      keep.add(s.i);
      used += cost;
    }
  }
  for (const i of [...keep]) {
    if (/^#{1,6}\s/.test(paragraphs[i].trim()) && i + 1 < paragraphs.length) keep.add(i + 1);
  }
  if (keep.size >= paragraphs.length) return { text, changed: false };
  const out = [];
  let omitted = 0;
  for (let i = 0; i < paragraphs.length; i++) {
    if (keep.has(i)) {
      if (omitted > 0) {
        out.push("[feweroc: \u2026]");
        omitted = 0;
      }
      out.push(paragraphs[i]);
    } else {
      omitted++;
    }
  }
  if (omitted > 0) out.push("[feweroc: \u2026]");
  const joined = out.join("\n\n");
  return joined.length < text.length ? { text: joined, changed: true } : { text, changed: false };
}

// src/tooldefs.ts
var EXPAND_TOOL_NAME = "feweroc_expand";
var STATUS_TOOL_NAME = "feweroc_status";
var OWN_TOOL_PREFIX = "feweroc_";
var EXPAND_DESCRIPTION = "Recover exact bytes a FewerOC view omitted, by fw_\u2026 handle. startLine/endLine optional; requests[] = up to 8 ranges.";
var EXPAND_INPUT = {
  type: "object",
  properties: {
    handle: { type: "string", description: "fw_\u2026 handle" },
    startLine: { type: "integer" },
    endLine: { type: "integer" },
    requests: {
      type: "array",
      items: {
        type: "object",
        properties: {
          handle: { type: "string", description: "fw_\u2026 handle" },
          startLine: { type: "integer" },
          endLine: { type: "integer" }
        },
        required: ["handle"]
      }
    }
  },
  required: []
};
var STATUS_DESCRIPTION = "Report FewerOC local statistics: requests seen/admitted, estimated same-request savings per module, expand calls, and current policy. Estimates only; OpenCode exposes no exact plugin tokenizer.";
var STATUS_INPUT = {
  type: "object",
  properties: {},
  required: [],
  additionalProperties: false
};

// src/router.ts
var EXACT_REQUIRED = /\b(verbatim|word[- ]for[- ]word|exact (output|quote|text|words)|do not (summarize|summarise|compress|truncate|abbreviate)|full (output|text|contents?|file) (please|required|verbatim)|unabridged)\b/i;
function isOwnTool(name) {
  return name === EXPAND_TOOL_NAME || name.startsWith(OWN_TOOL_PREFIX);
}
function stripOwnTools(tools) {
  for (const key of Object.keys(tools)) {
    if (isOwnTool(key)) delete tools[key];
  }
}
function stripOwnSystemLines(system) {
  for (const part of system) {
    if (typeof part.text !== "string" || !part.text.includes("feweroc_")) continue;
    const lines = part.text.split("\n");
    const kept = lines.filter((line) => !/^\s*-\s*feweroc_(expand|status)\b/.test(line));
    if (kept.length !== lines.length) part.text = kept.join("\n");
  }
}
function partText(part) {
  if (typeof part.text === "string") return part.text;
  if (part.type === "tool-call") return `${part.name ?? ""} ${textOfValue(part.input)}`;
  if (part.type === "tool-result") {
    const v = part.result?.value;
    return `${part.name ?? ""} ${typeof v === "string" ? v : textOfValue(v)}`;
  }
  if (part.type === "media") return `${part.media?.mime ?? ""} ${part.filename ?? part.media?.source?.uri ?? ""}`;
  return textOfValue(part);
}
function messageText(msg, msgIdx, overrides) {
  const pieces = [String(msg.role ?? "")];
  const content = msg.content;
  if (typeof content === "string") {
    pieces.push(content);
    return pieces.join("\n");
  }
  if (Array.isArray(content)) {
    content.forEach((part, i) => {
      const override = overrides?.get(`${msgIdx}:${i}`);
      pieces.push(override !== void 0 ? `${part.name ?? ""} ${override}` : partText(part));
    });
  }
  return pieces.join("\n");
}
function countRequest(system, messages, tools, options, overrides) {
  let est = 0;
  let blocks = 0;
  for (const part of system) {
    est += estimateTokens(typeof part.text === "string" ? part.text : textOfValue(part));
    blocks++;
  }
  messages.forEach((msg, msgIdx) => {
    est += estimateTokens(messageText(msg, msgIdx, overrides));
    blocks += Array.isArray(msg.content) ? Math.min(msg.content.length, 8) : 1;
  });
  for (const [name, tool] of Object.entries(tools)) {
    est += estimateTokens(`${name} ${tool.description ?? ""} ${textOfValue(tool.input ?? tool)}`);
    blocks++;
  }
  const optText = textOfValue(options);
  if (optText && optText !== "{}") {
    est += estimateTokens(optText);
    blocks++;
  }
  return { est, blocks: Math.min(blocks, 400) };
}
function readSituation(messages) {
  let currentUser = "";
  const assistantTexts = [];
  const usedToolNames = /* @__PURE__ */ new Set();
  const callPaths = /* @__PURE__ */ new Map();
  const callById = /* @__PURE__ */ new Map();
  messages.forEach((msg, msgIdx) => {
    if (msg.role === "user") {
      const text = Array.isArray(msg.content) ? msg.content.map((p) => typeof p.text === "string" ? p.text : "").join("\n") : typeof msg.content === "string" ? msg.content : "";
      if (text.trim()) currentUser = text;
    }
    if (msg.role === "assistant" && Array.isArray(msg.content)) {
      const text = msg.content.map((p) => p.type === "text" && typeof p.text === "string" ? p.text : "").join("\n");
      if (text.trim()) assistantTexts.push(text);
    }
    if (Array.isArray(msg.content)) {
      for (const part of msg.content) {
        if (part.type === "tool-call" && typeof part.name === "string") {
          usedToolNames.add(part.name);
          if (typeof part.id === "string") callById.set(part.id, { name: part.name, input: part.input, msgIdx });
          const p = pathFromToolInput(part.input);
          if (p) {
            const arr = callPaths.get(msgIdx) ?? [];
            arr.push(p);
            callPaths.set(msgIdx, arr);
          }
        }
      }
    }
  });
  const trimmed = currentUser.trim();
  const trivial = trimmed.length > 0 && trimmed.length < 220 && /^(format|rename|fix (a )?typo|explain|what is|where is|how do i|show me|list|say|echo|translate|one[- ]line)\b/i.test(trimmed);
  const recentText = [currentUser, ...assistantTexts.slice(-3)].join("\n");
  return {
    currentUser,
    recentText,
    recentTerms: queryTerms(recentText),
    exactRequired: EXACT_REQUIRED.test(currentUser),
    trivial,
    terms: queryTerms(currentUser),
    usedToolNames,
    callPaths,
    callById
  };
}
function normalizePath(p) {
  return p.replace(/\\/g, "/").replace(/^\.\//, "").toLowerCase();
}
function collectSpans(messages, sit) {
  const spans = [];
  let order = 0;
  messages.forEach((msg, msgIdx) => {
    if (!Array.isArray(msg.content)) return;
    msg.content.forEach((part, partIdx) => {
      if (part.type !== "tool-result") return;
      const result = part.result;
      if (!result || typeof result !== "object") return;
      const name = typeof part.name === "string" ? part.name : "";
      let text = "";
      let isString = false;
      let prot = false;
      const hasNative = part.native != null || part.providerExecuted === true;
      const hasCacheHint = part.cache != null && part.cache !== "";
      if (hasNative || hasCacheHint) prot = true;
      if (result.type === "text" || result.type === "error") {
        if (typeof result.value === "string") {
          text = result.value;
          isString = true;
        } else {
          text = textOfValue(result.value);
          if (result.type === "error") prot = true;
        }
      } else if (result.type === "json") {
        if (typeof result.value === "string") {
          text = result.value;
          isString = true;
        } else {
          text = textOfValue(result.value);
        }
      } else if (result.type === "content") {
        const v = result.value;
        const parts = Array.isArray(v) ? v : v && typeof v === "object" ? [v] : typeof v === "string" ? [{ type: "text", text: v }] : [];
        if (parts.length && parts.every((n) => n && (n.type === "media" || n.type === "file" ? false : typeof n.text === "string" || typeof n.value === "string" || n.value && typeof n.value === "object"))) {
          text = parts.map((n) => typeof n.text === "string" ? n.text : typeof n.value === "string" ? n.value : textOfValue(n.value)).join("\n");
        } else {
          prot = true;
        }
      } else {
        prot = true;
      }
      const call = typeof part.id === "string" ? sit.callById.get(part.id) : void 0;
      spans.push({
        msgIdx,
        partIdx,
        name,
        resultType: String(result.type),
        text,
        isStringValue: isString,
        protected_: prot,
        order: order++,
        pathHint: call ? pathFromToolInput(call.input) : void 0,
        callMsgIdx: call?.msgIdx ?? msgIdx
      });
    });
  });
  return spans;
}
var SHELL_NAMES = /(bash|shell|terminal|exec|pty)/i;
var READ_NAMES = /^(read|view|cat|open)$/i;
var SEARCH_NAMES = /(grep|glob|find|list|ls|search)/i;
var GREP_NAMES = /(grep|search|find)/i;
var WEB_NAMES = /(webfetch|websearch|web_search|fetch_url|browser)/i;
var WRITE_NAMES = /(edit|write|patch|apply_patch|create|delete|move|rename)/i;
var WEB_TOOL = /(^|_)web(fetch|search)(_|$)/i;
var WEB_INTENT = /(web|internet|online|https?:|\bdocs?\b|\bdocumentation\b|latest|news|fetch|search online|browse|url)/;
function headerFor(module, handle, toolName, origEst) {
  return `[feweroc:${module} ${toolName} ~${origEst}tok omitted in this view; exact: feweroc_expand handle="${handle}"]
`;
}
function routeContextEvent(event, deps) {
  const { cfg, store, stats } = deps;
  const now = deps.now ?? Date.now;
  const started = now();
  const tools = event.tools ??= {};
  const messages = event.messages ?? [];
  const system = event.system ?? [];
  const outcome = {
    admitted: false,
    reason: "no_candidate",
    baselineEst: 0,
    candidateEst: 0,
    changedParts: 0,
    expandPresent: false,
    prunedTools: [],
    details: []
  };
  try {
    stats.seen++;
    stripOwnSystemLines(system);
    const deadline = () => now() - started > cfg.deadlineMs;
    const sit = readSituation(messages);
    const spans = collectSpans(messages, sit);
    const total = spans.length;
    const riskyOmissionAllowed = spans.length >= 8;
    const tinySession = spans.length < 8;
    const BIG_ARTIFACT_EST = 4e3;
    const recentProtected = spans.length < 6 ? Math.min(2, cfg.recentProtected) : cfg.recentProtected;
    {
      stats.viewLog ??= [];
      stats.readCounts ??= {};
      const counts = /* @__PURE__ */ new Map();
      for (const s of spans) {
        if (s.pathHint && READ_NAMES.test(s.name)) counts.set(s.pathHint, (counts.get(s.pathHint) ?? 0) + 1);
      }
      for (const [path3, count] of counts) {
        const prev = stats.readCounts[path3] ?? 0;
        if (count > prev) {
          const hit = [...stats.viewLog].reverse().find((v) => v.path === path3 && stats.seen - v.seen <= 6);
          if (hit) moduleStat(stats, hit.module).expansions++;
        }
      }
      stats.readCounts = Object.fromEntries(counts);
    }
    const firstSeenAt = /* @__PURE__ */ new Map();
    const duplicateOf = /* @__PURE__ */ new Map();
    for (const s of spans) {
      if (!s.text || s.protected_) continue;
      const key = `${s.name}\0${s.text}`;
      const first = firstSeenAt.get(key);
      if (first === void 0) firstSeenAt.set(key, s.order);
      else duplicateOf.set(s.order, first);
    }
    const subsetOf = /* @__PURE__ */ new Map();
    {
      const byPath = /* @__PURE__ */ new Map();
      for (const s of spans) {
        if (!s.pathHint || s.protected_ || !s.text || s.text.length > 6e5) continue;
        const key = normalizePath(s.pathHint);
        const arr = byPath.get(key) ?? [];
        arr.push(s);
        byPath.set(key, arr);
      }
      const normCache = /* @__PURE__ */ new Map();
      const normalized = (s) => {
        let n = normCache.get(s.order);
        if (n === void 0) {
          n = s.text.split("\n").map((l) => l.replace(/^\s*\d+\s*[:|]\s?/, "").replace(/\s+$/, "")).join("\n");
          normCache.set(s.order, n);
        }
        return n;
      };
      for (const group of byPath.values()) {
        if (group.length < 2) continue;
        const sorted = [...group].sort((a, b) => a.text.length - b.text.length);
        for (const small of sorted) {
          if (deadline()) break;
          const smallLines = (small.text.match(/\n/g) ?? []).length + 1;
          if (smallLines < 20) continue;
          const sn = normalized(small);
          for (const big of sorted) {
            if (big === small || big.text.length <= small.text.length) continue;
            if (`
${normalized(big)}
`.includes(`
${sn}
`)) {
              subsetOf.set(small.order, big.order);
              break;
            }
          }
        }
      }
    }
    const candidates = [];
    const omissionCandidateOrders = /* @__PURE__ */ new Set();
    const plannedStores = [];
    for (const span of spans) {
      if (deadline()) {
        outcome.reason = "deadline";
        stats.lastReason = "deadline";
        stripOwnTools(tools);
        return outcome;
      }
      if (span.protected_ || !span.text) continue;
      if (span.text.startsWith("[feweroc:")) continue;
      const lname = span.name.toLowerCase();
      if (lname.startsWith("feweroc_")) continue;
      const rankFromEnd = total - 1 - span.order;
      const recent = rankFromEnd < recentProtected;
      const origEst = estimateTokens(span.text);
      const bigArtifactEarly = origEst >= 4e3 && rankFromEnd >= 1 && !sit.exactRequired;
      const omissionBlocked = recent && !bigArtifactEarly || sit.exactRequired;
      const bigArtifact = bigArtifactEarly;
      const isJson = span.resultType === "json" || /^\s*[[{]/.test(span.text);
      const dupOrder = duplicateOf.get(span.order);
      let cand2 = null;
      if (dupOrder !== void 0 && origEst >= cfg.thresholdResult && !isSuspended(stats, "FewerResultDeduplicator")) {
        cand2 = {
          module: "FewerResultDeduplicator",
          omission: true,
          newText: `[feweroc: identical ${span.name} result already retained earlier in this conversation; duplicate omitted in this view]`
        };
      } else if (subsetOf.has(span.order) && !omissionCandidateOrders.has(subsetOf.get(span.order)) && origEst >= cfg.thresholdResult && !isSuspended(stats, "FewerSymbolIndex")) {
        cand2 = {
          module: "FewerSymbolIndex",
          omission: true,
          newText: `[feweroc: these lines are already retained verbatim in another ${span.name} result for the same file in this conversation; repeated range omitted in this view]`
        };
      } else if (!span.isStringValue && span.resultType === "json") {
        const loom = recordLoom(span.text);
        if (loom && !isSuspended(stats, "FewerRecordCompactor")) cand2 = { module: "FewerRecordCompactor", omission: false, newText: loom };
      } else if (span.resultType === "error") {
        if (isSuspended(stats, "FewerShellReducer")) continue;
        const sieved = shellSieve(span.text, false);
        if (sieved.text !== span.text) cand2 = { module: "FewerShellReducer", omission: false, newText: sieved.text };
      } else if (WRITE_NAMES.test(lname) && !SHELL_NAMES.test(lname)) {
        if (!omissionBlocked && origEst >= cfg.thresholdResult && !isSuspended(stats, "FewerRevisionTracker")) {
          const label = span.pathHint ? `edit ${span.pathHint}` : span.name;
          cand2 = { module: "FewerRevisionTracker", omission: true, newText: foldRecord(label, span.text, origEst) };
        }
      } else if (READ_NAMES.test(span.name)) {
        cand2 = readCandidate(span, sit, omissionBlocked, recent, origEst, cfg, stats, spans.length);
      } else if (SHELL_NAMES.test(lname) || !WEB_NAMES.test(lname) && SEARCH_NAMES.test(lname)) {
        const isGrep = GREP_NAMES.test(lname);
        const loom = isSuspended(stats, "FewerRecordCompactor") ? null : recordLoom(span.text);
        let sieved = null;
        if (!isSuspended(stats, "FewerShellReducer")) {
          const s = shellSieve(span.text, isGrep ? false : !omissionBlocked);
          if (s.text !== span.text) sieved = s;
        }
        if (loom && (!sieved || estimateTokens(loom) <= estimateTokens(sieved.text))) {
          cand2 = { module: "FewerRecordCompactor", omission: false, newText: loom };
        } else if (sieved) {
          cand2 = { module: "FewerShellReducer", omission: sieved.omission, newText: sieved.text };
        }
        if ((!omissionBlocked || rankFromEnd >= 1 && !sit.exactRequired) && isGrep && !isSuspended(stats, "FewerSearchReducer")) {
          const grouped = groupSearchMatches(cand2 ? cand2.newText : span.text);
          if (grouped) cand2 = { module: "FewerSearchReducer", omission: true, newText: grouped };
        }
        if (!cand2 && !isGrep && !isSuspended(stats, "FewerShellReducer") && !omissionBlocked) {
          const sieved2 = shellSieve(span.text, true);
          if (sieved2.text !== span.text) cand2 = { module: "FewerShellReducer", omission: sieved2.omission, newText: sieved2.text };
        }
      } else if (WEB_NAMES.test(lname)) {
        cand2 = webCandidate(span, sit, omissionBlocked, origEst, cfg, stats, deps.docVersionTerms ?? []);
      } else if (isJson) {
        const loom = recordLoom(span.text);
        if (loom && !isSuspended(stats, "FewerRecordCompactor")) cand2 = { module: "FewerRecordCompactor", omission: false, newText: loom };
      } else if (!isSuspended(stats, "FewerShellReducer") && origEst >= cfg.thresholdResult) {
        const sieved = shellSieve(span.text, !omissionBlocked);
        if (sieved.text !== span.text) cand2 = { module: "FewerShellReducer", omission: sieved.omission, newText: sieved.text };
      }
      if (!cand2) continue;
      const SAFE_TINY = (cand2.module === "FewerResultDeduplicator" || cand2.module === "FewerSymbolIndex") && origEst >= 1024;
      const hugeShell = cand2.module === "FewerShellReducer" && origEst >= 4e3;
      if (tinySession && cand2.module !== "FewerRecordCompactor" && !SAFE_TINY && !hugeShell) continue;
      const SAFE_OMISSION = cand2.module === "FewerResultDeduplicator" || cand2.module === "FewerHistoryReducer" || cand2.module === "FewerSymbolIndex";
      if (cand2.omission && !SAFE_OMISSION && !riskyOmissionAllowed && !bigArtifact) continue;
      const olderReadThreshold = Math.max(256, Math.floor(cfg.thresholdTextSource / 3));
      const supersededRead = cand2.module === "FewerHistoryReducer";
      const minOrig = READ_NAMES.test(span.name) ? supersededRead ? 160 : recent ? cfg.thresholdTextSource : olderReadThreshold : cfg.thresholdResult;
      if (origEst < minOrig) continue;
      let newText = cand2.newText;
      let planned = null;
      if (cand2.omission && cand2.module !== "FewerHistoryReducer") {
        const handle = makeHandle(span.text, span.name || "tool");
        planned = { handle, text: span.text, toolName: span.name || "tool", module: cand2.module, pathHint: span.pathHint };
        newText = headerFor(cand2.module, handle, span.name || "tool", origEst) + newText;
      }
      const newEst = estimateTokens(newText);
      if (newEst > origEst * 0.8) continue;
      if (planned) plannedStores.push(planned);
      candidates.push({
        msgIdx: span.msgIdx,
        partIdx: span.partIdx,
        module: cand2.module,
        omission: cand2.omission,
        newText,
        origText: span.text,
        origEst,
        toolName: span.name,
        pathHint: span.pathHint
      });
      if (cand2.omission) omissionCandidateOrders.add(span.order);
      if (candidates.length >= 300) break;
    }
    {
      const shears = candidates.filter((c) => c.module === "FewerSyntaxReducer");
      if (shears.length >= 3 && !isSuspended(stats, "FewerDeclarationMap")) {
        const mapLines = [
          `[feweroc:FewerDeclarationMap \u2014 declaration map of ${shears.length} older reads folded in this request (signatures only; exact bytes via each view's handle)]`
        ];
        for (const c of shears) {
          const decls = declarationLines(c.origText, 12);
          mapLines.push(`${c.pathHint ?? c.toolName}: ${decls.join(" | ") || "(no declarations detected)"}`);
        }
        const mapText = mapLines.join("\n");
        const skeletonEst = shears.reduce((a, c) => a + estimateTokens(c.newText), 0);
        if (estimateTokens(mapText) < skeletonEst * 0.65) {
          const headerOf = (t) => {
            const m = /^\[feweroc:[^\n]*\nExact bytes:[^\n]*\n/.exec(t);
            return m ? m[0] : "";
          };
          shears.forEach((c, i) => {
            c.newText = headerOf(c.newText) + (i === 0 ? mapText : `[feweroc:FewerDeclarationMap \u2014 this file's declarations are in the map replacing an earlier folded read in this request]`);
            c.module = "FewerDeclarationMap";
          });
        }
      }
    }
    const riskyCandidates = candidates.filter(
      (c) => c.omission && c.module !== "FewerResultDeduplicator" && c.module !== "FewerHistoryReducer" && c.module !== "FewerSymbolIndex"
    );
    if (riskyCandidates.length > 0 && riskyCandidates.reduce((a, c) => a + c.origEst, 0) < 1024) {
      for (let i = candidates.length - 1; i >= 0; i--) {
        const c = candidates[i];
        if (c.omission && c.module !== "FewerResultDeduplicator" && c.module !== "FewerHistoryReducer" && c.module !== "FewerSymbolIndex") {
          candidates.splice(i, 1);
        }
      }
    }
    const native = nativeTools(tools);
    const prunedTools = [];
    let prunedEst = 0;
    if (cfg.toolPruning && spans.length >= 8) {
      const sessionID = String(event.sessionID ?? "unknown");
      const sticky = deps.pruneBySession?.get(sessionID);
      const webIntent = WEB_INTENT.test(sit.currentUser.toLowerCase());
      let prune = [];
      if (sticky) {
        prune = webIntent ? sticky.filter((n) => !WEB_TOOL.test(n.toLowerCase())) : sticky;
      } else {
        prune = proposePruning(native, sit, spans.length).prune;
      }
      prune = prune.filter((n) => n in native && !sit.usedToolNames.has(n));
      deps.pruneBySession?.set(sessionID, prune);
      prunedTools.push(...prune);
      for (const name of prune) {
        const tool = native[name];
        if (tool) prunedEst += estimateTokens(`${name} ${tool.description ?? ""} ${textOfValue(tool.input ?? tool)}`);
      }
    }
    const needExpand = candidates.some((c) => c.omission && c.module !== "FewerHistoryReducer");
    const overrides = /* @__PURE__ */ new Map();
    for (const c of candidates) overrides.set(`${c.msgIdx}:${c.partIdx}`, c.newText);
    const candidateTools = {};
    for (const [k, v] of Object.entries(native)) {
      if (!prunedTools.includes(k)) candidateTools[k] = v;
    }
    if (needExpand) {
      candidateTools[EXPAND_TOOL_NAME] = tools[EXPAND_TOOL_NAME] ?? {
        description: EXPAND_DESCRIPTION,
        input: EXPAND_INPUT
      };
    }
    const candidateOptions = { ...event.options ?? {} };
    let reasoningNote = "";
    if (cfg.reasonThrottle && sit.trivial && String(event.model?.providerID ?? "") === "openai") {
      candidateOptions.reasoningEffort = "low";
      reasoningNote = "FewerReasoningBudget";
    }
    const base = countRequest(system, messages, native, event.options ?? {});
    const cand = countRequest(system, messages, candidateTools, candidateOptions, overrides);
    outcome.baselineEst = base.est;
    outcome.candidateEst = cand.est;
    const partsBaseEst = candidates.reduce((a, c) => a + c.origEst, 0);
    const partsCandEst = candidates.reduce((a, c) => a + estimateTokens(c.newText) + 8, 0);
    const expandEst = needExpand ? estimateTokens(`${EXPAND_TOOL_NAME} ${EXPAND_DESCRIPTION} ${textOfValue(EXPAND_INPUT)}`) : 0;
    const optDelta = estimateTokens(textOfValue(candidateOptions)) - estimateTokens(textOfValue(event.options ?? {}));
    const mutableBaseEst = partsBaseEst + prunedEst + Math.max(0, -optDelta);
    const mutableCandEst = partsCandEst + expandEst + Math.max(0, optDelta);
    const mutableEst = mutableBaseEst;
    const gainEst = base.est - cand.est;
    let minGain = Math.max(cfg.minGainTokens, Math.ceil(cfg.minGainFraction * Math.min(mutableEst, base.est)));
    if (candidates.some((c) => c.omission)) {
      const riskFloor = Math.max(256, Math.ceil(mutableBaseEst * (spans.length < 16 ? 0.06 : 0.03)));
      minGain = Math.max(minGain, riskFloor);
    }
    const baseI = intervalFor(mutableBaseEst, candidates.length + prunedTools.length);
    const candI = intervalFor(mutableCandEst, candidates.length + (needExpand ? 1 : 0));
    const gainLower = baseI.lower - candI.upper;
    const reject = (reason) => {
      outcome.reason = reason;
      stats.rejected[reason] = (stats.rejected[reason] ?? 0) + 1;
      stats.lastReason = reason;
      stats.updatedAt = now();
      stripOwnTools(tools);
      return outcome;
    };
    if (candidates.length === 0 && prunedTools.length === 0 && !reasoningNote) {
      return reject("no_candidate");
    }
    if (gainLower <= 0 || gainEst <= 0) return reject("no_certified_gain");
    if (gainLower < minGain) return reject("below_threshold");
    const ownerSession = typeof event.sessionID === "string" ? event.sessionID : "";
    const ownerProject = deps.projectDir ?? "";
    for (const planned of plannedStores) {
      store.put(planned.text, {
        toolName: planned.toolName,
        module: planned.module,
        pathHint: planned.pathHint,
        sessionID: ownerSession,
        projectDir: ownerProject
      });
    }
    for (const c of candidates) {
      applyReplacement(messages[c.msgIdx], c.partIdx, c.newText);
      const ms = moduleStat(stats, c.module);
      const newEst = estimateTokens(c.newText);
      ms.parts++;
      ms.gainedEst += Math.max(0, c.origEst - newEst);
      outcome.details.push(`${c.module}:${c.toolName} ~${c.origEst}->${newEst}${c.omission ? " (omission)" : ""}`);
      if (c.omission && c.pathHint) {
        stats.viewLog ??= [];
        stats.viewLog.push({ path: c.pathHint, module: c.module, seen: stats.seen });
        if (stats.viewLog.length > 200) stats.viewLog.splice(0, stats.viewLog.length - 200);
      }
    }
    stripOwnTools(tools);
    for (const name of prunedTools) delete tools[name];
    if (needExpand) {
      tools[EXPAND_TOOL_NAME] = candidateTools[EXPAND_TOOL_NAME];
    }
    if (reasoningNote) {
      event.options = candidateOptions;
      moduleStat(stats, "FewerReasoningBudget").parts++;
    }
    stats.admitted++;
    stats.committedRequests++;
    stats.baselineEst += base.est;
    stats.committedEst += cand.est;
    stats.lastReason = "committed";
    stats.updatedAt = now();
    outcome.admitted = true;
    outcome.reason = "committed";
    outcome.changedParts = candidates.length;
    outcome.expandPresent = needExpand;
    outcome.prunedTools = prunedTools;
    if (cfg.debug) {
      console.log(
        `[feweroc] admitted parts=${candidates.length} pruned=${prunedTools.length} base\u2248${base.est} cand\u2248${cand.est} gain\u2248${gainEst}`
      );
    }
    return outcome;
  } catch {
    try {
      stripOwnTools(tools);
    } catch {
    }
    outcome.reason = "error_bypass";
    stats.lastReason = "error_bypass";
    stats.updatedAt = now();
    return outcome;
  }
}
function nativeTools(tools) {
  const out = {};
  for (const [k, v] of Object.entries(tools)) if (!isOwnTool(k)) out[k] = v;
  return out;
}
function groupSearchMatches(text) {
  const KEEP = 3;
  const lines = text.split("\n");
  const fileCounts = /* @__PURE__ */ new Map();
  let matchTotal = 0;
  for (const line of lines) {
    const m = /^(\S+?):(\d+)(?::\d+)?:/.exec(line);
    if (!m || /\b(error|warning|fail|exception)\b/i.test(line)) continue;
    matchTotal++;
    fileCounts.set(m[1], (fileCounts.get(m[1]) ?? 0) + 1);
  }
  if (matchTotal < 60 || fileCounts.size < 5) return null;
  const kept = /* @__PURE__ */ new Map();
  const out = [];
  let droppedTotal = 0;
  for (const line of lines) {
    const m = /^(\S+?):(\d+)(?::\d+)?:/.exec(line);
    if (!m || /\b(error|warning|fail|exception)\b/i.test(line)) {
      out.push(line);
      continue;
    }
    const file = m[1];
    const count = kept.get(file) ?? 0;
    kept.set(file, count + 1);
    if (count < KEEP) {
      out.push(line);
    } else if (count === KEEP) {
      const extra = (fileCounts.get(file) ?? 0) - KEEP;
      out.push(`[feweroc: +${extra} more matches in ${file}]`);
      droppedTotal += extra;
    }
  }
  if (droppedTotal < 20) return null;
  return out.join("\n");
}
function readCandidate(span, sit, omissionBlocked, recent, origEst, cfg, stats, sitSpanCount) {
  if (!isSuspended(stats, "FewerRecordCompactor") && /^\s*(?:\d+\s*[:|]\s?)?[[{]/.test(span.text)) {
    const stripped = span.text.replace(/^\s*\d+\s*[:|]\s?/gm, "");
    const loom = recordLoom(stripped);
    if (loom) return { module: "FewerRecordCompactor", omission: false, newText: loom };
  }
  const superseded = isSupersededByRead(span, sit);
  if (omitBlockedByMention(span, sit)) return null;
  if (!superseded && isEditedLater(span, sit)) return null;
  const tinySession = sitSpanCount < 8;
  const foldFloor = tinySession ? 512 : Math.max(160, Math.floor(cfg.thresholdTextSource / 5));
  if (origEst >= foldFloor && superseded && !sit.exactRequired && !isSuspended(stats, "FewerHistoryReducer")) {
    return { module: "FewerHistoryReducer", omission: true, newText: foldRecord(span.name, span.text, origEst) };
  }
  if (!omissionBlocked && origEst >= cfg.thresholdTextSource) {
    const isProsePath = span.pathHint ? /\.(md|mdx|rst|adoc|txt)$/i.test(span.pathHint) : false;
    if (isProsePath && !isSuspended(stats, "FewerTextExtractor")) {
      const q = textQuarry(span.text, sit.terms, Math.floor(span.text.length * 0.4));
      if (q.changed) return { module: "FewerTextExtractor", omission: true, newText: q.text };
    }
    if (isSupersededByRead(span, sit) && !isSuspended(stats, "FewerHistoryReducer")) {
      return { module: "FewerHistoryReducer", omission: true, newText: foldRecord(span.name, span.text, origEst) };
    }
    const largeArtifact = origEst >= 4e3;
    if (!largeArtifact && !isSuspended(stats, "FewerSearchReducer") && sit.recentTerms.length >= 2) {
      const lower = span.text.toLowerCase();
      if (!sit.recentTerms.some((t) => lower.includes(t))) {
        return { module: "FewerSearchReducer", omission: true, newText: foldRecord(span.name, span.text, origEst) };
      }
    }
    if (largeArtifact && isLogLikeRead(span) && !isSuspended(stats, "FewerShellReducer")) {
      const sieved = shellSieve(span.text, true);
      if (sieved.omission && estimateTokens(sieved.text) < origEst * 0.6) {
        return { module: "FewerShellReducer", omission: true, newText: sieved.text };
      }
    }
    if (!isSuspended(stats, "FewerSyntaxReducer")) {
      const shear = syntaxShear(span.text);
      if (shear.changed) return { module: "FewerSyntaxReducer", omission: true, newText: shear.text };
    }
    void recent;
  }
  if (!isSuspended(stats, "FewerShellReducer") && isLogLikeRead(span)) {
    const sieved = shellSieve(span.text, false);
    if (sieved.text !== span.text) return { module: "FewerShellReducer", omission: false, newText: sieved.text };
  }
  return null;
}
function isLogLikeRead(span) {
  if (span.pathHint && /\.(log|out|err|jsonl|ndjson|csv|tsv)$/i.test(span.pathHint)) return true;
  const lines = span.text.slice(0, 8e3).split("\n");
  if (lines.length < 40) return false;
  const progress = lines.filter((l) => isProgressLine(l)).length;
  if (progress >= 3) return true;
  const bracketed = lines.filter((l) => /^\[[^\]]+\]/.test(l)).length;
  return bracketed / lines.length > 0.3;
}
function webCandidate(span, sit, omissionBlocked, origEst, cfg, stats, docVersionTerms) {
  if (!omissionBlocked && origEst >= cfg.thresholdTextSource && !isSuspended(stats, "FewerTextExtractor")) {
    const budget = Math.floor(span.text.length * 0.45);
    const q = textQuarry(span.text, [...sit.terms, ...docVersionTerms], budget);
    if (q.changed) return { module: "FewerTextExtractor", omission: true, newText: q.text };
  }
  if (!isSuspended(stats, "FewerShellReducer")) {
    const sieved = shellSieve(span.text, false);
    if (sieved.text !== span.text) return { module: "FewerShellReducer", omission: false, newText: sieved.text };
  }
  return null;
}
function omitBlockedByMention(span, sit) {
  if (!span.pathHint) return false;
  const user = normalizePath(sit.recentText);
  const target = normalizePath(span.pathHint);
  const base = target.split("/").pop() ?? "";
  return user.includes(target) || base.length > 3 && user.includes(base);
}
function isEditedLater(span, sit) {
  if (!span.pathHint) return false;
  const mine = normalizePath(span.pathHint);
  for (const call of sit.callById.values()) {
    if (call.msgIdx <= span.callMsgIdx) continue;
    if (!WRITE_NAMES.test(call.name)) continue;
    const p = pathFromToolInput(call.input);
    if (p && normalizePath(p) === mine) return true;
  }
  return false;
}
function isSupersededByRead(span, sit) {
  const mine = span.pathHint ? normalizePath(span.pathHint) : null;
  const header = span.text.slice(0, 400);
  for (const call of sit.callById.values()) {
    if (call.msgIdx <= span.callMsgIdx) continue;
    if (!READ_NAMES.test(call.name)) continue;
    const inp = call.input;
    if (inp && typeof inp === "object" && !Array.isArray(inp)) {
      const rec = inp;
      if (["offset", "limit", "startLine", "endLine", "start_line", "end_line"].some((k) => typeof rec[k] === "number")) continue;
    }
    const p = pathFromToolInput(call.input);
    if (!p) continue;
    const np = normalizePath(p);
    if (mine && np === mine) return true;
    if (!mine && (header.includes(np) || header.includes(np.split("/").pop() ?? ""))) return true;
  }
  return false;
}
function applyReplacement(msg, partIdx, newText) {
  const content = msg.content;
  const part = content[partIdx];
  const result = part.result ?? {};
  const nextResult = result.type === "content" ? { type: "content", value: [{ type: "text", text: newText }] } : result.type === "error" ? { type: "error", value: newText } : result.type === "json" ? { type: "text", value: newText } : { type: "text", value: newText };
  const nextPart = { ...part, result: nextResult };
  const nextContent = content.slice();
  nextContent[partIdx] = nextPart;
  msg.content = nextContent;
}
var CORE_TOOLS = /* @__PURE__ */ new Set([
  "bash",
  "shell",
  "read",
  "edit",
  "write",
  "patch",
  "apply_patch",
  "grep",
  "glob",
  "question",
  "form",
  "skill",
  "todowrite",
  "todoread",
  "exit_plan"
]);
function proposePruning(native, sit, toolResultCount) {
  const user = sit.currentUser.toLowerCase();
  const prune = [];
  let est = 0;
  const catalogEst = Object.entries(native).reduce(
    (a, [n, t]) => a + estimateTokens(`${n} ${t.description ?? ""} ${textOfValue(t.input ?? t)}`),
    0
  );
  if (catalogEst < 1024) return { prune, est };
  const webOk = WEB_INTENT.test(user);
  const mediaOk = /(generat|image|video|picture|illustrat|draw)/.test(user);
  for (const [name, tool] of Object.entries(native)) {
    const key = name.toLowerCase();
    if (sit.usedToolNames.has(name)) continue;
    let removable = false;
    if (!webOk && WEB_TOOL.test(key)) removable = true;
    if (!mediaOk && /(image|video)/.test(key) && /(generat|create)/.test(key)) removable = true;
    if (removable && !CORE_TOOLS.has(key)) {
      prune.push(name);
      est += estimateTokens(`${name} ${tool.description ?? ""} ${textOfValue(tool.input ?? tool)}`);
    }
  }
  if (est < 1536 || prune.length < 2) return { prune: [], est: 0 };
  return { prune, est };
}

// src/versions.ts
function cleanVersion(raw) {
  const v = raw.trim().replace(/^[\^~>=<\s]+/, "").split(/\s/)[0] ?? "";
  return /^\d+\.\d+/.test(v) ? v : null;
}
function pushVersion(out, raw) {
  const v = cleanVersion(raw);
  if (!v) return;
  out.add(v);
  const parts = v.split(".");
  if (parts.length >= 2) out.add(`${parts[0]}.${parts[1]}`);
}
function fromPackageJson(text, out) {
  try {
    const pkg = JSON.parse(text);
    for (const key of ["dependencies", "devDependencies", "peerDependencies"]) {
      const deps = pkg[key];
      if (deps && typeof deps === "object") {
        for (const v of Object.values(deps)) {
          if (typeof v === "string") pushVersion(out, v);
        }
      }
    }
  } catch {
  }
}
function fromGoMod(text, out) {
  const inline = /^\s*require\s+\S+\s+v?(\d+\.\d+\.\d+)/gm;
  for (const m of text.matchAll(inline)) pushVersion(out, m[1]);
  const block = /^\s*([\w./-]+\.[\w./-]+)\s+v(\d+\.\d+\.\d+)/gm;
  for (const m of text.matchAll(block)) pushVersion(out, m[2]);
}
function fromRequirements(text, out) {
  for (const m of text.matchAll(/^([A-Za-z0-9_.-]+)==([0-9][^\s;#]*)/gm)) pushVersion(out, m[2]);
}
function fromCargo(text, out) {
  let inDeps = false;
  for (const line of text.split("\n")) {
    const section = line.trim();
    if (section.startsWith("[")) {
      inDeps = /^\[(dependencies|dev-dependencies|build-dependencies)\]/.test(section);
      continue;
    }
    if (!inDeps) continue;
    const m = /^\s*[\w-]+\s*=\s*"(\d+\.\d+\.\d+)"/.exec(line);
    if (m) pushVersion(out, m[1]);
  }
}
function versionTermsFromManifests(files) {
  const out = /* @__PURE__ */ new Set();
  for (const f of files) {
    if (f.name === "package.json") fromPackageJson(f.text, out);
    else if (f.name === "go.mod") fromGoMod(f.text, out);
    else if (f.name === "requirements.txt") fromRequirements(f.text, out);
    else if (f.name === "Cargo.toml") fromCargo(f.text, out);
  }
  return [...out].slice(0, 64);
}

// src/registry.ts
var MODULES = [
  // Control plane
  { name: "FewerHostAdapter", plane: "control", status: "active", opencode: "adapter over ctx.session.hook('context') snapshot; clone-before-edit, strip-own-tools on bypass" },
  { name: "FewerContextRouter", plane: "control", status: "active", opencode: "router: situation features from hook messages, recency/supersession rules, candidate per part" },
  { name: "FewerAdmissionGate", plane: "control", status: "active", opencode: "whole-request interval-estimate gate incl. added tool schema; no admission, no mutation" },
  { name: "FewerSpanProtection", plane: "control", status: "active", opencode: "locks system/user/assistant/tool-call/native/cache-hinted/error-typed spans" },
  { name: "FewerCachePolicy", plane: "control", status: "active", opencode: "system + persisted history untouched; deterministic views so a changed span changes once, then is stable" },
  { name: "FewerTokenAccounting", plane: "control", status: "active", opencode: "local ctx.storage counters; /feweroc-status; no remote telemetry" },
  { name: "FewerReducerPolicy", plane: "control", status: "active", opencode: "deterministic per-module suspension when expansions dominate (min sample)" },
  // Evidence plane
  { name: "FewerRecoveryStore", plane: "evidence", status: "active", opencode: "SHA-256 handles + in-memory/durable verified originals for expand; persisted OpenCode history is the durable original" },
  { name: "FewerSymbolIndex", plane: "evidence", status: "partial", opencode: "no LSP/graph API exists in the plugin Context (validated); subset-read index over spans already in the request: exact-line subset collapse for repeated reads of the same file" },
  { name: "FewerSearchReducer", plane: "evidence", status: "partial", opencode: "proactive retrieval validated as token-adding on this host; lexical relevance ranking over present spans instead: zero-relevance older reads fold (per-request re-derivation makes this reversible)" },
  { name: "FewerDeclarationMap", plane: "evidence", status: "partial", opencode: "standalone map injection validated as token-adding; combined declaration map replacing \u22653 FewerSyntaxReducer skeletons in one request when strictly cheaper" },
  { name: "FewerFactIndex", plane: "evidence", status: "dormant", opencode: "validated: ctx.storage exists, but any injected fact adds per-request tokens with no replaceable allocation; local routing facts already live in FewerTaskTracker/FewerReducerPolicy state" },
  { name: "FewerSkillIndex", plane: "evidence", status: "dormant", opencode: "validated: sequence detection exists (FewerProgressGuard fingerprints) but there is no replaceable model-visible procedural surface; registration would add standing schema (barred)" },
  { name: "FewerDocResolver", plane: "evidence", status: "partial", opencode: "network fetch validated as token-adding/timeout-risky in-hook; ResolveVersion implemented locally (workspace manifests \u2192 version terms ranking already-fetched docs in FewerTextExtractor)" },
  // Reduction plane
  { name: "FewerShellReducer", plane: "reduction", status: "active", opencode: "bash/shell/log results: ANSI+progress strip, exact repetition cull, older-result head/important/tail with conservative diagnostic retention (locations, expected/got payloads, unique codes, warnings \u2014 validation finding F-01)" },
  { name: "FewerRecordCompactor", plane: "reduction", status: "active", opencode: "pretty-JSON compaction + schema-once rows for uniform arrays; counted whole-request" },
  { name: "FewerHistoryReducer", plane: "reduction", status: "active", opencode: "closed older tool observations folded to typed records in the outgoing view only" },
  { name: "FewerTextExtractor", plane: "reduction", status: "active", opencode: "extractive paragraph selection for fetched prose, query terms from the current user message" },
  { name: "FewerSyntaxReducer", plane: "reduction", status: "active", opencode: "lexical declaration skeleton for older read results; fresh reads and edit targets protected" },
  { name: "FewerLatentContext", plane: "reduction", status: "dormant", opencode: "validated: no embedding/latent/vector surface in @opencode/plugin types (grep-verified); AISDKDomain is interception-only and spec \xA711 bars proxying; embedding blobs as prompt text are forbidden" },
  // Execution plane
  { name: "FewerToolPruner", plane: "execution", status: "active", opencode: "session-sticky catalog pruning: one decision per session, kept constant so the model never sees a mid-session catalog change (measured step-inflation fix); web/media tools only when intent does not need them, core/session-used tools always kept, delegation tools never pruned; web tools re-enabled if the current message asks for web/docs work" },
  { name: "FewerBatchRecovery", plane: "execution", status: "partial", opencode: "no multi-tool graph hook exists (ShellDomain is hook-only, validated); bounded composition implemented inside the owned expand tool: requests[] recovers up to 8 exact ranges in one call" },
  { name: "FewerSubagents", plane: "execution", status: "dormant", opencode: "validated: ctx.session.create/prompt exist, but spawning a child is an added inference call \u2014 barred in guarded/adaptive here (no auxiliary budget config) and cannot pass the same-request gate; no token-safe subset" },
  { name: "FewerRevisionTracker", plane: "execution", status: "partial", opencode: "native edit tools still own all writes; revision-bound fold records for completed older edit/write/patch results (path from paired call + status + first line), fresh edit results protected" },
  { name: "FewerReasoningBudget", plane: "execution", status: "active", opencode: "router-evaluated: lower reasoningEffort only for trivial-classified tasks on OpenAI (documented knob), and only alongside admitted content savings in the same request; otherwise untouched" },
  { name: "FewerProgressGuard", plane: "execution", status: "active", opencode: "execute.after fingerprints (local) + duplicate-result pointer views; never cancels or retries anything" },
  { name: "FewerTaskTracker", plane: "execution", status: "active", opencode: "intent features derived from the current user message and tool-call history (no planner, no extra calls)" },
  { name: "FewerResultDeduplicator", plane: "execution", status: "active", opencode: "exact-duplicate tool results collapse to a pointer to the retained first result; execution never suppressed" }
];

// src/index.ts
var ARTIFACT_PREFIX = "artifact:";
var ARTIFACT_INDEX_KEY = "artifactIndex";
var STATS_KEY = "stats";
var PERSIST_CAP_CHARS = 512e3;
var MAX_DURABLE_ARTIFACTS = 200;
var REPORT_MARKER = "[FewerOC local report";
function isLocalReportPrompt(event) {
  const messages = Array.isArray(event?.messages) ? event.messages : [];
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m || m.role !== "user") continue;
    const content = m.content;
    const text = typeof content === "string" ? content : Array.isArray(content) ? content.map((p) => typeof p?.text === "string" ? p.text : "").join("\n") : "";
    return text.includes(REPORT_MARKER);
  }
  return false;
}
function asStats(raw) {
  const base = emptyStats();
  if (!raw || typeof raw !== "object") return base;
  const o = raw;
  return {
    seen: typeof o.seen === "number" ? o.seen : 0,
    admitted: typeof o.admitted === "number" ? o.admitted : 0,
    rejected: o.rejected && typeof o.rejected === "object" ? o.rejected : {},
    baselineEst: typeof o.baselineEst === "number" ? o.baselineEst : 0,
    committedEst: typeof o.committedEst === "number" ? o.committedEst : 0,
    committedRequests: typeof o.committedRequests === "number" ? o.committedRequests : 0,
    expandCalls: typeof o.expandCalls === "number" ? o.expandCalls : 0,
    byModule: o.byModule && typeof o.byModule === "object" ? o.byModule : {},
    lastReason: typeof o.lastReason === "string" ? o.lastReason : "init",
    updatedAt: typeof o.updatedAt === "number" ? o.updatedAt : 0,
    viewLog: Array.isArray(o.viewLog) ? o.viewLog : [],
    readCounts: o.readCounts && typeof o.readCounts === "object" ? o.readCounts : {}
  };
}
function collectStrings(value, out, depth) {
  if (depth > 12 || out.length > 4e3) return;
  if (typeof value === "string") {
    if (value.length > 64) out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const v of value) collectStrings(v, out, depth + 1);
    return;
  }
  if (value && typeof value === "object") {
    for (const v of Object.values(value)) collectStrings(v, out, depth + 1);
  }
}
var index_default = {
  id: "feweroc",
  async setup(ctx) {
    const cfg = parseConfig();
    const docVersionTerms = await (async () => {
      const files = [];
      for (const name of ["package.json", "go.mod", "requirements.txt", "Cargo.toml"]) {
        try {
          const text = await readFile(path2.join(ctx.location.directory, name), "utf8");
          if (text.length <= 262144) files.push({ name, text });
        } catch {
        }
      }
      return versionTermsFromManifests(files);
    })();
    const state = { stats: emptyStats() };
    const cloneStats = () => {
      try {
        return asStats(JSON.parse(JSON.stringify(state.stats)));
      } catch {
        return emptyStats();
      }
    };
    const pruneBySession = /* @__PURE__ */ new Map();
    try {
      state.stats = asStats(await ctx.storage.get(STATS_KEY));
    } catch {
    }
    const storageDelete = typeof ctx.storage.delete === "function" ? ctx.storage.delete.bind(ctx.storage) : null;
    let durableIndex = [];
    try {
      const raw = await ctx.storage.get(ARTIFACT_INDEX_KEY);
      if (Array.isArray(raw)) {
        durableIndex = raw.filter((e) => e && typeof e.h === "string" && typeof e.t === "number").map((e) => ({ h: e.h, t: e.t }));
      }
    } catch {
    }
    {
      const now = Date.now();
      const kept = [];
      for (const e of durableIndex) {
        if (now - e.t <= ARTIFACT_TTL_MS) kept.push(e);
        else if (storageDelete) void storageDelete(`${ARTIFACT_PREFIX}${e.h}`).catch(() => {
        });
      }
      durableIndex = kept;
    }
    const store = new ArtifactStore();
    store.persist = (handle, artifact) => {
      if (artifact.text.length > PERSIST_CAP_CHARS) return;
      if (durableIndex.some((e) => e.h === handle)) return;
      durableIndex.push({ h: handle, t: Date.now() });
      while (durableIndex.length > MAX_DURABLE_ARTIFACTS) {
        const oldest = durableIndex.shift();
        if (oldest && storageDelete) void storageDelete(`${ARTIFACT_PREFIX}${oldest.h}`).catch(() => {
        });
      }
      void ctx.storage.set(`${ARTIFACT_PREFIX}${handle}`, artifact).catch(() => {
      });
      void ctx.storage.set(ARTIFACT_INDEX_KEY, durableIndex).catch(() => {
      });
    };
    store.loadDurable = async (handle) => {
      const v = await ctx.storage.get(`${ARTIFACT_PREFIX}${handle}`);
      if (v && typeof v === "object" && typeof v.text === "string") return v;
      return null;
    };
    let persistTimer = null;
    let persistChain = Promise.resolve();
    const persistStats = () => {
      let snapshot;
      try {
        snapshot = asStats(JSON.parse(JSON.stringify(state.stats)));
      } catch {
        snapshot = emptyStats();
      }
      persistChain = persistChain.catch(() => {
      }).then(async () => {
        try {
          await ctx.storage.set(STATS_KEY, snapshot);
        } catch {
        }
      });
      return persistChain;
    };
    const schedulePersist = () => {
      if (persistTimer) return;
      persistTimer = setTimeout(() => {
        persistTimer = null;
        void persistStats();
      }, 1500);
      persistTimer?.unref?.();
    };
    const readWorkspaceFile = async (rootIn, rel) => {
      if (!rel || path2.isAbsolute(rel)) return null;
      const root = path2.resolve(rootIn);
      const resolved = path2.resolve(root, rel);
      if (resolved !== root && !resolved.startsWith(root + path2.sep)) return null;
      try {
        const realRoot = await realpath(root);
        const realFile = await realpath(resolved);
        if (!realFile.startsWith(realRoot + path2.sep)) return null;
        const st = await stat(realFile);
        if (!st.isFile() || st.size > 2e6) return null;
        return await readFile(realFile, "utf8");
      } catch {
        return null;
      }
    };
    const unavailable = (handle) => ({
      content: `[feweroc: original for handle="${handle || "(none given)"}" is no longer available locally (not stored for this session, expired, or the source changed). Re-run the original tool (e.g. read the file or re-run the command) to recreate it; nothing was fabricated.]`
    });
    const expandSingle = async (input, context) => {
      const handle = String(input?.handle ?? "");
      const parsed = parseHandle(handle);
      state.stats.expandCalls++;
      schedulePersist();
      const sessionID = typeof context?.sessionID === "string" ? context.sessionID : "";
      const projectDir = path2.resolve(ctx.location.directory);
      const auth = { sessionID, projectDir };
      const done = (artifact2, newText, extra = "") => {
        moduleStat(state.stats, artifact2.module).expansions++;
        const slice = sliceLines(newText, input?.startLine, input?.endLine);
        const head = `[feweroc: exact original of ${artifact2.toolName} result, handle=${handle}, lines ${slice.fromLine}-${slice.toLine} of ${slice.totalLines}${extra}]`;
        const tail = slice.truncated ? `
[feweroc: truncated at ${slice.toLine}; call again with startLine=${slice.toLine + 1} to continue]` : "";
        return { content: `${head}
${slice.text}${tail}` };
      };
      if (!parsed || !sessionID) return unavailable(handle);
      const artifact = await store.getAsync(handle, auth);
      if (artifact && verify(handle, artifact.text)) return done(artifact, artifact.text);
      try {
        const messages = await ctx.session.context({ sessionID });
        const strings = [];
        collectStrings(messages, strings, 0);
        for (const s of strings) {
          if (s.length === parsed.length && verify(handle, s)) {
            const recovered = {
              toolName: parsed.toolName,
              module: artifact?.module ?? "FewerHistoryReducer",
              pathHint: artifact?.pathHint,
              sessionID,
              projectDir,
              storedAt: Date.now(),
              text: s
            };
            return done(recovered, s, " (recovered from persisted session history)");
          }
        }
      } catch {
      }
      const rel = artifact?.pathHint;
      if (rel && parsed.toolName.toLowerCase().includes("read")) {
        const text = await readWorkspaceFile(projectDir, rel);
        if (text !== null && verify(handle, text)) {
          const recovered = {
            toolName: parsed.toolName,
            module: artifact?.module ?? "FewerSyntaxReducer",
            pathHint: rel,
            sessionID,
            projectDir,
            storedAt: Date.now(),
            text
          };
          return done(recovered, text);
        }
      }
      return unavailable(handle);
    };
    const expand = async (input, context) => {
      const requests = Array.isArray(input?.requests) ? input.requests : null;
      if (!requests || requests.length === 0) return expandSingle(input, context);
      const sections = [];
      for (const req of requests.slice(0, 8)) {
        const one = await expandSingle(req ?? {}, context);
        sections.push(one.content);
      }
      return { content: sections.join("\n\n") };
    };
    try {
      await ctx.tool.transform((editor) => {
        editor.add({
          name: EXPAND_TOOL_NAME,
          description: EXPAND_DESCRIPTION,
          input: EXPAND_INPUT,
          execute: expand
        });
        editor.add({
          name: STATUS_TOOL_NAME,
          description: STATUS_DESCRIPTION,
          input: STATUS_INPUT,
          execute: async () => ({
            content: `${formatStatus(state.stats, cfg.policy)}
Modules: ${MODULES.filter((m) => m.status === "active").length} active, ${MODULES.filter((m) => m.status === "partial").length} partial, ${MODULES.filter((m) => m.status === "dormant").length} dormant (see ARCHITECTURE.md).`
          })
        });
      });
    } catch (err) {
      console.error("[feweroc] tool registration failed", err);
    }
    const report = async (input, extra) => {
      const text = extra ?? formatStatus(state.stats, cfg.policy);
      await ctx.session.prompt({
        ...input.prompt,
        sessionID: input.sessionID,
        text: `[FewerOC local report \u2014 read this back to the user briefly and do not re-measure anything.]

${text}`,
        delivery: input.delivery
      });
    };
    try {
      await ctx.command.transform((editor) => {
        editor.add({
          name: "feweroc-status",
          description: "Show FewerOC local token-economy statistics and module status",
          execute: async (input) => {
            await report(input);
          }
        });
        editor.add({
          name: "feweroc-reset",
          description: "Reset FewerOC local statistics counters",
          execute: async (input) => {
            const fresh = emptyStats();
            fresh.lastReason = "reset";
            fresh.updatedAt = Date.now();
            state.stats = fresh;
            await persistStats();
            await report(input, "FewerOC local counters reset to zero. New requests will accumulate from zero.");
          }
        });
      });
    } catch (err) {
      console.error("[feweroc] command registration failed", err);
    }
    try {
      await ctx.session.hook("context", (event) => {
        const reportTurn = isLocalReportPrompt(event);
        routeContextEvent(event, {
          cfg,
          store,
          stats: reportTurn ? cloneStats() : state.stats,
          docVersionTerms,
          pruneBySession,
          projectDir: path2.resolve(ctx.location.directory)
        });
        if (!reportTurn) schedulePersist();
      });
    } catch (err) {
      console.error("[feweroc] context hook registration failed", err);
    }
    const fingerprints = /* @__PURE__ */ new Map();
    try {
      await ctx.tool.hook("execute.after", (event) => {
        try {
          const key = `${event.tool} ${JSON.stringify(event.input ?? "")}`.slice(0, 400);
          fingerprints.set(key, (fingerprints.get(key) ?? 0) + 1);
          if (fingerprints.size > 500) fingerprints.clear();
        } catch {
        }
      });
    } catch {
    }
    try {
      await ctx.session.hook("experimental.idle", () => {
        void persistStats();
      });
    } catch {
    }
    if (cfg.debug) console.log(`[feweroc] loaded policy=${cfg.policy} toolPruning=${cfg.toolPruning}`);
    return () => {
      if (persistTimer) clearTimeout(persistTimer);
      void persistStats();
    };
  }
};
export {
  index_default as default
};
