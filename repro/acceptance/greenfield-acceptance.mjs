// Hidden acceptance tests for the greenfieldlarge bench template.
// INJECTED into the run directory by the harness AFTER the worker finishes;
// never present in the worker-visible template. Exit 0 = pass.
import { parseRecords } from "./src/parse.mjs";
import { filterBy } from "./src/filter.mjs";
import { summarize } from "./src/summarize.mjs";
import { formatReport } from "./src/report.mjs";
import * as idx from "./src/index.mjs";
import assert from "node:assert/strict";

assert.equal(typeof idx.parseRecords, "function", "index re-exports parseRecords");
assert.equal(typeof idx.filterBy, "function", "index re-exports filterBy");
assert.equal(typeof idx.summarize, "function", "index re-exports summarize");
assert.equal(typeof idx.formatReport, "function", "index re-exports formatReport");

const csv = "id,name,category,units,unitPrice\n1,Widget,tools,10,2.50\n2,Gadget,tools,3,9.99\n3,Cable,electronics,25,1.20\n\n4,   Spaced Name  ,electronics,2,15\n";
const records = parseRecords(csv);
assert.equal(records.length, 4);
assert.deepEqual(records[0], { id: "1", name: "Widget", category: "tools", units: 10, unitPrice: 2.5 });
assert.equal(records[3].name, "Spaced Name");
assert.throws(() => parseRecords("wrong,header\n1,2"), TypeError);
assert.throws(() => parseRecords("id,name,category,units,unitPrice\n1,X,tools,notanumber,2"), TypeError);

assert.deepEqual(filterBy(records, { category: "tools" }).map((r) => r.id), ["1", "2"]);
assert.deepEqual(filterBy(records, { minUnits: 10 }).map((r) => r.id), ["1", "3"]);
assert.deepEqual(filterBy(records, { maxUnitPrice: 10 }).map((r) => r.id), ["1", "2", "3"]);
assert.deepEqual(filterBy(records, {}).length, 4);

const s = summarize(records);
assert.equal(s.count, 4);
assert.equal(s.totalUnits, 40);
assert.equal(s.totalValue, 114.97);
assert.deepEqual(s.byCategory.tools, { count: 2, units: 13, value: 54.97 });
assert.deepEqual(summarize([]), { count: 0, totalUnits: 0, totalValue: 0, byCategory: {} });

const report = formatReport(s);
const lines = report.split("\n");
assert.equal(lines[0], "records: 4");
assert.equal(lines[1], "units: 40");
assert.ok(lines[2].startsWith("value: 114.9"), lines[2]);
assert.ok(report.includes("electronics: 2 records, 27 units"), report);
assert.ok(report.indexOf("electronics:") < report.indexOf("tools:"), "categories alphabetical");

console.log("ACCEPTANCE PASS");
