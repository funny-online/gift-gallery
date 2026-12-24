"""把各字体包的分片 @font-face 合并成 vendor/fonts/fonts.css。用法见 build-vendor.sh"""
import os, re, sys
S, F = sys.argv[1:3]
out = ["/* 分片字体：浏览器只按 unicode-range 下载用到的分片。许可证见各子目录。 */"]
def add(css, fam, sub, keep=None):
    for m in re.finditer(r"@font-face\s*{(.*?)}", open(css).read(), re.S):
        b = m.group(1)
        f = re.search(r"files/([^'\")]+\.woff2)", b).group(1)
        if keep and not re.search(keep, f): continue
        assert os.path.exists(f"{F}/{sub}/{f}"), f
        w = re.search(r"font-weight:\s*(\d+)", b).group(1)
        u = re.sub(r"\s+", "", re.search(r"unicode-range:\s*([^;]+)", b).group(1))
        out.append(f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:swap;src:url(./{sub}/{f}) format('woff2');unicode-range:{u}}}")
add(S + "/@fontsource/noto-serif-sc/600.css", "Gift Song", "noto-serif-sc")
add(S + "/lxgw-wenkai-webfont/lxgwwenkai-regular.css", "Gift Kai", "lxgw-wenkai")
for w in ("500", "600"):
    add(f"{S}/@fontsource/cormorant-garamond/{w}.css", "Gift Latin", "cormorant-garamond", r"garamond-(latin|latin-ext|cyrillic)-\d")
open(F + "/fonts.css", "w").write("\n".join(out) + "\n")
print(len(out) - 1, "faces")
