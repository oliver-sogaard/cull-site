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
