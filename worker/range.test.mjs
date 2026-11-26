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
