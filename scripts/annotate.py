#!/usr/bin/env python3
"""紅筆標註範例：辰宇落雁體手寫字寫在學生原照片上。

規則：對的只打勾；錯的寫出哪裡錯；沒寫的空白題不用改。
字型需先 dehint（見 docs/部署步驟.md D 節）。
"""
from PIL import Image, ImageDraw, ImageFont

FONT_PATH = "fonts/ChenYuluoyan-dehinted.ttf"  # 改成你的字型路徑
RED = (215, 25, 25)


def annotate(photo_path: str, out_path: str, marks: list[dict]) -> None:
    """marks: [{x, y, text, size}]，x/y 為 0~1 相對座標（左上角起）。"""
    img = Image.open(photo_path).convert("RGB")
    w, h = img.size
    draw = ImageDraw.Draw(img)
    for m in marks:
        size = m.get("size", max(48, w // 24))
        font = ImageFont.truetype(FONT_PATH, size)
        draw.text((w * m["x"], h * m["y"]), m["text"], font=font,
                  fill=RED, stroke_width=1, stroke_fill=RED)
    img.save(out_path, quality=88)


def check(draw: ImageDraw.ImageDraw, cx: float, cy: float, r: float, w: int, h: int) -> None:
    """在相對座標 (cx, cy) 畫一個紅筆勾，r 為相對大小。"""
    pts = [(w * (cx - r), h * cy), (w * (cx - r * 0.3), h * (cy + r)),
           (w * (cx + r), h * (cy - r * 1.2))]
    draw.line(pts, fill=RED, width=max(4, w // 300))


if __name__ == "__main__":
    annotate("student.jpg", "graded.jpg", [
        {"x": 0.05, "y": 0.30, "text": "✓"},                      # 對：只打勾
        {"x": 0.05, "y": 0.54, "text": "括號外係數要乘每一項：54-3x"},  # 錯：寫哪裡錯
        # 空白題：不放任何標記
    ])
