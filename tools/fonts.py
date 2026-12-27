"""Makes the site's fonts from the game's: Alegreya for titles and Alegreya Sans for text, and for Japanese, Korean
and Chinese the Noto Serif title face cut to the characters set in it. Other CJK text uses the device's font.
Run it again after changing a heading, button or label. Needs fonttools and brotli, and the full Noto Serif files that the 2D game's
tools/fonts.py downloads into its art-source/fonts.

    python tools/fonts.py
"""
import json
import os
import re
import shutil
from pathlib import Path
from fontTools import subset
from fontTools.varLib import instancer

SITE = Path(__file__).resolve().parent.parent
GAME = Path(os.environ.get('HB_GAME', SITE.parent / 'sims_3d')) / 'assets/resources/fonts'
OUT = SITE / 'assets/fonts'
FULL = Path(os.environ.get('HB_FONTS', SITE.parent / 'sims/art-source/fonts'))
CJK = {'ja': 'JP', 'ko': 'KR', 'zh': 'SC', 'zh-hant': 'TC'}
ALWAYS = ''.join(map(chr, range(0x20, 0x7f))) + '·、。，：？！「」『』“”‘’…—（）'


def headings(lang):
    """Every string set in the title face: headings, names, buttons, dates and labels. tools/check.mjs finds any left out."""
    home = json.loads((SITE / f'content/{lang}/home.json').read_text('utf8'))
    text = [home['h1'], home['status'], home['cta'], home['date'], *home['seasons'], *home['summer']['stages']]
    text += [name for name, _ in home['valleys']['list'] + home['free']['facts']]
    text += [part[key] for part in home.values() if isinstance(part, dict) for key in ('h', 'ih') if key in part]
    text += [page['title'] for page in json.loads((SITE / f'content/{lang}/pages.json').read_text('utf8')).values()]
    for page in ('support', 'privacy', 'terms'):
        text += re.findall(r'<(?:h[123]|dt)\b[^>]*>(.*?)</(?:h[123]|dt)>', (SITE / f'content/{lang}/{page}.html').read_text('utf8'))
    return ''.join(text)


def make(source, target, characters=None):
    options = subset.Options(flavor='woff2', layout_features=['*'], notdef_outline=True)
    font = subset.load_font(str(source), options)
    have = set(font.getBestCmap())
    want = have if characters is None else {ord(c) for c in characters if c != '\n'}
    missing = ''.join(chr(c) for c in sorted(want - have))
    tool = subset.Subsetter(options)
    tool.populate(unicodes=want & have)
    tool.subset(font)
    if 'fvar' in font:
        font = instancer.instantiateVariableFont(font, {'wght': 700})
    subset.save_font(font, str(OUT / target), options)
    print(f'{target}: {len(want & have)} characters, {(OUT / target).stat().st_size / 1024:.0f} KB' + (f', MISSING {missing}' if missing else ''))
    return missing


OUT.mkdir(parents=True, exist_ok=True)
gaps = make(GAME / 'HearthTitle-Latin.ttf', 'title.woff2') + make(GAME / 'HearthBody-Latin.ttf', 'body.woff2')
for lang, face in CJK.items():
    gaps += make(FULL / f'NotoSerif{face}[wght].ttf', f'title-{lang}.woff2', headings(lang) + ALWAYS)
for name in ('Alegreya', 'AlegreyaSans', 'NotoSerifJP', 'NotoSerifKR', 'NotoSerifSC', 'NotoSerifTC'):
    shutil.copy(GAME / f'OFL-{name}.txt', OUT)
if gaps:
    raise SystemExit('Some headings need characters the fonts lack: ' + gaps)
