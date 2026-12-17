#!/usr/bin/env python3
"""Builds the audio track of a simulator video from audio-events.txt.

The simulator has no sound card, so instead of recording sound it writes down what
would be heard on every frame:
    fps <n>                                   video frame rate
    length <seconds>                          video length
    seg <video s> <file s> <dur s> <vol> <path>   a piece of a song track (Inst, Voices...)
    snd <id> <video s> <vol> <path>           a sound that started (countdown, script sounds...)
    stop <id> <video s>                       that sound was cut by the game before its end
This script mixes those files at the right times into one WAV.

Usage: mkaudio.py <audio-events.txt> <out.wav>
"""
import subprocess
import sys
import wave

import numpy as np

RATE = 44100


def decode(path, cache={}):
    if path not in cache:
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(RATE), "-"],
            capture_output=True,
        )
        if raw.returncode != 0:
            print(f"mkaudio: could not read {path}: {raw.stderr.decode().strip()}")
            cache[path] = np.zeros((0, 2), np.float32)
        else:
            cache[path] = np.frombuffer(raw.stdout, np.float32).reshape(-1, 2)
    return cache[path]


def add(mix, start, data, vol):
    a = int(round(start * RATE))
    if a < 0:
        data, a = data[-a:], 0
    n = min(len(data), len(mix) - a)
    if n > 0:
        mix[a:a + n] += data[:n] * vol


def main(events_file, out_file):
    length = 0.0
    segs, sounds, stops = [], {}, {}
    with open(events_file, encoding="utf-8") as f:
        for line in f:
            parts = line.rstrip("\n").split(" ")
            kind = parts[0]
            if kind == "length":
                length = float(parts[1])
            elif kind == "seg":
                segs.append((float(parts[1]), float(parts[2]), float(parts[3]), float(parts[4]), " ".join(parts[5:])))
            elif kind == "snd":
                sounds[parts[1]] = (float(parts[2]), float(parts[3]), " ".join(parts[4:]))
            elif kind == "stop":
                stops[parts[1]] = float(parts[2])

    mix = np.zeros((int(length * RATE) + RATE, 2), np.float32)
    for vstart, fstart, dur, vol, path in segs:
        data = decode(path)
        a = int(round(fstart * RATE))
        add(mix, vstart, data[a:a + int(round(dur * RATE))], vol)
    for sid, (vstart, vol, path) in sounds.items():
        data = decode(path)
        if sid in stops:
            data = data[: max(0, int((stops[sid] - vstart) * RATE))]
        add(mix, vstart, data, vol)

    mix = mix[: int(length * RATE)]
    peak = float(np.abs(mix).max()) if len(mix) else 0
    if peak > 1:  # several loud tracks together: lower everything instead of clipping
        mix /= peak
    pcm = (np.clip(mix, -1, 1) * 32767).astype("<i2")
    with wave.open(out_file, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(pcm.tobytes())
    print(f"mkaudio: {len(segs)} song pieces, {len(sounds)} sounds, {length:.2f}s -> {out_file}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
