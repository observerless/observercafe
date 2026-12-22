# 서재 카페 의자 스프라이트 (16×24, 3배 확대 = 48×72) — 1:2 스타듀밸리 캐릭터가 실제로 걸터앉는 높이
# 등받이가 캐릭터 어깨·목선(y=30px, 격자 row 10 부근)까지 올라오도록 넉넉히 키운 높은 등받이의 카페 의자.
# 캐릭터(48×96)는 y=0..96 에 서 있고, 의자는 y=24..96 에 놓입니다(방석 위 y=66~78, 다리 y=78~96).
# python3 tools/make_tall_chairs.py  → images/chair_g1~3.png, images/chair_back_g1~3.png
from PIL import Image, ImageDraw
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'images')
OL = '#5b3b36'
GREENS = [('#7fb069', '#5c8f4f', '#b8dd9a'), ('#4f9d8a', '#3a7a6b', '#8fd1be'), ('#a3b86c', '#7f9650', '#d6e3a1')]
TOP = 2          # 등받이 첫 줄 (y = 24 + 2*3 = 30px)


def new(w, h):
    return Image.new('RGBA', (w, h), (0, 0, 0, 0))


def R(d, x0, y0, x1, y1, c):
    d.rectangle([x0, y0, x1, y1], fill=c)


def chair_front(main, dark, cushion):
    """앞을 향한 의자 (16×24): 둥근 등받이(rows 2~13) + 방석(14~17) + 다리(18~23)"""
    im = new(16, 24); d = ImageDraw.Draw(im)
    # 등받이 — 윗모서리를 살짝 둥글게 깎은 높은 등받이
    R(d, 2, TOP, 13, TOP, OL)
    R(d, 1, TOP + 1, 14, TOP + 1, OL)
    R(d, 2, TOP + 1, 13, TOP + 1, cushion)
    R(d, 1, TOP + 2, 14, 13, OL)
    R(d, 2, TOP + 2, 13, 12, main)
    R(d, 2, TOP + 2, 13, TOP + 2, cushion)          # 등받이 상단 패딩 띠
    for x in (5, 10):
        R(d, x, TOP + 3, x, 12, dark)                # 세로 슬랫
    R(d, 2, TOP + 3, 2, 12, cushion)                 # 왼쪽 모서리 하이라이트
    R(d, 13, TOP + 2, 13, 12, dark)
    # 방석
    R(d, 0, 14, 15, 17, OL)
    R(d, 1, 15, 14, 16, main)
    R(d, 1, 15, 14, 15, cushion)
    R(d, 1, 17, 14, 17, dark)
    # 다리 + 가로대
    for x in (2, 11):
        R(d, x, 18, x + 2, 23, OL)
        R(d, x + 1, 18, x + 1, 23, dark)
    R(d, 3, 20, 12, 20, OL)
    R(d, 3, 21, 12, 21, dark)
    return im


def chair_back(main, dark, cushion):
    """창가·테라스용 뒷모습 의자 (16×24): 등받이 뒷면(rows 2~13) + 방석(14~17) + 다리(18~23)"""
    im = new(16, 24); d = ImageDraw.Draw(im)
    R(d, 2, TOP, 13, TOP, OL)
    R(d, 1, TOP + 1, 14, TOP + 1, OL)
    R(d, 2, TOP + 1, 13, TOP + 1, cushion)
    R(d, 1, TOP + 2, 14, 13, OL)
    R(d, 2, TOP + 2, 13, 12, main)
    R(d, 2, TOP + 3, 2, 12, cushion)
    R(d, 11, TOP + 2, 12, 12, dark)
    R(d, 7, TOP + 3, 7, 12, dark)
    # 방석 앞면
    R(d, 0, 14, 15, 17, OL)
    R(d, 1, 15, 14, 16, main)
    R(d, 1, 15, 14, 15, cushion)
    R(d, 1, 17, 14, 17, dark)
    # 다리
    for x in (2, 11):
        R(d, x, 18, x + 2, 23, OL)
        R(d, x + 1, 18, x + 1, 23, dark)
    R(d, 3, 20, 12, 20, OL)
    R(d, 3, 21, 12, 21, dark)
    return im


for i, (m, dk, cu) in enumerate(GREENS, 1):
    chair_front(m, dk, cu).save(os.path.join(OUT, f'chair_g{i}.png'))
    chair_back(m, dk, cu).save(os.path.join(OUT, f'chair_back_g{i}.png'))
print('tall chairs ok (16x24)')
