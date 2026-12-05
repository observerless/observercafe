# 서재 카페 도트 이미지 생성기: python tools/make_sprites.py  → images/*.png
from PIL import Image, ImageDraw
import random, os
OUT = os.path.join(os.path.dirname(__file__), '..', 'images'); os.makedirs(OUT, exist_ok=True)
OL = '#5b3b36'
def new(w, h): return Image.new('RGBA', (w, h), (0, 0, 0, 0))
def R(d, x0, y0, x1, y1, c): d.rectangle([x0, y0, x1, y1], fill=c)
def save(im, name): im.save(os.path.join(OUT, name))

# ---- 분홍 벽돌 바닥 (32x16 반복 타일) ----
def floor():
    im = new(32, 16); d = ImageDraw.Draw(im); R(d, 0, 0, 31, 15, '#e8a398'); rnd = random.Random(7)
    for r in (0, 1):
        y0 = r * 8; off = 8 * r
        R(d, 0, y0, 31, y0, '#f1b8ac')          # 윗면 하이라이트
        R(d, 0, y0 + 7, 31, y0 + 7, '#c97f75')  # 가로 줄눈
        for x in {(off + 15) % 32, (off + 31) % 32}: R(d, x, y0, x, y0 + 7, '#c97f75')
    for _ in range(26):
        x, y = rnd.randrange(32), rnd.randrange(16)
        if im.getpixel((x, y))[:3] == (232, 163, 152): d.point((x, y), fill=rnd.choice(['#dd988d', '#efb0a4']))
    save(im, 'floor_brick.png')

# ---- 9-slice 가구 (16x16, 모서리 6px) ----
def slab(name, top, hl, lip, deep):
    im = new(16, 16); d = ImageDraw.Draw(im)
    R(d, 1, 1, 14, 13, OL)
    for p in [(1, 1), (14, 1)]: d.point(p, fill=(0, 0, 0, 0))
    R(d, 2, 2, 13, 9, top); R(d, 2, 2, 13, 2, hl); R(d, 2, 2, 2, 9, hl)
    R(d, 2, 10, 13, 12, lip); R(d, 2, 12, 13, 12, deep)
    R(d, 2, 14, 13, 14, (60, 40, 35, 60))
    save(im, name)
def sofa():
    im = new(16, 16); d = ImageDraw.Draw(im)
    R(d, 0, 1, 15, 14, OL); R(d, 1, 2, 14, 13, '#b3586a'); R(d, 1, 2, 14, 2, '#cf7385')
    R(d, 4, 7, 11, 12, '#e08c9d'); R(d, 4, 7, 11, 7, '#f0a9b6'); R(d, 1, 6, 3, 13, '#9c4658'); R(d, 12, 6, 14, 13, '#9c4658')
    R(d, 2, 14, 13, 15, (60, 40, 35, 60)); save(im, 'sofa.png')
def books():
    im = new(16, 16); d = ImageDraw.Draw(im); R(d, 0, 0, 15, 15, '#8a5a3a')
    cols = ['#c0584a', '#4f7fa3', '#e0b44c', '#5c9a6a', '#8e6bb0', '#e58aa0']
    for base in (6, 14):
        x = 1
        for i in range(5):
            w = 2 if i % 2 else 3; h = 4 + (i * 3) % 3; R(d, x, base - h, x + w - 1, base, cols[(i + base) % 6]); R(d, x, base - h, x, base - h, '#ffffffaa'); x += w
        R(d, 0, base + 1, 15, base + 1 if base < 14 else 15, '#5b3b36'); 
    save(im, 'books.png')


# ---- 카페 느낌 추가: 나무 마루 / 칸막이 / 간판 / 스툴 ----
def floor_wood():   # 가로 판자 마루: 한 줄 8px, 이음매만 엇갈리게, 잡무늬 최소화
    im = new(32, 16); d = ImageDraw.Draw(im)
    R(d, 0, 0, 31, 15, '#c98d55')
    for r in (0, 1):
        y0 = r * 8
        R(d, 0, y0, 31, y0, '#a8703f'); R(d, 0, y0 + 1, 31, y0 + 1, '#d6995f')       # 판자 틈 + 윗면 하이라이트
        jx = 0 if r == 0 else 16; R(d, jx, y0, jx, y0 + 7, '#a8703f')               # 세로 이음매
        gx = 5 if r == 0 else 21; R(d, gx, y0 + 4, gx + 5, y0 + 4, '#bd8049')        # 은은한 나뭇결 한 줄
    save(im, 'floor_wood.png')
def partitions():   # 낮은 나무 칸막이 (가로: 난간형 / 세로: 슬랫 패널)
    h = new(16, 16); d = ImageDraw.Draw(h)
    R(d, 0, 3, 15, 3, OL); R(d, 0, 4, 15, 4, '#e8bd86'); R(d, 0, 5, 15, 6, '#c98f5a'); R(d, 0, 7, 15, 7, OL)
    for x0 in (0, 5, 10): R(d, x0, 8, x0 + 2, 12, OL); R(d, x0 + 1, 8, x0 + 1, 12, '#c98f5a')
    R(d, 0, 13, 15, 13, OL); R(d, 0, 14, 15, 14, '#a8693b'); R(d, 0, 15, 15, 15, (60, 40, 35, 70)); save(h, 'partition_h.png')
    v = new(16, 16); d = ImageDraw.Draw(v)
    R(d, 5, 0, 10, 15, OL); R(d, 6, 0, 9, 15, '#c98f5a'); R(d, 6, 0, 6, 15, '#e8bd86'); R(d, 9, 0, 9, 15, '#a8693b')
    R(d, 6, 3, 9, 3, '#8a5a33'); R(d, 6, 11, 9, 11, '#8a5a33'); R(d, 11, 0, 12, 15, (60, 40, 35, 60)); save(v, 'partition_v.png')
def sign():         # 9-slice 구역 간판 (모서리 5px)
    im = new(16, 16); d = ImageDraw.Draw(im)
    R(d, 0, 1, 15, 14, OL); R(d, 1, 2, 14, 13, '#c98f5a'); R(d, 1, 2, 14, 2, '#e8bd86'); R(d, 3, 4, 12, 11, OL); R(d, 4, 5, 11, 10, '#fff3d6')
    for p in [(0, 1), (15, 1), (0, 14), (15, 14)]: d.point(p, fill=(0, 0, 0, 0))
    save(im, 'sign.png')
def stool():
    im = new(16, 16); d = ImageDraw.Draw(im)
    R(d, 3, 7, 12, 11, OL); R(d, 4, 8, 11, 10, '#d9657a'); R(d, 4, 8, 11, 8, '#ef8a9b')
    for x in (4, 11): R(d, x, 12, x, 15, OL)
    R(d, 5, 12, 10, 12, '#8a5a33'); R(d, 2, 15, 13, 15, (60, 40, 35, 60)); save(im, 'stool.png')


# ---- 디테일 가구 (고정 크기 스프라이트, 3배 확대) ----
def _legs(d, w, y0=14, y1=18):
    for x in (2, w - 5): R(d, x, y0, x + 2, y1, OL); R(d, x + 1, y0, x + 1, y1, '#c98f5a')
def table(w, name):      # 체크 식탁보 테이블 + 컵 + 작은 화병
    im = new(w, 20); d = ImageDraw.Draw(im)
    R(d, 0, 0, w - 1, 13, OL); R(d, 1, 1, w - 2, 9, '#e8c08a'); R(d, 1, 1, w - 2, 1, '#f6d9a8'); R(d, 1, 9, w - 2, 9, '#d3a56d')
    for y in (10, 11, 12):
        for x in range(1, w - 1): R(d, x, y, x, y, '#d9657a' if (x // 2 + (y - 10) // 2) % 2 == 0 else '#fff3d6')
    for p in [(0, 0), (w - 1, 0)]: d.point(p, fill=(0, 0, 0, 0))
    _legs(d, w); R(d, 1, 19, w - 2, 19, (60, 40, 35, 60))
    R(d, 3, 6, 5, 8, '#fff3d6'); R(d, 3, 6, 5, 6, '#6b3f2a'); d.point((6, 7), fill=OL)          # 커피잔
    R(d, w - 6, 3, w - 6, 5, '#3f8f86'); d.point((w - 6, 2), fill='#e58aa0'); d.point((w - 7, 3), fill='#63b3a6'); R(d, w - 7, 6, w - 5, 8, '#c27a47')  # 화병
    if w > 40: R(d, w // 2 - 3, 6, w // 2 + 3, 8, '#4f7fa3'); R(d, w // 2 - 3, 6, w // 2 + 3, 6, '#fff3d6')  # 책
    save(im, name)
def desk():              # 1인 책상: 노트북 + 머그 + 서랍
    w = 24; im = new(w, 20); d = ImageDraw.Draw(im)
    R(d, 0, 0, w - 1, 17, OL); R(d, 1, 1, w - 2, 9, '#d9a066'); R(d, 1, 1, w - 2, 1, '#efc08a')
    R(d, 1, 10, w - 2, 16, '#b57e47'); R(d, 3, 11, w - 4, 15, '#8a5a33'); R(d, 4, 12, w - 5, 14, '#a8693b'); R(d, 11, 13, 12, 13, '#f0d9b5')
    for p in [(0, 0), (w - 1, 0)]: d.point(p, fill=(0, 0, 0, 0))
    R(d, 14, 4, 20, 7, OL); R(d, 15, 5, 19, 6, '#8ec5e8'); R(d, 13, 8, 21, 8, '#c9c4bd')        # 노트북
    R(d, 3, 6, 5, 8, '#e58aa0'); R(d, 3, 6, 5, 6, '#6b3f2a'); d.point((6, 7), fill=OL)           # 머그
    for x in (2, w - 4): R(d, x, 18, x + 1, 19, OL)
    save(im, 'desk_1.png')
def counter_tile():      # 가로 반복 바 카운터 (컵 · 쿠키병)
    im = new(32, 20); d = ImageDraw.Draw(im)
    R(d, 0, 0, 31, 17, OL); R(d, 0, 1, 31, 9, '#f0d9b5'); R(d, 0, 1, 31, 1, '#fff0d2'); R(d, 0, 9, 31, 9, '#d3b889')
    R(d, 0, 10, 31, 16, '#a8693b'); R(d, 0, 10, 31, 10, '#c98f5a')
    for x0 in (2, 18): R(d, x0, 12, x0 + 11, 16, OL); R(d, x0 + 1, 13, x0 + 10, 15, '#8a5a33'); R(d, x0 + 2, 13, x0 + 9, 14, '#b57e47')
    R(d, 0, 17, 31, 19, '#6a4026')
    R(d, 4, 5, 8, 8, '#fff3d6'); R(d, 4, 5, 8, 5, '#6b3f2a'); R(d, 9, 6, 9, 7, '#fff3d6')            # 컵
    R(d, 20, 3, 25, 8, '#cfe8f5'); R(d, 20, 3, 25, 3, '#f0b583'); R(d, 21, 5, 24, 8, '#e0b44c')       # 쿠키병
    save(im, 'counter_tile.png')
GREENS = [('#7fb069', '#5c8f4f', '#b8dd9a'), ('#4f9d8a', '#3a7a6b', '#8fd1be'), ('#a3b86c', '#7f9650', '#d6e3a1')]
def green_seats():
    for i, (m, dk, cu) in enumerate(GREENS, 1):
        im = new(16, 16); d = ImageDraw.Draw(im)
        R(d, 1, 2, 14, 11, OL); R(d, 2, 3, 13, 10, m); R(d, 2, 3, 13, 3, cu)
        for x in (5, 10): R(d, x, 4, x, 10, dk)
        R(d, 0, 11, 15, 13, OL); R(d, 1, 12, 14, 12, cu); R(d, 1, 13, 14, 13, dk)
        for x in (2, 12): R(d, x, 14, x + 1, 15, OL)
        for p in [(1, 2), (14, 2)]: d.point(p, fill=(0, 0, 0, 0))
        save(im, f'chair_g{i}.png')
        im = new(16, 16); d = ImageDraw.Draw(im)
        R(d, 3, 7, 12, 11, OL); R(d, 4, 8, 11, 10, m); R(d, 4, 8, 11, 8, cu)
        for x in (4, 11): R(d, x, 12, x, 15, OL)
        R(d, 5, 12, 10, 12, dk); R(d, 2, 15, 13, 15, (60, 40, 35, 60)); save(im, f'stool_g{i}.png')

# ---- 화분 / 화병 / 의자 ----
def plant():
    im = new(16, 24); d = ImageDraw.Draw(im)
    for y in range(1, 16):
        hw = min(1 + (y - 1) // 2, 6); R(d, 8 - hw, y, 7 + hw, y, '#3f8f86')
        d.point((8 - hw, y), fill='#2c6b66'); d.point((7 + hw, y), fill='#2c6b66')
        if hw > 2: R(d, 8 - hw + 2, y, 8 - hw + 3, y, '#63b3a6')
        if y % 4 == 0: R(d, 8 - hw, y, 7 + hw, y, '#2f7a72')
    R(d, 7, 16, 8, 17, '#7a5230')
    R(d, 3, 17, 12, 17, OL); R(d, 3, 18, 12, 22, '#c27a47'); R(d, 3, 18, 12, 19, '#d99560'); R(d, 3, 22, 12, 22, '#8a5030')
    R(d, 3, 18, 3, 22, OL); R(d, 12, 18, 12, 22, OL); R(d, 4, 23, 11, 23, (60, 40, 35, 60)); save(im, 'plant.png')
def vase():
    im = new(8, 12); d = ImageDraw.Draw(im)
    for x, y in [(3, 1), (4, 0), (2, 2), (4, 2), (5, 3), (3, 3), (1, 3), (6, 2)]: d.point((x, y), fill='#3f8f86')
    for x, y in [(3, 2), (4, 4), (2, 4), (5, 4)]: d.point((x, y), fill='#63b3a6')
    R(d, 3, 4, 4, 6, '#2c6b66'); R(d, 1, 7, 6, 7, OL); R(d, 1, 8, 6, 10, '#c27a47'); R(d, 1, 8, 6, 8, '#d99560'); R(d, 1, 10, 6, 10, '#8a5030'); save(im, 'vase.png')
def chair():
    im = new(16, 16); d = ImageDraw.Draw(im)
    R(d, 3, 1, 12, 8, OL); R(d, 4, 2, 11, 8, '#c98f5a'); R(d, 4, 2, 11, 2, '#e0aa72'); R(d, 6, 3, 6, 8, '#b07845'); R(d, 9, 3, 9, 8, '#b07845')
    R(d, 2, 8, 13, 12, OL); R(d, 3, 9, 12, 11, '#d9657a'); R(d, 3, 9, 12, 9, '#ef8a9b')
    R(d, 3, 12, 4, 14, OL); R(d, 11, 12, 12, 14, OL); R(d, 3, 12, 3, 13, '#9a643a'); R(d, 12, 12, 12, 13, '#9a643a')
    R(d, 2, 15, 13, 15, (60, 40, 35, 60)); save(im, 'chair.png')

# ---- 캐릭터 (16x16, 동글 치비) ----
def C(s): return s.center(16, '.')
BASE = ['.' * 16, C('oooooooo'), C('ohhHHhhhho'), C('ohhhhhhhho'), C('ohhsssshho'), C('osesssseso'), C('oscsssscso'),
        C('ossmmsso'), C('oooooo'), C('otttttto'), C('otTttTto'), C('otttttto'), C('oTttttTo'), C('oooooooo'), '.' * 16, '.' * 16]
POINTY = [(0, 4), (1, 4), (1, 5)]; ROUND = [(0, 4), (0, 5), (1, 4), (1, 5)]; OWL = [(0, 3), (1, 3), (1, 4)]; TUFT = [(0, 7), (0, 8)]
CHARS = {  # name: (hair, hairLight, outfit, outfitDark, skin, ears, earColor, earInner)
    'fox': ('#e08a3c', '#f3b46a', '#6f9fd1', '#4f7fb3', '#ffe0c4', POINTY, '#e8893a', '#fff1dc'),
    'cat': ('#8f8a85', '#c9c4bd', '#e58aa0', '#c7667f', '#ffe0c4', POINTY, '#9b968f', '#f0a9b6'),
    'bear': ('#8a5a3a', '#b07845', '#6bae7a', '#4c8f5d', '#ffe0c4', ROUND, '#8a5a3a', '#d9b48a'),
    'rabbit': ('#f1ece4', '#ffffff', '#f2b3c6', '#d98ea6', '#ffe6d0', ROUND, '#f1ece4', '#f6a9bd'),
    'owl': ('#7d6a56', '#a8927a', '#d9a441', '#b8821f', '#ffe0c4', OWL, '#7d6a56', '#efe0c3'),
    'penguin': ('#3a4560', '#5a6a8c', '#3a4560', '#f4f1ea', '#f6f1e8', TUFT, '#3a4560', '#3a4560'),
}
def character_old(name):
    hair, hl, t, td, skin, ears, ec, ei = CHARS[name]
    pal = {'o': OL, 'h': hair, 'H': hl, 's': skin, 'e': '#3b2a2a', 'c': '#f5a3a0', 'm': '#c46a5a', 't': t, 'T': td}
    im = new(16, 16)
    for y, row in enumerate(BASE):
        for x, ch in enumerate(row):
            if ch in pal: im.putpixel((x, y), ImageDraw.ImageColor.getrgb(pal[ch]) + (255,))
    for i, (y, x) in enumerate(ears):
        for xx in (x, 15 - x):
            im.putpixel((xx, y), ImageDraw.ImageColor.getrgb(ei if (name in ('fox', 'cat', 'rabbit', 'bear') and i == 1 and y == 0 and ears is ROUND) else ec) + (255,))
    if name == 'fox': im.putpixel((5, 1), ImageDraw.ImageColor.getrgb(ei) + (255,)); im.putpixel((10, 1), ImageDraw.ImageColor.getrgb(ei) + (255,))
    if name == 'cat': im.putpixel((5, 1), ImageDraw.ImageColor.getrgb(ei) + (255,)); im.putpixel((10, 1), ImageDraw.ImageColor.getrgb(ei) + (255,))
    if name == 'rabbit': im.putpixel((5, 0), ImageDraw.ImageColor.getrgb(ei) + (255,)); im.putpixel((10, 0), ImageDraw.ImageColor.getrgb(ei) + (255,))
    save(im, f'char_{name}.png')


# ---- 큰 도트 소품 (3배 확대 배치): 책장 / 벽난로 / 술통 / 곰 조각상 ----
def bookshelf():
    im = new(20, 32); d = ImageDraw.Draw(im); rnd = random.Random(5)
    R(d, 0, 0, 19, 31, OL); R(d, 1, 1, 18, 30, '#8a5a33'); R(d, 0, 0, 19, 1, '#c98f5a')
    cols = ['#c0584a', '#4f7fa3', '#e0b44c', '#5c9a6a', '#8e6bb0', '#e58aa0', '#f1ece4']
    for top in (3, 11, 19):
        x = 2
        while x < 17:
            w = rnd.choice([2, 2, 3]); h = rnd.choice([5, 6, 7]); R(d, x, top + 7 - h, x + w - 1, top + 6, rnd.choice(cols)); d.point((x, top + 7 - h), fill='#ffffff'); x += w
        R(d, 1, top + 7, 18, top + 8, '#c98f5a'); R(d, 1, top + 8, 18, top + 8, '#5b3b36')
    R(d, 2, 27, 17, 30, '#6a4026'); R(d, 3, 28, 8, 29, '#a8693b'); R(d, 11, 28, 16, 29, '#a8693b'); d.point((6, 28), fill='#f0d9b5'); d.point((13, 28), fill='#f0d9b5')
    save(im, 'bookshelf.png')
def fireplace():
    im = new(24, 28); d = ImageDraw.Draw(im)
    R(d, 0, 0, 23, 27, OL); R(d, 1, 4, 22, 26, '#b86a52')
    for y in range(5, 26, 4):
        R(d, 1, y, 22, y, '#8f4a3a')
        for x in range(2 + (y // 4 % 2) * 3, 22, 6): R(d, x, y + 1, x, y + 3, '#8f4a3a')
    R(d, 0, 0, 23, 4, OL); R(d, 1, 1, 22, 3, '#d9a066'); R(d, 1, 1, 22, 1, '#efc08a')
    R(d, 6, 9, 17, 26, OL); R(d, 7, 10, 16, 26, '#2b1a17')
    R(d, 9, 20, 14, 25, '#f0b53a'); R(d, 10, 16, 13, 21, '#f08a3a'); R(d, 11, 13, 12, 17, '#f06a3a'); R(d, 11, 21, 12, 25, '#fff0a0'); R(d, 7, 25, 16, 26, '#8a5a33')
    save(im, 'fireplace.png')
def barrel():
    im = new(16, 20); d = ImageDraw.Draw(im)
    R(d, 3, 0, 12, 2, OL); R(d, 4, 1, 11, 2, '#d9a066'); R(d, 2, 3, 13, 18, OL); R(d, 3, 3, 12, 17, '#a8693b')
    R(d, 4, 3, 5, 17, '#c98f5a'); R(d, 11, 3, 12, 17, '#8a5a33')
    for y in (5, 14): R(d, 2, y, 13, y + 1, '#5b3b36'); R(d, 3, y, 12, y, '#8a8f99')
    R(d, 3, 19, 12, 19, (60, 40, 35, 60)); save(im, 'barrel.png')
def bear_statue():
    im = new(16, 24); d = ImageDraw.Draw(im); W = '#8a5a33'; L2 = '#a8693b'
    R(d, 1, 1, 4, 4, OL); R(d, 11, 1, 14, 4, OL); R(d, 2, 2, 3, 3, L2); R(d, 12, 2, 13, 3, L2)
    R(d, 2, 3, 13, 11, OL); R(d, 3, 4, 12, 10, W); R(d, 3, 4, 12, 4, '#b57e47'); R(d, 6, 7, 9, 10, '#c98f5a'); R(d, 7, 7, 8, 8, OL)
    d.point((5, 6), fill=OL); d.point((10, 6), fill=OL)
    R(d, 1, 12, 14, 22, OL); R(d, 2, 12, 13, 21, W); R(d, 5, 13, 10, 20, L2); R(d, 2, 12, 3, 17, '#b57e47'); R(d, 12, 12, 13, 17, '#6a4026')
    R(d, 2, 22, 13, 23, '#6a4026'); save(im, 'bear.png')

# ---- 러그 (9-slice, 모서리 6px): 구역을 칸막이 없이 나누는 바닥 깔개 ----
def rug(name, base, band, accent):
    im = new(16, 16); d = ImageDraw.Draw(im)
    for i, c in enumerate([OL, band, OL, accent, base, base, base, base]):
        R(d, i, i, 15 - i, 15 - i, c)
    for p in [(0, 0), (15, 0), (0, 15), (15, 15)]: d.point(p, fill=(0, 0, 0, 0))
    for p in [(5, 5), (4, 4)]: d.point(p, fill=band)
    save(im, name)

# ---- 귀여운 치비 캐릭터 (큰 머리 · 반짝 눈 · 볼터치) ----
HEADW = {1: 8, 2: 12, 3: 14, 4: 14, 5: 14, 6: 14, 7: 14, 8: 14, 9: 12, 10: 8}
EARS = {  # (y, x, 'E'귀색|'I'안쪽색) — 왼쪽만 적고 좌우 대칭
    'fox': [(0, 3, 'E'), (0, 4, 'E'), (1, 2, 'E'), (1, 3, 'I'), (1, 4, 'E')],
    'cat': [(0, 2, 'E'), (0, 3, 'E'), (1, 2, 'E'), (1, 3, 'I'), (1, 4, 'E')],
    'bear': [(1, 1, 'E'), (1, 2, 'E'), (2, 1, 'E'), (0, 2, 'E')],
    'rabbit': [(0, 4, 'E'), (0, 5, 'I'), (1, 4, 'E'), (1, 5, 'I')],
    'owl': [(0, 3, 'E'), (1, 3, 'E'), (1, 2, 'E'), (0, 4, 'E')],
    'penguin': [],
}
def character(name):
    hair, hl, t, td, skin, _e, ec, ei = CHARS[name]
    pal = {'o': OL, 'h': hair, 'H': hl, 's': skin, 'e': '#3b2a2a', 'w': '#ffffff', 'c': '#f59aa0', 'm': '#c46a5a',
           't': t, 'T': td, 'E': ec, 'I': ei, 'b': '#f0a93a'}
    g = [[None] * 16 for _ in range(16)]
    for y, w in HEADW.items():
        x0 = (16 - w) // 2
        for i in range(w):
            x = x0 + i; edge = i in (0, w - 1) or y in (1, 10)
            if edge: g[y][x] = 'o'; continue
            k = i  # 1..w-2
            if y <= 4: g[y][x] = 'H' if (y == 2 and k in (2, 3)) or (y == 3 and k == 2) else 'h'
            elif y == 5: g[y][x] = 'h' if (k <= 3 or k >= w - 4 or k in (6, 7)) else 's'
            elif y in (6, 7): g[y][x] = 'h' if k in (1, w - 2) else 's'
            else: g[y][x] = 's'
    if name == 'penguin':   # 흰 얼굴판
        for y in range(6, 10):
            for x in range(3, 13): g[y][x] = 's'
    for (x, y) in [(4, 6), (5, 6), (4, 7), (5, 7)]:
        g[y][x] = 'e'; g[y][15 - x] = 'e'
    g[6][4] = 'w'; g[6][11] = 'w'                      # 눈 반짝
    for x in (3, 4): g[8][x] = 'c'; g[8][15 - x] = 'c' # 볼터치
    for x in (7, 8): g[8][x] = 'b' if name in ('owl', 'penguin') else 'm'
    for y, row in zip(range(11, 15), ['otttttto', 'otTttTto', 'oTttttTo', 'oooooooo']):
        for i, ch in enumerate(row): g[y][4 + i] = ch
    for (y, x, c) in EARS[name]: g[y][x] = c; g[y][15 - x] = c
    if name == 'penguin': g[0][7] = g[0][8] = 'h'
    if name == 'fox': g[8][3] = g[8][12] = 'H'           # 볼 수염 느낌
    im = new(16, 16)
    for y in range(16):
        for x in range(16):
            if g[y][x]: im.putpixel((x, y), ImageDraw.ImageColor.getrgb(pal[g[y][x]]) + (255,))
    save(im, f'char_{name}.png')

bookshelf(); fireplace(); barrel(); bear_statue()
# ---- 큰 소품 / 작은 러그 / 뒷모습 캐릭터 ----
def rug_oval(name, w, h, base, band, accent):
    im = new(w, h); d = ImageDraw.Draw(im)
    for i, c in enumerate([OL, band, OL, accent, base]): d.ellipse([i * 2, i * 2 * h // w + 0, w - 1 - i * 2, h - 1 - i * 2 * h // w], fill=c)
    save(im, name)
def rug_rect(name, w, h, base, band, accent):
    im = new(w, h); d = ImageDraw.Draw(im)
    for i, c in enumerate([OL, band, OL, accent, base]):
        if h - 1 - i >= i: R(d, i, i, w - 1 - i, h - 1 - i, c)
    for y in range(0, h, 2): d.point((0, y), fill=band); d.point((w - 1, y), fill=band)   # 술(프린지)
    save(im, name)
def runner():
    im = new(16, 8); d = ImageDraw.Draw(im); R(d, 0, 0, 15, 7, OL); R(d, 0, 1, 15, 6, '#b3586a'); R(d, 0, 2, 15, 2, '#f2b3c6'); R(d, 0, 5, 15, 5, '#f2b3c6')
    for x in (3, 11): R(d, x, 3, x + 1, 4, '#fff3d6')
    save(im, 'runner.png')
def barrel():
    im = new(14, 16); d = ImageDraw.Draw(im); R(d, 2, 0, 11, 2, OL); R(d, 3, 1, 10, 1, '#c98f5a'); R(d, 0, 3, 13, 14, OL); R(d, 1, 3, 12, 13, '#a8693b')
    R(d, 2, 3, 3, 13, '#c98f5a'); R(d, 10, 3, 11, 13, '#8a5a33'); R(d, 0, 5, 13, 6, '#4a3a38'); R(d, 0, 11, 13, 12, '#4a3a38'); R(d, 2, 15, 11, 15, (60, 40, 35, 70)); save(im, 'barrel.png')
def clock():
    im = new(12, 30); d = ImageDraw.Draw(im); R(d, 0, 0, 11, 2, OL); R(d, 1, 3, 10, 25, OL); R(d, 2, 3, 9, 25, '#a8693b'); R(d, 3, 3, 3, 25, '#c98f5a')
    R(d, 3, 3, 8, 8, OL); R(d, 4, 4, 7, 7, '#fff3d6'); d.point((5, 5), fill=OL); d.point((6, 5), fill=OL); d.point((6, 6), fill=OL)
    R(d, 3, 11, 8, 23, OL); R(d, 4, 12, 7, 22, '#3a2a22'); R(d, 5, 17, 6, 20, '#e0b44c'); R(d, 5, 13, 5, 16, '#c9c4bd'); R(d, 0, 26, 11, 28, OL); R(d, 1, 27, 10, 27, '#8a5a33'); save(im, 'clock.png')
def lamp():
    im = new(8, 28); d = ImageDraw.Draw(im); R(d, 1, 0, 6, 0, OL); R(d, 0, 1, 7, 6, OL); R(d, 1, 1, 6, 5, '#f6e3a1'); R(d, 2, 2, 5, 4, '#fff6d0')
    R(d, 3, 7, 4, 24, '#8a5a33'); R(d, 1, 25, 6, 26, OL); R(d, 2, 25, 5, 25, '#a8693b'); save(im, 'lamp.png')
def bookshelf():
    im = new(24, 30); d = ImageDraw.Draw(im); rnd = random.Random(5); R(d, 0, 0, 23, 29, OL); R(d, 1, 1, 22, 28, '#8a5a33')
    cols = ['#c0584a', '#4f7fa3', '#e0b44c', '#5c9a6a', '#8e6bb0', '#e58aa0', '#f1ece4']
    for i in range(4):
        y = 2 + i * 7; R(d, 2, y, 21, y + 5, '#4a2f2a'); x = 3
        while x < 20:
            w = rnd.choice([2, 2, 3]); h = rnd.choice([3, 4, 5]); R(d, x, y + 5 - h, x + w - 1, y + 5, rnd.choice(cols)); x += w
        R(d, 1, y + 6, 22, y + 6, '#c98f5a')
    save(im, 'bookshelf.png')
def fireplace():
    im = new(64, 28); d = ImageDraw.Draw(im)
    for f in (0, 1):
        o = f * 32; R(d, o, 0, o + 31, 3, OL); R(d, o + 1, 1, o + 30, 2, '#c98f5a'); R(d, o + 2, 4, o + 29, 27, '#b3584a')
        for y in range(5, 27, 4):
            R(d, o + 2, y, o + 29, y, '#8e4036')
            for x in range(3 + (y // 4 % 2) * 4, 30, 8): R(d, o + x, y - 3, o + x, y - 1, '#8e4036')
        R(d, o + 8, 10, o + 23, 27, OL); R(d, o + 9, 11, o + 22, 27, '#2a1a1a'); R(d, o + 10, 24, o + 21, 26, '#6a4026')
        if f == 0: R(d, o + 13, 16, o + 18, 23, '#e0602a'); R(d, o + 14, 18, o + 17, 23, '#f0a93a'); R(d, o + 15, 21, o + 16, 23, '#ffe08a'); d.point((o + 15, 14), fill='#e0602a')
        else: R(d, o + 12, 18, o + 19, 23, '#e0602a'); R(d, o + 14, 15, o + 16, 17, '#e0602a'); R(d, o + 14, 19, o + 17, 23, '#f0a93a'); R(d, o + 15, 21, o + 16, 23, '#ffe08a')
    save(im, 'fireplace.png')
def machine():
    im = new(16, 16); d = ImageDraw.Draw(im); R(d, 1, 2, 14, 13, OL); R(d, 2, 3, 13, 12, '#c9c4bd'); R(d, 2, 3, 13, 5, '#c0584a'); R(d, 2, 3, 13, 3, '#e07a6c')
    R(d, 4, 7, 5, 8, OL); R(d, 10, 7, 11, 8, OL); d.point((7, 6), fill='#e0b44c'); d.point((8, 6), fill='#5c9a6a'); R(d, 4, 10, 6, 11, '#fff3d6'); R(d, 9, 10, 11, 11, '#fff3d6'); R(d, 2, 13, 13, 14, '#6a4026'); save(im, 'machine.png')
def pastry():
    im = new(20, 14); d = ImageDraw.Draw(im); R(d, 0, 0, 19, 13, OL); R(d, 1, 1, 18, 10, '#cfe8f5'); R(d, 1, 6, 18, 6, '#c98f5a'); R(d, 1, 11, 18, 12, '#a8693b'); R(d, 1, 1, 18, 1, '#eef8ff')
    for x, c in [(3, '#e58aa0'), (8, '#e0b44c'), (13, '#f1ece4')]:
        R(d, x, 3, x + 3, 5, c); d.point((x + 1, 2), fill='#c0584a'); R(d, x, 8, x + 3, 10, '#d99560' if c != '#e0b44c' else '#8a5a33')
    save(im, 'pastry.png')
def character_back(name):
    hair, hl, t, td, skin, _e, ec, ei = CHARS[name]
    pal = {'o': OL, 'h': hair, 'H': hl, 's': skin, 't': t, 'T': td, 'E': ec}
    g = [[None] * 16 for _ in range(16)]
    for y, w in HEADW.items():
        x0 = (16 - w) // 2
        for i in range(w):
            g[y][x0 + i] = 'o' if (i in (0, w - 1) or y in (1, 10)) else ('H' if (y in (2, 3) and i in (2, 3)) or (y == 4 and i in (6, 7)) else 'h')
    for x in range(6, 10): g[9][x] = 's'
    for y, row in zip(range(11, 15), ['otttttto', 'otTttTto', 'oTttttTo', 'oooooooo']):
        for i, ch in enumerate(row): g[y][4 + i] = ch
    for (y, x, c) in EARS[name]: g[y][x] = g[y][15 - x] = 'E'
    if name == 'penguin': g[0][7] = g[0][8] = 'h'
    im = new(16, 16)
    for y in range(16):
        for x in range(16):
            if g[y][x]: im.putpixel((x, y), ImageDraw.ImageColor.getrgb(pal[g[y][x]]) + (255,))
    save(im, f'char_{name}_back.png')

# ---- 창가용 뒷모습 의자 + 작은 소품 ----
def chair_back():
    for i, (m, dk, cu) in enumerate(GREENS, 1):
        im = new(16, 16); d = ImageDraw.Draw(im)
        R(d, 0, 0, 15, 10, OL); R(d, 1, 1, 14, 9, m); R(d, 1, 1, 14, 2, cu)
        for x in (4, 7, 10): R(d, x, 4, x, 9, dk)
        R(d, 0, 11, 15, 13, OL); R(d, 1, 12, 14, 12, cu); R(d, 1, 13, 14, 13, dk)
        for x in (2, 12): R(d, x, 14, x + 1, 15, OL)
        for p in [(0, 0), (15, 0)]: d.point(p, fill=(0, 0, 0, 0))
        save(im, f'chair_back_g{i}.png')
def pot():
    im = new(10, 12); d = ImageDraw.Draw(im)
    for x, y in [(4, 0), (5, 1), (3, 2), (4, 2), (6, 2), (2, 3), (5, 3), (7, 3), (4, 4), (3, 4), (5, 4)]: d.point((x, y), fill='#3f8f86')
    for x, y in [(4, 1), (6, 3), (3, 3)]: d.point((x, y), fill='#63b3a6')
    R(d, 1, 5, 8, 5, OL); R(d, 1, 6, 8, 10, '#c27a47'); R(d, 1, 6, 8, 6, '#d99560'); R(d, 1, 10, 8, 10, '#8a5030'); R(d, 2, 11, 7, 11, (60, 40, 35, 60)); save(im, 'pot.png')
def stack():
    im = new(10, 8); d = ImageDraw.Draw(im)
    for y, c, w in [(5, '#4f7fa3', 9), (3, '#c0584a', 8), (1, '#e0b44c', 7)]: R(d, 0, y, w, y + 2, OL); R(d, 1, y + 1, w - 1, y + 1, c)
    save(im, 'stack.png')
def cat():
    im = new(16, 10); d = ImageDraw.Draw(im)
    R(d, 0, 5, 15, 9, OL); R(d, 1, 6, 14, 8, '#e58aa0'); R(d, 1, 6, 14, 6, '#f2b3c6')                   # 방석
    R(d, 3, 1, 12, 6, OL); R(d, 4, 2, 11, 5, '#e08a3c'); R(d, 4, 2, 11, 2, '#f3b46a')                   # 몸
    for p in [(3, 0), (4, 0), (11, 0), (12, 0)]: d.point(p, fill=OL)
    for x in (6, 9): d.point((x, 4), fill=OL)                                                           # 감은 눈
    save(im, 'cat.png')

# ---- 4인 소파 (고정 크기 78x34, 3배 확대: 캐릭터가 방석 위에 앉는 위치에 맞춤) + 검은 고양이 ----
def sofa4():
    W, H = 78, 34; im = new(W, H); d = ImageDraw.Draw(im)
    R(d, 5, 0, 72, 18, OL); R(d, 6, 1, 71, 17, '#b3586a'); R(d, 6, 1, 71, 2, '#cf7385')            # 등받이
    for cx in (14, 31, 47, 63): d.point((cx, 8), fill='#e08c9d'); d.point((cx - 1, 9), fill='#e08c9d'); d.point((cx + 1, 9), fill='#e08c9d'); d.point((cx, 10), fill='#e08c9d')  # 단추
    for x0, x1 in ((0, 5), (72, 77)):                                                                # 팔걸이
        R(d, x0, 5, x1, 31, OL); R(d, x0 + 1, 6, x1 - 1, 30, '#9c4658'); R(d, x0 + 1, 6, x0 + 1, 30, '#b3586a'); R(d, x0 + 1, 6, x1 - 1, 7, '#b3586a')
    R(d, 6, 17, 71, 29, OL); R(d, 6, 18, 71, 28, '#e08c9d'); R(d, 6, 18, 71, 18, '#f0a9b6')          # 방석
    for x in (22, 39, 55): R(d, x, 18, x, 28, '#b3586a')
    R(d, 6, 29, 71, 31, '#9c4658'); R(d, 6, 32, 71, 32, OL)
    for x in (7, 68): R(d, x, 32, x + 2, 33, OL)
    save(im, 'sofa_4.png')
def cat_black():
    im = new(24, 14); d = ImageDraw.Draw(im); K = '#23232b'
    R(d, 0, 9, 23, 13, OL); R(d, 1, 10, 22, 12, '#6f9fd1'); R(d, 1, 10, 22, 10, '#bcd8f0')           # 방석
    R(d, 7, 3, 21, 10, OL); R(d, 8, 4, 20, 9, K); R(d, 9, 4, 19, 5, '#3a3a46')                        # 몸통
    R(d, 19, 6, 23, 9, OL); R(d, 20, 7, 23, 8, K); R(d, 22, 4, 23, 7, OL); R(d, 22, 5, 23, 7, K); d.point((23, 3), fill=OL)   # 꼬리
    R(d, 1, 2, 10, 9, OL); R(d, 2, 3, 9, 8, K); R(d, 3, 3, 8, 3, '#3a3a46')                           # 머리
    for x in (1, 8): R(d, x, 0, x + 2, 2, OL)
    for x in (2, 8): d.point((x + (1 if x == 2 else 0), 1), fill=K)
    d.point((3, 2), fill='#e58aa0'); d.point((8, 2), fill='#e58aa0')                                   # 귀 안쪽
    for x in (3, 7): R(d, x, 5, x + 1, 5, '#e8d34a'); d.point((x, 5), fill='#8bc34a')                  # 눈
    d.point((5, 6), fill='#e58aa0'); R(d, 5, 7, 6, 7, '#5a5a66')                                       # 코, 입
    R(d, 4, 9, 9, 10, OL); R(d, 5, 9, 8, 9, K)                                                         # 앞발
    save(im, 'cat.png')

# ---- 헤드셋 (음성 대화 중인 캐릭터 머리 위에 겹침, 16x16) ----
def headset():
    BAND, BH, CUP, CUPD = '#4b5160', '#7b8294', '#e0605a', '#2a2d36'
    for name, mic in (('headset_front.png', True), ('headset_back.png', False)):
        im = new(16, 16); d = ImageDraw.Draw(im)
        for x in range(4, 12): d.point((x, 0), fill=BAND)
        for x in range(5, 11): d.point((x, 0), fill=BH)
        for (x, y) in [(3, 1), (12, 1), (2, 2), (13, 2), (1, 3), (14, 3), (1, 4), (14, 4)]: d.point((x, y), fill=BAND)
        for (x0, x1) in ((0, 2), (13, 15)):
            R(d, x0, 5, x1, 8, CUPD); R(d, x0 + (0 if x0 == 0 else 1), 6, x1 - (1 if x0 == 0 else 0), 7, CUP)
        if mic:
            for (x, y) in [(1, 9), (1, 10), (2, 11), (3, 11), (4, 10), (5, 9)]: d.point((x, y), fill=CUPD)
            d.point((6, 9), fill=CUPD)
        save(im, name)

floor(); headset(); sofa4(); cat_black(); chair_back(); pot(); stack(); runner(); barrel(); clock(); lamp(); bookshelf(); fireplace(); machine(); pastry(); rug_oval('rug_o1.png',40,28,'#d9657a','#f2b3c6','#b3586a'); rug_oval('rug_o2.png',56,28,'#4f9d8a','#8fd1be','#2f7a72'); rug_oval('rug_o3.png',80,28,'#d9b36a','#f3dc9f','#b88a3e'); rug_rect('rug_r.png',44,20,'#6f9fd1','#bcd8f0','#4f7fb3'); rug_rect('rug_r2.png',44,20,'#d9657a','#f2b3c6','#b3586a'); rug_rect('mat.png',20,8,'#4f9d8a','#8fd1be','#2f7a72'); rug('rug_g.png','#4f9d8a','#8fd1be','#2f7a72'); rug('rug_p.png','#d9657a','#f2b3c6','#b3586a'); rug('rug_y.png','#d9b36a','#f3dc9f','#b88a3e'); rug('rug_b.png','#6f9fd1','#bcd8f0','#4f7fb3'); table(33,'table_2.png'); table(50,'table_3.png'); table(68,'table_4.png'); desk(); counter_tile(); green_seats(); floor_wood(); partitions(); sign(); stool(); sofa(); books(); plant(); vase(); chair()
slab('table.png', '#e8c08a', '#f6d9a8', '#b9824d', '#8a5a33')      # 연두색 테이블
slab('desk.png', '#d9a066', '#efc08a', '#a8693b', '#7a4a2a')        # 나무 책상
slab('counter.png', '#f0d9b5', '#fff0d2', '#8a5a33', '#6a4026')     # 카운터
for n in CHARS: character(n); character_back(n)

# ---- 미리보기 시트 ----
S = 4; sheet = Image.new('RGBA', (16 * 12 * S // 2 + 64, 24 * S + 40 * S // 2), '#000')
tile = Image.open(os.path.join(OUT, 'floor_wood.png')); W, H = 440, 150
sheet = Image.new('RGBA', (W, H))
for x in range(0, W, 32):
    for y in range(0, H, 16): sheet.paste(tile, (x, y))
def put(name, x, y): sheet.alpha_composite(Image.open(os.path.join(OUT, name)), (x, y))
for i, n in enumerate(CHARS): put('chair.png', 6 + i * 18, 4); put(f'char_{n}.png', 6 + i * 18, 4)
put('chair.png', 130, 4); put('table.png', 150, 8); put('vase.png', 158, 6); put('plant.png', 190, 0); put('sofa.png', 215, 6); put('desk.png', 240, 8); put('counter.png', 262, 8); put('books.png', 284, 8)
put('stool_g1.png', 310, 8); put('chair_g2.png', 290, 8); put('table_2.png', 20, 60); put('table_3.png', 70, 60); put('desk_1.png', 140, 60); put('counter_tile.png', 180, 60); put('stool.png', 310, 40); put('partition_h.png', 330, 8); put('partition_v.png', 350, 8); put('sign.png', 370, 8)
sheet.resize((W * 3, H * 3), Image.NEAREST).save(os.path.join(OUT, '..', 'tools', 'preview_sheet.png'))
print(sorted(os.listdir(OUT)))
