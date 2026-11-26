/**
 * The only code that runs for cull.photography. Every page, image and
 * script is a plain file served by Cloudflare without it.
 *
 * The films are the exception. Cloudflare's file serving ignores Range
 * requests, and Safari will not play a video from a server that does. So
 * requests for .mp4 files come here (see `run_worker_first` in
 * wrangler.jsonc) and are answered from a storage bucket holding the same
 * files, which can hand over any slice of a file without this code
 * touching the bytes. `node deploy.mjs` keeps the bucket in step with docs/.
 */
import { alreadyHas, parseRange, rangeStillApplies } from "./range.mjs";

/**
 * What every file on the site is served with (build.mjs writes the same
 * three into docs/_headers; that file does not apply to answers from here).
 */
const SITE_HEADERS = {
  "access-control-allow-origin": "*",
  "cache-control": "public, max-age=600",
  "x-content-type-options": "nosniff",
};

export default {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") return env.ASSETS.fetch(request);

    const key = decodeURIComponent(new URL(request.url).pathname.slice(1));
    const film = await env.FILMS.head(key);
    // Not in the bucket (a film added without running the deploy script):
    // the plain file still plays everywhere but Safari.
    if (!film) return env.ASSETS.fetch(request);

    const headers = new Headers(SITE_HEADERS);
    film.writeHttpMetadata(headers);
    headers.set("etag", film.httpEtag);
    headers.set("last-modified", film.uploaded.toUTCString());
    headers.set("accept-ranges", "bytes");

    // The client already holds this exact file: nothing to send.
    if (alreadyHas(request.headers.get("if-none-match"), film.httpEtag)) {
      return new Response(null, { status: 304, headers });
    }

    // A slice is only safe if the client's partial copy is of this same file.
    const file = { etag: film.httpEtag, lastModified: headers.get("last-modified") };
    const rangeHeader = request.headers.get("range");
    const range = rangeHeader && rangeStillApplies(request.headers.get("if-range"), file) ? parseRange(rangeHeader, film.size) : null;

    if (range === "unsatisfiable") {
      headers.set("content-range", `bytes */${film.size}`);
      return new Response(null, { status: 416, headers });
    }

    const start = range ? range.start : 0;
    const length = range ? range.end - range.start + 1 : film.size;
    headers.set("content-length", String(length));
    if (range) headers.set("content-range", `bytes ${range.start}-${range.end}/${film.size}`);
    const status = range ? 206 : 200;
    if (request.method === "HEAD") return new Response(null, { status, headers });

    // Only if the file is still the one just measured: a slice of a file
    // replaced a moment ago would not match the headers above.
    const object = await env.FILMS.get(key, { range: { offset: start, length }, onlyIf: { etagMatches: film.etag } });
    if (!object || !object.body) return new Response("The film changed while it was being sent. Try again.", { status: 503, headers: { "retry-after": "1" } });
    return new Response(object.body, { status, headers });
  },
};
