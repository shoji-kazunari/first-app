"""元の正面の絵 art/base.png を、髪・顔・目・口・体・ヘッドホンに切り分けて、1枚の部品シートに詰める。
使い方: python3 tools/build-bust.py   （要: pillow numpy opencv-python-headless）
止まっているときに元の絵と同じ顔になることが最優先。分けてもらった素材は、元の絵に写っていない所
（後ろ髪、まぶたに隠れた瞳の上半分）にだけ使う。座標はすべて元の絵のピクセル。絵を替えたら測り直すこと。"""
import json, os
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
K = 0.66; Q = 4; W0, H0 = 1024, 1180   # シートの細かさ / なめらかに描く拡大率 / 使う範囲
def load(name):
    a = np.array(Image.open(f'art/{name}.png').convert('RGBA')).astype(float); a[..., 3] = np.clip((a[..., 3] - 40) * 255 / 205, 0, 255); return a
def img(a): return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
def resize(im, size):  # 透明部分の色をにじませない
    a = np.array(im).astype('float32'); a[..., :3] *= a[..., 3:] / 255
    o = np.stack([np.array(Image.fromarray(a[..., i]).resize(size, Image.LANCZOS)) for i in range(4)], -1); al = np.clip(o[..., 3:], 0, 255)
    o[..., :3] = np.where(al > .5, np.clip(o[..., :3] * 255 / np.maximum(al, .5), 0, 255), 0); o[..., 3:] = al; return img(o)
base = load('base')[:H0]; rgb = base[..., :3]; A = base[..., 3]; G = rgb[..., 1]; Y, X = np.mgrid[:H0, :W0]
def mask(*polys, blur=0):
    m = Image.new('L', (W0 * Q, H0 * Q)); d = ImageDraw.Draw(m)
    for p in polys: d.polygon([(x * Q, y * Q) for x, y in p], fill=255)
    m = m.resize((W0, H0), Image.BOX); return np.array(m.filter(ImageFilter.GaussianBlur(blur)) if blur else m) / 255.
def nearest(src, ok):  # ok でない所を、いちばん近い ok の色で埋める
    _, lab = cv2.distanceTransformWithLabels((~ok).astype('uint8'), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); t = np.zeros((lab.max() + 1, 3)); t[lab[ok]] = src[ok]; return t[lab]
def smooth(src, ok):   # ok でない所を、まわりの色をぼかしてなだらかに埋める
    out = np.zeros_like(src); done = np.zeros(ok.shape)
    for s in (3, 7, 16, 36, 80):
        w = cv2.GaussianBlur(ok.astype(float), (0, 0), s); c = cv2.GaussianBlur(src * ok[..., None], (0, 0), s) / np.maximum(w, 1e-6)[..., None]; k = np.clip(w * 5, 0, 1) * (1 - done); out += c * k[..., None]; done += k
    out /= np.maximum(done, 1e-6)[..., None]; return np.where(ok[..., None], src, out)
def rgba(c, a): return np.dstack([c, np.clip(a, 0, 1) * 255])
made = {}
def put(name, a, box): x0, y0, x1, y1 = box; made[name] = (img(a[y0:y1, x0:x1]), (x0, y0, x1 - x0, y1 - y0))

# ---- 目の形 ----
OPEN = {'L': [(347, 488), (360, 484), (379, 479), (400, 475), (430, 475), (448, 478), (455, 483), (463, 488), (465, 493), (459, 503), (452, 508), (440, 509), (425, 512), (400, 517), (390, 520), (375, 519), (365, 514), (355, 503)],
        'R': [(577, 484), (586, 478), (595, 473), (602, 467), (620, 463), (655, 463), (667, 464), (694, 472), (690, 481), (684, 491), (675, 500), (660, 506), (648, 505), (625, 503), (600, 500.5), (590, 497), (581, 491)]}
LASH = {'L': [(306, 482), (322, 477), (334, 471), (318, 466), (347, 466), (334, 456), (345, 459), (360, 460), (376, 459), (384, 456), (392, 459), (410, 459), (430, 462), (450, 469), (462, 474), (474, 480), (462, 480), (474, 492), (455, 484), (448, 479.5), (430, 477), (400, 476.5), (381, 479), (379, 482), (362, 484.5), (347.5, 489), (352, 499), (361, 508), (374, 516.5), (362, 517.5), (350, 508), (341, 499), (336, 492), (325, 487)],
        'R': [(568, 488), (580, 476), (577, 470), (590, 462), (605, 455), (625, 449.5), (645, 447), (652, 445), (661, 440), (663, 446), (680, 446.5), (690, 445.5), (704, 440), (699, 446.5), (717, 446), (700, 452), (708, 456), (722, 459.5), (736, 463), (718, 471), (708, 481), (700, 487), (692, 495), (675, 502), (685, 492), (690.5, 480), (694.5, 472.5), (680, 468.5), (667, 465.5), (655, 464.5), (640, 464), (620, 465), (605, 468), (595, 475), (584, 480)]}
LOWER = [[(366, 512), (392, 514), (454, 503), (460, 512), (430, 520), (408, 527), (378, 529), (358, 521)], [(588, 494), (648, 500), (690, 492), (688, 508), (658, 514), (615, 509), (590, 505)]]
opening = {s: mask(OPEN[s]) for s in 'LR'}; lash = {s: mask(LASH[s]) for s in 'LR'}
BROW = [[(340, 386), (365, 388), (446, 412), (456, 426), (400, 414), (340, 398)], [(566, 412), (600, 398), (680, 370), (690, 366), (672, 382), (620, 404), (566, 428)]]
eyes = np.maximum.reduce([*opening.values(), *lash.values()]); brow = mask(*BROW)

# ---- ヘッドホン ----
cx = 510; t = np.linspace(2 * np.pi, np.pi, 60); arc = [(cx + 297 * np.cos(v), 383 + 285 * np.sin(v)) for v in t]
hs = mask([(874, 640), (874, 0), (150, 0), (150, 640), (283, 640), (296, 630), (272, 560), (262, 500), (256, 440), (248, 408), (212, 400)] + arc[::-1] + [(812, 400), (778, 408), (772, 470), (764, 540), (748, 590), (724, 632), (742, 640)])
put('headset', rgba(rgb, A / 255 * hs), (150, 0, 874, 645))

# ---- 髪と肌を分ける ----
skinzone = mask([(338, 330), (385, 300), (400, 400), (560, 430), (610, 300), (622, 272), (668, 330), (680, 400), (702, 420), (706, 560), (700, 628), (352, 628), (334, 560), (334, 430)]) > .5
chin = mask([(380, 614), (676, 616), (684, 628), (650, 668), (609, 690), (609, 790), (456, 790), (456, 690), (420, 672), (385, 636)]) > .5     # 顎の線と首
mid = mask([(440, 530), (610, 530), (625, 640), (430, 640)]) > .5; ring = mask([(352, 598), (371, 598), (378, 614), (392, 640), (376, 640), (360, 632), (352, 612)], [(684, 594), (694, 594), (690, 604), (682, 618), (672, 640), (664, 640)]) > .5         # 口まわり / ピアス
shade = np.clip((rgb[..., 0] - 205) / 20, 0, 1) * np.clip((G - 118) / 12, 0, 1)   # 髪が落とす影は肌のほうに残す
hair = np.where(skinzone, np.clip((158 - G) / 46, 0, 1) * (1 - shade), 1.)
for s in 'LR':   # 目の中と周りは髪ではない。ただし、まつげの外側の端は髪の上に重なっている
    inner = mask([(x, y) for x, y in OPEN[s]], blur=0) > 0; hair[inner] = 0
hair[mask(*LOWER) > .3] = 0
over = {'L': X < np.interp(Y, [450, 490, 504], [340, 341, 343]), 'R': X > np.interp(Y, [444, 478, 508], [696, 699, 693])}; lidline = mask([(345, 445), (480, 445), (480, 492), (345, 492)], [(570, 432), (690, 432), (690, 488), (570, 488)]) > .5
for s in 'LR': hair[(cv2.dilate(lash[s], np.ones((5, 5))) > .05) & ~over[s]] = 0
fold = lidline & (G > rgb[..., 2] - 22) & (G > 60); hair[fold] = 0
hair[chin | mid | ring] = 0; hair *= (A / 255) * (1 - hs) * (Y < 800)
body_poly = [(442, 736), (622, 736), (624, 770), (640, 792), (1024, 792), (1024, 1180), (0, 1180), (0, 792), (428, 792), (441, 776)]
bodym = mask(body_poly); hair *= (1 - bodym)
# 眉は髪と肌の両方から消す。眉の両側の髪は、上下の色からつなぐ
near_hair = cv2.inpaint(rgb.clip(0, 255).astype('uint8'), ((brow > 0) * 255).astype('uint8'), 5, cv2.INPAINT_TELEA).astype(float)
gone = (brow > 0) & skinzone & (near_hair[..., 1] > 190); hair[gone] = 0; near_hair = np.where(gone[..., None], near_hair, rgb); brow = brow * gone
wing = ((lash['L'] > 0) & over['L']) | ((lash['R'] > 0) & over['R']); wing = cv2.dilate(wing.astype('uint8'), np.ones((5, 5))) > 0; lashes = cv2.dilate((eyes > 0).astype('uint8'), np.ones((7, 7)))
hsrc = cv2.inpaint(near_hair.clip(0, 255).astype('uint8'), (lashes * 255).astype('uint8'), 7, cv2.INPAINT_TELEA).astype(float)
hsrc = np.where(wing[..., None], np.dstack([cv2.GaussianBlur(nearest(rgb, (lashes == 0) & (hair > .97) & (G > 25) & (rgb[..., 2] > 75) & ((X < 338) | (X > 700)) & (np.abs(Y - 470) < 90))[..., i], (0, 0), 3) for i in range(3)]), hsrc)
hair[wing & (A > 200)] = 1
n, lab, st, _ = cv2.connectedComponentsWithStats((hair > .25).astype('uint8')); big = np.isin(lab, [i for i in range(1, n) if st[i, 4] > 260]); hair *= cv2.dilate(big.astype('uint8'), np.ones((3, 3))) > 0
hcol = nearest(hsrc, hair > .97); hcol = np.where((hair > .97)[..., None], hsrc, hcol)
edge = Image.new('L', (W0 * Q, H0 * Q)); ed = ImageDraw.Draw(edge)   # まつげに隠れていた、横髪の縁の線
for line in ([(339, 452), (340, 470), (341, 488), (343, 504)], [(693, 428), (696, 444), (698, 460), (699, 478), (697, 494), (693, 508)]): ed.line([(x * Q, y * Q) for x, y in line], fill=255, width=9, joint='curve')
edge = np.array(edge.resize((W0, H0), Image.BOX)) / 255. * (A > 200); hcol = hcol * (1 - edge[..., None]) + np.array((38., 10, 42)) * edge[..., None]; hair = np.maximum(hair, edge)
back = mask([(352, 612), (362, 645), (374, 672), (392, 697), (418, 721), (430, 745), (462, 760), (462, 640), (376, 600)], [(682, 612), (675, 655), (660, 680), (640, 702), (620, 724), (612, 750), (604, 760), (604, 640), (690, 600)]) > .5   # 首の横に見える後ろ髪
# ヘッドホンとの境目は、耳あての縁の色が混ざるので髪の色で塗り直し、下へもぐり込ませる（揺れても隙間が出ないように）
cup = (Y > 392) & (Y < 660) & (cv2.dilate((hs > .02).astype('uint8'), np.ones((25, 25))) > 0) & (A > 200); inside = (hair > .97) & ~cup & (hs < .02); fillc = nearest(hcol, inside)
fillc = np.dstack([cv2.GaussianBlur(fillc[..., i], (0, 0), 2) for i in range(3)]); under = (hs > 0) & (cv2.dilate(inside.astype('uint8'), np.ones((41, 41))) > 0) & (Y < 636); recolor = (cup & (hair > 0)) | under; hcol = np.where(recolor[..., None], fillc, hcol)
hfront = np.maximum(hair * ~back, under * 1.); hfront[(Y > 766) & (rgb[..., 0] < 95)] = 0   # 毛先に混ざった服の輪郭
put('hairFront', rgba(hcol, hfront), (150, 60, 880, 800))

# ---- 顔（目・眉・口を消して、髪で隠れた肌を埋める） ----
facepoly = mask([(352, 612), (338, 560), (332, 480), (344, 380), (400, 260), (530, 215), (660, 260), (714, 380), (724, 480), (708, 560), (692, 612), (684, 628), (650, 667), (609, 691), (610, 800), (456, 800), (456, 691), (420, 671), (385, 637), (380, 638), (362, 634), (353, 622)])
MOUTH = mask([(486, 604), (492, 604), (540, 598), (566, 584), (582, 580), (588, 590), (576, 602), (540, 614), (494, 620), (486, 616)])
dark = cv2.dilate(((hair > .02) | (brow > 0) | (eyes > .02) | (MOUTH > 0)).astype('uint8'), np.ones((3, 3))) > 0
ok = (facepoly > .99) & ~dark & ~(bodym > 0) & (Y < 690) & (A > 250) & (G > 150); filled = smooth(rgb, ok); own = (facepoly > .99) & (hair < .02) & ((mask([(505, 505), (540, 505), (540, 565), (505, 565)]) > .5) | (lidline & (Y < 478))) & (eyes < .02) & ~(cv2.dilate((hair > .3).astype('uint8'), np.ones((3, 3))) > 0) & (G > 45); own = cv2.GaussianBlur(own.astype(float), (0, 0), .8)[..., None] * (hair < .02)[..., None] * (eyes < .02)[..., None]; filled = rgb * own + filled * (1 - own)
neck = (rgb[..., 0] > 185) & (G > 100) & (Y < 772) & (X > 462) & (X < 604)
jaw = ((Y > 612) | ring) & ~(MOUTH > 0) & ((bodym == 0) | neck) & (A > 200) & (hair < .02); filled = np.where(jaw[..., None], rgb, filled)
row = filled[734].copy(); row[463:604] = rgb[746, 463:604]; filled[746:] = row; filled[735:746, :463] = row[:463]; filled[735:746, 604:] = row[604:]; filled[735:746, 463:604] = rgb[735:746, 463:604]   # 襟の下まで首を伸ばす
put('face', rgba(filled, facepoly * np.where(Y > 740, 1, np.minimum(1, A / 255 + (Y < 612)))), (325, 205, 735, 800))
sk = smooth(rgb, ok); d = np.clip((sk.min(-1) - rgb.min(-1)) / 150, 0, 1) * MOUTH; col = np.clip((rgb - sk * (1 - d[..., None])) / np.maximum(d, .05)[..., None], 0, 255); put('mouth0', rgba(col, d), (480, 574, 594, 626))

# ---- 目 ----
parts_face = load('face')
def sheetcut(src, box): x0, y0, x1, y1 = box; return img(src[y0:y1, x0:x1])
for s, (ix, iy), cut in (('L', (416, 488), (776, 542, 914, 668)), ('R', (631, 475.5), (1046, 542, 1182, 668))):
    o = opening[s]; cen = ((845, 605) if s == 'L' else (1114, 605)); r = .615; x0, y0 = round(ix + (cut[0] - cen[0]) * r), round(iy + (cut[1] - cen[1]) * r); w, h = round((cut[2] - cut[0]) * r), round((cut[3] - cut[1]) * r)
    disc = np.clip(38.5 - np.hypot(X - ix, Y - iy), 0, 1); ir = np.zeros((H0, W0, 4)); g = np.array(resize(sheetcut(parts_face, cut), (w, h))).astype(float); ir[y0:y0 + h, x0:x0 + w] = g; ir[..., 3] *= disc
    seen = cv2.GaussianBlur(cv2.erode(np.minimum((o > .9) * 1., disc), np.ones((3, 3))), (0, 0), 1.0)[..., None]; c = ir[..., :3] * (1 - seen) + rgb * seen; put('iris' + s, rgba(c, ir[..., 3] / 255), (x0, y0, x0 + w, y0 + h))
    lid = np.interp(X[0], [p[0] for p in OPEN[s][:8]], [p[1] for p in OPEN[s][:8]]); white = np.where((Y < lid + 13)[..., None], (206., 186, 206), (249., 244, 249)); keep = ((disc == 0) & (rgb.min(-1) > 165) & (o > .9))[..., None]; white = np.where(cv2.dilate(disc, np.ones((7, 7)))[..., None] > 0, white, np.where(keep, rgb, white))
    up = np.maximum(o, np.roll(o, -4, 0) * (X > OPEN[s][0][0] + 6) * (X < max(p[0] for p in OPEN[s]) - 8)); xs = [p[0] for p in OPEN[s]]; ys = [p[1] for p in OPEN[s]]; put('white' + s, rgba(white, up), (int(min(xs)) - 4, int(min(ys)) - 8, int(max(xs)) + 5, int(max(ys)) + 4))
    # 下まぶたの線。白目と瞳の上に重ねて、縁を元の絵のままにする
    wide = cv2.dilate((o > .5).astype('uint8'), np.ones((7, 7))); rim = cv2.GaussianBlur(((wide > 0) & (cv2.erode((o > .5).astype('uint8'), np.ones((5, 5))) == 0) & (Y > lid + 9) & (lash[s] < .5)).astype(float), (0, 0), .9) * (wide > 0); rim = np.maximum(rim, cv2.GaussianBlur(mask(LOWER[s == 'R']), (0, 0), 1.2) * (o < .5) * (hair < .02) * (lash[s] < .5)); put('rim' + s, rgba(rgb, rim), (int(min(xs)) - 6, int(min(ys)) - 8, int(max(xs)) + 7, int(max(ys)) + 6))
    a = lash[s]; a = a * np.clip((215 - G) / 60, 0, 1); xs = [p[0] for p in LASH[s]]; ys = [p[1] for p in LASH[s]]; put('lash' + s, rgba(rgb, a), (int(min(xs)) - 3, int(min(ys)) - 3, int(max(xs)) + 4, int(max(ys)) + 4))

# ---- 描き足す部品 ----
class Pen:
    def __init__(s, box): s.b = box; s.im = Image.new('RGBA', ((box[2] - box[0]) * Q, (box[3] - box[1]) * Q))
    def pt(s, p): return [((x - s.b[0]) * Q, (y - s.b[1]) * Q) for x, y in p]
    def fill(s, p, c): l = Image.new('RGBA', s.im.size); ImageDraw.Draw(l).polygon(s.pt(p), fill=c); s.im.alpha_composite(l)
    def line(s, p, w0, w1, c, peak=.5):
        d = ImageDraw.Draw(s.im); n = len(p)
        for i, (x, y) in enumerate(s.pt(p)): u = i / (n - 1); k = np.sin(np.pi * u ** (np.log(.5) / np.log(peak))); r = (w0 + (w1 - w0) * k) * Q / 2; d.ellipse((x - r, y - r, x + r, y + r), fill=c)
    def done(s, name): w, h = s.b[2] - s.b[0], s.b[3] - s.b[1]; made[name] = (resize(s.im, (w, h)), (s.b[0], s.b[1], w, h))
def curve(a, b, c, n=240): v = np.linspace(0, 1, n)[:, None]; a, b, c = map(np.array, (a, b, c)); return [tuple(p) for p in (1 - v) ** 2 * a + 2 * v * (1 - v) * b + v * v * c]
INK, RED = (34, 10, 22, 255), (96, 22, 34, 255)
# 閉じた目（外側の端, 曲げる点, 内側の端）と、笑った目
for s, o, lo, i, hi in (('L', (322, 490), (392, 538), (464, 498), (388, 452)), ('R', (720, 471), (652, 526), (576, 490), (652, 436))):
    k = 1 if s == 'L' else -1
    for name, m, oy in (('shut', lo, 0), ('smile', hi, 24)):
        p = Pen((300, 440, 480, 550) if s == 'L' else (560, 425, 740, 535)); a = (o[0] + k * (10 if oy else 0), o[1] + oy); b = (i[0] - k * (6 if oy else 0), i[1] + (12 if oy else 0)); cv = curve(a, m, b)
        p.line(cv, 1.2, 7.4, INK, .4); p.line([(x, y + 1.2) for x, y in cv[130:]], 1, 3.4, RED, .5)
        if not oy:
            for u, l in ((.1, 13), (.2, 12), (.32, 9)): q = cv[int(u * 239)]; p.line(curve(q, (q[0] - k * 3, q[1] + l * .7), (q[0] - k * l, q[1] + l * .75), 40), .8, 2.8, INK, .3)
        p.done(name + s)
for s, a, m, b in (('L', (346, 391), (396, 400), (449, 421)), ('R', (688, 368), (630, 386), (569, 420))): p = Pen((335, 375, 460, 435) if s == 'L' else (558, 352, 700, 432)); p.line(curve(a, m, b), .7, 5, (62, 40, 104, 255), .62); p.done('brow' + s)
# 口。元の絵の、右上がりの笑みの角度に合わせる
def mouth(name, left, right, top, low, tongue=.66, fangs=(1,), teeth=0):
    p = Pen((470, 560, 604, 690)); up = curve(left, top, right); c = np.array(low); l, r = np.array(left), np.array(right); lo = curve(right, (r[0] * .86 + c[0] * .14, c[1] + (r[1] - c[1]) * .12), low, 120) + curve(low, (l[0] * .86 + c[0] * .14, c[1] + (l[1] - c[1]) * .12), left, 120)
    shape = up + lo; clip = Image.new('L', p.im.size); ImageDraw.Draw(clip).polygon(p.pt(shape), fill=255); inn = Pen(p.b); inn.fill(shape, (122, 22, 50, 255)); v = np.linspace(0, 2 * np.pi, 60); h = low[1] - max(u[1] for u in up[90:150])
    inn.fill([(low[0] + (right[0] - left[0]) * .33 * np.cos(x), low[1] + 1 + h * (1 - tongue) * np.sin(x)) for x in v], (244, 120, 140, 255))
    if teeth: inn.fill(up + [(x, y + teeth) for x, y in up[::-1]], (255, 252, 250, 255))
    for f in fangs: q = up[int(239 * (.5 + .3 * f))]; u = up[int(239 * (.5 + .44 * f))]; inn.fill([q, u, ((q[0] + u[0]) / 2 + f, (q[1] + u[1]) / 2 + 9 + teeth * .5)], (255, 252, 250, 255))
    a = np.minimum(np.array(inn.im)[..., 3], np.array(clip)); z = inn.im.copy(); z.putalpha(Image.fromarray(a)); p.im.alpha_composite(z); p.line(up, 2, 3.2, RED); p.line(lo, 1.6, 2.4, RED); p.done(name)
mouth('mouth1', (511, 607), (566, 595), (538, 605), (541, 614), fangs=())
mouth('mouth2', (502, 607), (574, 591), (538, 607), (543, 626))
mouth('mouth3', (496, 606), (580, 588), (538, 606), (545, 642), teeth=5)
mouth('scream', (506, 602), (572, 598), (539, 576), (541, 656), fangs=(1, -1))
mouth('sob', (508, 616), (568, 612), (537, 584), (539, 626), fangs=())
p = Pen((470, 560, 604, 690)); sh = [(498, 618), (510, 597), (538, 592), (566, 592), (580, 609), (560, 616), (538, 617), (516, 620)]; p.fill(sh, (255, 252, 250, 255)); z = np.array(sh + sh[:1], float)   # 食いしばり
for a, b in zip(z[:-1], z[1:]): p.line(curve(a, (a + b) / 2, b, 60), 2.6, 2.8, RED)
p.line(curve((503, 609), (539, 603), (575, 602)), 1, 1.6, RED); [p.line(curve(a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b, 50), 1, 1.3, (170, 90, 100, 255)) for a, b in (((520, 596), (522, 618)), ((538, 593), (539, 617)), ((556, 593), (556, 616)))]; p.done('grit')
# 口の位置合わせ。鼻と顎を結ぶ中心軸の上に共通のアンカーを置き、どの口も同じ大きさの枠の中央に描き直す。
# 中心は余白ではなく、見えている部分の左右の端で決める（ドヤ顔の片上がりの形はそのまま）
NOSE, CHIN, MOUTH_Y = (523.5, 552), (533, 715), 602
AX = NOSE[0] + (CHIN[0] - NOSE[0]) * (MOUTH_Y - NOSE[1]) / (CHIN[1] - NOSE[1]); MW, MH, MT = 124, 100, 568   # 枠の幅・高さ・上端
MOUTHS = ('mouth0', 'mouth1', 'mouth2', 'mouth3', 'scream', 'sob', 'grit')
for n in MOUTHS:
    im, (x0, y0, w, h) = made[n]; xs = np.where((np.array(im)[..., 3] > 90).any(0))[0]; mid_x = (xs[0] + xs[-1] + 1) / 2
    f = np.array(im).astype('float32'); f[..., :3] *= f[..., 3:] / 255
    f = cv2.warpAffine(f, np.float32([[1, 0, MW / 2 - mid_x], [0, 1, y0 - MT]]), (MW, MH), flags=cv2.INTER_LINEAR); al = f[..., 3:]; f[..., :3] = np.where(al > .5, f[..., :3] * 255 / np.maximum(al, .5), 0)
    made[n] = (img(f), (AX - MW / 2, MT, MW, MH))
def soft(w, h, fn, blur): im = Image.new('RGBA', (w * 4, h * 4)); fn(ImageDraw.Draw(im)); return resize(im.filter(ImageFilter.GaussianBlur(blur * 4)), (w, h))
made['tear'] = (soft(30, 90, lambda g: (g.polygon([(40, 12), (84, 12), (92, 280), (28, 280)], fill=(150, 215, 255, 215)), g.ellipse((20, 236, 100, 340), fill=(150, 215, 255, 225)), g.line([(52, 30), (48, 290)], fill=(255, 255, 255, 240), width=12)), .7), (0, 0, 30, 90))
ba = np.hypot(*np.meshgrid(np.linspace(-1, 1, 110), np.linspace(-1, 1, 56))); made['blush'] = (img(rgba(np.full((56, 110, 3), (255., 70, 100)), np.clip(1 - ba, 0, 1) ** 1.3 * .7)), (0, 0, 110, 56))

# ---- 体と後ろ髪 ----
bd = bodym * A / 255; bd[(rgb[..., 0] > 200) & (G > 105) & (Y < 768)] = 0; bd *= 1 - mask([(452, 730), (614, 730), (608, 751), (580, 764), (537, 769), (490, 764), (458, 751)]); bc = rgb.copy(); patch = mask([(442, 768), (430, 780), (413, 802), (442, 802)], [(622, 768), (634, 780), (651, 802), (622, 802)])   # 毛先に隠れていた服
bad = (patch > 0) & ((rgb[..., 0] > 75) | (bd < .9)); bc[bad] = (40, 32, 44); bd = np.maximum(bd, patch); put('body', rgba(bc, bd), (0, 725, 1024, 1180))
hb = img(load('hair-back')[80:1060, 30:1175]); x0, y0 = round(512 - 580 * .55), round(150 - 85 * .62); w, h = round(1145 * .55), round(980 * .62); big = np.zeros((H0, W0, 4)); big[y0:y0 + h, x0:x0 + w] = np.array(resize(hb, (w, h)))
big[..., :3] *= .8; big[..., 3] *= (Y < 690); k0 = hair * back * ~((Y > 694) & (X > 450) & (X < 615)); near = cv2.GaussianBlur(cv2.dilate((k0 > .9).astype(float), np.ones((31, 31))), (0, 0), 1) * (facepoly > 0) * (Y < 690); k = np.maximum(k0, near)[..., None]; big[..., :3] = big[..., :3] * (1 - k) + hcol * k; big[..., 3] = np.maximum(big[..., 3] * mask([(215, 130), (810, 130), (790, 560), (720, 690), (300, 690), (230, 560)]), k[..., 0] * 255); put('hairBack', big, (200, 100, 830, 770))

# ---- シートに詰める ----
tiles = {n: resize(im, (max(1, round(r[2] * K)), max(1, round(r[3] * K)))) for n, (im, r) in made.items()}; W = 1024; x = y = 2; row = 0; pos = {}
for n in sorted(tiles, key=lambda n: -tiles[n].height):
    t = tiles[n]
    if x + t.width + 2 > W: x = 2; y += row + 3; row = 0
    pos[n] = (x, y); x += t.width + 3; row = max(row, t.height)
H = 1 << int(np.ceil(np.log2(y + row + 2))); sheet = Image.new('RGBA', (W, H)); [sheet.paste(t, pos[n]) for n, t in tiles.items()]
sheet.save('assets/bust/parts.webp', quality=94, alpha_quality=100); json.dump({'size': [W, H], 'mouth': [round(AX, 1), MOUTH_Y], 'parts': {n: {'src': [*pos[n], *tiles[n].size], 'at': [round(float(v), 1) for v in made[n][1]]} for n in tiles}}, open('assets/bust/parts.json', 'w'), separators=(',', ':'))
if os.environ.get('DEMO'):  # 左: 元の絵 / 右: 組み立て直したもの
    for s_ in 'LR':  # 実行時と同じく、瞳を白目の形で切る
        im, r = made['iris' + s_]; al = np.array(im); al[..., 3] = al[..., 3] * np.clip(opening[s_][r[1]:r[1] + r[3], r[0]:r[0] + r[2]] * 1, 0, 1); made['iris' + s_] = (Image.fromarray(al), r)
    def comp(names, bg=(90, 160, 90, 255)):
        c = Image.new('RGBA', (W0, H0), bg)
        for n in names: im, r = made[n]; l = Image.new('RGBA', c.size); l.paste(im, (round(r[0]), round(r[1]))); c.alpha_composite(l)
        return c
    b = Image.new('RGBA', (W0, H0), (90, 160, 90, 255)); b.alpha_composite(img(base)); eye = ['whiteL', 'whiteR', 'irisL', 'irisR', 'rimL', 'rimR']; full = comp(['hairBack', 'face', *eye, 'browL', 'browR', 'mouth0', 'body', 'hairFront', 'lashL', 'lashR', 'headset'])
    shut = comp(['hairBack', 'face', 'browL', 'browR', 'mouth3', 'body', 'hairFront', 'shutL', 'shutR', 'headset']); bare = comp(['face']); o = Image.new('RGB', (1480, 1480)); box = (150, 60, 890, 800); [o.paste(v.crop(box).convert('RGB'), (i % 2 * 740, i // 2 * 740)) for i, v in enumerate((b, full, shut, bare))]; o.save(os.environ['DEMO'])
