"""Draws logo B (a serif D with a light blue period on a black circle).

Writes public/favicon.svg, public/logo.svg, public/favicon-32.png,
public/apple-touch-icon.png and public/og-image.png.
The D is the Charter Roman glyph turned into a path, so the SVG does not
depend on fonts installed on the visitor's machine.

Run from the repo root: python3 scripts/make-logo.py
"""
from fontTools.ttLib import TTCollection
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from PIL import Image, ImageDraw, ImageFont

FONT = "/System/Library/Fonts/Supplemental/Charter.ttc"
INK, BLUE, WHITE = "#111111", "#8db4f0", "#ffffff"

font = TTCollection(FONT).fonts[0]  # Charter Roman
glyphs = font.getGlyphSet()
gname = font.getBestCmap()[ord("D")]

bp = BoundsPen(glyphs)
glyphs[gname].draw(bp)
x0, y0, x1, y1 = bp.bounds  # font units, y up


def mark_geometry(size=64.0, letter_h=30.0, cx=29.5):
    """Return (scale, dx, dy, dot) placing the D inside a size x size box."""
    s = letter_h / (y1 - y0)
    w = (x1 - x0) * s
    left = cx - w / 2
    base = size / 2 + letter_h / 2  # baseline (y down), letter centred vertically
    dx = left - x0 * s
    dy = base + y0 * s
    r = size * 0.056
    dot = (left + w + r * 1.3, base - r, r)
    return s, dx, dy, dot


def d_path(size=64.0, **kw):
    s, dx, dy, dot = mark_geometry(size, **kw)
    pen = SVGPathPen(glyphs)
    glyphs[gname].draw(TransformPen(pen, (s, 0, 0, -s, dx, dy)))
    return pen.getCommands(), dot


def svg(background="circle"):
    path, (cx, cy, r) = d_path()
    bg = ('<circle cx="32" cy="32" r="32" fill="%s"/>' % INK if background == "circle"
          else '<rect width="64" height="64" fill="%s"/>' % INK)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
            f'{bg}<path d="{path}" fill="{WHITE}"/>'
            f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r:.2f}" fill="{BLUE}"/></svg>\n')


def draw_mark(img, ox, oy, size, background="circle"):
    """Rasterise the mark at (ox, oy) with the given pixel size (draw on a 4x canvas)."""
    k = size / 64.0
    d = ImageDraw.Draw(img)
    if background == "circle":
        d.ellipse([ox, oy, ox + size, oy + size], fill=INK)
    else:
        d.rectangle([ox, oy, ox + size, oy + size], fill=INK)
    s, dx, dy, (cx, cy, r) = mark_geometry()
    # Flatten the glyph to polygons through a recording pen.
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    from fontTools.pens.basePen import BasePen

    class Poly(BasePen):
        def __init__(self, gs):
            super().__init__(gs)
            self.contours, self.cur = [], []
        def _moveTo(self, p): self.cur = [p]
        def _lineTo(self, p): self.cur.append(p)
        def _curveToOne(self, p1, p2, p3):
            a = self.cur[-1]
            for i in range(1, 17):
                t = i / 16; u = 1 - t
                self.cur.append((u**3*a[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0],
                                 u**3*a[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1]))
        def _qCurveToOne(self, p1, p2):
            a = self.cur[-1]
            for i in range(1, 13):
                t = i / 12; u = 1 - t
                self.cur.append((u*u*a[0]+2*u*t*p1[0]+t*t*p2[0], u*u*a[1]+2*u*t*p1[1]+t*t*p2[1]))
        def _closePath(self):
            self.contours.append(self.cur); self.cur = []
        _endPath = _closePath

    pen = Poly(glyphs)
    glyphs[gname].draw(TransformPen(pen, (s, 0, 0, -s, dx, dy)))
    # Even-odd fill: draw each contour onto a mask with XOR.
    mask = Image.new("1", img.size, 0)
    for c in pen.contours:
        layer = Image.new("1", img.size, 0)
        ImageDraw.Draw(layer).polygon([(ox + x * k, oy + y * k) for x, y in c], fill=1)
        mask = Image.frombytes("1", img.size, bytes(a ^ b for a, b in zip(mask.tobytes(), layer.tobytes())))
    img.paste(WHITE, (0, 0), mask)
    d.ellipse([ox + (cx - r) * k, oy + (cy - r) * k, ox + (cx + r) * k, oy + (cy + r) * k], fill=BLUE)


def png(size, background, out, canvas=None):
    big = Image.new("RGBA", (size * 4, size * 4), (0, 0, 0, 0) if background == "circle" else INK)
    draw_mark(big, 0, 0, size * 4, background)
    big.resize((size, size), Image.LANCZOS).save(out)


with open("public/favicon.svg", "w") as f:
    f.write(svg("circle"))
with open("public/logo.svg", "w") as f:
    f.write(svg("circle"))
png(32, "circle", "public/favicon-32.png")
png(180, "square", "public/apple-touch-icon.png")

# Share image: mark above "Dontae Lopez." on white.
W, H, S = 1200, 630, 2
og = Image.new("RGB", (W * S, H * S), WHITE)
m = 132 * S
draw_mark(og, (W * S - m) // 2, 150 * S, m, "circle")
name_font = ImageFont.truetype(FONT, 68 * S, index=0)
d = ImageDraw.Draw(og)
text, dot = "Dontae Lopez", "."
tw = d.textlength(text, font=name_font)
dw = d.textlength(dot, font=name_font)
x = (W * S - (tw + dw)) / 2
y = 400 * S
d.text((x, y), text, font=name_font, fill=INK, anchor="ls")
d.text((x + tw, y), dot, font=name_font, fill=BLUE, anchor="ls")
og.resize((W, H), Image.LANCZOS).save("public/og-image.png", optimize=True)
print("logo files written")
