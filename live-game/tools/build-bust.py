"""キャラの1枚絵（art/berna-base.png）から、配信で使う絵と表情の部品を作る。
使い方: python3 tools/build-bust.py   （要: pillow numpy）
座標はすべて元の絵のピクセル。絵を差し替えたら、目と口の座標を測り直すこと。"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
K, CROP_H = 0.66, 980           # 縮小率と、使う高さ（机で隠れる下側は捨てる）
FX, FY, FW, FH = 300, 350, 410, 270  # 表情が変わる範囲
Q = 4                           # なめらかに描くための拡大率
src = Image.open('art/berna-base.png').convert('RGBA'); a = np.array(src).astype(float)
a[..., 3] = np.clip((a[..., 3] - 4) * 255 / 246, 0, 255); src = Image.fromarray(a.astype('uint8'))
def shrink(im, size):           # 透明部分の色がにじまないように縮める
    p = np.array(im).astype(float); p[..., :3] *= p[..., 3:] / 255
    p = np.array(Image.fromarray(p.round().astype('uint8')).resize(size, Image.LANCZOS)).astype(float)
    p[..., :3] = np.clip(p[..., :3] * 255 / np.maximum(p[..., 3:], 1), 0, 255); return Image.fromarray(p.astype('uint8'))
shrink(src.crop((0, 0, src.width, CROP_H)), (round(src.width * K), round(CROP_H * K))).save('assets/bust/base.webp', quality=92, alpha_quality=100)

def layer(): return Image.new('RGBA', (FW * Q, FH * Q), (0, 0, 0, 0))
pt = lambda p: [((x - FX) * Q, (y - FY) * Q) for x, y in p]
def curve(a, b, c, n=40): return [((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1]) for t in np.linspace(0, 1, n)]
def fill(im, pts, color, blur=0):
    l = layer(); ImageDraw.Draw(l).polygon(pt(pts), fill=color)
    if blur:
        m = l.getchannel('A').filter(ImageFilter.GaussianBlur(blur * Q)); l = Image.new('RGBA', l.size, color[:3] + (0,)); l.putalpha(m)
    im.alpha_composite(l)
def stroke(im, pts, w0, w1, color):  # 中央が太く、端が細い線
    d = ImageDraw.Draw(im); n = len(pts)
    for i, (x, y) in enumerate(pt(pts)):
        r = (w0 + (w1 - w0) * np.sin(np.pi * i / (n - 1))) * Q / 2; d.ellipse((x - r, y - r, x + r, y + r), fill=color)
SKIN, LASH = (253, 224, 217, 255), (38, 14, 24, 255)
EYES = [  # 目を覆う形, 閉じた線（外側・中央・内側）
    ([(334, 470), (341, 452), (366, 435), (404, 430), (440, 436), (456, 448), (454, 472), (428, 490), (392, 500), (356, 494), (338, 482)], (333, 468), (392, 512), (452, 468)),
    ([(548, 420), (560, 398), (584, 376), (620, 364), (656, 360), (672, 368), (673, 398), (658, 420), (632, 433), (588, 435), (558, 428)], (673, 384), (626, 447), (556, 418))]
def lids(up):
    im = layer()
    for poly, o, m, i in EYES:
        fill(im, poly, SKIN, 1.6); mid = (m[0], o[1] + i[1] - m[1] - 4) if up else m
        stroke(im, curve(o, mid, i, 160), 2.2, 7.5, LASH)
        if not up:
            s = 1 if o[0] > i[0] else -1
            for t, l in ((.12, 10), (.26, 9), (.4, 7)): p = curve(o, mid, i)[int(t * 39)]; stroke(im, curve(p, (p[0] + s * 3, p[1] + l * .7), (p[0] + s * l * .7, p[1] + l), 24), 1, 2.6, LASH)
    return im
def wide():
    im = layer(); face = src.crop((FX, FY, FX + FW, FY + FH)).resize((FW * Q, FH * Q), Image.LANCZOS)
    for poly, *_ in EYES:
        xs, ys = zip(*poly); x0, x1, y0, y1 = min(xs) - 4, max(xs) + 4, min(ys) - 4, max(ys) + 4; h = 1.3
        m = Image.new('L', face.size, 0); ImageDraw.Draw(m).polygon(pt(poly), fill=255); m = m.filter(ImageFilter.GaussianBlur(1.5 * Q)); e = face.copy(); e.putalpha(m)
        bx = [int(v * Q) for v in (x0 - FX, y0 - FY, x1 - FX, y1 - FY)]; e = e.crop(bx).resize((bx[2] - bx[0], int((bx[3] - bx[1]) * h)), Image.LANCZOS)
        im.alpha_composite(e, (bx[0], max(0, bx[3] - e.height + 3 * Q)))
    return im
def blush(im, k):
    for x, y in ((385, 522), (640, 462)):
        l = layer(); g = Image.new('L', l.size, 0); cx, cy = (x - FX) * Q, (y - FY) * Q; ImageDraw.Draw(g).ellipse((cx - 38 * Q, cy - 17 * Q, cx + 38 * Q, cy + 17 * Q), fill=int(255 * k)); l = Image.new('RGBA', l.size, (255, 70, 95, 0)); l.putalpha(g.filter(ImageFilter.GaussianBlur(10 * Q))); im.alpha_composite(l)
    return im
def tears(im):
    for x0, y0, x1, dx in ((372, 500, 386, 0), (625, 437, 644, 4)):
        fill(im, [(x0, y0), (x1, y0 - 3), (x1 + 3 + dx, y0 + 50), (x1 + 2 + dx, y0 + 78), (x0 + 6 + dx, y0 + 84), (x0 - 1 + dx, y0 + 74), (x0 - 1, y0 + 40)], (150, 215, 255, 215), .8)
        fill(im, [(x0 + 4, y0 + 6), (x0 + 7, y0 + 6), (x0 + 7 + dx, y0 + 66), (x0 + 4 + dx, y0 + 66)], (255, 255, 255, 235), .5)
    return im
# 口。顔の傾きに合わせて回した座標で描く
ANG = np.radians(-24); MC = (534, 545)
def rot(pts): return [(MC[0] + x * np.cos(ANG) - y * np.sin(ANG), MC[1] + x * np.sin(ANG) + y * np.cos(ANG)) for x, y in pts]
def cover(im): t = np.linspace(0, 2 * np.pi, 60); fill(im, rot([(1 + 54 * np.cos(v), 17 * np.sin(v)) for v in t]), (253, 231, 225, 255), 3)
def mouth(w, top, h, fang=True, wave=0):
    im = layer(); cover(im)
    up = curve((-w, -2), (0, top), (w, -4)); lo = curve((w, -4), (w * .72, h * 1.05), (0, h)) + curve((0, h), (-w * .72, h * 1.05), (-w, -2)); shape = rot(up + lo)
    inner = layer(); fill(inner, shape, (116, 24, 48, 255)); t = np.linspace(0, 2 * np.pi, 60); fill(inner, rot([(w * .66 * np.cos(v), h * .98 + h * .42 * np.sin(v)) for v in t]), (240, 116, 134, 255), .8)
    if fang: fill(inner, rot([(-w, top * .1 - 2), (w, top * .1 - 4), (w * .9, top * .45 + 5), (0, top * .5 + 6), (-w * .9, top * .45 + 5)]), (255, 252, 250, 255)) if h > 20 else None; fill(inner, rot([(w * .5, 0), (w * .78, -1), (w * .62, 13)]), (255, 252, 250, 255))
    mk = Image.new('L', inner.size, 0); ImageDraw.Draw(mk).polygon(pt(shape), fill=255); im.paste(inner, (0, 0), Image.composite(inner.getchannel('A'), Image.new('L', inner.size, 0), mk))
    stroke(im, rot(up), 2.6, 3.4, (74, 20, 32, 255)); stroke(im, rot(lo), 2, 2.8, (110, 34, 50, 255)); return im
TILES = [layer(), lids(False), lids(True), wide(), tears(lids(False)), blush(layer(), .8),          # 目: ふつう 閉じ にっこり 見開き 泣き 照れ
         layer(), mouth(25, 5, 12), mouth(29, 5, 21), mouth(33, 5, 33), mouth(25, -16, 48, True), mouth(30, -15, 24, False)]  # 口: 閉じ 小 中 大 絶叫 泣き
tw, th = round(FW * K), round(FH * K); sheet = Image.new('RGBA', (tw * 6, th * 2))
for i, t in enumerate(TILES): sheet.paste(shrink(t, (tw, th)), (i % 6 * tw, i // 6 * th))
sheet.save('assets/bust/faces.webp', quality=92, alpha_quality=100)
face = src.crop((FX, FY, FX + FW, FY + FH)); demo = Image.new('RGB', (FW * 4, FH * 2), (60, 30, 70))  # 見比べ用
for i, (e, m) in enumerate([(0, 6), (1, 7), (0, 8), (0, 9), (3, 10), (4, 11), (2, 9), (5, 7)]):
    f = face.copy(); f.alpha_composite(shrink(TILES[e], (FW, FH))); f.alpha_composite(shrink(TILES[m], (FW, FH))); demo.paste(f, (i % 4 * FW, i // 4 * FH), f)
demo.save(os.environ.get('DEMO', '/dev/null'), 'PNG')
