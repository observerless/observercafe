# 서재 카페 의자 스프라이트 (16×20, 3배 확대 = 48×60) — 1:2 스타듀밸리 캐릭터가 실제로 걸터앉는 높이
# python3 tools/make_tall_chairs.py  → images/chair_g1~3.png, images/chair_back_g1~3.png
from PIL import Image, ImageDraw
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'images')
OL = '#5b3b36'
GREENS = [('#7fb069', '#5c8f4f', '#b8dd9a'), ('#4f9d8a', '#3a7a6b', '#8fd1be'), ('#a3b86c', '#7f9650', '#d6e3a1')]


def new(w, h):
    return Image.new('RGBA', (w, h), (0, 0, 0, 0))


def R(d, x0, y0, x1, y1, c):
    d.rectangle([x0, y0, x1, y1], fill=c)


def chair_front(main, dark, cushion):
    """앞을 향한 의자: 등받이(rows 1~9) + 방석(10~13) + 다리(14~19)"""
    im = new(16, 20); d = ImageDraw.Draw(im)
    # 등받이
    R(d, 1, 1, 14, 9, OL)
    R(d, 2, 2, 13, 8, main)
    R(d, 2, 2, 13, 2, cushion)
    for x in (5, 10):
        R(d, x, 3, x, 8, dark)
    R(d, 2, 3, 2, 8, cushion)
    # 방석
    R(d, 0, 10, 15, 13, OL)
    R(d, 1, 11, 14, 12, main)
    R(d, 1, 11, 14, 11, cushion)
    R(d, 1, 13, 14, 13, dark)
    # 다리 + 가로대
    for x in (2, 11):
        R(d, x, 14, x + 2, 19, OL)
        R(d, x + 1, 14, x + 1, 19, dark)
    R(d, 3, 16, 12, 16, OL)
    R(d, 3, 17, 12, 17, dark)
    return im


def chair_back(main, dark, cushion):
    """창가·테라스용 뒷모습 의자 (16×18 = 48×54): 등받이(rows 0~6) + 방석(7~10) + 다리(11~17)"""
    im = new(16, 18); d = ImageDraw.Draw(im)
    R(d, 1, 0, 14, 6, OL)
    R(d, 2, 1, 13, 5, main)
    R(d, 2, 1, 13, 1, cushion)
    R(d, 2, 2, 2, 5, cushion)
    R(d, 11, 1, 12, 5, dark)
    R(d, 7, 1, 7, 5, dark)
    # 방석 앞면
    R(d, 0, 7, 15, 10, OL)
    R(d, 1, 8, 14, 9, main)
    R(d, 1, 8, 14, 8, cushion)
    R(d, 1, 10, 14, 10, dark)
    # 다리
    for x in (2, 11):
        R(d, x, 11, x + 2, 17, OL)
        R(d, x + 1, 11, x + 1, 17, dark)
    R(d, 3, 14, 12, 14, OL)
    R(d, 3, 15, 12, 15, dark)
    return im


for i, (m, dk, cu) in enumerate(GREENS, 1):
    chair_front(m, dk, cu).save(os.path.join(OUT, f'chair_g{i}.png'))
    chair_back(m, dk, cu).save(os.path.join(OUT, f'chair_back_g{i}.png'))
print('tall chairs ok')
