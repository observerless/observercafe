"""카페를 돌아다니는 도트 고양이 스프라이트 생성기 (1층 검은 고양이 · 2층 치즈 태비).

    python3 tools/make_cat_sprites.py

결과: images/cat1_walk_1.png, cat1_walk_2.png, cat1_sit.png, cat1_lie.png
      images/cat2_walk_1.png, cat2_walk_2.png, cat2_sit.png, cat2_lie.png
      (16x12 격자 · 3배(48x36) — image-rendering:pixelated 로 선명하게 표시)

격자 문자:  K 몸통, D 그늘, L 밝은 털, M 주둥이/배, G 눈, N 코, S 줄무늬, . 투명
테두리는 자동으로 잉크색을 채웁니다.
"""
from PIL import Image

W, H = 16, 12
SCALE = 3
INK = (0x1a, 0x15, 0x14)

PALETTES = {
    1: dict(K=(0x35, 0x32, 0x3a), D=(0x22, 0x20, 0x27), L=(0x4d, 0x49, 0x55), M=(0x5f, 0x5b, 0x64),
            G=(0x9a, 0xd9, 0x63), N=(0xe8, 0x8f, 0xa6), S=None),
    2: dict(K=(0xd9, 0x9c, 0x5c), D=(0xb2, 0x75, 0x3b), L=(0xef, 0xc4, 0x8f), M=(0xf9, 0xe7, 0xcd),
            G=(0x7f, 0xc4, 0x6a), N=(0xe8, 0x8f, 0xa6), S=(0xa8, 0x6a, 0x35)),
}

ART = {}

# 걷기 1 — 옆모습, 앞다리/뒷다리 벌림
# 걷기 1 — 옆모습, 앞다리/뒷다리 벌림
ART["walk_1"] = [
    "................",
    "..........K..K..",
    ".........KKKKK..",
    ".........KKGKKN.",
    "..........KKKK..",
    "..K.....KKKKKK..",
    "..KK..KKKKKKKK..",
    "..KKKKKKKKKKKK..",
    "...KKKKKKKKKK...",
    "....K..K..K..K..",
    "....K..K..K..K..",
    "................",
]

# 걷기 2 — 다리를 모은 한 걸음
ART["walk_2"] = [
    "................",
    "..........K..K..",
    ".........KKKKK..",
    ".........KKGKKN.",
    "..........KKKK..",
    "..K.....KKKKKK..",
    "..KK..KKKKKKKK..",
    "..KKKKKKKKKKKK..",
    "...KKKKKKKKKK...",
    "......K..KK..K..",
    "......K..KK..K..",
    "................",
]

# 앉기 — 엉덩이를 내리고 앞발을 세움, 꼬리는 왼쪽으로 감음
ART["sit"] = [
    "................",
    "...........K..K.",
    "..........KKKKK.",
    "..........KKGKKN",
    "...........KKKK.",
    "..K.......KKKK..",
    "..KK.....KKKKK..",
    "..KKK...KKKKKK..",
    "..KKKKKKKKKKKKK.",
    "..KKKKKKKKKKKKK.",
    "...KKKKKKKKKKK..",
    "................",
]

# 엎드림(식빵) — 눈 감고 쉬는 모습
ART["lie"] = [
    "................",
    "................",
    "..........K..K..",
    ".........KKKKK..",
    "..........KKKKN.",
    "..K...KKKKKKKK..",
    ".KKKKKKKKKKKKKK.",
    ".KKKKKKKKKKKKKK.",
    ".KKKKKKKKKKKKKK.",
    "..KKKKKKKKKKKK..",
    "................",
    "................",
]


def build(pal, rows, marks):
    g = [[None] * W for _ in range(H)]
    for y, row in enumerate(rows):
        for x, ch in enumerate(row[:W]):
            if ch == ".":
                continue
            c = pal.get(ch)
            if c:
                g[y][x] = c
    # 자동 테두리
    filled = [[g[y][x] is not None for x in range(W)] for y in range(H)]
    for y in range(H):
        for x in range(W):
            if filled[y][x]:
                continue
            if any(0 <= x + dx < W and 0 <= y + dy < H and filled[y + dy][x + dx]
                   for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                g[y][x] = INK
    for (x, y, c) in marks:
        if 0 <= x < W and 0 <= y < H:
            g[y][x] = c
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = im.load()
    for y in range(H):
        for x in range(W):
            if g[y][x]:
                px[x, y] = tuple(g[y][x]) + (255,)
    return im.resize((W * SCALE, H * SCALE), Image.NEAREST)


def marks_for(pal, pose):
    if pose == "lie":
        return [(11, 4, INK)] + ([(5, 6, pal["S"])] if pal["S"] else [])
    if not pal["S"]:
        return []
    st = pal["S"]
    out = []
    if pose in ("walk_1", "walk_2"):
        out += [(4, 6, st), (6, 5, st), (8, 7, st), (12, 1, st)]
        out += [(11, 5, pal["M"]), (10, 6, pal["M"])]
    elif pose == "sit":
        out += [(12, 2, st), (11, 7, st), (5, 9, st)]
        out += [(11, 8, pal["M"]), (12, 8, pal["M"])]
    else:
        out += [(4, 7, st), (6, 7, st), (8, 7, st), (11, 5, st), (10, 4, st)]
        out += [(7, 8, pal["M"]), (8, 8, pal["M"])]
    return out


def main():
    for key, pal in PALETTES.items():
        for pose, rows in ART.items():
            build(pal, rows, marks_for(pal, pose)).save(f"images/cat{key}_{pose}.png")
    print("saved cat1_*, cat2_*")


if __name__ == "__main__":
    main()
