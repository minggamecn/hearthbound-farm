// Writes the site's HTML from content/: node tools/build.mjs
// content/<dir>/home.json is the homepage's text, pages.json the other pages' titles and descriptions, and
// support.html, privacy.html and terms.html their bodies. Edit those, never the pages this writes.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = join(import.meta.dirname, '..');
export const SITE = 'https://minggamecn.github.io/hearthbound-farm/';
const ORIGINAL = 'https://minggamecn.github.io/hearthbound-site/';
// The App Store country each language links to. The game isn't in mainland China's store, so zh-Hans uses the US one.
const STOREFRONTS = { en: 'us', de: 'de', fr: 'fr', es: 'mx', 'pt-BR': 'br', ja: 'jp', ko: 'kr', 'zh-Hans': 'us', 'zh-Hant': 'tw' };
const storesFor = lang => [
  ['App Store', `https://apps.apple.com/${STOREFRONTS[lang]}/app/hearthbound-colony-sim/id6846942795`],
  ['Google Play', 'https://play.google.com/store/apps/details?id=com.mz.htbd']
];
export const LANGS = [
  ['en', '', 'English'], ['de', 'de/', 'Deutsch'], ['fr', 'fr/', 'Français'], ['es', 'es/', 'Español'],
  ['pt-BR', 'pt-br/', 'Português (Brasil)'], ['ja', 'ja/', '日本語'], ['ko', 'ko/', '한국어'],
  ['zh-Hans', 'zh/', '简体中文'], ['zh-Hant', 'zh-hant/', '繁體中文']
];
export const PAGES = ['', 'support/', 'privacy/', 'terms/'];
const NAME = 'Hearthbound: Farm Town Builder';

const read = (dir, file) => readFileSync(join(root, 'content', dir || 'en', file), 'utf8');
const esc = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const write = (path, html) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), html.replace(/[ \t]+$/gm, ''));
};

/** The English homepage picks a language for you, so links to it say that English was meant. */
const homeHref = (up, dir) => up + dir + (dir ? '' : '?lang=en');

function head({ lang, dir, page, title, description, up }) {
  const alternates = [...LANGS.map(([code, d]) => [code, d]), ['x-default', '']]
    .map(([code, d]) => `  <link rel="alternate" hreflang="${code}" href="${SITE}${d}${page}">`).join('\n');
  const cjk = { ja: 'ja', ko: 'ko', 'zh-Hans': 'zh', 'zh-Hant': 'zh-hant' }[lang];
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${SITE}${dir}${page}">
${alternates}
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE}${dir}${page}">
  <meta property="og:image" content="${SITE}assets/og-image.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#142828">
  <link rel="icon" href="${up}assets/favicon-32.png" sizes="32x32" type="image/png">
  <link rel="apple-touch-icon" href="${up}assets/apple-touch-icon.png">
  <link rel="preload" href="${up}assets/fonts/title${cjk ? '-' + cjk : ''}.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${up}styles.css">${page || dir ? '' : '\n  <script src="choose-language.js"></script>'}
  <script src="${up}languages.js" defer></script>${page ? '' : `\n  <script src="${up}village.js" defer></script>`}
</head>`;
}

const languageMenu = (t, { lang, page, up }) => `<details class="languages">
      <summary aria-label="${esc(t.language)} · ${LANGS.find(l => l[0] === lang)[2]}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/></svg><span>${LANGS.find(l => l[0] === lang)[2].replace(/ \(.*/, '')}</span></summary>
      <div class="language-options">
${LANGS.map(([code, d, name]) => `        <a lang="${code}" hreflang="${code}" href="${page ? up + d + page : homeHref(up, d)}"${code === lang ? ' aria-current="page"' : ''}>${name}</a>`).join('\n')}
      </div>
    </details>`;

const brand = (href, up, current = '') => `<a class="brand" href="${href}"${current}><img src="${up}assets/icon-96.png" width="44" height="44" alt=""><span>Hearthbound<small>Farm Town Builder</small></span></a>`;

/** A picture in AVIF with WebP behind it. */
const picture = (up, name, [width, height], alt, { eager = false, cls = '' } = {}) =>
  `<picture${cls && ` class="${cls}"`}><source srcset="${up}assets/${name}.avif" type="image/avif"><img src="${up}assets/${name}.webp" width="${width}" height="${height}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}></picture>`;

const ICONS = {
  sun: '<circle cx="12" cy="12" r="4.6" fill="currentColor"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  moon: '<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z" fill="currentColor"/>',
  snow: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6m0-9.6L3.8 16.8M9.5 4.5 12 7l2.5-2.5m-5 15L12 17l2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
};
function date(t, day, season, n, icon, time = '') {
  const text = t.date.replace('{day}', day).replace('{season}', t.seasons[season]).replace('{n}', n);
  return `<p class="date"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg><span>${text}</span>${time && `<time>${time}</time>`}</p>`;
}

const stores = lang => storesFor(lang).map(([name, href]) => `<a class="button" href="${href}">${name}</a>`).join('\n        ');
const TIMES = ['9:45', '10:39', '12:11', '13:24', '15:02', '15:50', '16:24'];
const SEASONS = ['summer', 'autumn', 'winter', 'spring'];

function homePage([lang, dir]) {
  const t = JSON.parse(read(dir, 'home.json'));
  const pages = JSON.parse(read(dir, 'pages.json'));
  const up = dir ? '../' : '';
  const ctx = { lang, dir, page: '', up };
  const ui = name => `ui/${name}-${lang.toLowerCase()}`;
  const original = homeHref(ORIGINAL, dir);
  const self = dir ? './' : './?lang=en';
  return `${head({ ...ctx, title: `${t.title} | ${t.h1.replace(/[.。]$/, '')}`, description: t.description })}
<body class="home">
<a class="skip-link" href="#main-content">${t.skip}</a>

<header class="site-header" id="top">
  ${brand(self, up, ' aria-current="page"')}
  <nav aria-label="${esc(t.nav)}">
    <a href="#summer">${t.navYear}</a>
    <a href="#free">${t.navFree}</a>
    <a href="support/">${pages.support.title}</a>
    ${languageMenu(t, ctx)}
  </nav>
</header>

<main id="main-content">
  <section class="hero" aria-labelledby="hero-title" data-frames="${up}assets/hero/">
    <div class="stage">
      ${picture(up, 'hero/summer', [1920, 1080], t.heroAlt, { eager: true })}
      <canvas width="1280" height="720" hidden></canvas>
    </div>
    <form class="turner panel" hidden>
      <fieldset>
        <legend class="visually-hidden">${t.season}</legend>
        ${SEASONS.map((id, i) => `<label><input type="radio" name="season" value="${id}"${i ? '' : ' checked'}><span>${t.seasons[i]}</span></label>`).join('\n        ')}
      </fieldset>
      <label class="turn"><span>${t.turn}</span><input type="range" name="turn" min="0" max="350" step="10" value="0" aria-valuetext="0°"></label>
    </form>
    <div class="hero-copy wrap">
      <h1 id="hero-title">${t.h1}</h1>
      <div>
        <p class="lead">${t.lead}</p>
        <p class="status">${t.status}</p>
        <p class="actions"><a class="button gold" href="#summer">${t.cta}</a><a class="link" href="#original">${t.originalLink}</a></p>
      </div>
    </div>
  </section>

  <section class="scene split summer" id="summer" aria-labelledby="summer-title">
    <figure class="picture rise">
      ${TIMES.map((_, i) => picture(up, `rise/${i}`, [1600, 900], i === 6 ? t.summer.alt : '', { cls: i === 6 ? 'shown' : '' })).join('\n      ')}
    </figure>
    <div class="wrap"><div class="text">
      ${date(t, 1, 0, 1, 'sun', TIMES[6])}
      <h2 id="summer-title">${t.summer.h}</h2>
      <p>${t.summer.p}</p>
      <form class="clock panel" hidden data-times="${TIMES.join()}" data-stages="${esc(t.summer.stages.join('|'))}">
        <label><span>${t.summer.stages[6]}</span><input type="range" name="stage" min="0" max="6" value="6" aria-label="${esc(t.summer.slider)}"></label>
      </form>
    </div></div>
  </section>

  <section class="scene people" id="people" aria-labelledby="people-title">
    <div class="wrap pair">
      <div class="text">
        <h2 id="people-title">${t.people.h}</h2>
        <p>${t.people.p}</p>
      </div>
      ${picture(up, ui('settler'), [1440, 810], t.people.alt, { cls: 'device' })}
    </div>
    <ul class="glimpses">
      ${['library', 'meal', 'bridge', 'stone'].map(id => `<li>${picture(up, id, [960, 720], '')}<p>${t.people[id]}</p></li>`).join('\n      ')}
    </ul>
  </section>

  <section class="scene wide autumn" id="autumn" aria-labelledby="autumn-title">
    <figure class="picture">${picture(up, 'flock', [2000, 1000], t.autumn.alt)}</figure>
    <div class="wrap text">
      <div>${date(t, 16, 1, 1, 'sun')}
      <h2 id="autumn-title">${t.autumn.h}</h2></div>
      <p>${t.autumn.p}</p>
    </div>
  </section>

  <section class="scene wide night" id="night" aria-labelledby="night-title">
    <figure class="picture">${picture(up, 'fight', [2000, 1000], t.night.alt)}</figure>
    <div class="wrap text">
      <div>${date(t, 29, 1, 14, 'moon', '20:12')}
      <h2 id="night-title">${t.night.h}</h2></div>
      <p>${t.night.p}</p>
    </div>
    <div class="wrap pair flip">
      <div class="text">
        <h3>${t.night.ih}</h3>
        <p>${t.night.ip}</p>
      </div>
      ${picture(up, ui('ideas'), [1440, 810], t.night.ialt, { cls: 'device' })}
    </div>
  </section>

  <section class="scene wide winter" id="winter" aria-labelledby="winter-title">
    <figure class="picture">${picture(up, 'winter', [2000, 1000], t.winter.alt)}</figure>
    <div class="wrap text">
      <div>${date(t, 31, 2, 1, 'snow')}
      <h2 id="winter-title">${t.winter.h}</h2></div>
      <p>${t.winter.p}</p>
    </div>
  </section>

  <section class="scene split spring" id="spring" aria-labelledby="spring-title">
    <figure class="picture">${picture(up, 'mist', [2000, 1000], t.spring.alt)}</figure>
    <div class="wrap"><div class="text">
      ${date(t, 46, 3, 1, 'sun')}
      <h2 id="spring-title">${t.spring.h}</h2>
      <p>${t.spring.p}</p>
    </div></div>
    <div class="wrap">${picture(up, ui('region'), [1440, 810], t.spring.ialt, { cls: 'device' })}</div>
  </section>

  <section class="scene wide everyone" id="everyone" aria-labelledby="everyone-title">
    <figure class="picture">${picture(up, 'everyone', [2000, 875], t.everyone.alt)}</figure>
    <div class="wrap text">
      <h2 id="everyone-title">${t.everyone.h}</h2>
      <p>${t.everyone.p}</p>
    </div>
  </section>

  <section class="valleys" id="valleys" aria-labelledby="valleys-title">
    <div class="wrap">
      <h2 id="valleys-title">${t.valleys.h}</h2>
      <ul>
        ${['vale', 'highlands', 'flats', 'fen'].map((id, i) => `<li>${picture(up, `valley-${id}`, [1120, 560], '')}<h3>${t.valleys.list[i][0]}</h3><p>${t.valleys.list[i][1]}</p></li>`).join('\n        ')}
      </ul>
      <p class="endings">${t.valleys.p}</p>
    </div>
  </section>

  <section class="free" id="free" aria-labelledby="free-title">
    <div class="wrap">
      <div class="text">
        <h2 id="free-title">${t.free.h}</h2>
        <p>${t.free.p}</p>
        <p class="status">${t.status}</p>
      </div>
      <dl class="panel">
        ${t.free.facts.map(([term, text]) => `<div><dt>${term}</dt><dd>${text || LANGS.map(([code, , name]) => `<span lang="${code}">${name}</span>`).join(', ')}</dd></div>`).join('\n        ')}
      </dl>
    </div>
  </section>

  <section class="original" id="original" aria-labelledby="original-title">
    <div class="wrap">
      <div>
        <h2 id="original-title">${t.original.h}</h2>
        <p>${t.original.p}</p>
      </div>
      <p class="actions">
        ${stores(lang)}
        <a class="link" href="${original}">${t.original.site}</a>
      </p>
    </div>
  </section>
</main>

${footer(t, pages, { up, dir, page: '' })}
</body>
</html>
`;
}

function footer(t, pages, { dir, page }) {
  const links = page ? [[dir ? '../' : '../?lang=en', t.home]] : [];
  for (const id of ['support', 'privacy', 'terms']) links.push([(page ? '../' : '') + id + '/', pages[id].title, page === id + '/']);
  links.push(['#top', t.top]);
  return `<footer class="site-footer">
  <div class="wrap">
    <p>${NAME}</p>
    <nav aria-label="${esc(t.help)}">
      ${links.map(([href, text, current]) => `<a href="${href}"${current ? ' aria-current="page"' : ''}>${text}</a>`).join('\n      ')}
    </nav>
  </div>
</footer>`;
}

function documentPage([lang, dir], id) {
  const t = JSON.parse(read(dir, 'home.json'));
  const pages = JSON.parse(read(dir, 'pages.json'));
  const page = id + '/', up = dir ? '../../' : '../';
  const ctx = { lang, dir, page, up };
  const home = dir ? '../' : '../?lang=en';
  return `${head({ ...ctx, title: `${pages[id].title} | ${NAME}`, description: pages[id].description })}
<body class="document">
<a class="skip-link" href="#main-content">${t.skip}</a>
<header class="site-header" id="top">
  ${brand(home, up)}
  <nav aria-label="${esc(t.nav)}">
    ${['support', 'privacy', 'terms'].map(p => `<a href="../${p}/"${p === id ? ' aria-current="page"' : ''}>${pages[p].title}</a>`).join('\n    ')}
    ${languageMenu(t, ctx)}
  </nav>
</header>

<main id="main-content" tabindex="-1" aria-labelledby="page-title" class="document-layout wrap">
  ${read(dir, id + '.html').trim()}
</main>
${footer(t, pages, ctx)}
</body>
</html>
`;
}

/** GitHub serves this for any missing address, so its links are absolute. */
function notFound() {
  const base = new URL(SITE).pathname;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>404 | ${NAME}</title>
  <meta name="robots" content="noindex">
  <link rel="icon" href="${base}assets/favicon-32.png" sizes="32x32" type="image/png">
  <link rel="stylesheet" href="${base}styles.css">
</head>
<body class="document">
<header class="site-header" id="top">
  ${brand(base + '?lang=en', base)}
</header>
<main id="main-content" class="lost wrap">
  <h1>404</h1>
${LANGS.map(([code, dir, name]) => {
    const pages = JSON.parse(read(dir, 'pages.json')), t = JSON.parse(read(dir, 'home.json'));
    return `  <section lang="${code}" aria-labelledby="lost-${code}">
    <h2 id="lost-${code}">${pages.lost.title}</h2>
    <p>${pages.lost.description} <a href="${homeHref(base, dir)}">${name} · ${t.home}</a> · <a href="${base}${dir}support/">${pages.support.title}</a></p>
  </section>`;
  }).join('\n')}
</main>
</body>
</html>
`;
}

for (const language of LANGS) {
  write(language[1] + 'index.html', homePage(language));
  for (const id of ['support', 'privacy', 'terms']) write(`${language[1]}${id}/index.html`, documentPage(language, id));
}
write('404.html', notFound());
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${LANGS.flatMap(([, dir]) => PAGES.map(page => `  <url><loc>${SITE}${dir}${page}</loc></url>`)).join('\n')}
</urlset>
`);
console.log(`Wrote ${LANGS.length * PAGES.length + 2} files`);
