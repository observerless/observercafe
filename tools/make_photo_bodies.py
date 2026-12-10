"""프로필 사진용 '몸통' 스프라이트 생성기.

사진을 머리로 얹어 카페 좌석에 앉힐 때, 사진 아래로 목·어깨·소매가 있는
미니 도트 몸통이 이어지도록 16x16 격자에 그립니다.

    python3 tools/make_photo_bodies.py

결과: images/char_body_<name>.png / char_body_<name>_back.png
      (name: fox cat bear owl penguin rabbit + 기본 char_body.png)
"""
from PIL import Image

INK = (0x5b, 0x3b, 0x36)
SKIN = (0xff, 0xe0, 0xc4)
SKIN_BACK = (0xe8, 0xbe, 0x9c)

PALETTES = {
    "fox":     ((0x6f, 0x9f, 0xd1), (0x4f, 0x7f, 0xb3)),
    "cat":     ((0xe5, 0x8a, 0xa0), (0xc7, 0x66, 0x7f)),
    "bear":    ((0x6b, 0xae, 0x7a), (0x4c, 0x8f, 0x5d)),
    "owl":     ((0xe8, 0xbd, 0x86), (0xc9, 0x9a, 0x5f)),
    "penguin": ((0x3a, 0x45, 0x60), (0x2b, 0x34, 0x48)),
    "rabbit":  ((0xef, 0xc0, 0xc9), (0xd3, 0x9d, 0xa8)),
}

# 목(살색)과 셔츠(채우기) 영역 — 머리(사진)가 위를 덮습니다.
NECK = {8: range(7, 9), 9: range(7, 9)}
SHIRT = {
    10: range(5, 11),   # 깃
    11: range(3, 13),   # 어깨
    12: range(2, 14),   # 어깨 + 소매
    13: range(2, 14),
}
SLEEVE_SEAM = [(11, 3), (11, 12), (12, 3), (12, 12), (13, 3), (13, 12)]


def build(pal, back=False):
    main, shade = pal
    px = [[None] * 16 for _ in range(16)]
    for y, xs in NECK.items():
        for x in xs:
            px[y][x] = SKIN_BACK if back else SKIN
    for y, xs in SHIRT.items():
        for x in xs:
            px[y][x] = main
    for (y, x) in SLEEVE_SEAM:
        px[y][x] = shade
    # 밑단은 그늘 색으로 한 줄
    for x in SHIRT[13]:
        if x not in (2, 13):
            px[13][x] = shade if (x % 2 == 0) else main

    # 외곽선
    filled = [[px[y][x] is not None for x in range(16)] for y in range(16)]
    for y in range(16):
        for x in range(16):
            if filled[y][x]:
                continue
            if any(0 <= x + dx < 16 and 0 <= y + dy < 16 and filled[y + dy][x + dx]
                   for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[y][x] = INK
    # 목 둘레 잉크 테두리(사진과의 경계)
    for x in (6, 9):
        px[9][x] = INK

    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y in range(16):
        for x in range(16):
            if px[y][x]:
                im.putpixel((x, y), px[y][x] + (255,))
    return im


def main():
    for name, pal in PALETTES.items():
        build(pal, back=False).save(f"images/char_body_{name}.png")
        build(pal, back=True).save(f"images/char_body_{name}_back.png")
    build(PALETTES["fox"], back=False).save("images/char_body.png")
    build(PALETTES["fox"], back=True).save("images/char_body_back.png")
    print("saved char_body_*.png")


if __name__ == "__main__":
    main()
