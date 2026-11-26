import assert from "node:assert/strict";
import { test } from "node:test";

import { parseRange } from "./range.mjs";

const SIZE = 1000;

test("a closed range is returned as given", () => {
  assert.deepEqual(parseRange("bytes=0-1", SIZE), { start: 0, end: 1 });
  assert.deepEqual(parseRange("bytes=100-199", SIZE), { start: 100, end: 199 });
});

test("an open range runs to the last byte", () => {
  assert.deepEqual(parseRange("bytes=900-", SIZE), { start: 900, end: 999 });
  assert.deepEqual(parseRange("bytes=0-", SIZE), { start: 0, end: 999 });
});

test("a suffix range counts back from the end", () => {
  assert.deepEqual(parseRange("bytes=-100", SIZE), { start: 900, end: 999 });
  assert.deepEqual(parseRange("bytes=-5000", SIZE), { start: 0, end: 999 });
});

test("an end past the file is clamped to the last byte", () => {
  assert.deepEqual(parseRange("bytes=990-5000", SIZE), { start: 990, end: 999 });
});

test("a range that starts at or past the end cannot be satisfied", () => {
  assert.equal(parseRange("bytes=1000-", SIZE), "unsatisfiable");
  assert.equal(parseRange("bytes=2000-3000", SIZE), "unsatisfiable");
  assert.equal(parseRange("bytes=-0", SIZE), "unsatisfiable");
  assert.equal(parseRange("bytes=0-1", 0), "unsatisfiable");
});

test("anything that is not one well-formed byte range is ignored, so the whole file is sent", () => {
  for (const header of [null, "", "bytes=", "bytes=-", "bytes=abc-def", "bytes=5-2", "items=0-1", "bytes=0-1,5-9", "bytes= 0-1", "bytes=0-1 "]) {
    assert.equal(parseRange(header, SIZE), null, String(header));
  }
});

test("If-Range: the range stands only when the client's copy is this exact file", async () => {
  const { rangeStillApplies } = await import("./range.mjs");
  const file = { etag: '"abc"', lastModified: "Thu, 26 Nov 2026 10:00:00 GMT" };
  assert.equal(rangeStillApplies(null, file), true);
  assert.equal(rangeStillApplies('"abc"', file), true);
  assert.equal(rangeStillApplies("Thu, 26 Nov 2026 10:00:00 GMT", file), true);
  // A different file, a weak tag (never good enough to splice bytes), or nothing to compare with.
  assert.equal(rangeStillApplies('"old"', file), false);
  assert.equal(rangeStillApplies('W/"abc"', { ...file, etag: 'W/"abc"' }), false);
  assert.equal(rangeStillApplies("Wed, 25 Nov 2026 10:00:00 GMT", file), false);
  assert.equal(rangeStillApplies('"abc"', { etag: null, lastModified: null }), false);
});

test("If-None-Match: true when the client already holds this file", async () => {
  const { alreadyHas } = await import("./range.mjs");
  assert.equal(alreadyHas(null, '"abc"'), false);
  assert.equal(alreadyHas('"abc"', '"abc"'), true);
  assert.equal(alreadyHas('"x", W/"abc"', '"abc"'), true);
  assert.equal(alreadyHas("*", '"abc"'), true);
  assert.equal(alreadyHas('"x"', '"abc"'), false);
  assert.equal(alreadyHas('"abc"', null), false);
});
