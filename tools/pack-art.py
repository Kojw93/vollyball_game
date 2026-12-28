# 선수 동작 그림 묶기: python3 tools/pack-art.py
#  - img/players/avatar/*.png 와 kit/*.png 를 큰 그림 두 장(sheet.webp, sheet-kit.webp)으로 모으고, 칸 자리를 js/view/art-sheet.js 에 적어요.
#    게임은 큰 그림만 받아서, 처음 열 때 받는 파일이 300개 넘게 줄어요.
#  - 동작 그림을 새로 넣거나 고치면 꼭 다시 돌려야 해요. 안 돌리면 고친 그림이 게임에 안 나와요 (새로 넣은 그림은 따로 받아서 나와요).
#  - 원래 그림들은 다시 묶을 때 필요해서 지우지 않아요. (Pillow 필요: pip install pillow)
import glob, os
from PIL import Image

FOLDERS = ['avatar']  # 모든 선수가 쓰는 그림 묶음만
WIDTH = 1280          # 큰 그림의 가로 칸 수
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

out = []
for folder in FOLDERS:
    base = os.path.join(ROOT, 'img/players', folder)
    pics = {os.path.basename(f)[:-4]: Image.open(f).convert('RGBA') for f in sorted(glob.glob(base + '/*.png'))}
    kits = {key: Image.open(f'{base}/kit/{key}.png').convert('RGBA') for key in pics}
    for key in pics:
        assert pics[key].size == kits[key].size, f'{key}: 몸 그림과 옷 그림의 크기가 달라요'
    # 키가 큰 그림부터 왼쪽에서 오른쪽으로 채우고, 넘치면 다음 줄로
    cells, x, y, row = {}, 0, 0, 0
    for key in sorted(pics, key=lambda k: (-pics[k].height, k)):
        w, h = pics[key].size
        if x + w > WIDTH:
            x, y, row = 0, y + row, 0
        cells[key] = (x, y, w, h)
        x, row = x + w, max(row, h)
    for name, group in (('sheet', pics), ('sheet-kit', kits)):
        sheet = Image.new('RGBA', (WIDTH, y + row))
        for key, (cx, cy, _, _) in cells.items():
            sheet.paste(group[key], (cx, cy))
        file = f'{base}/{name}.webp'
        sheet.save(file, lossless=True, quality=100, method=6)
        print(os.path.relpath(file, ROOT), sheet.size, f'{os.path.getsize(file) // 1024}KB', f'그림 {len(group)}장')
    rows = ',\n'.join(f'    {key}: [{", ".join(map(str, cells[key]))}]' for key in sorted(cells))
    out.append(f'  {folder}: {{\n{rows},\n  }},\n')

with open(os.path.join(ROOT, 'js/view/art-sheet.js'), 'w', encoding='utf-8') as f:
    f.write('''// =====================================================================
//  묶은 동작 그림의 칸 자리 (tools/pack-art.py 가 자동으로 만든 파일이라 직접 고치지 마세요)
//  - 그림: img/players/<폴더>/sheet.webp (몸), sheet-kit.webp (옷 칸). 자리는 둘이 같아요
//  - 칸 = [x, y, 가로, 세로]. 꺼내 쓰는 곳은 js/view/art.js artPart
// =====================================================================
const ART_SHEETS = {
''' + ''.join(out) + '};\n')
