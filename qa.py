# Программная проверка рендера: выход текста за границы слайда и столкновения текстовых блоков.
import pdfplumber

PW, PH = 960.0, 540.0  # 13.333 x 7.5 дюйма в пунктах
with pdfplumber.open("deck.pdf") as pdf:
    for pi, page in enumerate(pdf.pages, 1):
        words = page.extract_words()
        bad = []
        for w in words:
            if w["x0"] < 6 or w["x1"] > PW - 6 or w["top"] < 6 or w["bottom"] > PH - 6:
                bad.append(f"  поля: '{w['text'][:36]}' x{w['x0']:.0f}-{w['x1']:.0f} y{w['top']:.0f}-{w['bottom']:.0f}")
        for i, a in enumerate(words):
            for b in words[i + 1:]:
                ox = min(a["x1"], b["x1"]) - max(a["x0"], b["x0"])
                oy = min(a["bottom"], b["bottom"]) - max(a["top"], b["top"])
                if ox > 3 and oy > 3:
                    aa = (a["x1"] - a["x0"]) * (a["bottom"] - a["top"])
                    ba = (b["x1"] - b["x0"]) * (b["bottom"] - b["top"])
                    if ox * oy > 0.3 * min(aa, ba):
                        bad.append(f"  наложение: '{a['text'][:24]}' x'{b['text'][:24]}' @y{a['top']:.0f}")
        if bad:
            print(f"— слайд {pi}")
            print("\n".join(bad[:12]))
print("готово")
