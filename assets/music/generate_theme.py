#!/usr/bin/env python3
"""توليد موسيقى خلفية أصلية لتطبيق «تحدي العربية» — كل النوتات مُصنَّعة برمجيًا هنا.
لا تحتوي على أي مادة محمية بحقوق نشر. الناتج: theme.wav (ثم يُحوَّل إلى theme.mp3).
"""
import numpy as np, wave, struct

SR = 44100
BPM = 84.0
BEAT = 60.0 / BPM
BARS = 4
TOTAL = BEAT * 4 * BARS          # 16 beats ~ 11.43s
N = int(SR * TOTAL)
rng = np.random.default_rng(7)

def t(n):
    return np.arange(n) / SR

def env(n, attack=0.006, decay=0.9):
    a = max(1, int(attack * SR))
    e = np.ones(n)
    e[:a] = np.linspace(0, 1, a)
    e[a:] = np.exp(-np.linspace(0, 5.0, n - a) / max(decay, 1e-6))
    return e

def pluck(freq, dur, gain=0.18, bright=0.5):
    n = int(dur * SR)
    tt = t(n)
    out = np.zeros(n)
    for k, amp in enumerate([1.0, bright, bright * 0.5, bright * 0.25], start=1):
        out += amp * np.sin(2 * np.pi * freq * k * tt + 0.1 * k)
    out *= env(n, 0.004, 0.5)
    return gain * out

def drum_dum(dur=0.42, gain=0.5):
    n = int(dur * SR); tt = t(n)
    f = 78 * np.exp(-tt * 9) + 48
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 7)
    thump = rng.normal(0, 1, n) * np.exp(-tt * 60) * 0.25
    return gain * (body + thump)

def drum_tak(dur=0.16, gain=0.22):
    n = int(dur * SR); tt = t(n)
    noise = rng.normal(0, 1, n)
    # simple high-pass by differencing
    hp = np.diff(np.concatenate([[0], noise]))
    return gain * hp * np.exp(-tt * 28)

def daff(dur=0.22, gain=0.12):
    n = int(dur * SR); tt = t(n)
    noise = rng.normal(0, 1, n)
    ring = np.sin(2 * np.pi * 520 * tt) * 0.4 + np.sin(2 * np.pi * 880 * tt) * 0.2
    return gain * (noise * 0.6 + ring) * np.exp(-tt * 18)

def drone(freq, dur, gain=0.10, lfo=0.08):
    # snap to a whole number of cycles so the loop is seamless
    freq = round(freq * dur) / dur
    n = int(dur * SR); tt = t(n)
    vib = 1 + 0.10 * np.sin(2 * np.pi * lfo * tt)
    tone = np.sin(2 * np.pi * freq * tt) + 0.35 * np.sin(2 * np.pi * freq * 2 * tt) + 0.12 * np.sin(2 * np.pi * freq * 3 * tt)
    return gain * tone * vib

mix = np.zeros(N)

def add(sig, at):
    i = int(at * SR)
    j = min(N, i + len(sig))
    if i < N:
        mix[i:j] += sig[:j - i]

# --- طبقة الدرون (أجواء صحراوية) ---
mix += drone(73.42, TOTAL, 0.115)      # D2
mix += drone(110.00, TOTAL, 0.055)     # A2
mix += drone(146.83, TOTAL, 0.030)     # D3

# --- ناي/لحن خفيف على مقام الحجاز (D hijaz) ---
HIJAZ = [293.66, 311.13, 369.99, 392.00, 440.00, 466.16, 523.25]  # D Eb F# G A Bb C
melody = [(0.0, 0), (1.5, 2), (2.0, 1), (3.0, 0), (4.0, 3), (5.5, 4), (6.0, 3), (7.0, 2),
          (8.0, 0), (9.5, 2), (10.0, 4), (11.0, 5), (12.0, 4), (13.5, 3), (14.0, 2), (15.0, 1)]
for beat, idx in melody:
    add(pluck(HIJAZ[idx], 1.5, gain=0.16, bright=0.45), beat * BEAT)

# --- إيقاع الدف (dum / tak / daff) ---
for bar in range(BARS):
    base = bar * 4 * BEAT
    add(drum_dum(gain=0.24), base + 0 * BEAT)
    add(drum_dum(gain=0.19), base + 2 * BEAT)
    add(drum_tak(gain=0.10), base + 1 * BEAT)
    add(drum_tak(gain=0.10), base + 3 * BEAT)
    add(daff(gain=0.055), base + 1.5 * BEAT)
    add(daff(gain=0.05), base + 3.5 * BEAT)
    if bar % 2 == 1:
        add(drum_tak(gain=0.06), base + 2.75 * BEAT)

# --- صدى خفيف (تأخير قصير) لإحساس القاعة ---
delay = int(0.13 * SR)
tail = np.zeros(N)
tail[delay:] = mix[:-delay] * 0.22
mix = mix + tail

# --- تطبيع ناعم ---
mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.72
# ستيريو بعرض بسيط
left = mix
right = np.concatenate([np.zeros(int(0.008 * SR)), mix[:-int(0.008 * SR)]]) * 0.98
stereo = np.stack([left, right], axis=1)
pcm = (np.clip(stereo, -1, 1) * 32767).astype(np.int16)

with wave.open("theme.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("wrote theme.wav", TOTAL, "s")
