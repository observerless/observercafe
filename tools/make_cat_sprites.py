"""카페를 돌아다니는 도트 고양이 스프라이트 생성기 (1층 턱시도 고양이 · 2층 치즈 태비).

    python3 tools/make_cat_sprites.py

결과: images/cat1_walk_1.png, cat1_walk_2.png, cat1_sit.png, cat1_lie.png
      images/cat2_walk_1.png, cat2_walk_2.png, cat2_sit.png, cat2_lie.png
      (32x32 격자에 2배로 그린 뒤 여백을 잘라 8종 모두 같은 크기로 저장.
       발바닥은 격자 맨 아래 줄 — 바닥선에 딱 붙습니다.)

문자 역할: # 털, + 밝은 털, - 그늘, S 줄무늬, W 흰 털, E 눈, G 눈 반짝임,
          N 코, P 귀 안쪽, B 볼터치
"""
from PIL import Image, ImageOps

W = H = 32
SCALE = 2
INK = (0x2b, 0x1f, 0x1c)
ROLES = {'#': 'fur', '+': 'fur2', '-': 'shade', 'S': 'stripe', 'W': 'white',
         'E': 'eye', 'G': 'white', 'N': 'nose', 'P': 'pink', 'B': 'blush'}

PALETTES = {
    # 1층 — 턱시도: 먹색 털, 흰 가슴·주둥이·양말
    1: dict(fur=(0x63, 0x5f, 0x6e), fur2=(0x8b, 0x87, 0x98), shade=(0x45, 0x42, 0x4f),
            stripe=(0x31, 0x2e, 0x37), white=(0xf8, 0xf2, 0xe7), eye=(0xc6, 0xe8, 0x92),
            nose=(0xeb, 0x9f, 0xb4), pink=(0xeb, 0x9f, 0xb4), blush=(0xc2, 0x86, 0x9c),
            whisk=(0xd9, 0xd3, 0xe0)),
    # 2층 — 치즈 태비: 주황 털, 진한 줄무늬
    2: dict(fur=(0xe8, 0xb0, 0x6a), fur2=(0xfa, 0xda, 0xa8), shade=(0xc5, 0x8b, 0x4a),
            stripe=(0xb0, 0x70, 0x33), white=(0xfd, 0xf5, 0xe5), eye=(0x7c, 0xc8, 0x66),
            nose=(0xeb, 0x9f, 0xb4), pink=(0xf0, 0xb2, 0xc2), blush=(0xe2, 0x92, 0x94),
            whisk=(0xff, 0xf4, 0xe2)),
}


class Canvas:
    def __init__(self):
        self.px = [[None] * W for _ in range(H)]

    def put(self, x, y, ch='#'):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < W and 0 <= y < H:
            self.px[y][x] = ch

    def get(self, x, y):
        if 0 <= x < W and 0 <= y < H:
            return self.px[y][x]
        return None

    def ell(self, cx, cy, rx, ry, ch='#'):
        for y in range(H):
            for x in range(W):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1.0:
                    self.px[y][x] = ch

    def span(self, y, x0, x1, ch='#'):
        for x in range(int(x0), int(x1) + 1):
            self.put(x, y, ch)

    def rect(self, x0, y0, x1, y1, ch='#'):
        for y in range(int(min(y0, y1)), int(max(y0, y1)) + 1):
            for x in range(int(min(x0, x1)), int(max(x0, x1)) + 1):
                self.put(x, y, ch)

    def tri(self, p1, p2, p3, ch='#'):
        (x0, y0), (x1, y1), (x2, y2) = p1, p2, p3
        minx, maxx = int(min(x0, x1, x2)), int(max(x0, x1, x2)) + 1
        miny, maxy = int(min(y0, y1, y2)), int(max(y0, y1, y2)) + 1

        def s(ax, ay, bx, by, px_, py_):
            return (bx - ax) * (py_ - ay) - (by - ay) * (px_ - ax)

        for y in range(miny, maxy):
            for x in range(minx, maxx):
                pxx, pyy = x + 0.5, y + 0.5
                d1, d2, d3 = s(*p1, *p2, pxx, pyy), s(*p2, *p3, pxx, pyy), s(*p3, *p1, pxx, pyy)
                if not (((d1 < 0) or (d2 < 0) or (d3 < 0)) and ((d1 > 0) or (d2 > 0) or (d3 > 0))):
                    self.put(x, y, ch)

    def curve(self, pts, ch='#', thick=2):
        off = -(thick - 1) / 2
        for i in range(len(pts) - 1):
            (ax, ay), (bx, by) = pts[i], pts[i + 1]
            n = max(2, int(max(abs(bx - ax), abs(by - ay)) * 3))
            for k in range(n + 1):
                t = k / n
                x, y = ax + (bx - ax) * t, ay + (by - ay) * t
                for oy in range(thick):
                    for ox in range(thick):
                        self.put(round(x + ox + off), round(y + oy + off), ch)

    def outline(self):
        filled = [[self.px[y][x] is not None for x in range(W)] for y in range(H)]
        for y in range(H):
            for x in range(W):
                if filled[y][x]:
                    continue
                if any(0 <= x + dx < W and 0 <= y + dy < H and filled[y + dy][x + dx]
                       for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    self.px[y][x] = 'ink'

    def bbox(self):
        xs, ys = [], []
        for y in range(H):
            for x in range(W):
                if self.px[y][x]:
                    xs.append(x); ys.append(y)
        return min(xs), min(ys), max(xs), max(ys)

    def to_image(self, pal, box):
        x0, y0, x1, y1 = box
        w, h = x1 - x0 + 1, y1 - y0 + 1
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                ch = self.px[y][x]
                if not ch:
                    continue
                color = INK if ch == 'ink' else pal.get(ROLES.get(ch, ''))
                if color:
                    im.putpixel((x - x0, y - y0), tuple(color) + (255,))
        return im.resize((w * SCALE, h * SCALE), Image.NEAREST)


def light_top(c):
    """실루엣 맨 윗줄을 밝은 털로 — 등·머리 윤곽이 살아나게."""
    for x in range(W):
        col = [y for y in range(H) if c.px[y][x] in ('#', 'S')]
        if col:
            c.px[min(col)][x] = '+'


def shade_bottom(c):
    for x in range(W):
        col = [y for y in range(H) if c.px[y][x] in ('fur', 'fur2', 'stripe')]
        if col:
            c.px[max(col)][x] = 'shade'


HEAD_OPEN = [
    "..#....#..",
    ".###..###.",
    ".#P#..#P#.",
    ".#PP#.#PP#",
    "##########",
    "##########",
    "####GE####",
    "####EE####",
    "######WWNN",
    ".#####WWW#",
]

HEAD_CLOSED = [
    "..#....#..",
    ".###..###.",
    ".#P#..#P#.",
    ".#PP#.#PP#",
    "##########",
    "##########",
    "######--##",
    "######--##",
    "######WWNN",
    ".#####WWW#",
]


def head(c, x0, y0, closed=False):
    """머리 블록 — 귀(분홍 안쪽)·눈·코가 들어 있는 10x10 픽셀 그림."""
    block = HEAD_CLOSED if closed else HEAD_OPEN
    for dy, row in enumerate(block):
        for dx, ch in enumerate(row):
            if ch != '.':
                c.put(x0 + dx, y0 + dy, ch)


def muzzle(c, x0, y0):
    """턱 밑 한 줄을 살짝 밝게 — 목과 구분."""
    for dx in (3, 4):
        if c.get(x0 + dx, y0 + 9) == '#':
            c.put(x0 + dx, y0 + 9, '+')


def whiskers(c, x0, y0):
    """수염 — 코 옆에서 바깥으로 짧게 (테두리 뒤에 그립니다)."""
    c.put(x0 + 11, y0 + 7, 'W'); c.put(x0 + 12, y0 + 6, 'W')
    c.put(x0 + 11, y0 + 9, 'W'); c.put(x0 + 12, y0 + 10, 'W')


def blush(c, x0, y0):
    if c.get(x0 + 2, y0 + 8) == '#':
        c.put(x0 + 2, y0 + 8, 'B')


# ───────────────────────────── 걷기 (옆모습, 오른쪽 보기) ─────────────────────────────
def draw_walk(frame=0):
    c = Canvas()
    # 꼬리 — 엉덩이에서 왼쪽으로 말려 올라감
    if frame == 0:
        c.curve([(7, 25), (4.6, 24.6), (2.8, 22.8), (2.2, 20.4)], '#', 2)
        c.curve([(2.4, 20.4), (2.8, 18.2), (4.2, 17)], '#', 1)
    else:
        c.curve([(7, 25.4), (4.8, 25), (3, 23.2), (2.4, 20.9)], '#', 2)
        c.curve([(2.6, 20.9), (3, 18.7), (4.4, 17.6)], '#', 1)
    # 다리 — 먼 쪽은 그늘, 가까운 쪽은 본색
    if frame == 0:
        far, near = (10, 14), (6, 17)
    else:
        far, near = (11, 14), (8, 16)
    for x in far:
        c.rect(x, 27, x + 1, 30, '-')
        c.put(x, 31, '-'); c.put(x + 1, 31, '-')
    # 몸통 (둥근 콩 모양) + 엉덩이 + 가슴
    c.ell(12.4, 24.0, 6.4, 3.4, '#')
    c.ell(7.6, 24.4, 2.9, 3.0, '#')
    c.ell(17.4, 23.4, 3.0, 3.2, '#')
    c.ell(20.6, 22.6, 2.6, 2.8, '#')
    for x in near:
        c.rect(x, 25, x + 2, 30, '#')
        c.put(x, 31, 'W'); c.put(x + 1, 31, 'W'); c.put(x + 2, 31, 'W')
    # 목 — 머리를 몸통에 자연스럽게 잇기
    c.ell(19.6, 21.0, 2.4, 2.2, '#')
    head(c, 19, 12)
    muzzle(c, 19, 12)
    blush(c, 19, 12)
    # 등 윗면 밝은 털 — 털 결
    for x in range(5, 18):
        col = [y for y in range(18, H) if c.px[y][x] in ('#', 'S')]
        if col:
            c.px[min(col)][x] = '+' if c.px[min(col)][x] == '#' else c.px[min(col)][x]
    # 이마 줄무늬
    for x, y in ((21, 14), (22, 13), (23, 14), (24, 13)):
        if c.get(x, y) == '#':
            c.put(x, y, 'S')
    # 몸통 줄무늬
    for x, y in ((8, 23), (10, 22), (12, 22), (9, 25), (11, 25)):
        if c.get(x, y) == '#':
            c.put(x, y, 'S')
    # 가슴 흰 털 (턱시도) — 턱에서 앞가슴으로 이어지게
    for x, y in ((24, 22), (23, 22), (23, 23), (22, 23), (21, 24), (22, 24),
                 (20, 25), (21, 25), (19, 26), (20, 26)):
        if c.get(x, y) == '#':
            c.put(x, y, 'W')
    shade_bottom(c)
    c.outline()
    whiskers(c, 19, 12)
    return c


# ───────────────────────────── 앉기 (앞발 모으고 꼬리 감은 자세) ─────────────────────────────
def draw_sit():
    c = Canvas()
    # 꼬리 — 발치를 감아 왼쪽으로
    c.curve([(12, 29.2), (8.4, 30.2), (5.6, 29.2)], '#', 2)
    c.curve([(5.8, 29.1), (4.6, 27.2), (6, 26.2)], '#', 1)
    # 앉은 몸통 — 아래로 퍼지는 둥근 몸
    for y, x0, x1 in ((21, 19, 24), (22, 18, 24), (23, 17, 24), (24, 16, 24),
                      (25, 15, 23), (26, 15, 23), (27, 14, 23), (28, 14, 22),
                      (29, 14, 22), (30, 14, 21)):
        c.span(y, x0, x1, '#')
    c.ell(19.4, 26.4, 5.4, 4.2, '#')
    # 앞발 두 개 — 나란히 세움
    for x in (18, 21):
        c.rect(x, 25, x + 1, 31, '#')
        c.rect(x, 30, x + 1, 31, 'W')
        c.put(x, 25, '-'); c.put(x + 1, 25, '-')
    # 목 + 머리
    c.ell(21.0, 21.0, 2.6, 2.4, '#')
    head(c, 18, 12)
    muzzle(c, 18, 12)
    blush(c, 18, 12)
    for x, y in ((17, 23), (15, 25), (18, 27)):
        if c.get(x, y) == '#':
            c.put(x, y, '+')
    for x, y in ((20, 14), (21, 13), (22, 14), (23, 13)):
        if c.get(x, y) == '#':
            c.put(x, y, 'S')
    for x, y in ((15, 24), (17, 23), (14, 27), (16, 27)):
        if c.get(x, y) == '#':
            c.put(x, y, 'S')
    # 가슴 흰 털 — 턱에서 앞가슴으로
    for x, y in ((22, 21), (21, 21), (21, 22), (20, 22), (20, 23), (19, 23),
                 (19, 24), (20, 24), (18, 25), (19, 25)):
        if c.get(x, y) == '#':
            c.put(x, y, 'W')
    shade_bottom(c)
    c.outline()
    whiskers(c, 18, 12)
    return c


# ───────────────────────────── 엎드림 (식빵, 눈 감고 쉼) ─────────────────────────────
def draw_lie():
    c = Canvas()
    # 꼬리 — 몸 앞쪽으로 감아 돌림
    c.curve([(9, 29.5), (6.4, 30.1), (4.4, 28.7)], '#', 2)
    c.curve([(4.5, 28.6), (4.2, 26.8), (6, 26.2)], '#', 1)
    # 몸통 — 낮게 깔린 식빵
    c.ell(14.2, 27.0, 8.0, 3.4, '#')
    c.rect(7.6, 26, 20, 29, '#')
    c.ell(19.6, 27.4, 3.0, 2.6, '#')
    # 앞발 — 앞으로 모아 둔 발끝
    c.rect(17, 28, 20, 31, '#')
    c.rect(17, 30, 20, 31, 'W')
    c.put(18, 29, '-'); c.put(19, 29, '-'); c.put(20, 29, '-')
    # 목 + 머리 — 낮게 얹은 얼굴
    c.ell(19.0, 25.2, 2.4, 2.2, '#')
    head(c, 18, 17, closed=True)
    muzzle(c, 18, 17)
    blush(c, 18, 17)
    for x in (7, 9, 11):
        if c.get(x, 25) == '#':
            c.put(x, 25, '+')
    for x, y in ((20, 20), (21, 19), (22, 20), (23, 19)):
        if c.get(x, y) == '#':
            c.put(x, y, 'S')
    for x in (7, 9, 11, 13):
        if c.get(x, 25) == '#':
            c.put(x, 25, 'S')
    for x in (8, 10, 12):
        if c.get(x, 27) == '#':
            c.put(x, 27, 'S')
    for x, y in ((24, 27), (23, 27), (23, 28), (22, 28)):
        if c.get(x, y) == '#':
            c.put(x, y, 'W')
    shade_bottom(c)
    c.outline()
    whiskers(c, 18, 17)
    return c


ART = {
    'walk_1': lambda: draw_walk(0),
    'walk_2': lambda: draw_walk(1),
    'sit': draw_sit,
    'lie': draw_lie,
}


def main():
    made = {pose: maker() for pose, maker in ART.items()}
    boxes = [cv.bbox() for cv in made.values()]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes),
           max(b[2] for b in boxes), max(b[3] for b in boxes))
    for key, pal in PALETTES.items():
        for pose, cv in made.items():
            im = cv.to_image(pal, box)
            # 위·좌우에 1픽셀 여백 — 수염·코가 그림 가장자리에 붙지 않게 (아래는 바닥선 유지)
            im = ImageOps.expand(im, border=(SCALE, SCALE, SCALE, 0), fill=(0, 0, 0, 0))
            im.save(f"images/cat{key}_{pose}.png")
    print(f"saved cat1_*, cat2_* — crop {box} → "
          f"{(box[2]-box[0]+1)*SCALE + 2*SCALE}x{(box[3]-box[1]+1)*SCALE + SCALE}px")


if __name__ == "__main__":
    main()
