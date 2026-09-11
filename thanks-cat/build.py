#!/usr/bin/env python3
"""8コマのイラストシートから「ありがとう」お辞儀アニメ動画を作るスクリプト。

使い方:  python3 build.py
出力:    out/ に MP4（正方形・縦型）と GIF が作られます。
"""
import os
import shutil
import subprocess

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "src", "sheet.jpg")
OUT = os.path.join(HERE, "out")
WORK = os.path.join(HERE, ".frames")

COLS, ROWS = 4, 2          # コマ割り
INSET = 6                  # コマ間の白い線を落とす余白
BADGE = (8, 4, 92, 84)     # 左上の番号バッジを黒で塗りつぶす範囲
CAPTION = "ありがとう！"    # 8コマ目に入れ直す文字
CAPTION_FONT = "/etc/alternatives/fonts-japanese-gothic.ttf"
CAPTION_AREA = (0, 0, None, 77)   # 元の文字がある帯（黒でつぶして描き直す）
CAPTION_FADE = 7           # 文字がふわっと出るコマ数
FPS = 30
LOOPS = 3                  # 動画を何回くり返すか

# コマ番号 -> 表示する秒数（お辞儀のテンポ）
TIMELINE = [
    (1, 0.40),   # 正面でにっこり
    (2, 0.13),
    (3, 0.13),
    (4, 0.13),
    (5, 0.55),   # 深々とお辞儀してキープ
    (6, 0.13),
    (7, 0.13),
    (8, 1.40),   # ありがとう！
]


def load_panels():
    """シート画像を8コマに切り分けて、番号バッジを消して返す。"""
    sheet = Image.open(SRC).convert("RGB")
    cw, ch = sheet.width // COLS, sheet.height // ROWS
    panels = []
    for r in range(ROWS):
        for c in range(COLS):
            box = (c * cw + INSET, r * ch + INSET,
                   (c + 1) * cw - INSET, (r + 1) * ch - INSET)
            p = sheet.crop(box)
            p.paste((0, 0, 0), BADGE)     # 番号バッジを背景の黒でかくす
            panels.append(p)
    return panels


def draw_caption(panel, opacity=1.0):
    """元のイラストでは黒背景に沈んでしまう「ありがとう！」を白で描き直す。"""
    base = panel.copy()
    x0, y0, x1, y1 = CAPTION_AREA
    base.paste((0, 0, 0), (x0, y0, x1 if x1 else panel.width, y1))
    if opacity <= 0:
        return base
    layer = base.copy()
    draw = ImageDraw.Draw(layer)
    font = ImageFont.truetype(CAPTION_FONT, 52)
    bb = draw.textbbox((0, 0), CAPTION, font=font)
    draw.text(((panel.width - (bb[2] - bb[0])) // 2 - bb[0], 10 - bb[1]),
              CAPTION, font=font, fill=(255, 255, 255))
    return Image.blend(base, layer, opacity)


def fit(panel, size):
    """指定サイズの黒背景の中央にコマを配置する。"""
    w, h = size
    scale = min(w / panel.width, h / panel.height)
    new = (max(1, int(panel.width * scale)), max(1, int(panel.height * scale)))
    resized = panel.resize(new, Image.LANCZOS)
    canvas = Image.new("RGB", size, (0, 0, 0))
    canvas.paste(resized, ((w - new[0]) // 2, (h - new[1]) // 2))
    return canvas


def build_frames(panels):
    """タイムラインを 30fps のコマ画像リストに展開する（最後の文字はふわっと表示）。"""
    last = TIMELINE[-1][0] - 1
    fades = [draw_caption(panels[last], i / CAPTION_FADE) for i in range(CAPTION_FADE)]
    solid = draw_caption(panels[last], 1.0)

    cycle = []
    for idx, seconds in TIMELINE:
        n = max(1, round(seconds * FPS))
        if idx - 1 == last:
            cycle += [fades[min(i, CAPTION_FADE - 1)] if i < CAPTION_FADE else solid
                      for i in range(n)]
        else:
            cycle += [panels[idx - 1]] * n
    return cycle * LOOPS


def render(frames, size, name):
    if os.path.isdir(WORK):
        shutil.rmtree(WORK)
    os.makedirs(WORK)
    cache = {}
    for n, frame in enumerate(frames):
        key = id(frame)
        if key not in cache:
            cache[key] = fit(frame, size)
        cache[key].save(os.path.join(WORK, "f%05d.png" % n))

    path = os.path.join(OUT, name)
    subprocess.run([
        imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
        "-framerate", str(FPS), "-i", os.path.join(WORK, "f%05d.png"),
        "-c:v", "libx264", "-preset", "slow", "-crf", "20",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", path,
    ], check=True)
    shutil.rmtree(WORK)
    return path


def render_gif(panels, size, name):
    path = os.path.join(OUT, name)
    last = TIMELINE[-1][0] - 1
    shots = [draw_caption(panels[i - 1]) if i - 1 == last else panels[i - 1]
             for i, _ in TIMELINE]
    frames = [fit(s, size).convert("P", palette=Image.ADAPTIVE, colors=64) for s in shots]
    durations = [int(sec * 1000) for _, sec in TIMELINE]
    frames[0].save(
        path, save_all=True, append_images=frames[1:],
        duration=durations, loop=0, optimize=True, disposal=2,
    )
    return path


def main():
    os.makedirs(OUT, exist_ok=True)
    panels = load_panels()
    for i, p in enumerate(panels, 1):
        shot = draw_caption(p) if i == TIMELINE[-1][0] else p
        shot.save(os.path.join(OUT, "panel-%02d.png" % i))
    frames = build_frames(panels)
    made = [
        render(frames, (1080, 1080), "thanks-cat-square.mp4"),
        render(frames, (1080, 1920), "thanks-cat-vertical.mp4"),
        render_gif(panels, (540, 540), "thanks-cat.gif"),
    ]
    for path in made:
        print("%s  %.0f KB" % (os.path.basename(path), os.path.getsize(path) / 1024))


if __name__ == "__main__":
    main()
