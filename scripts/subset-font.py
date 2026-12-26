"""Cut Pretendard and the title face down to the characters the built site shows.

Run after `npm run build`, whenever the text has changed:
    pip install fonttools brotli
    python3 scripts/subset-font.py

Every page downloads the font before anything else, and the full file is 2 MB. The site shows a few
hundred of its characters. Writes src/app/fonts/site.woff2 with those characters and
src/app/fonts/index.ts, which loads it and names the full font for every other character. A character
that is missing from the subset is still drawn correctly; the browser then downloads the full font.
The title face comes from tools/fonts, a Latin and a Hangul file. A character that it does not have is
drawn in Pretendard.
"""
import html, pathlib, re, subprocess, sys
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FULL, HERE = ROOT / "public/fonts/PretendardVariable.woff2", ROOT / "src/app/fonts"
TITLE = {name: ROOT / f"tools/fonts/YuLabTitle{name}.woff2" for name in ("Latin", "Hangul")}
files = [*ROOT.glob("out/**/*.html"), *ROOT.glob("out/_next/static/**/*.js"), *ROOT.glob("messages/*.json")]
if not any(f.suffix == ".html" for f in files):
    sys.exit("out/ has no pages. Run `npm run build` first.")

text = "".join(html.unescape(f.read_text("utf8", "ignore")) for f in files)
text += "".join(chr(int(h, 16)) for h in re.findall(r"\\u([0-9a-fA-F]{4})", text) if not 0xD800 <= int(h, 16) < 0xE000)
used = sorted(({ord(c) for c in text} | set(range(0x20, 0x7F))) & set(TTFont(FULL).getBestCmap()))


def ranges(codes):
    out = []
    for c in codes:
        if out and c == out[-1][1] + 1:
            out[-1][1] = c
        else:
            out.append([c, c])
    return out


show = lambda pairs: ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in pairs)
inside, rest, start = ranges(used), [], 0
for a, b in inside:
    if a > start:
        rest.append([start, a - 1])
    start = b + 1
rest.append([start, 0x10FFFF])

HERE.mkdir(exist_ok=True)


def cut(source, codes, name):
    subprocess.run([sys.executable, "-m", "fontTools.subset", str(source), f"--unicodes={','.join(f'{c:X}' for c in codes)}",
                    "--layout-features=*", "--flavor=woff2", f"--output-file={HERE / name}"], check=True)


cut(FULL, used, "site.woff2")
latin = sorted(set(used) & set(TTFont(TITLE["Latin"]).getBestCmap()))
hangul = sorted((set(used) & set(TTFont(TITLE["Hangul"]).getBestCmap())) - set(latin))
cut(TITLE["Latin"], latin, "title-latin.woff2")
cut(TITLE["Hangul"], hangul, "title-hangul.woff2")
(HERE / "index.ts").write_text(f'''/* Written by scripts/subset-font.py. Do not edit. */
import localFont from "next/font/local";

export const siteFont = localFont({{
  src: "./site.woff2",
  variable: "--font-pretendard-site",
  display: "swap",
  weight: "45 920",
  declarations: [{{ prop: "unicode-range", value: "{show(inside)}" }}],
}});

export const fullFont = localFont({{
  src: "../../../public/fonts/PretendardVariable.woff2",
  variable: "--font-pretendard-full",
  display: "swap",
  weight: "45 920",
  preload: false,
  declarations: [{{ prop: "unicode-range", value: "{show(rest)}" }}],
}});

/* The two halves of the title face. No Arial stand-in: it would come between them. */
export const titleLatin = localFont({{
  src: "./title-latin.woff2",
  variable: "--font-title-latin",
  display: "swap",
  weight: "600 700",
  adjustFontFallback: false,
  declarations: [{{ prop: "unicode-range", value: "{show(ranges(latin))}" }}],
}});

export const titleHangul = localFont({{
  src: "./title-hangul.woff2",
  variable: "--font-title-hangul",
  display: "swap",
  weight: "600 700",
  adjustFontFallback: false,
  declarations: [{{ prop: "unicode-range", value: "{show(ranges(hangul))}" }}],
}});
''', "utf8")
for name, codes in (("site", used), ("title-latin", latin), ("title-hangul", hangul)):
    print(f"{name}: {len(codes)} characters, {(HERE / f'{name}.woff2').stat().st_size / 1000:.0f} kB")
