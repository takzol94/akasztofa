#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
gen-hangok.py
---------------------------------------------------------------
Az Akasztófa játék IGÉNYESEBB horror hangeffektjeit szintetizálja
valódi 16-bites sztereó .wav fájlokká az ../audio mappába.

A PowerShell-változatnál (gen-hangok.ps1) gazdagabb: numpy-alapú
DSP-vel formáns-szintetizált sikoly, inharmonikus fémes csengések,
konvolúciós zengetés (reverb), spektrális szűrés és sztereó kép.

Függőség:  numpy
Futtatás a projekt gyökeréből:
    python tools/gen-hangok.py
"""

import os
import wave
import numpy as np

SR = 44100
rng = np.random.default_rng(20251109)  # reprodukálható eredmény

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "audio")
os.makedirs(OUT_DIR, exist_ok=True)


# ======================= Alap DSP segédek =======================

def white(n):
    return rng.uniform(-1.0, 1.0, n)


def brown(n):
    """Barna zaj (integrált fehérzaj, DC-mentesítve, normalizálva)."""
    b = np.cumsum(white(n))
    b -= np.linspace(b[0], b[-1], n)            # lineáris trend levonása
    m = np.max(np.abs(b)) + 1e-9
    return b / m


def _butter_mag(freqs, cutoff, order, kind):
    if kind == "low":
        ratio = freqs / cutoff
    else:  # high
        ratio = cutoff / np.maximum(freqs, 1e-9)
    return 1.0 / np.sqrt(1.0 + ratio ** (2 * order))


def bandpass(sig, lo, hi, order=2):
    """Spektrális (zéró-fázisú) sávszűrő FFT-vel."""
    freqs = np.fft.rfftfreq(len(sig), 1.0 / SR)
    H = _butter_mag(freqs, hi, order, "low") * _butter_mag(freqs, lo, order, "high")
    return np.fft.irfft(np.fft.rfft(sig) * H, len(sig))


def fftconvolve(a, b):
    n = len(a) + len(b) - 1
    N = 1 << int(np.ceil(np.log2(n)))
    y = np.fft.irfft(np.fft.rfft(a, N) * np.fft.rfft(b, N), N)
    return y[:n]


def make_ir(decay=0.6, lo=200, hi=6000):
    """Zengető impulzusválasz: lecsengő, sávszűrt zaj + korai visszaverődések."""
    n = int(SR * decay * 1.5)
    t = np.arange(n) / SR
    ir = white(n) * np.exp(-t / (decay * 0.4))
    ir = bandpass(ir, lo, hi, 2)
    ir[0] += 1.0
    for d, g in [(0.011, 0.6), (0.019, 0.5), (0.029, 0.4), (0.041, 0.3)]:
        idx = int(d * SR)
        if idx < n:
            ir[idx] += g
    return ir / (np.max(np.abs(ir)) + 1e-9)


def reverb(sig, ir, mix=0.3):
    wet = fftconvolve(sig, ir)[:len(sig)]
    wet /= (np.max(np.abs(wet)) + 1e-9)
    return (1.0 - mix) * sig + mix * wet


def normalize(x, peak=0.9):
    m = np.max(np.abs(x))
    return x * (peak / m) if m > 0 else x


def fade(sig, fin=0.008, fout=0.06):
    n = len(sig)
    a = int(SR * fin)
    b = int(SR * fout)
    if a > 0:
        sig[:a] *= np.linspace(0, 1, a)
    if b > 0:
        sig[-b:] *= np.linspace(1, 0, b)
    return sig


def finalize(L, R, peak=0.92, drive=1.1):
    L = fade(np.asarray(L, dtype=float))
    R = fade(np.asarray(R, dtype=float))
    L = np.tanh(L * drive)
    R = np.tanh(R * drive)
    m = max(np.max(np.abs(L)), np.max(np.abs(R)), 1e-9)
    return L * (peak / m), R * (peak / m)


def write_wav(name, L, R):
    L = np.clip(L, -1, 1)
    R = np.clip(R, -1, 1)
    inter = np.empty(L.size + R.size, dtype=float)
    inter[0::2] = L
    inter[1::2] = R
    pcm = (inter * 32767.0).astype("<i2")
    path = os.path.join(OUT_DIR, name)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print("  -> {:<16} {:>5.2f}s, sztereo".format(name, L.size / SR))


def equal_power_pan(pan):
    """pan: -1 (bal) .. +1 (jobb) -> (gl, gr)"""
    ang = (pan + 1.0) * 0.25 * np.pi
    return np.cos(ang), np.sin(ang)


# ======================= Hangok =======================

def gen_nyikorgas():
    """Ajtó nyikorgása — stick-slip súrlódás rezonáns pingek sorozatából + mély nyögés."""
    dur = 1.9
    n = int(SR * dur)
    out = np.zeros(n)
    t = 0.05
    while t < dur - 0.1:
        phase = t / dur
        rate = 18 + 120 * np.sin(np.pi * phase)        # sűrűség: gyorsul, majd lassul
        t += rng.exponential(1.0 / max(rate, 6))
        if t >= dur:
            break
        idx = int(t * SR)
        f = 220 + 520 * phase + rng.uniform(-40, 40)
        dec = rng.uniform(40, 95)
        ln = int(SR * 0.07)
        tt = np.arange(ln) / SR
        ping = np.sin(2 * np.pi * f * tt) * np.exp(-dec * tt) * rng.uniform(0.3, 1.0)
        end = min(n, idx + ln)
        out[idx:end] += ping[:end - idx]
    tg = np.arange(n) / SR
    drone = 0.22 * np.sin(2 * np.pi * (68 + 10 * np.sin(2 * np.pi * 0.7 * tg)) * tg) * np.exp(-0.5 * tg)
    out = bandpass(out * 0.85 + drone, 170, 2600, 2)
    out = normalize(out, 0.85)
    L = reverb(out, make_ir(0.5, 200, 4000), 0.25)
    R = reverb(out, make_ir(0.5, 200, 4000), 0.25)
    return finalize(L, R, 0.82)


def gen_lanc():
    """Lánccsörgés — inharmonikus fémes csengések véletlen ütésekkel, panorámázva."""
    dur = 1.4
    n = int(SR * dur)
    L = np.zeros(n)
    R = np.zeros(n)
    partials = [1.0, 1.51, 2.07, 2.45, 3.0, 3.76, 4.21]
    nimp = rng.integers(11, 17)
    times = np.sort(rng.uniform(0.02, dur - 0.22, nimp))
    for ti in times:
        idx = int(ti * SR)
        f0 = rng.uniform(1600, 3300)
        ln = int(SR * rng.uniform(0.12, 0.30))
        tt = np.arange(ln) / SR
        s = np.zeros(ln)
        for p in partials:
            s += np.sin(2 * np.pi * f0 * p * tt) * np.exp(-rng.uniform(18, 42) * tt) * rng.uniform(0.4, 1.0)
        click = int(SR * 0.004)
        s[:click] += white(click) * 2.0                # fémes tranziens
        s = bandpass(s, 1200, 9500, 2) * rng.uniform(0.5, 1.0)
        gl, gr = equal_power_pan(rng.uniform(-0.7, 0.7))
        end = min(n, idx + ln)
        L[idx:end] += s[:end - idx] * gl
        R[idx:end] += s[:end - idx] * gr
    L = reverb(L, make_ir(0.35, 800, 8500), 0.2)
    R = reverb(R, make_ir(0.35, 800, 8500), 0.2)
    return finalize(L, R, 0.85)


def gen_suttogas():
    """Suttogás — szótagolt, formáns-szűrt lehelet, halk fenyegető alaphanggal."""
    dur = 1.8
    n = int(SR * dur)
    tg = np.arange(n) / SR

    def syllable_env():
        env = np.zeros(n)
        t = 0.05
        while t < dur - 0.1:
            w = rng.uniform(0.08, 0.22)
            idx = int(t * SR)
            ln = int(w * SR)
            bump = np.hanning(ln) * rng.uniform(0.4, 1.0)
            end = min(n, idx + ln)
            env[idx:end] += bump[:end - idx]
            t += w + rng.uniform(0.02, 0.13)
        return np.clip(env, 0, 1)

    env = syllable_env()
    und = 0.06 * np.sin(2 * np.pi * 105 * tg) * env       # baljós alaphang

    def voice(noise):
        return bandpass(noise, 500, 1800, 2) + 0.5 * bandpass(noise, 2000, 3600, 2)

    L = normalize(voice(white(n) * env) + und, 0.55)
    R = normalize(voice(white(n) * env) + und, 0.55)      # dekorrelált csatornák
    L = reverb(L, make_ir(0.6, 300, 5000), 0.3)
    R = reverb(R, make_ir(0.6, 300, 5000), 0.3)
    return finalize(L, R, 0.55)


def gen_szel():
    """Huhogó szél — barna zaj söprő sávszűrővel, lökésekkel és halk füttyel."""
    dur = 2.2
    n = int(SR * dur)
    tg = np.arange(n) / SR
    gust = 0.4 + 0.6 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.25 * tg + 1.5 * np.sin(2 * np.pi * 0.08 * tg)))
    whistle = 0.05 * np.sin(2 * np.pi * (880 + 130 * np.sin(2 * np.pi * 0.3 * tg)) * tg) * gust
    L = normalize(bandpass(brown(n), 200, 1400, 2) * gust + whistle, 0.6)
    R = normalize(bandpass(brown(n), 200, 1400, 2) * gust + whistle, 0.6)
    return finalize(L, R, 0.6)


def gen_szivveres():
    """Szívverés — mély lub-dub testrezonanciával, sub-basszussal, szobazengéssel."""
    dur = 2.0
    n = int(SR * dur)
    out = np.zeros(n)

    def thump(strength):
        ln = int(SR * 0.36)
        tt = np.arange(ln) / SR
        f = 55 * np.exp(-12 * tt) + 34                 # gyors hangmagasság-esés
        ph = 2 * np.pi * np.cumsum(f) / SR
        s = np.sin(ph) * np.exp(-9 * tt) * strength
        s += 0.5 * np.sin(0.5 * ph) * np.exp(-7 * tt) * strength   # szubharmonikus
        return np.tanh(s * 1.4)

    cyc = 0.0
    period = 0.92
    while cyc < dur - 0.4:
        i1 = int(cyc * SR)
        a = thump(1.0)
        e = min(n, i1 + len(a))
        out[i1:e] += a[:e - i1]
        i2 = int((cyc + 0.16) * SR)
        b = thump(0.68)
        e2 = min(n, i2 + len(b))
        out[i2:e2] += b[:e2 - i2]
        cyc += period
    out = normalize(bandpass(out, 28, 180, 2), 0.9)
    ir = make_ir(0.5, 40, 400)
    L = reverb(out, ir, 0.18)
    R = reverb(out, ir, 0.18)
    return finalize(L, R, 0.9)


def gen_reccsenes():
    """Reccsenés — éles fa/kötél roppanás tranziens + leszálló crack + szilánkok."""
    dur = 0.6
    n = int(SR * dur)
    tt = np.arange(n) / SR
    noise = bandpass(white(n) * np.exp(-22 * tt), 400, 6000, 2)
    f = 800 * np.exp(-9 * tt) + 110
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(ph) * np.exp(-14 * tt) * 0.6
    out = noise * 0.9 + tone
    for d in (0.06, 0.12, 0.2):                        # másodlagos szilánkok
        idx = int(d * SR)
        ln = int(SR * 0.08)
        if idx + ln < n:
            tt2 = np.arange(ln) / SR
            sp = white(ln) * np.exp(-30 * tt2) * rng.uniform(0.2, 0.5)
            out[idx:idx + ln] += bandpass(sp, 800, 5000, 2)
    out = normalize(out, 0.95)
    L = reverb(out, make_ir(0.3, 300, 5000), 0.15)
    R = reverb(out, make_ir(0.3, 300, 5000), 0.15)
    return finalize(L, R, 0.95)


def _ha_szotag(syl_len, f_base, prog, aspir_gain):
    """Egyetlen 'ha' szótag glottális forrásból, formánsokkal, hangmagasság-ívvel."""
    ln = int(syl_len * SR)
    tt = np.arange(ln) / SR
    # szótagon belüli hangmagasság-ív: gyors felugrás, majd esés (élethű nevetés)
    glide = f_base * (1.0 + 0.12 * np.exp(-7 * tt) - 0.07 * (tt / max(syl_len, 1e-3)))
    vib = 1.0 + 0.012 * np.sin(2 * np.pi * 5.5 * tt)               # vibrato
    jit = 1.0 + 0.008 * np.cumsum(rng.standard_normal(ln)) / np.sqrt(max(ln, 1))  # jitter
    f0 = glide * vib * jit
    ph = 2 * np.pi * np.cumsum(f0) / SR
    # sávkorlátozott impulzussor (gazdag glottális forrás)
    nharm = int(min(40, max(8, (SR / 2) / max(np.mean(f0), 1))))
    src = np.zeros(ln)
    for h in range(1, nharm):
        src += (1.0 / h) * np.sin(h * ph)
    src /= (np.max(np.abs(src)) + 1e-9)
    src = src + 0.55 * np.sin(0.5 * ph)                            # démoni oktáv-alhang
    # 'a' magánhangzó formánsai (középfrekvencia, sávszélesség, erősség)
    voiced = np.zeros(ln)
    for fc, bw, g in [(700, 110, 1.0), (1150, 130, 0.65), (2600, 180, 0.35), (3400, 220, 0.22)]:
        voiced += g * bandpass(src, fc - bw, fc + bw, 2)
    aspir = bandpass(white(ln) * np.exp(-30 * tt), 1200, 6000, 2) * aspir_gain   # 'h' felütés
    env = np.minimum(1, tt / 0.012) * np.exp(-(6.0 + 4.0 * prog) * tt)
    return np.tanh((voiced + aspir) * 1.7) * env


def gen_kacaj():
    """Gonosz kacaj — démoni 'MWA-HA-HA-HA' hahota (vesztés / game over)."""
    dur = 2.7
    n = int(SR * dur)
    out = np.zeros(n)
    base_f0 = 168.0

    # szótag-időzítés: egy hosszabb, mély nyitány, majd gyorsuló hahota
    onsets, lengths = [], []
    t = 0.10
    onsets.append(t); lengths.append(0.44); t += 0.42            # "mwaaa"
    while t < dur - 0.4:
        onsets.append(t)
        lengths.append(rng.uniform(0.15, 0.22))
        t += rng.uniform(0.15, 0.21)

    nsyl = len(onsets)
    for k in range(nsyl):
        prog = k / max(nsyl - 1, 1)
        f_base = base_f0 * (1.0 - 0.20 * prog) + rng.uniform(-5, 5)   # globális leszállás
        syl = _ha_szotag(lengths[k], f_base, prog, 0.4 if k == 0 else 0.7)
        syl *= (1.0 - 0.45 * prog)                                    # a vége halkul
        idx = int(onsets[k] * SR)
        end = min(n, idx + len(syl))
        out[idx:end] += syl[:end - idx]

    tg = np.arange(n) / SR
    drone = 0.10 * np.sin(2 * np.pi * 55 * tg) * np.exp(-0.25 * tg)   # baljós moraj
    out = normalize(out + drone, 0.92)
    L = reverb(out, make_ir(1.2, 120, 5000), 0.36)                   # kísértetkastély-visszhang
    R = reverb(out, make_ir(1.2, 120, 5000), 0.36)
    return finalize(L, R, 0.92)


def gen_siker():
    """Siker — kísérteties, de feloldódó akkord, csillámló felhangokkal (győzelem)."""
    dur = 2.2
    n = int(SR * dur)
    tt = np.arange(n) / SR

    def pad(freqs, detune=0.004):
        s = np.zeros(n)
        for f in freqs:
            for d in (1 - detune, 1 + detune):
                s += np.sin(2 * np.pi * f * d * tt + rng.uniform(0, 6))
        return s / (np.max(np.abs(s)) + 1e-9)

    ch1 = pad([220.0, 261.6, 329.6])                   # Am (komor)
    ch2 = pad([261.6, 329.6, 392.0, 523.25])           # C-dúr (fényes feloldás)
    xf = np.clip((tt - 0.6) / 1.0, 0, 1)
    chord = ch1 * (1 - xf) + ch2 * xf
    shimmer = 0.15 * np.sin(2 * np.pi * 1046.5 * tt) * (0.5 + 0.5 * np.sin(2 * np.pi * 5 * tt))
    trem = 0.7 + 0.3 * np.sin(2 * np.pi * 4 * tt)
    attack = np.minimum(1, tt / 0.25)
    rel = np.minimum(1, (dur - tt) / 0.7)
    body = normalize((chord * trem + shimmer) * attack * rel, 0.72)
    L = reverb(body, make_ir(1.2, 200, 7000), 0.35)
    R = reverb(body, make_ir(1.2, 200, 7000), 0.35)
    return finalize(L, R, 0.72)


GENERATORS = [
    ("nyikorgas.wav", gen_nyikorgas),
    ("lanc.wav", gen_lanc),
    ("suttogas.wav", gen_suttogas),
    ("szel.wav", gen_szel),
    ("szivveres.wav", gen_szivveres),
    ("reccsenes.wav", gen_reccsenes),
    ("kacaj.wav", gen_kacaj),
    ("siker.wav", gen_siker),
]


def main():
    print("Igenyes akasztofa hangok generalasa ({}):".format(OUT_DIR))
    for name, fn in GENERATORS:
        L, R = fn()
        write_wav(name, L, R)
    print("Kesz. Minden hang elkeszult.")


if __name__ == "__main__":
    main()
