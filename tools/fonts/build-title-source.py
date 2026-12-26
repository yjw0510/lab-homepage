"""Make the two sources of the title face in this folder.

    python3 tools/fonts/build-title-source.py <folder with SourceSans3.ttf and NotoKR.ttf> tools/fonts

Source Sans 3 brings Latin, Greek, superscripts and subscripts, so a formula in a paper title keeps
one face. Noto Sans KR, drawn as its Hangul partner, brings the 2,350 syllables of KS X 1001. Both keep
the weights 600 to 700. The Latin is enlarged by 8% to stand level with the Hangul. Both are under the
SIL Open Font License 1.1 (OFL-*.txt), which reserves the name "Source", so the results have their own
name. scripts/subset-font.py cuts them down to the characters of the site.
"""
import sys, pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
src, out = map(pathlib.Path, sys.argv[1:3])
ks = [bytes([a, b]).decode("euc-kr") for a in range(0xB0, 0xC9) for b in range(0xA1, 0xFF)]
def make(path, name, unicodes, scale=1.0):
    f = TTFont(src / path); o = subset.Options(); o.layout_features = ["kern","liga","ccmp","locl","mark","mkmk","tnum","pnum","lnum","calt","case"]; o.flavor = "woff2"; o.name_IDs = [0, 13, 14]
    s = subset.Subsetter(o); s.populate(unicodes=unicodes); s.subset(f)
    f = instancer.instantiateVariableFont(f, {"wght": (600, 700)}, updateFontNames=False)
    if scale != 1.0:
        f["head"].unitsPerEm = round(f["head"].unitsPerEm / scale)
    for i, v in ((1, name), (2, "Regular"), (3, name + " subset"), (4, name), (6, name.replace(" ", ""))):
        f["name"].setName(v, i, 3, 1, 0x409)
    f.flavor = "woff2"; f.save(out / (name.replace(" ", "") + ".woff2")); print(name, (out / (name.replace(" ", "") + ".woff2")).stat().st_size)
make("SourceSans3.ttf", "Yu Lab Title Latin", [*range(0x20, 0x250), *range(0x370, 0x400), *range(0x2000, 0x2300)], 1.08)
make("NotoKR.ttf", "Yu Lab Title Hangul", [*(ord(c) for c in ks), *range(0x3000, 0x3020), *range(0xFF00, 0xFF60)])
