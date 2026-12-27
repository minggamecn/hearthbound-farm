"""Makes the site's pictures from the captures in .work/shots: AVIF with a WebP beside it, and the icons and link card
from the 3D game's store art. Run after tools/shoot.mjs.

    python tools/images.py            # everything
    python tools/images.py wide ui    # only these groups: hero rise wide people valleys ui icons
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image

SITE = Path(__file__).resolve().parent.parent
SHOTS = SITE / '.work/shots'
OUT = SITE / 'assets'
ART = Path(os.environ.get('HB_GAME', SITE.parent / 'sims_3d')) / 'store/art'
SEASONS = ('summer', 'autumn', 'winter', 'spring')
LANGS = ('en', 'de', 'fr', 'es', 'pt-BR', 'ja', 'ko', 'zh-Hans', 'zh-Hant')


def jobs():
    for season in SEASONS:
        for i in range(36):
            # Only the turning needs AVIF alone: without it the village stands still.
            yield 'hero', f'hero-{season}-{i:02}', f'hero/{season}-{i:02}', (1280, 720), 42, False
        yield 'hero', f'hero-{season}-00', f'hero/{season}', (1920, 1080), 58, True
    for i in range(7):
        yield 'rise', f'rise-{i}', f'rise/{i}', (1600, 900), 54, True
    for name in ('flock', 'fight', 'winter', 'mist'):
        yield 'wide', name, name, (2000, 1000), 56, True
    yield 'wide', 'everyone', 'everyone', (2000, 875), 60, True
    for name in ('library', 'meal', 'stone', 'bridge'):
        yield 'people', name, name, (960, 720), 58, True
    for name in ('vale', 'highlands', 'flats', 'fen'):
        yield 'valleys', f'valley-{name}', f'valley-{name}', (1120, 560), 54, True
    for lang in LANGS:
        for name in ('settler', 'ideas', 'region'):
            yield 'ui', f'ui-{name}-{lang}', f'ui/{name}-{lang.lower()}', (1440, 810), 58, True


def convert(job):
    _, source, target, size, quality, webp = job
    path = OUT / target
    path.parent.mkdir(parents=True, exist_ok=True)
    image = Image.open(SHOTS / f'{source}.png').convert('RGB')
    if image.size != size:
        image = image.resize(size, Image.LANCZOS)
    image.save(f'{path}.avif', quality=quality, speed=6, max_threads=1)
    if webp:
        image.save(f'{path}.webp', quality=78, method=6)
    return target, os.path.getsize(f'{path}.avif')


def icons():
    icon = Image.open(ART / 'app_icon.png').convert('RGB')
    for name, side in (('icon-96', 96), ('favicon-32', 32), ('apple-touch-icon', 180)):
        icon.resize((side, side), Image.LANCZOS).save(OUT / f'{name}.png', optimize=True)
    # The link card: the feature graphic, cut to 1200 x 630.
    art = Image.open(ART / 'source/feature.png').convert('RGB')
    height = round(art.width * 630 / 1200)
    top = max(0, (art.height - height) // 2)
    art.crop((0, top, art.width, min(art.height, top + height))).resize((1200, 630), Image.LANCZOS).save(OUT / 'og-image.jpg', quality=86, optimize=True)


if __name__ == '__main__':
    wanted = set(sys.argv[1:])
    todo = [job for job in jobs() if not wanted or job[0] in wanted]
    OUT.mkdir(exist_ok=True)
    if not wanted or 'icons' in wanted:
        icons()
    with ProcessPoolExecutor(8) as pool:
        sizes = {}
        for target, size in pool.map(convert, todo):
            group = target.split('/')[0] if '/' in target else 'other'
            sizes.setdefault(group, []).append(size)
    for group, s in sizes.items():
        print(f'{group}: {len(s)} files, {sum(s) / 1e6:.1f} MB, largest {max(s) / 1e3:.0f} KB')
