/**
 * The only code that runs for cull.photography. Every page, image and
 * script is a plain file served by Cloudflare without it. Cloudflare's file
 * serving ignores Range requests, and Safari will not play a video from a
 * server that does: so requests for the films come here (see
 * `run_worker_first` in wrangler.jsonc) and are answered with the slice the
 * browser asked for.
 */
import { parseRange } from "./range.mjs";

/** Headers of the stored file that still describe a slice of it. */
const KEPT_HEADERS = ["content-type", "etag", "last-modified", "cache-control", "access-control-allow-origin", "x-content-type-options"];

/**
 * Pass through only the bytes from `start` to `end` (inclusive) of a stream.
 * Chunks are handed on as they arrive; the file is never held in memory.
 */
function sliceStream(body, start, end) {
  let position = 0;
  return body.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        const chunkStart = position;
        position += chunk.byteLength;
        if (position <= start || chunkStart > end) return;
        controller.enqueue(chunk.subarray(Math.max(0, start - chunkStart), Math.min(chunk.byteLength, end - chunkStart + 1)));
        if (position > end) controller.terminate();
      },
    }),
  );
}

/**
 * File sizes this instance has already measured, keyed by path and ETag.
 * Cloudflare hands the file over without a Content-Length, and a slice
 * cannot be described without the total. A file's size never changes for a
 * given ETag, so measuring once and remembering is safe.
 */
const knownSizes = new Map();

export default {
  async fetch(request, env) {
    const rangeHeader = request.headers.get("range");
    const isRead = request.method === "GET" || request.method === "HEAD";

    if (!isRead || !rangeHeader) {
      const response = await env.ASSETS.fetch(request);
      if (!isRead) return response;
      const headers = new Headers(response.headers);
      headers.set("accept-ranges", "bytes");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    }

    // Ask for the whole file: no Range, and no conditional headers that could turn the answer into a 304.
    const whole = await env.ASSETS.fetch(new Request(request.url, { method: "GET" }));
    if (!whole.ok || !whole.body) return whole;

    // The first request for a file reads it once to learn its size (and is
    // answered from that copy). Later ones stream only the slice.
    const sizeKey = `${new URL(request.url).pathname} ${whole.headers.get("etag")}`;
    let size = knownSizes.get(sizeKey);
    let measured = null;
    if (size === undefined) {
      measured = new Uint8Array(await whole.arrayBuffer());
      size = measured.byteLength;
      knownSizes.set(sizeKey, size);
    }

    const range = parseRange(rangeHeader, size);
    const headers = new Headers();
    for (const name of KEPT_HEADERS) {
      const value = whole.headers.get(name);
      if (value) headers.set(name, value);
    }
    headers.set("accept-ranges", "bytes");
    const isHead = request.method === "HEAD";

    if (range === null || range === "unsatisfiable") {
      const isWhole = range === null;
      headers.set(isWhole ? "content-length" : "content-range", isWhole ? String(size) : `bytes */${size}`);
      const body = isWhole && !isHead ? (measured ?? whole.body) : null;
      if (body !== whole.body && !measured) await whole.body.cancel();
      return new Response(body, { status: isWhole ? 200 : 416, headers });
    }

    const length = range.end - range.start + 1;
    headers.set("content-range", `bytes ${range.start}-${range.end}/${size}`);
    headers.set("content-length", String(length));
    if (isHead) {
      if (!measured) await whole.body.cancel();
      return new Response(null, { status: 206, headers });
    }
    const body = measured
      ? measured.subarray(range.start, range.end + 1)
      : sliceStream(whole.body, range.start, range.end).pipeThrough(new FixedLengthStream(length));
    return new Response(body, { status: 206, headers });
  },
};
