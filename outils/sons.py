"""Monte js/samples.js à partir d'enregistrements CC0 (paquet npm game-sound-effects, dossier opengameart).
Usage : python3 outils/sons.py <dossier public/sounds/opengameart>   (numpy et ffmpeg requis)"""
import subprocess, sys, base64, json, struct
import numpy as np
SRC, SR = sys.argv[1], 44100
rng = np.random.default_rng(7)

def load(n, rate=1.0):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{n}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    a = np.frombuffer(r.stdout, np.float32).astype(float)
    return a if rate == 1 else pitch(a, rate)
def pitch(a, r): return np.interp(np.arange(0, len(a) - 1, r), np.arange(len(a)), a)
def cut(a, t0, t1, fin=.002, fout=.03):
    s = a[int(t0 * SR):int(t1 * SR)].copy(); i, o = int(fin * SR), int(fout * SR)
    s[:i] *= np.linspace(0, 1, i); s[-o:] *= np.linspace(1, 0, o) ** 2
    return s
def tilt(a, low=1.0, high=1.0):              # corps sous 350 Hz, brillance au-dessus de 6 kHz
    F, f = np.fft.rfft(a), np.fft.rfftfreq(len(a), 1 / SR)
    g = 1 + (low - 1) / (1 + (f / 350) ** 2) + (high - 1) / (1 + (6000 / np.maximum(f, 1)) ** 2)
    return np.fft.irfft(F * g, len(a))
def lowpass(a, fc):
    F, f = np.fft.rfft(a), np.fft.rfftfreq(len(a), 1 / SR); return np.fft.irfft(F / (1 + (f / fc) ** 4), len(a))
def norm(a, p): return a * p / np.abs(a).max()
def mix(length, *parts):
    o = np.zeros(int(length * SR))
    for a, t, g in parts:
        i = int(t * SR); n = min(len(a), len(o) - i)
        if n > 0: o[i:i + n] += a[:n] * g
    return o

T = {i: load(f'typewriter-{i}') for i in range(1, 6)}
hit = {1: (.055, .195), 2: (.052, .185), 3: (.050, .205), 4: (.045, .185), 5: (.195, .345)}
rel = {1: (.190, .345), 2: (.185, .330), 3: (.205, .345), 4: (.185, .320), 5: (.440, .545)}
keys = [norm(tilt(cut(T[i], *hit[i]), 2.6, .72), .9) for i in T]
ups = [norm(tilt(cut(T[i], *rel[i]), 1.8, .7), .9) for i in T]
L = [load('lever-1'), load('lever-2')]
tick = [cut(u, max(0, np.abs(u).argmax() / SR - .003), np.abs(u).argmax() / SR + .022, .001, .012) for u in ups]

space = [norm(mix(.2, (norm(lowpass(tilt(pitch(L[i % 2], .8), 3), 2600), 1), 0, 1), (ups[j], .035, .33)), .9) for i, j in ((0, 1), (1, 3), (0, 4))]
back = [norm(mix(.18, (norm(tilt(L[i], 2, .6), 1), 0, .75), (tick[j], .045, .6)), .9) for i, j in ((0, 2), (1, 0))]
roll = [norm(pitch(tick[j], r), .9) for j, r in ((0, .8), (1, .85), (3, .78))]

def carriage(n, dur, seed):                  # le levier, la crémaillère qui file, la butée
    r = np.random.default_rng(seed); parts = [(norm(tilt(L[seed % 2], 2.2, .6), 1), 0, .55)]
    for k in range(n):
        x = k / n; t = .07 + dur * (x ** .82)
        parts.append((pitch(tick[r.integers(5)], r.uniform(.8, 1.0) + .22 * np.sin(np.pi * x)), t + r.uniform(-.002, .002), r.uniform(.2, .34)))
    end = .07 + dur + .01
    parts += [(norm(tilt(pitch(keys[seed % 5], .68), 3, .5), 1), end, .95), (norm(lowpass(pitch(L[0], .6), 1500), 1), end + .012, .7)]
    return norm(mix(end + .4, *parts), .9)
ret = [carriage(26, .40, 0), carriage(24, .36, 3)]

def feeding(seed, paper):
    r = np.random.default_rng(seed); p = load(paper)
    return norm(mix(.95, (p, .02, .7), *[(pitch(tick[r.integers(5)], r.uniform(.75, .9)), .12 + k * .052, r.uniform(.2, .32)) for k in range(12)], (norm(lowpass(L[1], 2500), 1), .78, .5)), .8)
feed = [feeding(1, 'paper-5'), feeding(2, 'paper-2')]
bell = [norm(cut(load('bell-1'), .015, .97, .001, .35), .85)]
page = [norm(tilt(cut(load(f'page_turn-{i}'), .04, e, .02, .06), 1, .75), .75) for i, e in ((1, .5), (2, .62), (3, .5), (4, .6))]

def wav(a):
    n = int(len(a) * 32000 / SR); a = np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), lowpass(a, 14500))
    d = (np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()
    return struct.pack('<4sI4s4sIHHIIHH4sI', b'RIFF', 36 + len(d), b'WAVE', b'fmt ', 16, 1, 1, 32000, 64000, 2, 16, b'data', len(d)) + d
def mp3(a):
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '112k', '-f', 'mp3', '-'], input=a.astype('<f4').tobytes(), capture_output=True, check=True).stdout
# WAV pour tout ce qui doit partir à l'instant où le doigt touche : le MP3 ajoute un blanc au début.
bank = {**{k: [wav(x) for x in v] for k, v in dict(key=keys, up=ups, space=space, back=back, roll=roll).items()},
        **{k: [mp3(x) for x in v] for k, v in dict(ret=ret, feed=feed, bell=bell, page=page).items()}}
with open('js/samples.js', 'w') as f:
    f.write('/* Vrais enregistrements de machine à écrire (CC0), montés par outils/sons.py. Voir SONS.md. */\nwindow.App = window.App || {};\nApp.samples = {\n')
    f.write(',\n'.join(f'  {k}: [\n' + ',\n'.join('    "' + base64.b64encode(x).decode() + '"' for x in v) + '\n  ]' for k, v in bank.items()) + '\n};\n')
print({k: [len(x) for x in v] for k, v in bank.items()})
for n, v in dict(key=keys, up=ups, space=space, back=back, ret=ret, feed=feed).items(): print(n, 'attaque ms', [round(np.argmax(np.abs(x) > .5 * np.abs(x).max()) / SR * 1000) for x in v])
