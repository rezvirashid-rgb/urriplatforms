"""Renders every sound of the site into src/sound/*.mp3.   python3 sound/render.py [name ...]
Needs numpy, scipy and ffmpeg. Nothing is sampled: struck things are sums of ringing modes, air and water are shaped
noise, crowds are many small synthetic voices in a room. Loops are built on a circle, so their ends always meet:
the file is the loop plus a margin, and the player loops exactly LOOP seconds inside it (see src/ui/sound.ts)."""
import os, subprocess, sys, zlib
import numpy as np
from multiprocessing import Pool

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'sound')
BED, HUM, PRE, POST = 24.0, 4.0, 0.15, 0.35
R = np.random.default_rng(1)
n_ = lambda s: int(round(s * SR))
T = lambda s: np.arange(n_(s)) / SR

# ---------- building blocks ----------
def noise(s): return R.standard_normal(n_(s))
def shape(x, gain):
    """Filters on a circle: `gain` gives the level for each frequency."""
    f = np.fft.rfftfreq(x.shape[-1], 1 / SR); return np.fft.irfft(np.fft.rfft(x) * gain(np.maximum(f, 1)), x.shape[-1])
def band(x, lo, hi, o=2): return shape(x, lambda f: 1 / np.sqrt((1 + (lo / f) ** (2 * o)) * (1 + (f / hi) ** (2 * o))))
def tilt(x, db, at=1000): return shape(x, lambda f: (f / at) ** (db / 6.02))
def swell(s, slow, lo=0.0, hi=1.0):
    """A slow random curve between lo and hi that starts where it ends."""
    x = shape(noise(s), lambda f: (f <= slow) * 1.0); x = (x - x.min()) / (np.ptp(x) + 1e-9); return lo + (hi - lo) * x
def env(s, a, d): t = T(s); return np.minimum(t / max(a, 1e-4), 1) * np.exp(-np.maximum(t - a, 0) / d)
def fade(x, a=0.003, b=0.02):
    x = x.copy(); i, j = n_(a), n_(b); w = np.linspace(0, 1, i) if i else 1
    if i: x[..., :i] *= w
    if j: x[..., -j:] *= np.linspace(1, 0, j)
    return x
def modes(s, fs, ds, gs=None, wob=0.0):
    """Struck metal, glass or wood: each mode rings at its own pitch and dies at its own speed."""
    t = T(s); y = np.zeros(len(t)); gs = gs if gs is not None else [1 / (i + 1) for i in range(len(fs))]
    for f, d, g in zip(fs, ds, gs):
        if f < SR / 2.2: y += g * np.sin(2 * np.pi * f * t + R.uniform(0, 6.3)) * np.exp(-t / d) * (1 + wob * np.sin(2 * np.pi * R.uniform(3, 7) * t))
    return fade(y, 0.0008, s * 0.35)
def sweep(s, f0, f1, curve=1.0): t = np.linspace(0, 1, n_(s)); f = f0 * (f1 / f0) ** (t ** curve); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def saw(f, s, k=40, bright=1.0):
    t = T(s); y = np.zeros(len(t))
    for h in range(1, k):
        if f * h > 9000: break
        y += np.sin(2 * np.pi * f * h * t + R.uniform(0, 6.3)) / h ** bright
    return y
def pad_to(x, s): m = n_(s); return x[:m] if len(x) >= m else np.pad(x, (0, m - len(x)))
def mix(s, *parts):
    y = np.zeros(n_(s))
    for at, g, x in parts:
        i = n_(at); m = min(len(x), len(y) - i)
        if m > 0: y[i:i + m] += g * x[:m]
    return y
def unit(x): return x / (np.sqrt((x ** 2).mean()) + 1e-9)
class Stage:
    """A stereo circle that things are placed on."""
    def __init__(self, s=BED): self.s = s; self.y = np.zeros((2, n_(s)))
    def wide(self, x, g=1.0, x2=None): self.y[0] += g * x; self.y[1] += g * (x2 if x2 is not None else np.roll(x, n_(0.0117))); return self
    def put(self, x, at, g=1.0, pan=0.0):
        a = (pan + 1) * np.pi / 4; late = n_(abs(pan) * 0.0006); i = (np.arange(len(x)) + n_(at)) % self.y.shape[1]
        np.add.at(self.y[0], (i + (late if pan > 0 else 0)) % self.y.shape[1], g * np.cos(a) * x); np.add.at(self.y[1], (i + (late if pan < 0 else 0)) % self.y.shape[1], g * np.sin(a) * x); return self
    def room(self, rt, wet, dark=3500, pre=0.012):
        self.y = self.y * (1 - wet * 0.5) + np.stack([ring(self.y[c], rt, dark, pre) for c in (0, 1)]) * wet; return self
def ring(x, rt, dark, pre):
    n = x.shape[-1]; m = min(n, n_(rt * 1.3)); h = np.zeros(n); t = np.arange(m) / SR
    lo, hi = R.standard_normal(m), R.standard_normal(m)
    tail = band(lo, 60, dark * 0.35) * np.exp(-6.9 * t / rt) * 1.6 + band(hi, dark * 0.35, dark) * np.exp(-6.9 * t / (rt * 0.55))
    tail[:n_(0.02)] *= np.linspace(0, 1, n_(0.02)) ** 2
    for k in range(7): tail[n_(R.uniform(0.004, 0.05))] += R.choice([-1, 1]) * R.uniform(2, 5)
    k = n_(pre); h[k:k + m] = tail[:max(0, min(m, n - k))]; h /= np.sqrt((h ** 2).sum()) + 1e-9
    return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(h), n)
def wet(x, rt, amount, dark=5000, tail=None):
    x = pad_to(x, len(x) / SR + (tail if tail is not None else rt)); return x * (1 - amount * 0.4) + ring(np.pad(x, (0, n_(rt))), rt, dark, 0.01)[:len(x)] * amount

# ---------- things that make a sound ----------
VOWELS = [(730, 1090, 2440), (530, 1840, 2480), (270, 2290, 3010), (570, 840, 2410), (300, 870, 2240), (660, 1720, 2410), (440, 1020, 2240)]
def talker(s, f0, busy=0.62):
    """One person talking, seen from across a room."""
    y = np.zeros(n_(s)); at = R.uniform(0, 1.5)
    while at < s - 0.6:
        base = f0 * R.uniform(0.92, 1.1)
        for k in range(R.integers(3, 13)):
            d = R.uniform(0.09, 0.24); t = T(d); f = base * (1.12 - 0.22 * k / 12) * (1 + 0.05 * np.sin(np.pi * t / d * R.uniform(0.5, 1.5)))
            ph = np.cumsum(f) / SR % 1; g = np.where(ph < 0.6, np.sin(np.pi * ph / 0.6) ** 2, 0); g = np.diff(g, prepend=0) * 12 + R.standard_normal(len(t)) * 0.04
            v = VOWELS[R.integers(len(VOWELS))]; q = shape(g, lambda x: sum(a / np.sqrt(1 + ((x - c) / w) ** 2) for c, w, a in zip(v, (70, 95, 140), (1, 0.55, 0.28))))
            q *= np.sin(np.pi * t / d) ** 0.7 * R.uniform(0.5, 1)
            if R.random() < 0.45: c = band(noise(0.05), 1800, 6500) * env(0.05, 0.01, 0.015) * 0.08; q[:len(c)] += c[:len(q)]
            i = n_(at)
            if i + len(q) < len(y): y[i:i + len(q)] += q
            at += d * R.uniform(0.85, 1.25)
        at += R.uniform(0.25, 1.4) / busy
    return y / (np.abs(y).max() + 1e-9)
def crowd(st, people, g, far=2600):
    for _ in range(people): st.put(band(talker(st.s, R.choice([R.uniform(95, 135), R.uniform(170, 225)])), 160, far, 1), 0, g * R.uniform(0.35, 1), R.uniform(-0.95, 0.95))
def step(hard=1.0):
    heel = modes(0.12, [92, 171, 640, 1510], [0.02, 0.016, 0.008, 0.005], [1, 0.6, 0.22 * hard, 0.16 * hard]) + band(noise(0.12), 1400, 5200) * env(0.12, 0.001, 0.006) * 0.12 * hard
    toe = band(noise(0.1), 300, 3000) * env(0.1, 0.012, 0.02) * 0.1; return mix(0.32, (0, 1, heel), (R.uniform(0.07, 0.1), 0.7, toe))
def walk(st, at, count, g, hard=1.0, gap=0.54):
    p0, p1 = R.uniform(-0.9, 0.9), R.uniform(-0.9, 0.9)
    for k in range(count): u = k / count; st.put(step(hard), at + k * gap + R.uniform(-0.015, 0.015), g * R.uniform(0.7, 1) * (0.35 + np.sin(np.pi * u) * 0.65), p0 + (p1 - p0) * u)
def glass(f=2350, d=0.35): return modes(0.9, [f, f * 1.503, f * 2.41, f * 3.17, f * 4.02], [d, d * 0.7, d * 0.45, d * 0.3, d * 0.2], [1, 0.5, 0.45, 0.25, 0.15])
def cutlery(): return mix(0.3, *[(R.uniform(0, 0.08), R.uniform(0.4, 1), modes(0.2, [R.uniform(2800, 3600), R.uniform(4700, 5600), R.uniform(7200, 8600)], [0.03, 0.022, 0.014])) for _ in range(R.integers(1, 4))])
def clank(f=310, d=0.5): return modes(d * 4, [f, f * 1.72, f * 2.63, f * 3.9, f * 5.31, f * 7.4], [d, d * 0.8, d * 0.62, d * 0.4, d * 0.26, d * 0.15], [1, 0.8, 0.7, 0.5, 0.35, 0.2]) + pad_to(band(noise(0.04), 800, 7000) * env(0.04, 0.0005, 0.006), d * 4) * 0.8
def bird():
    f = R.uniform(2900, 4700); k = R.integers(2, 6); parts = []
    for i in range(k): d = R.uniform(0.05, 0.13); parts.append((i * R.uniform(0.11, 0.16), R.uniform(0.5, 1), sweep(d, f * R.uniform(0.9, 1.25), f * R.uniform(0.85, 1.3)) * np.sin(np.pi * T(d) / d) ** 1.4))
    return mix(1.1, *parts)
def cricket(f):
    chirp = np.concatenate([np.sin(2 * np.pi * f * T(0.018)) * np.sin(np.pi * T(0.018) / 0.018) ** 2 * g for g in (0.6, 0.9, 1) for _ in (0,)] + [np.zeros(1)]); gap = np.zeros(n_(0.012)); one = chirp[:n_(0.018)]; return np.concatenate([one * 0.6, gap, one * 0.9, gap, one])
def hush(s, lo, hi, slow=0.4, floor=0.5): return band(noise(s), lo, hi, 1) * swell(s, slow, floor, 1)
def water(st, g):
    for ch in (0, 1):
        for lo, hi, a in ((120, 420, 1), (380, 1100, 0.5), (1200, 3400, 0.16)): st.y[ch] += g * a * 0.05 * unit(band(noise(st.s), lo, hi) * swell(st.s, 0.4, 0.0, 1) ** 3)
def traffic(st, g):
    one = lambda: unit(tilt(band(noise(st.s), 70, 520, 1), -3, 100) * swell(st.s, 0.18, 0.4, 1))
    st.wide(one(), g * 0.013, one())
def air(st, g, hi=900):
    one = lambda: unit(tilt(band(noise(st.s), 90, hi, 1), -3, 200))
    st.wide(one(), g * 0.013, one())
def tock(f=1250): return modes(0.12, [f, f * 1.63, f * 2.9], [0.014, 0.01, 0.006]) + pad_to(modes(0.1, [310], [0.02], [0.5]), 0.12)
def paper_(s=0.4): x = band(noise(s), 1300, 8000, 1); g = np.clip(swell(s, 38), 0.42, 1) - 0.42; return x * g * np.sin(np.pi * T(s) / s) * 2
def stitch(rate, s):
    """A sewing machine: needle bar, feed dog and motor, `rate` stitches a second."""
    y = np.zeros(n_(s)); hit = modes(0.07, [420, 980, 2150, 3800], [0.012, 0.01, 0.007, 0.004], [1, 0.8, 0.6, 0.35]) + band(noise(0.07), 1500, 7000) * env(0.07, 0.0008, 0.006) * 0.35; lift = modes(0.05, [610, 1450, 2900], [0.008, 0.006, 0.004], [0.5, 0.4, 0.3])
    for k in range(int(s * rate)):
        for x, o in ((hit, 0), (lift, 0.46)):
            i = np.arange(len(x)) + n_((k + o) / rate); np.add.at(y, i % len(y), x * R.uniform(0.82, 1))
    return y
def key_(): return mix(0.12, (0, 1, modes(0.05, [R.uniform(1700, 2300), R.uniform(3600, 4400)], [0.005, 0.003])), (R.uniform(0.05, 0.075), 0.5, modes(0.04, [R.uniform(1200, 1600)], [0.005])))

# ---------- instruments, for the sound mark ----------
def piano(f, s=2.6, soft=0.5):
    B = 0.0004; ks = range(1, 13); y = modes(s, [f * k * np.sqrt(1 + B * k * k) for k in ks], [1.5 / (1 + 0.28 * k) for k in ks], [1 / k ** (1.1 + soft) for k in ks]) + 0.5 * modes(s, [f * 1.0012 * k * np.sqrt(1 + B * k * k) for k in ks], [2.0 / (1 + 0.3 * k) for k in ks], [1 / k ** (1.2 + soft) for k in ks])
    return y + pad_to(band(noise(0.05), 200, 1800) * env(0.05, 0.002, 0.012), s) * 0.12
def vibes(f, s=2.6): return modes(s, [f, f * 4.0, f * 10.1], [1.1, 0.3, 0.06], [1, 0.22, 0.08]) * (1 + 0.16 * np.sin(2 * np.pi * 5.2 * T(s)))
def marimba(f, s=1.2): return modes(s, [f, f * 3.93, f * 9.2], [0.26, 0.07, 0.02], [1, 0.3, 0.14])
def kalimba(f, s=1.8): return modes(s, [f, f * 5.4, f * 8.9, 118], [0.6, 0.08, 0.03, 0.03], [1, 0.2, 0.1, 0.35])
def bowl(f, s=3.2): a = np.minimum(T(s) / 0.22, 1); return modes(s, [f, f * 1.004, f * 2.76, f * 5.4], [1.5, 1.4, 0.8, 0.4], [0.7, 0.6, 0.2, 0.06]) * a
def epiano(f, s=2.4): t = T(s); return np.sin(2 * np.pi * f * t + 1.5 * np.exp(-t / 0.35) * np.sin(2 * np.pi * f * t) + 0.32 * np.exp(-t / 0.05) * np.sin(2 * np.pi * f * 14 * t)) * np.exp(-t / 0.9) * np.minimum(t / 0.003, 1)
def pluck(f, s=1.8, dark=0.5):
    p = int(SR / f); buf = band(noise(p / SR), 80, 5200, 1)[:p]; y = np.zeros(n_(s)); a = np.exp(-1 / (f * 0.55))
    for i in range(0, len(y), p): m = min(p, len(y) - i); y[i:i + m] = buf[:m]; buf = (dark * buf + (1 - dark) * np.roll(buf, 1)) * a
    return fade(y / (np.abs(y).max() + 1e-9), 0.001, 0.05)
def strings(f, s=3.0, a=0.5): t = T(s); y = sum(saw(f * c, s, 18, 1.5) for c in (0.9965, 1.0, 1.0038)); return band(y, 90, 2600) * np.minimum(t / a, 1) * np.minimum((s - t) / 0.9, 1) * 0.4
def synth(f, s=1.6): t = T(s); y = saw(f, s, 24, 1.1) + saw(f * 1.005, s, 24, 1.1); lp = band(y, 60, 900); return (lp + band(y, 900, 5200) * np.exp(-t / 0.12)) * np.exp(-t / 0.5) * 0.5
def harp(f, s=2.2): return pluck(f, s, 0.62) * 0.8 + modes(s, [f], [0.7], [0.3])
def kick(): s = 0.35; t = T(s); return np.sin(2 * np.pi * np.cumsum(48 + 110 * np.exp(-t / 0.028)) / SR) * np.exp(-t / 0.11)

D3, A3, B3, D4, E4, Fs4, A4, B4, D5, E5, Fs5, A5 = 146.83, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0
MARK = (D4, A4, B4, Fs5)          # the four notes of Urri Platforms: up a fifth, one more step, then open
def mark(inst, gap=0.2, o=1.0, rt=1.8, w=0.35, under=None, last=1.15, tail=1.6):
    parts = [(i * gap + (0.05 if i == 3 else 0), last if i == 3 else 0.72 + i * 0.06, inst(f * o)) for i, f in enumerate(MARK)]
    y = mix(3 * gap + 2.6, *parts)
    if under is not None: y = y + pad_to(under, len(y) / SR)
    return fade(wet(y, rt, w, 6000, tail), 0.001, 0.8)

# ---------- places ----------
def city(kind):
    st = Stage(); water(st, 0.55); traffic(st, {'day': 0.8, 'dusk': 0.65, 'night': 0.42}[kind])
    if kind == 'day':
        for _ in range(17): b = bird(); st.put(b, R.uniform(0, BED), R.uniform(0.01, 0.06), R.uniform(-1, 1))
        air(st, 0.12, 1600)
    if kind == 'dusk':
        for _ in range(4): st.put(bird(), R.uniform(0, BED), R.uniform(0.006, 0.02), R.uniform(-1, 1))
        b = modes(5, [392, 789, 1180, 1980], [1.6, 0.9, 0.6, 0.3]); st.put(b, 7.2, 0.02, -0.7); st.put(b, 8.9, 0.014, -0.7)
    if kind != 'day':
        for f, pan, gap in ((4350, -0.7, 0.75), (4720, 0.55, 0.6), (4080, 0.1, 1.0)):
            c = cricket(f); on = swell(BED, 0.12, 0, 1)
            for k in range(int(BED / gap)): st.put(c, k * gap, (0.085 if kind == 'night' else 0.03) * on[n_(k * gap)], pan)
    return st.room(2.4, 0.22, 2600)
def terminal():
    st = Stage(); crowd(st, 22, 0.16); air(st, 0.5, 700)
    for k in range(5): walk(st, R.uniform(0, BED), R.integers(6, 13), 0.13, 1.1)
    for _ in range(3):                                    # suitcase wheels on tiles
        d = R.uniform(2.4, 3.6); w = band(noise(d), 260, 1900) * np.sin(np.pi * T(d) / d) ** 1.5 * 0.05; at = R.uniform(0, BED); st.put(w, at, 1, R.uniform(-0.8, 0.8))
        for k in range(int(d / 0.21)): st.put(modes(0.05, [340, 890], [0.008, 0.005]), at + k * 0.21, 0.05 * np.sin(np.pi * k * 0.21 / d))
    d = 8; jet = tilt(band(noise(d), 60, 1300, 1), -4) * np.sin(np.pi * T(d) / d) ** 2; st.put(unit(jet), 12, 0.035, 0.5)
    for i, f in enumerate((Fs5, D5)): st.put(vibes(f, 2), 4.0 + i * 0.55, 0.045, 0.1)
    return st.room(2.9, 0.62, 3000)
def bank():
    st = Stage(); air(st, 0.42, 420); crowd(st, 5, 0.05, 1900)
    for k in range(int(BED)): st.put(tock(1050 if k % 2 else 1250), k, 0.045, -0.35)
    for at in (2.3, 10.5, 17.4): walk(st, at, 9, 0.2, 1.5, 0.6)
    for at in (6.6, 15.1, 21.0): st.put(paper_(0.5), at, 0.05, R.uniform(-0.6, 0.6))
    st.put(modes(0.3, [130, 260, 700], [0.05, 0.03, 0.01]), 15.9, 0.16, 0.3)      # a stamp
    return st.room(3.4, 0.6, 2800)
def shop():
    st = Stage(); crowd(st, 11, 0.12, 3200); air(st, 0.3, 500); st.wide(saw(50, BED, 9, 1.3), 0.004)
    for _ in range(11): st.put(cutlery(), R.uniform(0, BED), R.uniform(0.012, 0.03), R.uniform(-0.9, 0.9))
    for _ in range(6): st.put(paper_(R.uniform(0.3, 0.7)), R.uniform(0, BED), 0.05, R.uniform(-0.8, 0.8))
    for at in (3.1, 3.9, 4.6, 14.8, 15.5): st.put(np.sin(2 * np.pi * 1960 * T(0.07)) * np.sin(np.pi * T(0.07) / 0.07) ** 0.4, at, 0.011, 0.6)
    for i, f in enumerate((A5, Fs5)): st.put(modes(1.6, [f, f * 2.76], [0.6, 0.2]), 19 + i * 0.28, 0.035, -0.8)
    walk(st, 8, 8, 0.07, 0.6); walk(st, 20, 7, 0.06, 0.6); return st.room(0.9, 0.34, 4200)
def plant():
    st = Stage(); air(st, 0.6, 600); st.wide(unit(band(noise(BED), 160, 900) * (0.7 + 0.3 * np.sin(2 * np.pi * 6 * T(BED)))), 0.014); st.wide(saw(75, BED, 12, 1.2), 0.006)
    for k in range(int(BED / 0.75)): st.put(modes(0.1, [R.uniform(380, 460), 1130, 2300], [0.018, 0.01, 0.006]), k * 0.75, 0.05 * R.uniform(0.6, 1), 0.35)
    for _ in range(6): st.put(clank(R.uniform(210, 460), 0.3), R.uniform(0, BED), R.uniform(0.02, 0.05), R.uniform(-0.9, 0.9))
    for _ in range(4): st.put(mix(0.5, (0, 1, modes(0.4, [70, 128, 240], [0.06, 0.05, 0.03])), (0.02, 0.2, band(noise(0.2), 300, 2500) * env(0.2, 0.002, 0.04))), R.uniform(0, BED), 0.2, R.uniform(-0.8, 0.8))
    d = 4; st.put(band(noise(d), 90, 700) * np.sin(np.pi * T(d) / d) + saw(118, d, 10) * np.sin(np.pi * T(d) / d) * 0.12, 9, 0.12, -0.6); crowd(st, 2, 0.05, 1800)
    return st.room(2.3, 0.5, 3000)
def calm():
    st = Stage(); air(st, 0.4, 380); w = sum(np.sin(2 * np.pi * round(f * BED) / BED * T(BED)) * swell(BED, 0.15, 0, 1) ** 2 for f in (D4, A4, D5, Fs5)); st.wide(w, 0.014)
    for k in range(int(BED / 1.5)): st.put(tock(900), k * 1.5, 0.03, 0.4)
    for at in (3.4, 9.8, 16.6): st.put(paper_(0.6), at, 0.05, R.uniform(-0.5, 0.5))
    walk(st, 12, 8, 0.09, 0.8, 0.62); crowd(st, 3, 0.03, 1500); return st.room(2.6, 0.55, 3200)
def lobby():
    st = Stage(); crowd(st, 15, 0.12, 2900); air(st, 0.3, 450)
    for _ in range(26): st.put(cutlery(), R.uniform(0, BED), R.uniform(0.012, 0.045), R.uniform(-1, 1))
    for _ in range(6): st.put(glass(R.uniform(1900, 2900), 0.22), R.uniform(0, BED), R.uniform(0.012, 0.028), R.uniform(-0.9, 0.9))
    chords = [(D3, Fs4, A4, E5), (B3 / 2, D4, Fs4, A4), (98.0, B3, D4, Fs4), (110.0, B3, E4, Fs4)]     # a piano in the far corner
    for b, ch in enumerate(chords * 2):
        for j, f in enumerate(ch): st.put(piano(f, 2.8, 0.9), b * 3 + j * (0.02 if b % 2 else 0.24) + R.uniform(0, 0.02), 0.032 if j else 0.045, -0.55)
        if b % 2 == 0: st.put(piano(R.choice([D5, E5, Fs5, B4]), 2, 0.9), b * 3 + 1.9, 0.026, -0.55)
    return st.room(1.5, 0.42, 3600)
def ward():
    st = Stage(); air(st, 0.5, 520); st.wide(unit(band(noise(BED), 500, 2400) * swell(BED, 0.25, 0.3, 1)), 0.004)
    for k in range(20): st.put(np.sin(2 * np.pi * 784 * T(0.1)) * np.sin(np.pi * T(0.1) / 0.1) ** 0.5, k * 1.2, 0.011, 0.65)
    for at in (1.5, 13.4): walk(st, at, 9, 0.1, 0.5, 0.5)
    d = 1.3; st.put(band(noise(d), 1500, 6000) * swell(d, 14) * np.sin(np.pi * T(d) / d), 8.6, 0.05, -0.6); crowd(st, 5, 0.05, 2000)
    for i, f in enumerate((A4, D5)): st.put(vibes(f, 2), 18.6 + i * 0.4, 0.018, -0.2)
    return st.room(1.4, 0.45, 3400)
def sewing():
    st = Stage(); air(st, 0.4, 700); st.wide(saw(100, BED, 8, 1.4), 0.004)
    for _ in range(15): d = R.uniform(1.2, 3.4); x = stitch(R.uniform(11, 17), d); r = np.clip(T(d) / 0.25, 0, 1) * np.clip((d - T(d)) / 0.18, 0, 1); st.put(band(x, 200, R.uniform(2200, 4800), 1) * r, R.uniform(0, BED), R.uniform(0.02, 0.07), R.uniform(-1, 1))
    for at in (5.2, 13.7, 20.1): st.put(band(noise(1.1), 1800, 9000, 1) * env(1.1, 0.04, 0.3), at, 0.035, R.uniform(-0.7, 0.7))   # a steam press
    crowd(st, 5, 0.05, 2200); return st.room(1.3, 0.34, 3800)
def gym():
    st = Stage(); air(st, 0.4, 600); beat = Stage()
    for k in range(48): beat.put(kick(), k * 0.5, 0.3); beat.put(band(noise(0.06), 3000, 9000) * env(0.06, 0.001, 0.015), k * 0.5 + 0.25, 0.012, 0.2)
    for b, f in enumerate((D3, D3, B3 / 2, A3 / 2) * 3):
        for q in (0, 0.75, 1.25): beat.put(band(synth(f / 2, 0.5), 50, 500), b * 2 + q, 0.16)
    st.y += np.stack([band(beat.y[c], 40, 620, 1) for c in (0, 1)]) * 0.32                                         # music from the next room
    for f, pan in ((2.7, -0.6), (2.45833, 0.5)):
        for k in range(int(round(BED * f))): st.put(modes(0.12, [78, 150, 420], [0.025, 0.018, 0.008]) + pad_to(band(noise(0.08), 400, 1800) * env(0.08, 0.004, 0.015) * 0.12, 0.12), k / f, 0.07 * R.uniform(0.75, 1), pan)
    for _ in range(5): st.put(clank(R.uniform(380, 620), 0.16), R.uniform(0, BED), R.uniform(0.02, 0.05), R.uniform(-0.9, 0.9))
    crowd(st, 5, 0.05, 2200); return st.room(1.5, 0.36, 3400)
def office():
    st = Stage(); air(st, 0.42, 480)
    for ch in (0, 1): st.y[ch] += 0.011 * unit(band(noise(BED), 380, 900) * swell(BED, 0.3, 0, 1) ** 2)                       # wind around a high floor
    for _ in range(9):
        at, pan = R.uniform(0, BED), R.uniform(-0.8, 0.8)
        for k in range(R.integers(6, 20)): at += R.uniform(0.07, 0.2); st.put(key_(), at, R.uniform(0.02, 0.05), pan)
    for at, f in ((5, D5), (12.4, A4), (18.8, Fs5)): st.put(modes(1.4, [f, f * 2], [0.35, 0.15], [1, 0.2]), at, 0.012, R.uniform(-0.6, 0.6))
    crowd(st, 5, 0.045, 2100); walk(st, 9, 7, 0.06, 0.5); return st.room(1.0, 0.32, 3300)
def site():
    st = city('day')
    for at in (2, 2.52, 3.05, 3.55, 11.4, 11.95, 12.45, 18.7, 19.2): st.put(wet(modes(0.4, [540, 1270, 2480, 3900], [0.05, 0.035, 0.02, 0.012]), 1.4, 0.4, 3000), at, 0.05, 0.4)
    d = 2.6; st.put(band(saw(212, d, 30, 0.7), 300, 4000) * np.clip(np.sin(np.pi * T(d) / d) * 3, 0, 1), 7, 0.006, -0.5)
    for at in (15.2, 21.6): st.put(clank(260, 0.4), at, 0.02, -0.4)
    return st
def pad(chords, bright, g=1.0):
    """The music under everything: four slow chords that breathe into each other around the circle."""
    st = Stage(); d = BED / len(chords)
    for i, ch in enumerate(chords):
        for j, f in enumerate(ch):
            s = d * 1.7; w = np.sin(np.pi * T(s) / s) ** 1.6
            for pan, c in ((-0.6, 0.9975), (0.6, 1.0026)): st.put((band(saw(f * c, s, 16, 1.6), 60, bright) * 0.5 + np.sin(2 * np.pi * f * c * T(s)) * 0.5) * w * (1 + 0.12 * np.sin(2 * np.pi * R.uniform(0.1, 0.3) * T(s))), i * d - d * 0.35, g * 0.1 / (1 + j * 0.25), pan * R.uniform(0.6, 1))
    return st.room(4.0, 0.5, 2600)

BEDS = {
    'city-day': lambda: city('day'), 'city-dusk': lambda: city('dusk'), 'city-night': lambda: city('night'), 'travel': terminal, 'banking': bank, 'retail': shop, 'logistics': plant,
    'insurance': calm, 'hospitality': lobby, 'healthcare': ward, 'garments': sewing, 'fitness': gym, 'business': office, 'yours': site,
    'pad-day': lambda: pad([(D3, A3, Fs4, A4), (98.0, D4, B3, Fs4), (B3 / 2, Fs4, D4, A4), (110.0, E4, A3, B4)], 1500),
    'pad-dusk': lambda: pad([(B3 / 2, Fs4 / 2, D4, A4), (98.0, D3, B3, Fs4), (D3, A3, E4, Fs4), (110.0, E4 / 2, B3, E4)], 1000),
    'pad-night': lambda: pad([(D3 / 2, A3, E4), (B3 / 2, D4, Fs4), (98.0, A3, D4), (B3 / 2, Fs4 / 2, E4)], 650),
}
# ---------- things that keep running ----------
def cyc(f): return round(f * HUM) / HUM
def h_jet(): x = noise(HUM); return tilt(band(x, 45, 5200, 1), -4, 400) * 1.0 + sum(np.sin(2 * np.pi * cyc(f) * T(HUM) + 0.5 * np.sin(2 * np.pi * cyc(3.1) * T(HUM))) * g for f, g in ((2480, 0.05), (2690, 0.035), (4960, 0.012)))
def h_heli():
    y = np.zeros(n_(HUM)); b = band(noise(0.09), 45, 900, 1) * env(0.09, 0.012, 0.022) + modes(0.09, [58, 96], [0.03, 0.02], [1.4, 0.8])
    for k in range(44): i = (np.arange(len(b)) + n_(k / 11)) % len(y); np.add.at(y, i, b * (1 if k % 2 else 0.86))
    return y + band(noise(HUM), 200, 2500, 1) * 0.12 * (0.7 + 0.3 * np.sin(2 * np.pi * 11 * T(HUM))) + np.sin(2 * np.pi * cyc(3180) * T(HUM)) * 0.018
def h_drone(): t = T(HUM); return band(sum(sum(np.sin(2 * np.pi * cyc(f) * h * t + 0.7 * h * np.sin(2 * np.pi * cyc(w) * t)) / h ** 0.9 for h in range(1, 13)) for f, w in ((186.5, 1.25), (193, 1.75), (201.25, 0.75), (207, 2.25))), 150, 4200, 1) + band(noise(HUM), 900, 5000) * 0.35
def h_belt():
    y = band(noise(HUM), 140, 1000) * (0.7 + 0.3 * np.sin(2 * np.pi * 8 * T(HUM))) * 0.5 + saw(cyc(98), HUM, 10, 1.3) * 0.12
    for k in range(20): x = modes(0.07, [R.uniform(420, 520), 1240, 2600], [0.012, 0.008, 0.005]); np.add.at(y, (np.arange(len(x)) + n_(k * 0.2)) % len(y), x * R.uniform(0.3, 0.6))
    return y
def h_van(): t = T(HUM); return band(sum(np.sin(2 * np.pi * cyc(46) * h * t + 0.3 * np.sin(2 * np.pi * cyc(2) * t)) / h ** 0.8 for h in range(1, 20)), 40, 1100, 1) + band(noise(HUM), 200, 1800, 1) * 0.35
def h_ship(): t = T(HUM); return band(sum(np.sin(2 * np.pi * cyc(23) * h * t) / h ** 0.6 for h in range(1, 22)), 30, 420) * (0.75 + 0.25 * np.sin(2 * np.pi * 5.75 * t)) + band(noise(HUM), 120, 900) * 0.4
def h_run():
    y = np.zeros(n_(HUM))
    for r, o in ((2.75, 0.0), (2.5, 0.13), (3.0, 0.21)):
        for k in range(int(HUM * r)): x = modes(0.1, [84, 165, 480], [0.022, 0.016, 0.008]) + pad_to(band(noise(0.07), 500, 2600) * env(0.07, 0.003, 0.013) * 0.2, 0.1); np.add.at(y, (np.arange(len(x)) + n_(o + k / r)) % len(y), x * R.uniform(0.6, 1))
    return y
HUMS = {'jet': h_jet, 'heli': h_heli, 'drone': h_drone, 'belt': h_belt, 'van': h_van, 'engine': h_ship, 'running': h_run, 'sewing': lambda: stitch(11, HUM), 'hum': lambda: sum(np.sin(2 * np.pi * cyc(f) * T(HUM)) * g for f, g in ((D4, 1), (D4 * 1.004, 0.8), (A4, 0.4), (D5 * 2.76 / 2, 0.12)))}

# ---------- single events ----------
def s_wheel():
    y = np.zeros(n_(1.9)); at = 0.0
    for k in range(17): u = k / 16; x = modes(0.09, [690, 1480, 2900, 4300], [0.014, 0.011, 0.007, 0.004]); i = n_(at); y[i:i + len(x)] += x * (0.4 + 0.6 * np.sin(np.pi * u)); at += 0.055 + 0.09 * abs(u - 0.5)
    return wet(y + band(noise(1.9), 250, 900) * np.sin(np.pi * T(1.9) / 1.9) * 0.06, 1.2, 0.3)
def s_vault():
    s = 3.6; t = T(s); groan = band(sum(np.sin(2 * np.pi * np.cumsum(f * (1 + 0.05 * np.sin(2 * np.pi * 0.7 * t + f)) + swell(s, 6, -9, 9)) / SR) * g for f, g in ((74, 1), (111, 0.7), (187, 0.35), (263, 0.2))), 50, 900) * np.sin(np.pi * np.clip(t / 2.7, 0, 1)) ** 0.8
    grit = band(noise(s), 180, 1500) * np.clip(swell(s, 24) - 0.55, 0, 1) * np.sin(np.pi * np.clip(t / 2.6, 0, 1)) * 0.9; boom = mix(s, (2.5, 1.5, modes(1.1, [41, 63, 97, 158], [0.32, 0.25, 0.18, 0.1])), (2.5, 0.25, clank(174, 0.7)))
    return wet(groan * 0.55 + grit * 0.35 + boom, 2.8, 0.4, 2600)
def s_dome():
    s = 2.4; t = T(s); servo = band(saw(98, s, 24, 1.0) * 0.3 + noise(s) * 0.25, 120, 2200) * np.sin(np.pi * np.clip(t / 1.35, 0, 1)) ** 1.2 * 0.5; latch = mix(s, (0.0, 0.7, clank(520, 0.08)), (1.35, 0.7, modes(0.5, [88, 143, 402], [0.12, 0.08, 0.04])))
    return wet(servo + latch + mix(s, *[(0.5 + i * 0.12, 0.12, bowl(f, 1.7)) for i, f in enumerate((D5, A5, D5 * 2))]), 2.4, 0.4, 5000)
def s_coins():
    y = np.zeros(n_(3.4))
    for _ in range(64): at = R.beta(1.6, 1.8) * 3; f = R.uniform(3300, 5900); x = modes(0.22, [f, f * 1.58, f * 2.31], [0.05, 0.035, 0.02]) * R.uniform(0.15, 0.7); i = n_(at); y[i:i + len(x)] += x
    return wet(band(y, 1200, 12000, 1), 1.2, 0.25, 7000)
def s_horn(): s = 3.2; t = T(s); e = np.clip(t / 0.28, 0, 1) * np.clip((s - t) / 0.45, 0, 1); return wet(band(sum(saw(f * (1 + 0.0016 * i), s, 26, 0.9) for i, f in enumerate((73.4, 110, 146.8, 184.9))), 60, 950) * e + band(noise(s), 200, 1400) * e * 0.12, 3.4, 0.5, 1700)
def s_takeoff():
    s = 6.2; t = T(s) / s; y = np.zeros(n_(s))
    for lo, hi, a, b, g in ((35, 160, 0.42, 0.3, 1.5), (160, 600, 0.45, 0.24, 1), (600, 2200, 0.47, 0.17, 0.42), (2200, 7000, 0.48, 0.1, 0.13)): y += band(noise(s), lo, hi) * np.exp(-((t - a) / b) ** 2) * g
    return fade(y * (1 + 0.25 * swell(s, 9, -1, 1)) + sweep(s, 1500, 2700, 0.6) * np.exp(-((t - 0.3) / 0.16) ** 2) * 0.05, 0.3, 1.0)
def s_whoosh(s=1.5, up=1.0):
    t = T(s) / s; y = np.zeros(n_(s))
    for lo, hi, c in ((70, 260, 0.36), (260, 800, 0.46), (800, 2400, 0.54), (2400, 6500, 0.6)): y += band(noise(s), lo, hi) * np.exp(-((t - (c if up > 0 else 0.95 - c)) / 0.15) ** 2) * (1.1 if lo < 300 else 0.7 if lo < 900 else 0.3)
    return wet(fade(y, 0.05, 0.2), 1.4, 0.25, 3500)
def s_time(kind):
    s = 3.0; t = T(s); ch = {'day': (D4, A4, D5, Fs5, A5), 'dusk': (B3, Fs4, A4, D5, E5), 'night': (D3, A3, E4, A4, D5)}[kind]; order = ch if kind == 'day' else ch[::-1]
    y = mix(s + 1.4, *[(i * 0.11, 0.6, bowl(f, 3) if kind == 'night' else harp(f, 2.2)) for i, f in enumerate(order)]); a = band(noise(s), 500, 5000) * np.sin(np.pi * t / s) ** 2 * 0.05; return fade(wet(y + pad_to(a, s + 1.4), 3, 0.45, 5200), 0.002, 0.9)
def s_flaps():
    y = np.zeros(n_(1.35))
    for _ in range(46): x = modes(0.05, [R.uniform(900, 1300), R.uniform(2300, 3100), R.uniform(4200, 5200)], [0.006, 0.005, 0.003]) * R.uniform(0.3, 1); i = n_(R.beta(1.3, 2.4) * 1.25); y[i:i + len(x)] += x
    return wet(y, 1.2, 0.22, 6000)
def s_printer():
    y = np.zeros(n_(1.5))
    for k in range(33): x = band(noise(0.03), 1200, 6000) * env(0.03, 0.002, 0.012) + modes(0.03, [780, 1560], [0.008, 0.006], [0.4, 0.3]); i = n_(0.04 + k * 0.038); y[i:i + len(x)] += x
    cut = mix(1.5, (1.34, 1.2, paper_(0.13))); return wet(y + cut, 0.5, 0.15)
def s_lift(): s = 2.5; t = T(s); f = 62 + 46 * np.sin(np.pi * t / s); return wet((band(sum(np.sin(2 * np.pi * np.cumsum(f * h) / SR) / h for h in range(1, 12)), 50, 1200) * 0.5 + band(noise(s), 150, 800) * 0.25) * np.sin(np.pi * t / s) ** 0.6 + mix(s, (0.0, 0.5, clank(240, 0.06))), 0.9, 0.2, 2600)
def s_kitchen(): return wet(mix(1.7, (0, 1, modes(1.2, [2210, 4460, 6630], [0.4, 0.2, 0.1])), (0.35, 0.35, clank(610, 0.12)), (0.62, 0.3, cutlery()), (0.75, 0.25, band(noise(0.9), 1500, 7000) * env(0.9, 0.08, 0.25))), 0.7, 0.22)
def s_scanup(): s = 2.6; t = T(s) / s; return wet(sum(np.sin(2 * np.pi * np.cumsum(f * (1 + 0.5 * t)) / SR) * g for f, g in ((D4, 1), (A4, 0.6), (D5, 0.4))) * np.sin(np.pi * t) ** 1.5 * (0.75 + 0.25 * np.sin(2 * np.pi * 11 * T(s))) * 0.5 + band(noise(s), 1500, 5000) * np.sin(np.pi * t) ** 3 * 0.06, 2, 0.4)
def s_tape(): s = 0.62; x = band(noise(s), 900, 7000, 1) * (0.7 + 0.3 * np.sign(np.sin(2 * np.pi * 68 * T(s)))); return wet(mix(0.95, (0, 0.8, x * np.clip(T(s) / 0.05, 0, 1)), (0.6, 1.1, band(noise(0.05), 1500, 9000) * env(0.05, 0.001, 0.01))), 0.8, 0.2)
def s_whistle(): s = 0.55; t = T(s); return wet(np.sin(2 * np.pi * np.cumsum(2540 + 90 * np.sin(2 * np.pi * 34 * t)) / SR) * (0.7 + 0.3 * np.sin(2 * np.pi * 34 * t)) * np.clip(t / 0.02, 0, 1) * np.clip((s - t) / 0.08, 0, 1) + band(noise(s), 2000, 5000) * 0.12, 1.5, 0.35)
def s_steps(): y = np.zeros(n_(2.6)); [y.__setitem__(slice(n_(a), n_(a) + n_(0.32)), y[n_(a):n_(a) + n_(0.32)] + step(R.uniform(0.7, 1.3)) * R.uniform(0.5, 1)) for a in np.cumsum(R.uniform(0.09, 0.22, 14))]; return wet(y, 1.6, 0.35, 3500)
def s_dye(): s = 1.3; t = T(s); y = band(noise(s), 200, 1400) * np.sin(np.pi * t / s) ** 2 * 0.3; return wet(y + mix(s, *[(R.uniform(0.05, 0.95), R.uniform(0.2, 0.7), sweep(0.06, R.uniform(420, 800), R.uniform(900, 1700)) * env(0.06, 0.004, 0.018)) for _ in range(13)]), 0.8, 0.3)
def s_linestart(): s = 1.7; t = T(s); f = 30 + 90 * np.clip(t / 1.2, 0, 1) ** 1.5; return wet(band(sum(np.sin(2 * np.pi * np.cumsum(f * h) / SR) / h for h in range(1, 14)), 50, 1500) * np.sin(np.pi * np.clip(t / s, 0, 1)) ** 0.5 * 0.4 + mix(s, (0, 0.9, clank(330, 0.07))), 0.9, 0.25)
def s_refuse(): return wet(mix(0.7, (0, 1, modes(0.4, [D4 * 0.75, D4 * 1.5], [0.12, 0.08], [1, 0.3])), (0.16, 1, modes(0.4, [D4 * 0.67, D4 * 1.34], [0.16, 0.1], [1, 0.3]))), 0.7, 0.2)
def s_gate(): return wet(mix(1.0, (0, 0.5, modes(0.7, [D5, D5 * 2], [0.22, 0.1])), (0.09, 0.5, modes(0.7, [A5, A5 * 2], [0.25, 0.1])), (0.05, 0.6, band(noise(0.5), 200, 1100) * env(0.5, 0.15, 0.12)), (0.48, 0.7, clank(300, 0.05))), 0.9, 0.25)
def s_weight(): return wet(mix(1.0, (0, 1, clank(R.uniform(400, 450), 0.17)), (0.05, 0.6, clank(R.uniform(470, 530), 0.12)), (0.0, 0.9, modes(0.3, [66, 118], [0.06, 0.04]))), 0.9, 0.22)
def s_box(): return wet(mix(1.1, (0, 1.3, modes(0.5, [58, 101, 187], [0.1, 0.07, 0.04])), (0.004, 0.45, clank(R.uniform(165, 215), 0.22))), 1.5, 0.3, 2800)
def s_floor(): return wet(mix(0.9, (0, 1.5, modes(0.5, [49, 84, 160, 330], [0.12, 0.08, 0.05, 0.02])), (0, 0.4, band(noise(0.25), 200, 3000) * env(0.25, 0.001, 0.05)), (0.29, 0.35, modes(0.3, [70, 140], [0.05, 0.03]))), 1.5, 0.28, 3000)
def s_carton(): return wet(mix(0.4, (0, 1, modes(0.2, [130, 236, 410], [0.03, 0.02, 0.012])), (0, 0.4, band(noise(0.1), 500, 3500) * env(0.1, 0.001, 0.018))), 0.6, 0.2)
def s_bag(): return wet(mix(0.7, (0, 1, paper_(0.4)), (0.12, 0.6, modes(0.2, [120, 210], [0.03, 0.02]))), 0.5, 0.15)
def s_tap(): return mix(0.16, (0, 1, modes(0.12, [R.uniform(560, 610), 1690, 3100], [0.016, 0.009, 0.004], [1, 0.35, 0.12])), (0, 0.3, modes(0.12, [210], [0.02])))
def note_(f, inst, rt=1.6, w=0.35, s=None): return fade(wet(inst(f), rt, w, 6000, 0.9), 0.001, 0.4)
EVENTS = {
    'tap': (s_tap, 3), 'hover': (lambda: modes(0.3, [A5, A5 * 2.76], [0.05, 0.02], [1, 0.12]), 1), 'tick': (lambda: modes(0.05, [1850, 3700], [0.006, 0.003]), 1), 'step': (lambda: note_(D5, marimba, 0.8, 0.2), 1),
    'whoosh': (s_whoosh, 1), 'back': (lambda: s_whoosh(1.3, -1), 1), 'time-day': (lambda: s_time('day'), 1), 'time-dusk': (lambda: s_time('dusk'), 1), 'time-night': (lambda: s_time('night'), 1),
    'paper': (lambda: wet(paper_(0.5), 0.8, 0.2), 2), 'ok': (lambda: note_(A4, kalimba), 1), 'ask': (lambda: note_(E4 * 0.944, vibes, 1.2, 0.3), 1), 'wheel': (s_wheel, 1), 'bolt': (lambda: wet(mix(0.8, (0, 1.2, clank(142, 0.16)), (0.07, 0.9, clank(118, 0.2)), (0, 1, modes(0.4, [52, 91], [0.09, 0.06]))), 1.8, 0.35, 2800), 1), 'vault': (s_vault, 1),
    'sent': (lambda: fade(wet(mix(2.0, *[(i * 0.09, 0.6, harp(f, 1.6)) for i, f in enumerate((D4, A4, D5, Fs5, A5))]), 2.2, 0.4), 0.001, 0.6), 1), 'refuse': (s_refuse, 1), 'lights': (lambda: wet(mix(0.6, (0, 0.6, clank(900, 0.02)), (0.02, 0.5, modes(0.5, [A4, A5], [0.18, 0.1]))), 0.8, 0.25), 1),
    'bell': (lambda: wet(modes(2.0, [2093, 2101, 4310, 6890], [0.8, 0.7, 0.35, 0.15], [1, 0.5, 0.4, 0.2]) + pad_to(band(noise(0.02), 2000, 9000) * env(0.02, 0.0005, 0.004), 2.0) * 0.4, 1.2, 0.3), 1), 'lift': (s_lift, 1), 'ding': (lambda: note_(Fs5, lambda f: modes(1.6, [f, f * 2.01, f * 3.9], [0.55, 0.3, 0.1], [1, 0.3, 0.1])), 1), 'kitchen': (s_kitchen, 1), 'cloche': (lambda: wet(mix(0.9, (0, 0.8, modes(0.8, [1480, 2230, 3710, 5150], [0.3, 0.2, 0.12, 0.07])), (0.06, 0.25, band(noise(0.5), 2500, 9000) * env(0.5, 0.05, 0.12))), 0.8, 0.25), 1),
    'dye': (s_dye, 1), 'linestart': (s_linestart, 1), 'box': (s_box, 3), 'horn': (s_horn, 1), 'steps': (s_steps, 2), 'scan': (lambda: wet(np.sin(2 * np.pi * 1975 * T(0.085)) * np.sin(np.pi * T(0.085) / 0.085) ** 0.35 * 0.8 + np.sin(2 * np.pi * 3950 * T(0.085)) * 0.08, 0.4, 0.15), 1), 'gate': (s_gate, 1), 'whistle': (s_whistle, 1), 'weight': (s_weight, 3),
    'note': (lambda: note_(B4, lambda f: modes(1.1, [f, f * 2, f * 3.01], [0.22, 0.12, 0.05], [1, 0.35, 0.1])), 1), 'scanup': (s_scanup, 1), 'reply': (lambda: fade(wet(mix(1.6, (0, 0.8, vibes(A4, 1.5)), (0.12, 0.8, vibes(D5, 1.5)), (0, 0.25, s_whoosh(0.8))), 1.6, 0.35), 0.001, 0.5), 1),
    'bag': (s_bag, 1), 'printer': (s_printer, 1), 'carton': (s_carton, 3), 'dome': (s_dome, 1), 'coins': (s_coins, 1), 'monitor': (lambda: wet(mix(1.6, *[(i * 0.5, 0.8, np.sin(2 * np.pi * 880 * T(0.12)) * np.sin(np.pi * T(0.12) / 0.12) ** 0.5) for i in range(3)]), 0.9, 0.25), 1), 'tape': (s_tape, 1),
    'doorbell': (lambda: note_(1, lambda _: mix(2.2, (0, 0.8, modes(1.4, [Fs5, Fs5 * 2.76], [0.5, 0.15])), (0.42, 0.8, modes(1.7, [D5, D5 * 2.76], [0.7, 0.2])))), 1), 'floor': (s_floor, 3), 'flaps': (s_flaps, 1), 'chime': (lambda: note_(1, lambda _: mix(3.0, *[(i * 0.42, 0.7, vibes(f, 2)) for i, f in enumerate((A4, D5, Fs5))]), 2.6, 0.5), 1), 'takeoff': (s_takeoff, 1), 'belts': (lambda: note_(1, lambda _: mix(1.8, (0, 0.8, modes(1.6, [622, 1244, 1870], [0.5, 0.25, 0.1]))), 1.0, 0.25), 1),
    # the sound mark, once for every building
    'm-home': (lambda: mark(piano, 0.24, 1, 3, 0.45, strings(D3, 3.3, 0.8) * 0.35), 1), 'm-travel': (lambda: mark(vibes, 0.22, 1, 2.8, 0.45, pad_to(s_whoosh(2.2), 3) * 0.12), 1), 'm-banking': (lambda: mark(lambda f: piano(f / 2, 2.6, 0.7) + modes(2.6, [f * 2, f * 5.5], [0.9, 0.3], [0.16, 0.05]), 0.26, 1, 3.4, 0.45), 1), 'm-retail': (lambda: mark(lambda f: modes(1.6, [f * 2, f * 6.1], [0.4, 0.09], [1, 0.14]) + pad_to(marimba(f), 1.6) * 0.7, 0.13, 1, 1, 0.28), 1),
    'm-logistics': (lambda: mark(kalimba, 0.17, 0.5, 1.8, 0.35, mix(3, (0, 0.5, s_carton()), (0.34, 0.5, s_carton()), (0.56, 0.7, s_box()))), 1), 'm-insurance': (lambda: mark(bowl, 0.3, 1, 3.4, 0.5, strings(A3 / 2, 3.4, 1.0) * 0.25), 1), 'm-hospitality': (lambda: mark(epiano, 0.24, 0.5, 1.8, 0.35, mix(3, *[(0.77, 0.16, epiano(f, 2.2)) for f in (D3, A3, Fs4, E4)])), 1), 'm-healthcare': (lambda: mark(lambda f: harp(f) + modes(2.2, [f / 2], [0.4], [0.35]), 0.28, 1, 2.4, 0.42), 1),
    'm-garments': (lambda: mark(lambda f: pluck(f, 1.5, 0.4), 0.15, 1, 1.4, 0.3, mix(2, *[(i * 0.075, 0.14, modes(0.05, [980, 2150], [0.01, 0.006])) for i in range(11)])), 1), 'm-fitness': (lambda: mark(synth, 0.25, 0.5, 1.2, 0.25, mix(2, *[(i * 0.25, 0.8, kick()) for i in range(4)])), 1), 'm-business': (lambda: mark(lambda f: synth(f / 2, 1.9) * 0.6 + modes(1.9, [f * 2, f * 4], [0.7, 0.3], [0.3, 0.1]), 0.19, 1, 2.6, 0.42, strings(D3, 2.9, 0.6) * 0.3), 1), 'm-yours': (lambda: mark(lambda f: modes(1.6, [f * 2, f * 4.2], [0.5, 0.12], [1, 0.2]), 0.27, 1, 1.6, 0.35, mix(2, (0.26, 0.35, s_carton()), (0.53, 0.35, s_carton()), (0.86, 0.5, s_carton()))), 1),
}
# how loud each one is, in dB: the player then only sets the balance between groups
QUIET = {'hover': -14, 'tick': -14, 'tap': -7, 'step': -7, 'lights': -5, 'paper': -4, 'note': -5, 'scan': -6, 'carton': -4, 'whoosh': -3, 'back': -4, 'vault': 3, 'takeoff': 4, 'horn': 2, 'bolt': 2, 'floor': 2, 'whistle': -5, 'steps': -5, 'monitor': -6}

def ear(x):
    """Loudness close to what the ear hears: A-weighted, the loudest 0.4 s."""
    x = np.atleast_2d(x); f = np.maximum(np.fft.rfftfreq(x.shape[-1], 1 / SR), 1); a = 1.2589 * 12194 ** 2 * f ** 4 / ((f ** 2 + 20.6 ** 2) * np.sqrt((f ** 2 + 107.7 ** 2) * (f ** 2 + 737.9 ** 2)) * (f ** 2 + 12194 ** 2))
    p = (np.fft.irfft(np.fft.rfft(x) * a, x.shape[-1]) ** 2).mean(0); w = min(len(p), n_(0.4)); c = np.cumsum(np.pad(p, (1, 0))); return c, w
def level(x, whole=False): c, w = ear(x); return 10 * np.log10((c[-1] / (len(c) - 1) if whole else (c[w:] - c[:-w]).max() / w) + 1e-12)
def save(name, y, kbps):
    y = np.atleast_2d(y); peak = np.abs(y).max(); y = y * min(1, 0.89 / peak); os.makedirs(OUT, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(len(y)), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', os.path.join(OUT, name + '.mp3')], input=y.T.astype('<f4').tobytes(), check=True)
def job(name):
    global R; R = np.random.default_rng(zlib.crc32(name.encode()))
    if name in BEDS:
        y = BEDS[name]().y; y = np.stack([band(c, 32, 15000, 2) for c in y]); y *= 10 ** ((-27 - level(y, True)) / 20)
        y = np.concatenate([y[:, -n_(PRE):], y, y[:, :n_(POST)]], 1); save(name, y, 96)
    elif name in HUMS:
        y = unit(band(HUMS[name](), 60, 14000)); y = np.tanh(y * 0.8) if name in ('engine', 'heli', 'running', 'van', 'belt') else y; y *= 10 ** ((-21 - level(y, True)) / 20); save('h-' + name, np.concatenate([y[-n_(PRE):], y, y[:n_(POST)]]), 80)
    else:
        make, k = EVENTS[name]
        for i in range(k):
            y = band(np.pad(make(), (0, 256)), 45, 15000); want = -17 + QUIET.get(name, 0)
            for _ in range(5): y = y * 10 ** (min(9, want - level(y)) / 20); y = np.where(np.abs(y) > 0.5, np.sign(y) * (0.5 + 0.38 * np.tanh((np.abs(y) - 0.5) / 0.38)), y)
            y = fade(y, 0, 0.04); save(name + (f'.{i + 1}' if k > 1 else ''), y, 80)
if __name__ == '__main__':
    names = sys.argv[1:] or [*BEDS, *HUMS, *EVENTS]
    with Pool(4) as p: p.map(job, names, 1)
