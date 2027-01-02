"""GPTで分けてもらったパーツ（art/*.png）を、1枚の部品シートに詰める。  使い方: python3 tools/build-bust.py （要: pillow numpy）
部品は「元の正面の絵 art/base.png のどこに置くか」で管理する。絵を替えたら PARTS の数字を測り直すこと。"""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
K = 0.6   # 元の絵に対する、部品シートの細かさ
def load(name):
    a = np.array(Image.open(f'art/{name}.png').convert('RGBA')).astype(float); a[..., 3] = np.clip((a[..., 3] - 40) * 255 / 205, 0, 255); return Image.fromarray(a.astype('uint8'))
def resize(im, size):  # 透明部分の色をにじませない
    a = np.array(im).astype('float32'); a[..., :3] *= a[..., 3:] / 255
    ch = [np.array(Image.fromarray(a[..., i]).resize(size, Image.LANCZOS)) for i in range(4)]; o = np.stack(ch, -1); al = np.clip(o[..., 3:], 0, 255)
    o[..., :3] = np.where(al > .5, np.clip(o[..., :3] * 255 / np.maximum(al, .5), 0, 255), 0); o[..., 3:] = al; return Image.fromarray(o.astype('uint8'))
SRC = {n: load(n) for n in ('base', 'hair-front', 'hair-back', 'face', 'body')}
# 耳はヘッドホンに隠れるので、ピアスの付け根から上を消す（髪のすき間から線が見えてしまうため）
_f = np.array(SRC['face']); _m = Image.new('L', SRC['face'].size, 0); _d = ImageDraw.Draw(_m)
for s in (1, -1): _d.polygon([(354 + s * (x - 354), y) for x, y in ((30, 488), (68, 488), (80, 530), (126, 628), (127, 690), (30, 690))], fill=255)
_f[np.array(_m) > 0] = 0; SRC['face'] = Image.fromarray(_f)
def biggest(im):  # 切り抜きに混ざった細かいゴミを消す
    w = im.getchannel('A').point(lambda v: 255 if v > 90 else 0); small = w.resize((im.width // 4 or 1, im.height // 4 or 1), Image.BOX).point(lambda v: 255 if v > 60 else 0); a = np.array(small) > 0
    lab = np.zeros(a.shape, int); best, bn, n = 0, 0, 0
    for y, x in zip(*np.nonzero(a)):
        if lab[y, x]: continue
        n += 1; st = [(y, x)]; lab[y, x] = n; c = 0
        while st:
            v, u = st.pop(); c += 1
            for dv, du in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                p, q = v + dv, u + du
                if 0 <= p < a.shape[0] and 0 <= q < a.shape[1] and a[p, q] and not lab[p, q]: lab[p, q] = n; st.append((p, q))
        if c > bn: best, bn = n, c
    m = Image.fromarray(((lab == best) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5)).resize(im.size, Image.BILINEAR).point(lambda v: 255 if v > 100 else 0)
    o = im.copy(); o.putalpha(Image.fromarray(np.minimum(np.array(im.getchannel('A')), np.array(m)))); return o
# 名前: (素材, 切り出す四角, 置く位置の基準点[素材側], [元の絵側], 横倍率, 縦倍率)
E = .625
PARTS = {
    'hairBack': ('hair-back', (30, 80, 1175, 1060), (610, 165), (512, 150), .61, .66),
    'face': ('face', (40, 20, 664, 950), (354, 808), (536, 716), .69, .735),
    'browL': ('face', (700, 55, 935, 122), (820, 92), (386, 405), .6, .6), 'browR': ('face', (1018, 55, 1235, 122), (1128, 92), (640, 398), .6, .6),
    'whiteL': ('face', (685, 396, 942, 524), (815, 462), (385, 489), .56, .54), 'whiteR': ('face', (1022, 396, 1272, 524), (1146, 462), (657, 489), .56, .54),
    'irisL': ('face', (776, 542, 914, 668), (845, 605), (414, 489), .56, .56), 'irisR': ('face', (1046, 542, 1182, 668), (1114, 605), (627, 489), .56, .56),
    'lashL': ('face', (672, 158, 938, 252), (805, 210), (385, 468), .6, .62), 'lashR': ('face', (1018, 158, 1288, 252), (1150, 210), (657, 468), .6, .62),
    'mouth0': ('face', (745, 712, 932, 784), (838, 748), (538, 600), .5, .5), 'mouth1': ('face', (1005, 950, 1175, 994), (1090, 966), (538, 600), .42, .5),
    'mouth2': ('face', (1003, 1022, 1172, 1120), (1087, 1040), (538, 596), .42, .42), 'mouth3': ('face', (1026, 706, 1200, 824), (1113, 730), (538, 592), .48, .5),
    'hairFront': ('hair-front', (0, 10, 1199, 1290), (592, 90), (512, 112), .62, .574)}
made = {}
for n, (s, box, a, b, sx, sy) in PARTS.items():
    im = SRC[s].crop(box)
    if n not in ('hairFront', 'mouth0'): im = biggest(im)
    made[n] = (im, (b[0] + (box[0] - a[0]) * sx, b[1] + (box[1] - a[1]) * sy, (box[2] - box[0]) * sx, (box[3] - box[1]) * sy))
# ヘッドホンと角は、正面の絵から形をなぞって切り出す
Q = 3; m = Image.new('L', (1024 * Q, 1536 * Q), 0); d = ImageDraw.Draw(m); P = lambda pts: [(x * Q, y * Q) for x, y in pts]
cx = 510; outer = [(150, 380), (150, 0), (874, 0), (874, 380)]; inner = [(cx + 297 * np.cos(t), 383 + 285 * np.sin(t)) for t in np.linspace(2 * np.pi, np.pi, 60)]
d.polygon(P([(874, 640), (874, 0), (150, 0), (150, 640), (283, 640), (296, 630), (272, 560), (262, 500), (256, 440), (248, 408), (212, 400)] + inner[::-1] + [(812, 400), (778, 408), (772, 470), (764, 540), (748, 590), (724, 632), (742, 640)]), fill=255)
m = m.resize((1024, 1536), Image.LANCZOS); hs = SRC['base'].copy(); hs.putalpha(Image.fromarray(np.minimum(np.array(hs.getchannel('A')), np.array(m)))); box = (150, 0, 874, 645); made['headset'] = (hs.crop(box), (box[0], box[1], box[2] - box[0], box[3] - box[1]))
# 体は、正面の絵の襟から下をそのまま使う（肩幅と首の太さの比率を守るため）。垂れた毛先だけ避ける
m = Image.new('L', (1024 * Q, 1536 * Q), 0); ImageDraw.Draw(m).polygon(P([(442, 736), (622, 736), (624, 770), (640, 792), (1024, 792), (1024, 1180), (0, 1180), (0, 792), (428, 792), (441, 776)]), fill=255)
m = m.resize((1024, 1536), Image.LANCZOS); bd = np.array(SRC['base']); sk = (bd[..., 0] > 200) & (np.arange(1536)[:, None] < 768) & (bd[..., 1] > 105); bd[..., 3] = np.minimum(bd[..., 3], np.array(m)); bd[..., 3][sk] = 0; box = (0, 725, 1024, 1180); made['body'] = (Image.fromarray(bd).crop(box), (0, 725, 1024, 455))
# 涙と照れは描き足す
def soft(w, h, fn, blur): im = Image.new('RGBA', (w * 4, h * 4)); fn(ImageDraw.Draw(im)); return resize(im.filter(ImageFilter.GaussianBlur(blur * 4)), (w, h))
tear = soft(30, 90, lambda g: (g.polygon([(40, 12), (84, 12), (92, 280), (28, 280)], fill=(150, 215, 255, 215)), g.ellipse((20, 236, 100, 340), fill=(150, 215, 255, 225)), g.line([(52, 30), (48, 290)], fill=(255, 255, 255, 240), width=12)), .7); made['tear'] = (tear, (0, 0, 30, 90))
ba = np.hypot(*np.meshgrid(np.linspace(-1, 1, 110), np.linspace(-1, 1, 56))); bl = np.zeros((56, 110, 4), 'uint8'); bl[..., :3] = (255, 70, 100); bl[..., 3] = np.clip(1 - ba, 0, 1) ** 1.3 * 190; made['blush'] = (Image.fromarray(bl), (0, 0, 110, 56))
# シートに詰める
tiles = {n: resize(im, (max(1, round(r[2] * K)), max(1, round(r[3] * K)))) for n, (im, r) in made.items()}
W = 1024; x = y = row = 2; pos = {}
for n in sorted(tiles, key=lambda n: -tiles[n].height):
    t = tiles[n]
    if x + t.width + 2 > W: x = 2; y += row + 2; row = 0
    pos[n] = (x, y); x += t.width + 2; row = max(row, t.height)
H = 1 << int(np.ceil(np.log2(y + row + 2))); sheet = Image.new('RGBA', (W, H))
for n, t in tiles.items(): sheet.paste(t, pos[n])
sheet.save('assets/bust/parts.webp', quality=93, alpha_quality=100, exact=False)
json.dump({'size': [W, H], 'parts': {n: {'src': [*pos[n], *tiles[n].size], 'at': [round(v, 1) for v in made[n][1]]} for n in tiles}}, open('assets/bust/parts.json', 'w'), separators=(',', ':'))
if os.environ.get('DEMO'):  # 元の絵との見比べ
    c = Image.new('RGBA', (1024, 1000), (120, 90, 130, 255))
    for n in ('hairBack', 'face', 'whiteL', 'whiteR', 'irisL', 'irisR', 'lashL', 'lashR', 'mouth0', 'browL', 'browR', 'body', 'hairFront', 'lashL', 'lashR', 'headset'):
        im, r = made[n]; im = resize(im, (round(r[2]), round(r[3]))); l = Image.new('RGBA', c.size); l.paste(im, (round(r[0]), round(r[1]))); c.alpha_composite(l)
    b = Image.new('RGBA', c.size, (120, 90, 130, 255)); b.alpha_composite(SRC['base'].crop((0, 0, 1024, 1000))); o = Image.new('RGB', (2048, 1000)); o.paste(b, (0, 0)); o.paste(c, (1024, 0)); o.save(os.environ['DEMO'])
