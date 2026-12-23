# 공용 PC(3D · map 앱 런처) 도트 스프라이트: python tools/make_pc_sprite.py -> images/pc_*.png
# 스타일: 다른 가구 도트와 같은 진한 갈색 1px 외곽선(#5b3b36), 안티에일리어싱 없는 투명 PNG.
from PIL import Image, ImageDraw
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'images')
os.makedirs(OUT, exist_ok=True)

OL = '#5b3b36'
WOOD_HI = '#efc08a'
WOOD = '#d9a066'
WOOD_MID = '#c98f5a'
WOOD_DK = '#b57e47'
WOOD_SH = '#8a5a33'
CREAM = '#fff6e4'
CREAM2 = '#e9dfc9'
CREAM_SH = '#c9b99b'
TEAL = '#4f9d8a'
TEAL_HI = '#8fd1be'
TEAL_DK = '#3a7a6b'
SCREEN = '#143b45'
SCREEN_HI = '#2c6b66'
CYAN_HI = '#c9f5ef'
CYAN = '#7fe0e0'
CYAN_MID = '#5fb8c4'
CYAN_DK = '#2f7a72'
PINK = '#e58aa0'
RED = '#d9657a'
RED_DK = '#b8392f'
GREEN = '#7fd77f'
GOLD = '#e8c07a'


def new(w, h):
    return Image.new('RGBA', (w, h), (0, 0, 0, 0))


def R(d, x0, y0, x1, y1, c):
    d.rectangle([x0, y0, x1, y1], fill=c)


def px(d, pts, c):
    for x, y in pts:
        d.point((x, y), fill=c)


def save(im, name):
    im.save(os.path.join(OUT, name))


# ---------------------------------------------------------------- 공용 PC 데스크 (28x24)
def pc_station():
    im = new(28, 24)
    d = ImageDraw.Draw(im)

    # 책상 상판 + 앞판 (3/4 시점, 기존 desk_1 과 같은 방식)
    R(d, 0, 11, 27, 18, OL)
    R(d, 1, 12, 26, 12, WOOD_HI)
    R(d, 1, 13, 26, 14, WOOD)
    R(d, 1, 15, 26, 15, WOOD_MID)
    R(d, 1, 16, 26, 16, WOOD_DK)
    R(d, 1, 17, 26, 17, '#8a5a33')
    # 서랍 손잡이
    R(d, 20, 16, 23, 16, WOOD_HI)
    # 책상 다리
    for x0 in (1, 24):
        R(d, x0, 18, x0 + 2, 22, OL)
        R(d, x0 + 1, 18, x0 + 1, 21, WOOD_MID)

    # 모니터 (중앙) — 15x11
    R(d, 6, 0, 20, 10, OL)
    R(d, 7, 1, 19, 9, CREAM2)
    R(d, 7, 9, 19, 9, CREAM_SH)
    R(d, 8, 2, 18, 7, SCREEN)
    # 화면 위 작은 하이라이트
    R(d, 8, 2, 18, 2, SCREEN_HI)
    px(d, [(18, 8)], GREEN)  # 전원 LED
    # 화면 속 두 앱 아이콘: 왼쪽 = 3D 종이접기 조각, 오른쪽 = map 핀
    px(d, [(11, 3), (12, 3)], CYAN_HI)
    px(d, [(10, 4), (11, 4), (12, 4), (13, 4)], CYAN)
    px(d, [(11, 4), (12, 4)], CYAN_HI)
    px(d, [(9, 5), (10, 5)], CYAN_MID)
    px(d, [(11, 5)], GOLD)
    px(d, [(12, 5), (13, 5)], CYAN_DK)
    px(d, [(10, 6), (11, 6)], '#3f8f86')
    px(d, [(12, 6), (13, 6)], CYAN_DK)
    px(d, [(11, 7), (12, 7)], CYAN_DK)
    px(d, [(16, 3), (17, 3)], PINK)
    px(d, [(15, 4), (16, 4), (17, 4), (18, 4)], PINK)
    px(d, [(16, 4)], CREAM)
    px(d, [(15, 5), (16, 5), (17, 5), (18, 5)], RED)
    px(d, [(16, 5)], CREAM)
    px(d, [(16, 6), (17, 6)], RED_DK)
    px(d, [(16, 7)], RED_DK)
    # 모니터 받침
    R(d, 12, 11, 14, 12, CREAM_SH)
    R(d, 10, 13, 16, 14, OL)
    R(d, 11, 13, 15, 13, CREAM_SH)

    # 본체(타워) — 오른쪽, 5x14
    R(d, 22, 1, 26, 14, OL)
    R(d, 23, 2, 25, 13, '#ddd3bd')
    R(d, 25, 2, 25, 13, '#c4b89e')
    R(d, 23, 4, 24, 4, '#8a7f6a')      # 상단 드라이브
    R(d, 23, 6, 24, 6, '#8a7f6a')      # 하단 드라이브
    px(d, [(24, 8)], GREEN)             # 전원 LED
    px(d, [(24, 10), (24, 11)], '#8a7f6a')

    # 키보드 · 마우스 (책상 앞쪽)
    R(d, 8, 13, 18, 15, OL)
    R(d, 9, 14, 17, 14, CREAM)
    for x in (10, 12, 14, 16):
        px(d, [(x, 14)], CREAM_SH)
    R(d, 19, 14, 21, 15, OL)
    R(d, 20, 14, 20, 14, CREAM)

    # 머그컵 (왼쪽)
    R(d, 2, 12, 4, 14, OL)
    R(d, 3, 13, 4, 13, CREAM)
    px(d, [(3, 12)], '#6b3f2a')
    px(d, [(5, 13)], OL)

    # 의자 (앞쪽에 살짝 걸터놓은 등받이 의자)
    R(d, 9, 17, 18, 22, OL)
    R(d, 10, 18, 17, 21, TEAL)
    R(d, 10, 18, 17, 18, TEAL_HI)
    R(d, 17, 19, 17, 21, TEAL_DK)
    for x in (10, 16):
        R(d, x, 23, x + 1, 23, OL)

    save(im, 'pc_station.png')


# ---------------------------------------------------------------- 앱 아이콘: 3D (32x32)
def pc_icon_3d():
    im = new(32, 32)
    d = ImageDraw.Draw(im)
    # 라운드 사각 배경
    R(d, 1, 1, 30, 30, OL)
    R(d, 2, 2, 29, 29, '#16323b')
    R(d, 2, 2, 29, 4, '#1f4654')
    for p in [(1, 1), (30, 1), (1, 30), (30, 30)]:
        d.point(p, fill=(0, 0, 0, 0))
    # 안쪽 테두리
    R(d, 4, 4, 27, 4, '#2f6b78')
    R(d, 4, 27, 27, 27, '#0d232a')
    # 종이접기 입체 도형 (등각 투영)
    d.polygon([(16, 5), (26, 10), (16, 15), (6, 10)], fill=CREAM)        # 윗면
    d.polygon([(6, 10), (16, 15), (16, 26), (6, 21)], fill=CYAN)         # 왼면
    d.polygon([(16, 15), (26, 10), (26, 21), (16, 26)], fill=CYAN_MID)   # 오른면
    # 접힌 선 · 강조
    d.line([(16, 5), (16, 15)], fill=CREAM_SH)
    d.line([(16, 15), (16, 26)], fill=CYAN_DK)
    d.line([(6, 10), (16, 15)], fill=CREAM_SH)
    d.line([(26, 10), (16, 15)], fill=CYAN_DK)
    px(d, [(10, 13), (11, 13), (12, 14)], CYAN_HI)
    px(d, [(20, 13), (19, 14)], '#8fd1be')
    px(d, [(16, 5), (16, 6)], GOLD)
    # 반짝이
    px(d, [(23, 5), (25, 5), (24, 4), (24, 6)], '#ffe9b8')
    px(d, [(6, 6)], '#ffe9b8')
    save(im, 'pc_icon_3d.png')


# ---------------------------------------------------------------- 앱 아이콘: map (32x32)
def pc_icon_map():
    im = new(32, 32)
    d = ImageDraw.Draw(im)
    R(d, 1, 1, 30, 30, OL)
    R(d, 2, 2, 29, 29, '#24422f')
    R(d, 2, 2, 29, 4, '#32553f')
    for p in [(1, 1), (30, 1), (1, 30), (30, 30)]:
        d.point(p, fill=(0, 0, 0, 0))
    R(d, 4, 4, 27, 4, '#3f6b51')
    R(d, 4, 27, 27, 27, '#162b1e')
    # 삼단으로 접힌 종이 지도 (세로 패널)
    R(d, 5, 10, 11, 23, CREAM)
    R(d, 12, 8, 18, 21, '#f0e3c8')
    R(d, 19, 10, 25, 23, CREAM)
    R(d, 12, 8, 12, 21, CREAM_SH)
    R(d, 19, 10, 19, 23, CREAM_SH)
    R(d, 5, 23, 11, 23, '#d8c9ab')
    R(d, 19, 23, 25, 23, '#d8c9ab')
    # 지도 위 초록 공원 · 파란 개울 · 점선 길
    px(d, [(7, 12), (8, 12), (7, 13), (8, 13), (21, 13), (22, 13), (22, 14)], '#8fd1be')
    px(d, [(20, 19), (21, 19), (21, 20), (22, 20), (22, 21)], '#5fb8c4')
    px(d, [(7, 19), (8, 19), (9, 18), (10, 18), (7, 21), (8, 21)], '#c98f5a')
    # 빨간 위치 핀 (지도 위에 꽂힌 마커: 둥근 머리 + 뾰족한 꼬리)
    px(d, [(15, 8), (16, 8), (17, 8)], PINK)
    px(d, [(14, 9), (15, 9), (16, 9), (17, 9), (18, 9)], RED)
    px(d, [(14, 10), (15, 10), (16, 10), (17, 10), (18, 10)], RED)
    px(d, [(16, 10)], CREAM)
    px(d, [(15, 11), (16, 11), (17, 11)], RED)
    px(d, [(17, 11)], RED_DK)
    px(d, [(15, 12), (16, 12), (17, 12)], RED_DK)
    px(d, [(16, 13)], RED_DK)
    px(d, [(16, 14)], RED_DK)
    px(d, [(15, 15), (17, 15)], '#6b5b3f')
    save(im, 'pc_icon_map.png')


if __name__ == '__main__':
    pc_station()
    pc_icon_3d()
    pc_icon_map()
    print('pc sprites written to', os.path.abspath(OUT))
