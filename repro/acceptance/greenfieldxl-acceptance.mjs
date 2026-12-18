// Hidden acceptance tests for greenfieldxl. Injected post-run only.
import { PriorityQueue } from "./src/queue.mjs";
import { nextRuns } from "./src/scheduler.mjs";
import { backoffDelays } from "./src/retry.mjs";
import * as idx from "./src/index.mjs";
import assert from "node:assert/strict";

assert.equal(typeof idx.PriorityQueue, "function");
assert.equal(typeof idx.nextRuns, "function");
assert.equal(typeof idx.backoffDelays, "function");

const q = new PriorityQueue();
assert.equal(q.dequeue(), undefined);
assert.equal(q.peek(), undefined);
assert.equal(q.size(), 0);
q.enqueue("a", 1); q.enqueue("b", 5); q.enqueue("c", 5); q.enqueue("d", 3);
assert.equal(q.size(), 4);
assert.equal(q.peek(), "b");
assert.equal(q.dequeue(), "b");
assert.equal(q.dequeue(), "c"); // FIFO within priority 5
assert.equal(q.dequeue(), "d");
assert.equal(q.dequeue(), "a");
assert.equal(q.dequeue(), undefined);

// interval scheduler: start + k*everyMinutes
let runs = nextRuns("2026-01-01T00:07:00.000Z", 15, 3);
assert.deepEqual(runs.map((d) => new Date(d).toISOString()), [
  "2026-01-01T00:22:00.000Z",
  "2026-01-01T00:37:00.000Z",
  "2026-01-01T00:52:00.000Z",
]);
assert.deepEqual(nextRuns("2026-01-01T00:00:00.000Z", 60, 0), []);
assert.throws(() => nextRuns("2026-01-01T00:00:00.000Z", 0, 1), RangeError);
assert.throws(() => nextRuns("2026-01-01T00:00:00.000Z", -5, 1), RangeError);

// backoff: deterministic, capped, integer
const d = backoffDelays({ baseMs: 100, maxMs: 250, attempts: 5, jitterSeed: 7 });
assert.equal(d.length, 5);
assert.ok(d.every((x) => Number.isInteger(x) && x > 0 && x <= 250), JSON.stringify(d));
const d2 = backoffDelays({ baseMs: 100, maxMs: 250, attempts: 5, jitterSeed: 7 });
assert.deepEqual(d, d2); // deterministic for same seed
assert.deepEqual(backoffDelays({ baseMs: 100, maxMs: 250, attempts: 0, jitterSeed: 7 }), []);
// monotone-ish base growth capped: with jitter ±10%, later attempts >= earlier * 1.5 roughly
assert.ok(d[4] >= 200, JSON.stringify(d));

console.log("ACCEPTANCE PASS");
