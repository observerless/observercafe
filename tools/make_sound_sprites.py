# 서재 카페 사운드룸(LP·라디오)·뽀모도로 도트 이미지 생성기
#   python tools/make_sound_sprites.py  → images/*.png
# make_sprites.py 와 같은 팔레트(외곽선 #5b3b36, 따뜻한 나무색)를 씁니다.
from PIL import Image
import os, math

OUT = os.path.join(os.path.dirname(__file__), '..', 'images')
os.makedirs(OUT, exist_ok=True)

OL = '#5b3b36'
def hexrgb(c):
    c = c.lstrip('#'); return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
def new(w, h): return Image.new('RGBA', (w, h), (0, 0, 0, 0))
def px(im, x, y, c):
    if 0 <= x < im.width and 0 <= y < im.height: im.putpixel((x, y), hexrgb(c))
def rect(im, x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): px(im, x, y, c)
def save(im, name): im.save(os.path.join(OUT, name))

def stamp(im, ox, oy, rows, pal):
    """ASCII 도트 맵을 (ox,oy)에 찍는다. '.' 은 투명."""
    for dy, row in enumerate(rows):
        for dx, ch in enumerate(row):
            if ch != '.' and ch in pal: px(im, ox + dx, oy + dy, pal[ch])

def ellipse_mask(w, h, cx, cy, rx, ry):
    return {(x, y) for y in range(h) for x in range(w)
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0}

def outline_fill(im, mask, fill, edge=OL):
    for (x, y) in mask:
        edge_px = any((x + dx, y + dy) not in mask for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        px(im, x, y, edge if edge_px else fill)

# ------------------------------------------------------------------ 토마토 (뽀모도로)
def tomato(name, resting=False):
    im = new(24, 24)
    body = ellipse_mask(24, 24, 11.5, 14.2, 10.6, 8.6)
    outline_fill(im, body, '#df5444')
    for (x, y) in body:                                    # 아래·오른쪽 음영
        if im.getpixel((x, y))[:3] == hexrgb('#df5444')[:3] and (y >= 19 or (x >= 18 and y >= 14)):
            px(im, x, y, '#b8392f')
    for p in [(5, 12), (6, 11), (7, 10), (5, 13)]: px(im, *p, '#f58b7c')   # 하이라이트
    px(im, 8, 10, '#ffd9cf'); px(im, 6, 11, '#ffd9cf')
    if resting:                                            # 감은 눈 ^ ^
        for p in [(7, 15), (8, 14), (9, 15), (14, 15), (15, 14), (16, 15)]: px(im, *p, OL)
    else:                                                  # 또렷한 눈
        for p in [(8, 14), (8, 15), (15, 14), (15, 15)]: px(im, *p, OL)
        px(im, 8, 14, '#ffffff'); px(im, 15, 14, '#ffffff')
    for p in [(5, 17), (6, 17), (17, 17), (18, 17)]: px(im, *p, '#f6a3ad')  # 볼터치
    for p in [(10, 18), (11, 19), (12, 19), (13, 18)]: px(im, *p, OL)        # 미소
    # 꼭지 + 잎
    leaf = [
        "....oo.....oo....",
        "...oGGo...oGGo...",
        ".ooGggGooGggGoo..",
        "oGggggGGGgggGGo..",
        ".oGGgggGGGgggGo..",
        "..ooGGGgGGGoo....",
        "....ooGGgoo......",
        "......oGGo.......",
        "......oGo........",
    ]
    stamp(im, 3, 0, leaf, {'o': OL, 'G': '#3f7450', 'g': '#69ad6f'})
    if resting:                                            # 쿨쿨 z
        for p in [(19, 2), (20, 2), (21, 2), (22, 2), (21, 3), (20, 4), (19, 5), (20, 5), (21, 5), (22, 5)]: px(im, *p, '#7a8fb5')
    save(im, name)

# ------------------------------------------------------------------ LP 레코드
def record(size, label_hex, name, grooves=True, hole=True):
    im = new(size, size)
    c = (size - 1) / 2.0
    R = size / 2.0 - 0.3
    disc = ellipse_mask(size, size, c, c, R, R)
    outline_fill(im, disc, '#2b2a2e')
    lab_r = size * 0.21
    for (x, y) in disc:
        d = math.hypot(x - c, y - c)
        if im.getpixel((x, y))[:3] == hexrgb('#2b2a2e')[:3]:
            if grooves and size >= 24 and (abs(d - R * 0.82) < 0.5 or abs(d - R * 0.62) < 0.5):
                px(im, x, y, '#46434d')
            if lab_r < d < lab_r + 1.3: px(im, x, y, '#46434d')
        if d <= lab_r: px(im, x, y, label_hex)
        if d <= lab_r and d > lab_r - 1: px(im, x, y, '#fff2da')
    if size >= 24:                                         # 반짝 하이라이트 (회전하면 빛이 돈다)
        for k in range(5):
            ang = math.radians(215 + k * 4)
            px(im, int(round(c + math.cos(ang) * R * 0.72)), int(round(c + math.sin(ang) * R * 0.72)), '#8e8a99')
        for k in range(4):
            ang = math.radians(35 + k * 4)
            px(im, int(round(c + math.cos(ang) * R * 0.72)), int(round(c + math.sin(ang) * R * 0.72)), '#6b6775')
    if hole:
        hr = max(1, size // 14)
        for y in range(size):
            for x in range(size):
                if math.hypot(x - c, y - c) <= hr: px(im, x, y, '#fff6e4')
    save(im, name)

REC_COLORS = {
    'amber': '#d39a58', 'blue': '#6c93a9', 'green': '#82956a',
    'violet': '#9683a9', 'rose': '#cf8a85', 'sage': '#8fa07c',
}

# ------------------------------------------------------------------ 라디오
def radio():
    im = new(40, 28)
    pal = {'o': OL, 'b': '#c98f5a', 'B': '#e8bd86', 'd': '#a8693b', 'c': '#fff3d6', 's': '#c9d29c', 'S': '#8c9a6a',
           'k': '#7a5a3a', 'r': '#d9657a', 'w': '#fff6e4'}
    # 안테나
    for i, (x, y) in enumerate([(30, 6), (31, 5), (32, 4), (33, 3), (34, 2), (35, 1)]): px(im, x, y, OL)
    px(im, 36, 0, '#d9657a'); px(im, 37, 0, '#d9657a'); px(im, 36, 1, OL); px(im, 37, 1, OL); px(im, 38, 0, OL); px(im, 35, 0, OL)
    # 몸통
    rect(im, 1, 6, 38, 26, OL)
    rect(im, 2, 7, 37, 24, pal['b'])
    rect(im, 2, 7, 37, 8, pal['B'])
    rect(im, 2, 22, 37, 24, pal['d'])
    for p in [(1, 6), (38, 6), (1, 26), (38, 26)]: im.putpixel(p, (0, 0, 0, 0))
    rect(im, 4, 27, 7, 27, '#5b3b36'); rect(im, 32, 27, 35, 27, '#5b3b36')      # 발
    # 스피커 그릴
    rect(im, 4, 10, 17, 21, OL); rect(im, 5, 11, 16, 20, pal['c'])
    for yy in range(12, 20, 2):
        for xx in range(6, 16, 2): px(im, xx, yy, '#a8693b')
    # 표시창
    rect(im, 20, 10, 35, 16, OL); rect(im, 21, 11, 34, 15, pal['s'])
    for xx in (23, 26, 29, 32): px(im, xx, 14, pal['S']); px(im, xx, 13, pal['S'])
    px(im, 27, 12, '#d9657a'); px(im, 27, 11, '#d9657a')                      # 다이얼 바늘
    px(im, 21, 11, '#e9efc4'); px(im, 22, 11, '#e9efc4')
    # 손잡이(노브) 두 개
    for cx in (24, 31):
        m = ellipse_mask(40, 28, cx, 20, 2.9, 2.9)
        outline_fill(im, m, pal['c'])
        px(im, cx, 18, OL)
    save(im, 'radio.png')

# ------------------------------------------------------------------ 작은 아이콘들
def small_icons():
    play = new(8, 8)
    stamp(play, 0, 0, ["oo......", "oroo....", "orrroo..", "orrrrro.", "orrrrro.", "orrroo..", "oroo....", "oo......"],
          {'o': OL, 'r': '#fff2da'})
    save(play, 'ico_play.png')
    pause = new(8, 8)
    stamp(pause, 0, 0, ["........", ".oo..oo.", ".or..or.", ".or..or.", ".or..or.", ".or..or.", ".oo..oo.", "........"],
          {'o': OL, 'r': '#fff2da'})
    save(pause, 'ico_pause.png')
    note = new(12, 12)
    stamp(note, 0, 0, ["....oooooo..", "....oYYYYo..", "....oYooYo..", "....oY..oY..", "....oY..oY..",
                       "....oY....o.", "..oooY......", ".oYYoY......", ".oYYYo......", "..ooo......."],
          {'o': OL, 'Y': '#f2c14e'})
    save(note, 'ico_note.png')
    sprout = new(12, 12)
    stamp(sprout, 0, 0, [".....oo.....", "..oo.oGo....", ".oGGooGGo...", ".oGgGoGgGo..", "..oGGGGGo...", "...ooGGo....",
                         ".....oGo....", ".....oGo....", "...oooGooo..", "..oddddddo..", "..oddddddo..", "...oooooo..."],
          {'o': OL, 'G': '#3f7450', 'g': '#69ad6f', 'd': '#c98f5a'})
    save(sprout, 'ico_sprout.png')


# ------------------------------------------------------------------ 턴테이블 받침 (36x36)
def platter():
    im = new(36, 36)
    for (x, y) in ellipse_mask(36, 36, 18.0, 19.4, 16.6, 16.2):          # 바닥 그림자
        im.putpixel((x, y), (58, 42, 34, 70))
    body = ellipse_mask(36, 36, 17.5, 17.0, 16.4, 16.4)
    outline_fill(im, body, '#8a5a33')
    for (x, y) in body:
        d = math.hypot(x - 17.5, y - 17.0)
        if im.getpixel((x, y))[:3] == hexrgb('#8a5a33')[:3] and 14.2 <= d < 15.3: px(im, x, y, '#a8693b')
    for k in range(7):                                                    # 윗면 하이라이트
        ang = math.radians(205 + k * 6)
        px(im, int(round(17.5 + math.cos(ang) * 14.8)), int(round(17.0 + math.sin(ang) * 14.8)), '#c98f5a')
    save(im, 'platter.png')

# ------------------------------------------------------------------ 카페 미니 미리보기용 12x12 축소 스프라이트
def mini_sprites():
    names = ['stool_g1', 'stool_g2', 'stool_g3', 'chair_g1', 'chair_g2', 'chair_g3']
    names += [f'char_{k}{s}' for k in ('fox', 'cat', 'bear', 'rabbit', 'owl', 'penguin') for s in ('', '_back')]
    for n in names:
        src = os.path.join(OUT, n + '.png')
        if not os.path.exists(src): continue
        Image.open(src).convert('RGBA').resize((12, 12), Image.LANCZOS).save(os.path.join(OUT, f'm_{n}.png'))

if __name__ == '__main__':
    tomato('tomato.png')
    tomato('tomato_rest.png', resting=True)
    for k, v in REC_COLORS.items(): record(32, v, f'vinyl_{k}.png')
    for k, v in REC_COLORS.items(): record(16, v, f'rec_{k}.png', grooves=False)
    radio()
    small_icons()
    platter()
    mini_sprites()
    print('sound sprites → images/')
