from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION, XL_LABEL_POSITION

FONT = "Calibri"
G = "0B7D57"; G2 = "13A56D"; GD = "0A4F39"; GL = "DDF1E7"
CREAM = "F7F1E3"; INK = "2B2418"; MUT = "7D7260"; LINE = "E6DCC3"
GOLD = "C99A3B"; GOLDL = "F6E7C1"; WHITE = "FFFFFF"; RED = "B5482F"; REDL = "F5DDD5"

def rgb(h): return RGBColor.from_string(h)

prs = Presentation()
prs.slide_width = Inches(13.333); prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]
_n = [0]

def rect(s, x, y, w, h, fill=WHITE, line=None, shape=MSO_SHAPE.RECTANGLE, lw=0.75, radius=None):
    sh = s.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if fill is None: sh.fill.background()
    else:
        sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
    if line is None: sh.line.fill.background()
    else:
        sh.line.color.rgb = rgb(line); sh.line.width = Pt(lw)
    sh.shadow.inherit = False
    if radius is not None and shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        sh.adjustments[0] = radius
    return sh

def card(s, x, y, w, h, fill=WHITE, line=LINE, r=0.06):
    return rect(s, x, y, w, h, fill, line, MSO_SHAPE.ROUNDED_RECTANGLE, radius=r)

def T(s, x, y, w, h, paras, size=16, color=INK, bold=False, align="l", anchor="t", lsp=1.08, space=0, italic=False):
    """paras: str | list of (str | dict(t,size,color,bold,italic) | list of runs)"""
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame; tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = {"t": MSO_ANCHOR.TOP, "m": MSO_ANCHOR.MIDDLE, "b": MSO_ANCHOR.BOTTOM}[anchor]
    if isinstance(paras, str): paras = [paras]
    for i, p in enumerate(paras):
        para = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        para.alignment = {"l": PP_ALIGN.LEFT, "c": PP_ALIGN.CENTER, "r": PP_ALIGN.RIGHT}[align]
        para.line_spacing = lsp
        if space and i > 0: para.space_before = Pt(space)
        runs = p if isinstance(p, list) else [p]
        for r in runs:
            d = r if isinstance(r, dict) else {"t": r}
            run = para.add_run(); run.text = d["t"]
            f = run.font; f.name = FONT
            f.size = Pt(d.get("size", size)); f.bold = d.get("bold", bold); f.italic = d.get("italic", italic)
            f.color.rgb = rgb(d.get("color", color))
    return tb

def new(kicker=None, title=None, bg=CREAM, dark=False, sub=None):
    s = prs.slides.add_slide(BLANK); _n[0] += 1
    s.background.fill.solid(); s.background.fill.fore_color.rgb = rgb(bg)
    fc = "9FD9BF" if dark else MUT
    if kicker:
        rect(s, 0.6, 0.52, 0.34, 0.07, GOLD)
        T(s, 1.06, 0.42, 9, 0.3, kicker.upper(), 12, GOLD if dark else G, True)
    if title:
        T(s, 0.6, 0.78, 12.1, 1.0, title, 31, WHITE if dark else INK, True, lsp=1.0)
    if sub:
        T(s, 0.6, 1.62, 11.8, 0.5, sub, 16, "CFE9DD" if dark else MUT)
    # footer
    T(s, 0.6, 7.07, 6, 0.25, "Китобхона  ·  Pitch deck  ·  Ноябри 2026", 10, fc)
    T(s, 12.0, 7.07, 0.73, 0.25, str(_n[0]), 10, fc, align="r")
    return s

def pic(s, path, x, y, w=None, h=None):
    kw = {}
    if w: kw["width"] = Inches(w)
    if h: kw["height"] = Inches(h)
    return s.shapes.add_picture(path, Inches(x), Inches(y), **kw)

def phone(s, path, x, y, h, dark=False):
    from PIL import Image
    im = Image.open(path); w = h * im.width / im.height
    rect(s, x - 0.07, y - 0.07, w + 0.14, h + 0.14, "1B1A18", None, MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.09)
    pic(s, path, x, y, h=h)
    return w

def tile(s, x, y, w, h, big, small, fill=WHITE, bc=G, sc=MUT, bs=34, ss=13, line=LINE):
    card(s, x, y, w, h, fill, line)
    T(s, x + 0.15, y + 0.12, w - 0.3, h * 0.5, big, bs, bc, True, "l", "m", lsp=0.95)
    T(s, x + 0.15, y + h * 0.58, w - 0.3, h * 0.4, small, ss, sc, lsp=1.02)

def num(s, x, y, n, d=0.46, fill=G, tc=WHITE, size=18):
    o = rect(s, x, y, d, d, fill, None, MSO_SHAPE.OVAL)
    T(s, x, y, d, d, str(n), size, tc, True, "c", "m")

def style_chart(ch, size=12):
    ch.font.size = Pt(size); ch.font.name = FONT; ch.font.color.rgb = rgb(INK)

def mark(s, x, y, kind, d=0.26):
    if kind == 2: rect(s, x, y, d, d, G2, None, MSO_SHAPE.OVAL)
    elif kind == 1: rect(s, x, y, d, d, GOLD, None, MSO_SHAPE.OVAL)
    else: rect(s, x, y, d, d, "E4DDCB", None, MSO_SHAPE.OVAL)
