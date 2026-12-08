# Реконструкция строк формул из PDF по геометрии символов (надстрочные/подстрочные)
import sys, statistics
import pdfplumber

path, p0, p1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])

def rows(chars):
    chars = sorted(chars, key=lambda c: (c["top"], c["x0"]))
    out = []
    for c in chars:
        if out and abs(c["top"] - out[-1][-1]["top"]) <= 3.2:
            out[-1].append(c)
        else:
            out.append([c])
    return out

def line_text(cs):
    sizes = [round(c["size"], 1) for c in cs]
    modal = statistics.mode(sizes)
    base = [c["top"] for c in cs if round(c["size"], 1) == modal]
    btop = statistics.median(base) if base else cs[0]["top"]
    s = ""
    prev_x1 = None
    for c in cs:
        t = c["text"]
        small = c["size"] < modal - 0.7
        if small and c["top"] < btop - 1.2:
            s += "^{" + t + "}"
        elif small and c["top"] > btop + 1.2:
            s += "_{" + t + "}"
        else:
            if s and s[-1] not in " " and (prev_x1 is None or c["x0"] - prev_x1 > 1.6):
                s += " "
            s += t
        prev_x1 = c["x1"]
    return s

with pdfplumber.open(path) as pdf:
    for i, page in enumerate(pdf.pages, 1):
        if not (p0 <= i <= p1):
            continue
        print(f"===== стр. {i} =====")
        for cs in rows([c for c in page.chars if c["text"].strip()]):
            txt = line_text(cs)
            if len(txt.strip()) > 1:
                print(txt)
