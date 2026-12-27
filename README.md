# Hearthbound: Farm Town Builder website

The public site for the 3D game, served by GitHub Pages at
<https://minggamecn.github.io/hearthbound-farm/>. Plain HTML, CSS and a little JavaScript: no
framework, no external services, no cookies, no analytics, nothing stored in the browser.

The game lives in the `sims_3d` repository, whose design documents are the source of truth for
anything the site says about it. The original 2D game has its own site, `hearthbound-site`.

## Changing the site

The pages are generated. Edit `content/`, never the HTML:

- `content/<language>/home.json`: everything on the homepage.
- `content/<language>/pages.json`: titles and descriptions of support, privacy, terms and the 404 page.
- `content/<language>/support.html`, `privacy.html`, `terms.html`: their text.

```sh
node tools/build.mjs      # writes every page, 404.html and sitemap.xml
python tools/fonts.py     # after changing a heading, button, date or label
node tools/check.mjs      # opens every page in Chrome; about half a minute
```

`tools/check.mjs` looks at all nine languages at six widths from 320 to 1440 px: structure, links,
language menu and routing, letters missing from the title fonts, text that doesn't fit, turning the
village, building the house, reduced motion and JavaScript switched off. It doesn't open links to
other sites, only lists them.

The languages are English (`/`), `de`, `fr`, `es`, `pt-br`, `ja`, `ko`, `zh` (Simplified Chinese)
and `zh-hant` (Traditional). Only the root homepage chooses one from the browser
(`choose-language.js`); `?lang=en` keeps it in English. Section ids are the same in every language,
so changing language keeps the reader's place.

## When the game is released

The site says "Coming to iPhone, iPad and Android" and has no store links for this game. Change
`status` in each `home.json`, add the store buttons to the hero and `#free` in `tools/build.mjs`,
and rewrite the opening of each `support.html`, which says the game isn't out yet.

## Pictures

Every picture is the 3D game itself, photographed in Chrome with saved colonies. The game's controls
are hidden except in the three framed screenshots, which are taken in each language. Two are staged with
real settlers from those colonies: the group photo, and the raid, where both sides are stepped out from
behind a wagon.

They need `sims_3d` beside this folder, with its packages installed and a web build in
`build/web-mobile` (`HB_GAME` and `HB_BUILD` point elsewhere), Chrome, and Python with Pillow. Working
files go in `.work/`, which isn't committed.

```sh
cd ../sims_3d && node --import tsx ../hearthbound-farm-site/tools/colonies.mts && cd -   # plays the colonies
node tools/shoot.mjs      # photographs them; add group or save names for some of them
python tools/images.py    # AVIF with WebP behind it, into assets/
```

The turning village is 36 pictures a season (`assets/hero/`). A visitor gets one still picture and nine
turning ones at first, and the rest when they turn it or change the season.

`tools/fonts.py` needs fonttools and brotli, and the full Noto Serif files that the 2D game's
`tools/fonts.py` downloads (`HB_FONTS`). The fonts are under the SIL Open Font License, in `assets/fonts/`.

## Publishing

Push to `main`. GitHub Pages serves the repository's root (Settings → Pages → Deploy from a branch →
`main`, `/`).
