#!/usr/bin/env python3
"""
build_audio_mix.py — Generator Audio 4-Lapis Prosedural (Zero External Downloads)
Menghasilkan projects/bendungan/audio/mix_audio.wav (VO + Ambience + SFX + BGM)
tersinkron presisi ke timestamp bendungan.mp3 dan dinormalisasi oleh render.sh ke -14 LUFS.
"""
import os
import subprocess
import numpy as np
import wave

SR = 48000
VOICE_IN = "projects/bendungan/voice.mp3"
OUT_WAV = "projects/bendungan/audio/mix_audio.wav"
os.makedirs(os.path.dirname(OUT_WAV), exist_ok=True)


def load_voice_mono(path, sr=SR):
    pcm = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", path,
        "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", str(sr), "-"
    ])
    return np.frombuffer(pcm, dtype=np.float32)


def add_stereo(mix, t_sec, sig, gain=1.0, pan=0.0):
    i0 = int(t_sec * SR)
    if i0 >= mix.shape[0] or i0 + len(sig) <= 0:
        return
    if i0 < 0:
        sig = sig[-i0:]
        i0 = 0
    end = min(mix.shape[0], i0 + len(sig))
    n = end - i0
    gl = gain * np.sqrt(max(0.0, 0.5 * (1.0 - pan)))
    gr = gain * np.sqrt(max(0.0, 0.5 * (1.0 + pan)))
    mix[i0:end, 0] += sig[:n] * gl
    mix[i0:end, 1] += sig[:n] * gr


def lowpass(x, alpha=0.08):
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += alpha * (x[i] - acc)
        y[i] = acc
    return y


def make_whoosh(dur=0.45):
    n = int(dur * SR)
    t = np.linspace(0, 1, n, dtype=np.float32)
    rng = np.random.default_rng(42)
    noise = rng.standard_normal(n).astype(np.float32)
    env = np.sin(np.pi * t) ** 1.8
    # Sweep warna noise ringan
    return lowpass(noise, 0.12) * env * 1.4


def make_crack_boom(dur=0.95):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, dtype=np.float32)
    rng = np.random.default_rng(7)
    noise = rng.standard_normal(n).astype(np.float32)
    # Snap retak tajam di awal + bass boom dalam
    snap = lowpass(noise, 0.45) * np.exp(-t * 16.0)
    boom = np.sin(2 * np.pi * (88 * np.exp(-t * 2.8)) * t) * np.exp(-t * 4.2)
    return (snap * 0.75 + boom * 0.95).astype(np.float32)


def make_chime(freq=587.33, dur=0.55):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, dtype=np.float32)
    s = (
        np.sin(2 * np.pi * freq * t) * 0.65
        + np.sin(2 * np.pi * (freq * 1.5) * t) * 0.25
        + np.sin(2 * np.pi * (freq * 2.0) * t) * 0.12
    )
    env = np.minimum(1.0, t / 0.015) * np.exp(-t * 5.2)
    return (s * env).astype(np.float32)


def make_slide(dur=1.6):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, dtype=np.float32)
    rng = np.random.default_rng(99)
    n1 = lowpass(rng.standard_normal(n).astype(np.float32), 0.05)
    hum = np.sin(2 * np.pi * (75 + 15 * t) * t) * 0.35
    env = np.sin(np.pi * t / dur)
    return ((n1 * 0.8 + hum) * env).astype(np.float32)


def make_power_on(dur=1.8):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, dtype=np.float32)
    # Akor hangat naik perlahan
    s = (
        np.sin(2 * np.pi * 220 * t) * 0.35
        + np.sin(2 * np.pi * 329.63 * t) * 0.30
        + np.sin(2 * np.pi * 440 * t) * 0.28
        + np.sin(2 * np.pi * 554.37 * t) * 0.22
    )
    env = np.minimum(1.0, t / 0.25) * np.exp(-t * 1.15)
    return (s * env).astype(np.float32)


def main():
    vo = load_voice_mono(VOICE_IN, SR)
    n = len(vo)
    dur = n / SR
    print(f"Loaded VO: {dur:.2f}s ({n} samples)")

    mix = np.zeros((n, 2), dtype=np.float32)

    # Layer 1: Voiceover utama (mono center, jernih)
    vo_rms = np.sqrt(np.mean(vo ** 2)) + 1e-6
    vo_norm = vo * (0.20 / vo_rms)
    mix[:, 0] += vo_norm
    mix[:, 1] += vo_norm

    # Hitung envelope VO untuk sidechain ducking halus pada BGM
    win = int(0.08 * SR)
    vo_abs = np.abs(vo_norm)
    vo_env = np.convolve(vo_abs, np.ones(win, dtype=np.float32) / win, mode="same")
    duck = np.clip(1.0 - vo_env * 2.2, 0.38, 1.0)

    # Layer 2: Ambience sungai & hujan lembut
    rng = np.random.default_rng(123)
    raw_river = lowpass(rng.standard_normal(n).astype(np.float32), 0.04)
    raw_rain = lowpass(rng.standard_normal(n).astype(np.float32), 0.18)
    t_all = np.arange(n, dtype=np.float32) / SR

    river_mask = np.ones(n, dtype=np.float32) * 0.55
    # Saat sungai kering di shot 03 (16s-21.8s) kecilkan gemuruh sungai
    dry_idx = (t_all >= 16.0) & (t_all <= 21.8)
    river_mask[dry_idx] = 0.14
    rain_mask = np.where((t_all >= 60.2) & (t_all <= 78.5), 1.0, 0.0).astype(np.float32)
    rain_mask = np.convolve(rain_mask, np.ones(int(0.5 * SR)) / int(0.5 * SR), mode="same")

    amb = raw_river * river_mask * 0.055 + raw_rain * rain_mask * 0.045
    mix[:, 0] += amb * 0.95
    mix[:, 1] += amb * 1.05

    # Layer 3: SFX presisi mengikuti timestamp words.json
    whoosh = make_whoosh()
    for ts in [7.0, 14.0, 21.8, 42.5, 60.2, 78.5]:
        add_stereo(mix, ts - 0.18, whoosh, gain=0.16, pan=0.0)

    crack = make_crack_boom()
    add_stereo(mix, 5.0, crack, gain=0.32, pan=0.0)    # "jebol!"
    add_stereo(mix, 25.8, crack, gain=0.22, pan=-0.1)  # tembok tipis retak

    # Percikan lembut adukan beton jatuh di shot 02
    plop = make_whoosh(0.24)
    for ts in [8.4, 9.6, 10.9, 12.1]:
        add_stereo(mix, ts, plop, gain=0.09, pan=0.15)

    # Hydraulic gate buka spillway & tutup terowongan pengalih
    slide = make_slide(1.8)
    add_stereo(mix, 67.0, slide, gain=0.16, pan=-0.2)
    add_stereo(mix, 78.5, slide, gain=0.16, pan=-0.25)

    # Chime progres milestone (naik nada tiap progres!)
    for ts, f in [(20.0, 523.25), (41.2, 587.33), (59.08, 659.25), (77.2, 783.99), (89.62, 1046.5)]:
        add_stereo(mix, ts, make_chime(f), gain=0.18, pan=0.0)

    # Power-on chord saat lampu bendungan menyala
    add_stereo(mix, 87.3, make_power_on(), gain=0.20, pan=0.0)

    # Layer 4: BGM dokumenter hangat super halus (sidechain ducking)
    chord_freqs = [
        (130.81, 196.00, 261.63),  # C
        (146.83, 220.00, 261.63),  # Dm7
        (110.00, 164.81, 220.00),  # Am
        (174.61, 220.00, 261.63),  # F
    ]
    bgm = np.zeros(n, dtype=np.float32)
    bar_len = 4.0
    for b in range(int(np.ceil(dur / bar_len))):
        i0 = int(b * bar_len * SR)
        i1 = min(n, int((b + 1) * bar_len * SR))
        tb = np.arange(i1 - i0, dtype=np.float32) / SR
        f1, f2, f3 = chord_freqs[b % len(chord_freqs)]
        pad = (
            np.sin(2 * np.pi * f1 * tb) * 0.45
            + np.sin(2 * np.pi * f2 * tb) * 0.30
            + np.sin(2 * np.pi * f3 * tb) * 0.25
        )
        # Fade halus antar akor
        env = np.minimum(1.0, tb / 0.35) * np.minimum(1.0, (tb[-1] - tb) / 0.35 + 1e-4)
        bgm[i0:i1] += pad * env * 0.036

    bgm *= duck
    mix[:, 0] += bgm * 0.96
    mix[:, 1] += bgm * 1.04

    # Soft limiter agar bebas clipping sebelum loudnorm FFmpeg
    peak = np.max(np.abs(mix))
    if peak > 0.70:
        mix *= (0.70 / peak)

    pcm16 = (np.clip(mix, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(OUT_WAV, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm16.tobytes())

    print(f"OK: Audio 4-lapis tersimpan -> {OUT_WAV} ({dur:.2f}s, peak={peak:.2f})")


if __name__ == "__main__":
    main()