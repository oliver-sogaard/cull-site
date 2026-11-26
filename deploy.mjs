#!/usr/bin/env node
/**
 * Put the site on Cloudflare: `node deploy.mjs`.
 *
 * Two steps, in this order:
 *   1. Copy every film in docs/ to the storage bucket the Worker reads
 *      them from (see worker/index.mjs for why films are served that way).
 *   2. `wrangler deploy`: upload docs/ and the Worker.
 *
 * It deploys docs/ as committed; it does not build. Run `node build.mjs`
 * first if the pages changed. Needs `wrangler` (set WRANGLER to its path,
 * otherwise `npx wrangler` is used) and a Cloudflare login (`wrangler login`).
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const DOCS = join(ROOT, "docs");
const BUCKET = "cull-site-films";
const FILM_EXTENSION = ".mp4";
const WRANGLER = process.env.WRANGLER ? [process.env.WRANGLER] : ["npx", "--yes", "wrangler@4"];

/** Run wrangler with these arguments; stop the whole script if it fails. */
function wrangler(...args) {
  const [command, ...prefix] = WRANGLER;
  const result = spawnSync(command, [...prefix, ...args], { cwd: ROOT, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    console.error(`deploy: "wrangler ${args.slice(0, 3).join(" ")}" failed. Nothing further was done.`);
    process.exit(result.status ?? 1);
  }
}

const films = readdirSync(DOCS, { recursive: true })
  .filter((file) => file.endsWith(FILM_EXTENSION))
  .sort();

for (const film of films) {
  // The key is the film's address on the site, without the leading slash.
  const key = relative(DOCS, join(DOCS, film)).split(sep).join("/");
  console.log(`deploy: film ${key}`);
  wrangler("r2", "object", "put", `${BUCKET}/${key}`, "--file", join(DOCS, film), "--content-type", "video/mp4", "--remote");
}

console.log(`deploy: ${films.length} films in place, deploying the site`);
wrangler("deploy");
