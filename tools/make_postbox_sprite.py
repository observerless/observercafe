# 미래 우체국 도트 우체통 스프라이트: python tools/make_postbox_sprite.py -> images/postbox.png
# 스타일: 다른 가구 도트와 같은 진한 갈색 1px 외곽선(#5b3b36), 안티에일리어싱 없는 투명 PNG, 14x22 (화면 3배=42x66).
from PIL import Image, ImageDraw
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'images')
os.makedirs(OUT, exist_ok=True)

OL = '#5b3b36'      # 진한 갈색 외곽선
HI = '#e5645a'      # 빨간 우체통 하이라이트
RED = '#c8402f'     # 본체 빨강
DK = '#a02e24'      # 그늘 빨강
DEEP = '#7d221b'    # 더 깊은 그늘
GOLD = '#e8c07a'    # 황동 장식
GOLD_DK = '#b98c56' # 황동 그늘
SLOT = '#3a2418'    # 편지 넣는 구멍
CREAM = '#fff6e4'   # 라벨 종이
CREAM_SH = '#e6d6b8'
BASE_HI = '#8a6a55' # 받침 하이라이트
BASE = '#6b4a3a'    # 받침

PALETTE = {
    '.': None, 'O': OL, 'H': HI, 'R': RED, 'D': DK, 'K': DEEP,
    'G': GOLD, 'g': GOLD_DK, 'S': SLOT, 'C': CREAM, 'c': CREAM_SH,
    'B': BASE_HI, 'b': BASE
}

# 14 x 22 픽셀아트 — 영국식 원기둥 빨간 우체통 (돔 지붕 · 황동 편지구 · 라벨 · 돌 받침)
ART = [
    ".....OOOO.....",   # 0  돔 꼭지
    "...OOHHHHOO...",   # 1
    "..OHHHHHHHHO..",   # 2
    ".OHHHRRRRRDDO.",   # 3
    "OHHHRRRRRRRDDO",   # 4  지붕 끝 ↓ 본체
    "OHHRRRRRRRRDKO",   # 5
    "OHHRRRRRRRRDKO",   # 6
    "OHHgGGGGGGgDKO",   # 7  황동 편지구 테두리(위)
    "OHHgSSSSSSgDKO",   # 8  편지 넣는 구멍
    "OHHgSSSSSSgDKO",   # 9
    "OHHgGGGGGGgDKO",   # 10 편지구 테두리(아래)
    "OHHRRRRRRRRDKO",   # 11
    "OHHRCKCKCKDDKO",   # 12 라벨 (POST 글자 느낌)
    "OHHRccccccDDKO",   # 13
    "OHHRRRRRRRRDKO",   # 14
    "OHHRRRRRRRRDKO",   # 15
    "OHHRRRRRRRRDKO",   # 16
    "OHHRRRRRRRRDKO",   # 17
    "OHHRRRRRRRRDKO",   # 18
    "OBBBBBBBBBBBBO",   # 19 받침 상판
    "ObbbbbbbbbbbbO",   # 20
    "OOOOOOOOOOOOOO",   # 21 바닥 외곽선
]


def make():
    h = len(ART)
    w = len(ART[0])
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for y, row in enumerate(ART):
        assert len(row) == w, (y, len(row), row)
        for x, ch in enumerate(row):
            c = PALETTE[ch]
            if c:
                d.point((x, y), fill=c)
    im.save(os.path.join(OUT, 'postbox.png'))
    return im


if __name__ == '__main__':
    im = make()
    print('postbox sprite written:', os.path.abspath(os.path.join(OUT, 'postbox.png')), im.size)
