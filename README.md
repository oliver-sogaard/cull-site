# cull-site

The website for CULL: home, formats, changelog, support, privacy policy,
license terms, terms of sale and the press kit. Static HTML, no framework,
served by Cloudflare (a Worker with static assets, see `wrangler.jsonc`) at
https://cull.photography. `www-redirect/` is a second, tiny Worker that sends
www.cull.photography on to the bare domain.

```
node build.mjs --sync   # copy CHANGELOG.md, legal/*.md, screenshots, fonts from ../cull, then build
node build.mjs          # build docs/ from content/ + pages/ + assets/
node serve.mjs          # look at docs/ on http://127.0.0.1:8188/
node deploy.mjs         # put docs/ on Cloudflare (needs `wrangler login`)
```

Nothing is published by pushing to GitHub: the site changes only when
`node deploy.mjs` is run.

- `content/*.md` — text pages rendered by the small Markdown renderer in
  `build.mjs` (headings, paragraphs, lists, bold, links). `changelog.md`,
  `privacy.md` and `terms.md` are copies of the app's files: change them in
  the app repository and run `--sync`. `terms-of-sale.md` lives here.
- `pages/*.html` — page bodies written by hand (home, formats, install, support, press, the store).
  `home.html` is the hero page: the app's own grid on 596 frames of a real shoot, culled by
  scroll (`assets/hero.js`), then the app on real frames. Its data is `content/hero/*.json`
  (frame numbers, verdicts, positions; the similar sets and bursts the app's own rules find)
  and its sprites `assets/site/sheet-*.jpg`; both come from the mockup workshop
  (`mockup/`, not committed) — see `mockup/MANIFEST.md` there for how they are made.
- `assets/` — `site.css` (the design: Fraunces, Inter, JetBrains Mono, self-hosted) and
  `pages.css` (the other pages), the scripts, fonts, icon, the app screenshots in `app/`.
- `build.mjs` `config` — the downloads address and the support email.

## The store

`pro.html` (the prices and their buy buttons), `thanks.html` (shows the key
after payment) and `key.html` (has a lost key sent again) are the store.
`assets/store.js` runs all three; each page carries its settings as data
attributes, so nothing is inline. `build.mjs` `config.store` holds what they
need, all of it public: `env` (`off`, `sandbox` or `live`), the license
service address, Paddle client-side token and price ids, and the Turnstile
site key (empty: the lost-key page says to write to support). While `env`
is `sandbox` the three pages carry a test-mode strip. Paddle.js loads on
`pro.html` only, Turnstile on `key.html` only; `thanks.html` runs nothing
but its own script, under a `<meta>` content security policy.

The thank-you page links the installers by the fixed names every release
carries (`CULL-setup.exe`, `CULL.dmg`), so its links hold across versions.
After a release, run `--sync` to bring the changelog up to date. Set `CULL_APP`
to sync from an app checkout somewhere other than `../cull`.

Going live: the license service first (see its README), then `env: "live"`
with the live token and price ids here.

Downloads point at the public `cull-releases` repository. The app's source
is private.
