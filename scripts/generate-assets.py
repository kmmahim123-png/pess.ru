import os
import math
import wave
import struct
from PIL import Image

UPLOADED_LOGO = r"C:/Users/kmmah/.gemini/antigravity/brain/562e5da6-b3cd-41ff-a327-af48bc8b53de/.user_uploaded/media_1798042341539_39f8168f.jpg"
BASE_DIR = r"c:/Users/kmmah/OneDrive/Documents/pess"

os.makedirs(os.path.join(BASE_DIR, "public", "icons"), exist_ok=True)
os.makedirs(os.path.join(BASE_DIR, "public", "sounds"), exist_ok=True)
os.makedirs(os.path.join(BASE_DIR, "public", "uploads", "materials"), exist_ok=True)
os.makedirs(os.path.join(BASE_DIR, "src", "app"), exist_ok=True)

# Keep gitkeep in uploads
with open(os.path.join(BASE_DIR, "public", "uploads", "materials", ".gitkeep"), "w") as f:
    f.write("")

# 1. Process the official University of Rajshahi PESS Logo
img = Image.open(UPLOADED_LOGO).convert("RGBA")
w, h = img.size

# Find bounding box of non-white pixels (threshold < 242) to crop excess outer whitespace cleanly
pixels = img.load()
min_x, min_y, max_x, max_y = w, h, 0, 0
for y in range(h):
    for x in range(w):
        r, g, b, a = pixels[x, y]
        if r < 240 or g < 240 or b < 240:
            if x < min_x: min_x = x
            if y < min_y: min_y = y
            if x > max_x: max_x = x
            if y > max_y: max_y = y

pad = 16
min_x = max(0, min_x - pad)
min_y = max(0, min_y - pad)
max_x = min(w, max_x + pad)
max_y = min(h, max_y + pad)

cropped = img.crop((min_x, min_y, max_x, max_y))
cw, ch = cropped.size
side = max(cw, ch)

# Create square crisp white-card logo (ideal for PDF headers and standard icons)
square_white = Image.new("RGBA", (side, side), (255, 255, 255, 255))
square_white.paste(cropped, ((side - cw) // 2, (side - ch) // 2))

# Also create flood-filled outer-transparent crest for UI headers (preserving inner white shield)
transparent_crest = square_white.copy()
tp = transparent_crest.load()
visited = set()
stack = [(0, 0), (side - 1, 0), (0, side - 1), (side - 1, side - 1)]
while stack:
    cx, cy = stack.pop()
    if (cx, cy) in visited:
        continue
    if cx < 0 or cy < 0 or cx >= side or cy >= side:
        continue
    visited.add((cx, cy))
    r, g, b, a = tp[cx, cy]
    if r > 235 and g > 235 and b > 235:
        tp[cx, cy] = (255, 255, 255, 0)
        stack.extend([(cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)])

# Save public/logo.png (transparent outer background, white inner shield!)
logo_512 = transparent_crest.resize((512, 512), Image.Resampling.LANCZOS)
logo_512.save(os.path.join(BASE_DIR, "public", "logo.png"), "PNG")

# Save public/logo-white.png (solid white background for jsPDF)
logo_pdf = square_white.convert("RGB").resize((400, 400), Image.Resampling.LANCZOS)
logo_pdf.save(os.path.join(BASE_DIR, "public", "logo-pdf.png"), "PNG")

# Standard PWA icons (with subtle rounded card feel or crisp white background)
def make_standard_icon(size):
    canvas = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    inner = int(size * 0.88)
    crest = transparent_crest.resize((inner, inner), Image.Resampling.LANCZOS)
    offset = (size - inner) // 2
    canvas.paste(crest, (offset, offset), crest)
    return canvas

make_standard_icon(192).save(os.path.join(BASE_DIR, "public", "icons", "icon-192x192.png"), "PNG")
make_standard_icon(512).save(os.path.join(BASE_DIR, "public", "icons", "icon-512x512.png"), "PNG")
make_standard_icon(180).save(os.path.join(BASE_DIR, "public", "apple-touch-icon.png"), "PNG")
logo_512.resize((64, 64), Image.Resampling.LANCZOS).save(os.path.join(BASE_DIR, "src", "app", "icon.png"), "PNG")

# Maskable 512x512 icon (20% safe zone margin on all sides so Android adaptive launcher never clips text)
maskable = Image.new("RGBA", (512, 512), (255, 255, 255, 255))
inner_mask = int(512 * 0.72)
crest_mask = transparent_crest.resize((inner_mask, inner_mask), Image.Resampling.LANCZOS)
off_m = (512 - inner_mask) // 2
maskable.paste(crest_mask, (off_m, off_m), crest_mask)
maskable.save(os.path.join(BASE_DIR, "public", "icons", "maskable-icon-512x512.png"), "PNG")

# 2. Generate crisp Academic Notification Chime Audio (/public/sounds/notify.mp3 & notify.wav)
# Three-note ascending harmonic chime (C5 -> E5 -> G5 -> C6)
sample_rate = 44100
duration = 0.75
notes = [
    (0.00, 0.22, 587.33),  # D5
    (0.16, 0.40, 880.00),  # A5
    (0.32, 0.75, 1174.66), # D6
]
num_samples = int(sample_rate * duration)
samples = []
for i in range(num_samples):
    t = i / sample_rate
    val = 0.0
    for start, end, freq in notes:
        if start <= t <= end:
            local_t = t - start
            note_len = end - start
            # Smooth attack & exponential decay bell envelope
            attack = min(1.0, local_t / 0.012)
            decay = math.exp(-4.5 * local_t / note_len)
            env = attack * decay
            val += env * (
                0.65 * math.sin(2 * math.pi * freq * local_t)
                + 0.25 * math.sin(2 * math.pi * freq * 2 * local_t)
                + 0.10 * math.sin(2 * math.pi * freq * 3 * local_t)
            )
    val = max(-0.95, min(0.95, val * 0.55))
    samples.append(int(val * 32767))

for fname in ["notify.wav", "notify.mp3"]:
    wav_path = os.path.join(BASE_DIR, "public", "sounds", fname)
    with wave.open(wav_path, "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(struct.pack("<" + "h" * len(samples), *samples))

print("Assets generated successfully!")
