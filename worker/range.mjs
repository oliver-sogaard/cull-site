/**
 * Read one HTTP Range header against a file of `size` bytes.
 *
 * Returns the inclusive byte positions to send, "unsatisfiable" when the
 * range lies wholly outside the file (the answer is 416), or null when the
 * header is absent, malformed or asks for several ranges at once. A server
 * may ignore such a header and send the whole file, which is what we do.
 *
 * @param {string | null} header
 * @param {number} size
 * @returns {{ start: number, end: number } | "unsatisfiable" | null}
 */
export function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!match) return null;
  const [, first, last] = match;
  if (first === "" && last === "") return null;

  // "-100": the last hundred bytes.
  if (first === "") {
    const length = Number(last);
    if (length === 0 || size === 0) return "unsatisfiable";
    return { start: Math.max(0, size - length), end: size - 1 };
  }

  const start = Number(first);
  const end = last === "" ? size - 1 : Math.min(Number(last), size - 1);
  if (last !== "" && Number(last) < start) return null;
  if (start >= size) return "unsatisfiable";
  return { start, end };
}

/**
 * Whether a Range request may still be answered with a slice, given its
 * If-Range header. A client that holds part of a file sends the file's
 * ETag (or date) along; if the file has changed since, a slice of the new
 * one would be spliced onto the old, so the whole file is sent instead.
 * Weak tags never count: they do not promise identical bytes.
 *
 * @param {string | null} ifRange
 * @param {{ etag: string | null, lastModified: string | null }} file
 * @returns {boolean}
 */
export function rangeStillApplies(ifRange, { etag, lastModified }) {
  if (ifRange === null) return true;
  const value = ifRange.trim();
  if (value.startsWith('"')) return etag !== null && value === etag;
  if (value.startsWith("W/")) return false;
  return lastModified !== null && value === lastModified;
}

/**
 * Whether an If-None-Match header names the file as it is now, in which
 * case the client already has it and the answer is 304.
 *
 * @param {string | null} ifNoneMatch
 * @param {string | null} etag
 * @returns {boolean}
 */
export function alreadyHas(ifNoneMatch, etag) {
  if (ifNoneMatch === null || etag === null) return false;
  const strip = (tag) => tag.trim().replace(/^W\//, "");
  const wanted = strip(etag);
  return ifNoneMatch.split(",").some((tag) => tag.trim() === "*" || strip(tag) === wanted);
}
