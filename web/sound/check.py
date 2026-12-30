"""Measures every rendered sound, because a machine cannot listen.   python3 sound/check.py
Fails on clipping, on a loop whose ends do not meet, and on loudness far from its group."""
import glob, os, subprocess, sys
import numpy as np
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render import SR, OUT, BEDS, HUMS, QUIET, BED, HUM, level, n_
def read(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, '<f4').reshape(-1, 2).T
def look(p):
    n = os.path.basename(p)[:-4]; y = read(p); y = y * (1 if n in BEDS else 2 ** 0.5)   # ffmpeg spreads one channel over two
    f = np.fft.rfftfreq(y.shape[1], 1 / SR); s = (np.abs(np.fft.rfft(y)) ** 2).sum(0); tot = s.sum()
    x = y.mean(0); w = n_(0.05); e = np.sqrt((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(1)) + 1e-9; life = 20 * np.log10(np.percentile(e, 97) / np.percentile(e, 20))   # how far the details stand out of the background
    part = [10 * np.log10(s[(f >= a) & (f < b)].sum() / tot + 1e-9) for a, b in ((20, 120), (120, 500), (500, 2000), (2000, 6000), (6000, 20000))]
    loop = BED if n in BEDS else HUM if n[2:] in HUMS and n.startswith('h-') else 0; seam = 0
    if loop:   # the jump from the end of the loop to its start, against the usual step from sample to sample
        a, b = n_(0.15), n_(0.15 + loop); w = 400; seam = float(np.abs(y[:, a:a + w] - y[:, b:b + w]).mean() / (np.abs(y[:, a:a + w]).mean() + 1e-9))
    peak = float(np.abs(y).max()); lv = level(y, bool(loop)); base = n.split('.')[0]; want = -27 if n in BEDS else -21 if loop else -17 + QUIET.get(base, 0)
    bad = [w for w, c in (('clips', peak > 0.985), ('seam', seam > 0.25), ('loud', lv > want + 1.5), ('quiet', lv < want - 7), ('silent', lv < -60), ('flat', n in BEDS and not n.startswith('pad') and life < 3)) if c]
    return n, y.shape[1] / SR, peak, lv, lv - want, seam, part, bad, life
if __name__ == '__main__':
    with Pool(4) as p: rows = p.map(look, sorted(glob.glob(os.path.join(OUT, '*.mp3'))))
    for n, d, pk, lv, off, seam, part, bad, life in rows: print(f'{n:14}{d:6.2f}s peak {pk:.2f} loud {lv:6.1f} ({off:+5.1f}) seam {seam:.2f} life {life:4.1f}  ' + ' '.join(f'{x:5.0f}' for x in part) + ('  <-- ' + ', '.join(bad) if bad else ''))
    n = sum(bool(r[-2]) for r in rows); print(f'{len(rows)} sounds, {n} to look at'); sys.exit(n > 0)
