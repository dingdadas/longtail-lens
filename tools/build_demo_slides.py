# Build 1920x1080 captioned slides for the demo video from the screenshots.
# Usage: python3 tools/build_demo_slides.py
from PIL import Image, ImageDraw, ImageFont
import os, textwrap

W, H, BAND = 1920, 1080, 215
BOLD = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
REG = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
BG = (24, 16, 54)
os.makedirs("demo-assets/slides", exist_ok=True)

def caption_slide(img, text, out, title=None):
    canvas = Image.new("RGB", (W, H), (255, 255, 255))
    d = ImageDraw.Draw(canvas)
    d.rectangle([0, 0, W, BAND], fill=BG)
    f = ImageFont.truetype(BOLD, 42)
    lines = textwrap.wrap(text, width=66)[:3]
    y = 28
    for ln in lines:
        d.text((48, y), ln, font=f, fill=(255, 255, 255))
        y += 54
    area_w, area_h = W - 80, H - BAND - 40
    im = img.convert("RGB")
    im.thumbnail((area_w, area_h))
    canvas.paste(im, ((W - im.width) // 2, BAND + 20 + (area_h - im.height) // 2))
    canvas.save(out)
    print(out, canvas.size)

home = Image.open("demo-assets/01-home-presets.png")
sol = Image.open("demo-assets/02-sol-report-30d.png")
bonk = Image.open("demo-assets/03-bonk-report-onchain.png")

caption_slide(home, "LongTail Lens — Solana token due-diligence reports where every number is traceable to its CoinGecko API source.",
              "demo-assets/slides/slide1.png")
caption_slide(sol.crop((0, 290, 1280, 1060)), "One click on a preset (or search any token): price, market cap, FDV, volume, 24h/7d/30d — source endpoint + fetch time under the section.",
              "demo-assets/slides/slide2.png")
caption_slide(sol.crop((0, 810, 1280, 1500)), "Price chart from CoinGecko market_chart. Derived metrics are computed locally — range change, volatility, ATH drawdown, liquidity — with the formulas printed.",
              "demo-assets/slides/slide3.png")
caption_slide(sol.crop((0, 1500, 1280, 2280)), "Same-category peers from the markets endpoint, then rule-based risk flags: transparent thresholds in plain English — not a black-box score.",
              "demo-assets/slides/slide4.png")
caption_slide(bonk.crop((0, 2030, 1280, 2810)), "Cross-checked on-chain: Solana mint supply, decimals, and whether mint / freeze authority still exists — straight from Solana mainnet RPC.",
              "demo-assets/slides/slide5.png")

# End card
canvas = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(canvas)
f1 = ImageFont.truetype(BOLD, 84)
f2 = ImageFont.truetype(REG, 44)
d.text((120, 300), "LongTail Lens", font=f1, fill=(255, 255, 255))
d.text((120, 430), "Check the source, not the hype.", font=f1, fill=(178, 157, 255))
lines = [
    "Data: CoinGecko API  ·  Chain: Solana",
    "Built for the Superteam Earn Long Tail hackathon",
    "Analytics, Data & Media track",
    "",
    "If CoinGecko rate-limits us, the app says so —",
    "it never invents a number.",
]
y = 580
for ln in lines:
    d.text((120, y), ln, font=f2, fill=(230, 225, 255))
    y += 62
canvas.save("demo-assets/slides/slide6.png")
print("demo-assets/slides/slide6.png", canvas.size)
