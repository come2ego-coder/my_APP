#!/usr/bin/env python3
"""8コマのイラストシートから「ありがとう」お辞儀アニメ動画を作るスクリプト。

使い方:  python3 build.py
出力:    out/ に MP4（正方形・縦型）と GIF が、黒背景・白背景の2種類ずつできます。
"""
import os
import shutil
import subprocess

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "src", "sheet.jpg")
OUT = os.path.join(HERE, "out")
WORK = os.path.join(HERE, ".frames")

COLS, ROWS = 4, 2          # コマ割り
INSET = 6                  # コマ間の白い線を落とす余白
BADGE = (8, 4, 92, 84)     # 左上の番号バッジを塗りつぶす範囲
EDGE = 3                   # コマのフチに残るJPEGのにじみを消す幅
CAPTION = "ありがとう！"    # 8コマ目に入れ直す文字
CAPTION_FONT = "/etc/alternatives/fonts-japanese-gothic.ttf"
CAPTION_BAND = 77          # 元の文字がある帯の高さ（つぶして描き直す）
CAPTION_FADE = 7           # 文字がふわっと出るコマ数
KEY_THRESHOLD = 6          # 背景の黒と判定する明るさ（白背景版で使用）
FPS = 30
LOOPS = 3                  # 動画を何回くり返すか

# テーマごとの色: 背景 / 文字
THEMES = {
    "black": {"bg": (0, 0, 0), "ink": (255, 255, 255), "prefix": ""},
    "white": {"bg": (255, 255, 255), "ink": (43, 34, 29), "prefix": "white-"},
}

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
    """シート画像を8コマに切り分けて、番号バッジを消して返す（黒背景のまま）。"""
    sheet = Image.open(SRC).convert("RGB")
    cw, ch = sheet.width // COLS, sheet.height // ROWS
    panels = []
    for r in range(ROWS):
        for c in range(COLS):
            box = (c * cw + INSET, r * ch + INSET,
                   (c + 1) * cw - INSET, (r + 1) * ch - INSET)
            p = sheet.crop(box)
            p.paste((0, 0, 0), BADGE)     # 番号バッジを背景の黒でかくす
            edge = ImageDraw.Draw(p)      # フチのにじみも背景の黒で消す
            edge.rectangle((0, 0, p.width - 1, p.height - 1), outline=(0, 0, 0), width=EDGE)
            panels.append(p)
    return panels


def whiten(panel):
    """黒い背景だけを白く塗りかえる。

    絵の外側とつながっている黒だけを塗るので、目や口、線画の黒はそのまま残ります。
    """
    w, h = panel.size
    flat = panel.convert("L").point(lambda v: 0 if v < KEY_THRESHOLD else 255)
    pad = Image.new("L", (w + 2, h + 2), 0)      # 外周1pxを足して一度で塗りつぶす
    pad.paste(flat, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    mask = pad.crop((1, 1, w + 1, h + 1)).point(lambda v: 255 if v == 128 else 0)
    mask = mask.filter(ImageFilter.MedianFilter(3))      # JPEGのノイズ粒を消す
    mask = mask.filter(ImageFilter.GaussianBlur(0.4))    # フチをなめらかに
    return Image.composite(Image.new("RGB", panel.size, (255, 255, 255)), panel, mask)


def draw_caption(panel, theme, opacity=1.0):
    """元のイラストでは背景に沈んで見えない「ありがとう！」を描き直す。"""
    base = panel.copy()
    base.paste(theme["bg"], (0, 0, panel.width, CAPTION_BAND))
    if opacity <= 0:
        return base
    layer = base.copy()
    draw = ImageDraw.Draw(layer)
    font = ImageFont.truetype(CAPTION_FONT, 52)
    bb = draw.textbbox((0, 0), CAPTION, font=font)
    draw.text(((panel.width - (bb[2] - bb[0])) // 2 - bb[0], 10 - bb[1]),
              CAPTION, font=font, fill=theme["ink"])
    return Image.blend(base, layer, opacity)


def fit(panel, size, theme):
    """指定サイズの背景の中央にコマを配置する。"""
    w, h = size
    scale = min(w / panel.width, h / panel.height)
    new = (max(1, int(panel.width * scale)), max(1, int(panel.height * scale)))
    canvas = Image.new("RGB", size, theme["bg"])
    canvas.paste(panel.resize(new, Image.LANCZOS), ((w - new[0]) // 2, (h - new[1]) // 2))
    return canvas


def stills(panels, theme):
    """タイムラインに出てくる8コマを、テーマに合わせて仕上げて返す。"""
    last = TIMELINE[-1][0] - 1
    shots = []
    for i, _ in TIMELINE:
        p = panels[i - 1]
        shots.append(draw_caption(p, theme) if i - 1 == last else p)
    return shots


def build_frames(panels, theme):
    """タイムラインを 30fps のコマ画像リストに展開する（最後の文字はふわっと表示）。"""
    last = TIMELINE[-1][0] - 1
    fades = [draw_caption(panels[last], theme, i / CAPTION_FADE) for i in range(CAPTION_FADE)]
    solid = draw_caption(panels[last], theme)

    cycle = []
    for idx, seconds in TIMELINE:
        n = max(1, round(seconds * FPS))
        if idx - 1 == last:
            cycle += [fades[i] if i < CAPTION_FADE else solid for i in range(n)]
        else:
            cycle += [panels[idx - 1]] * n
    return cycle * LOOPS


def render(frames, size, theme, name):
    if os.path.isdir(WORK):
        shutil.rmtree(WORK)
    os.makedirs(WORK)
    cache = {}
    for n, frame in enumerate(frames):
        key = id(frame)
        if key not in cache:
            cache[key] = fit(frame, size, theme)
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


def render_gif(panels, size, theme, name):
    path = os.path.join(OUT, name)
    frames = [fit(s, size, theme).convert("P", palette=Image.ADAPTIVE, colors=64)
              for s in stills(panels, theme)]
    durations = [int(sec * 1000) for _, sec in TIMELINE]
    frames[0].save(path, save_all=True, append_images=frames[1:],
                   duration=durations, loop=0, optimize=True, disposal=2)
    return path


def main():
    os.makedirs(OUT, exist_ok=True)
    black_panels = load_panels()

    made = []
    for name, theme in THEMES.items():
        panels = black_panels if name == "black" else [whiten(p) for p in black_panels]
        pre = theme["prefix"]
        for i, shot in enumerate(stills(panels, theme), 1):
            shot.save(os.path.join(OUT, "panel-%s%02d.png" % (pre, i)))
        frames = build_frames(panels, theme)
        made += [
            render(frames, (1080, 1080), theme, "thanks-cat-%ssquare.mp4" % pre),
            render(frames, (1080, 1920), theme, "thanks-cat-%svertical.mp4" % pre),
            render_gif(panels, (540, 540), theme, "thanks-cat-%sloop.gif" % pre),
        ]
    for path in made:
        print("%s  %.0f KB" % (os.path.basename(path), os.path.getsize(path) / 1024))


if __name__ == "__main__":
    main()
