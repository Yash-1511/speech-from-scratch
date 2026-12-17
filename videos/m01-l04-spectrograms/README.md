# Spectrograms pilot video (m01-l04)

A 3½-minute explainer for the Spectrograms lesson (`site/src/lessons/sound/spectrograms/`), drawn with [ManimCE](https://www.manim.community/). It follows the lesson's arc: a waveform that hides its notes, a guess about what 25 ms shows, the window, the FFT of one window, columns stacked into a spectrogram, a guess about the chord, a guess about short windows, the trade-off, and a recap that ends on the next lesson's question. There are three "Pause and guess" cards, each held for 3.5 s.

- `scene.py`: the scene. It rebuilds the lesson's tune with numpy (same notes, overtones, fades and taps as `sounds.ts`), so every waveform, bar chart and spectrogram is computed from real audio. The tune plays at the moments the captions say "listen".
- `script.md`: the narration, one caption cue per line with its length in seconds. The scene reads it and burns the captions in, and it fails if an animation runs past its cue. Edit the text or the seconds there, not in `scene.py`.

## Render

You need `ffmpeg`, `cairo`, `pango` and `pkg-config` on the system (`brew install ffmpeg cairo pango pkg-config` on macOS). LaTeX is not needed. From the repo root:

```sh
OMP_NUM_THREADS=2 MKL_NUM_THREADS=2 uv run --extra video --inexact \
  manim -qm --disable_caching videos/m01-l04-spectrograms/scene.py SpectrogramsPilot -o spectrograms-pilot
```

The video lands at `videos/m01-l04-spectrograms/out/spectrograms-pilot.mp4` (720p30, about 4 minutes to render on a laptop). Use `-ql` for a quick 480p15 draft, or `-qh` for 1080p. `--inexact` stops uv from removing other extras (notebooks, serve) from the shared `.venv`. Everything in `out/` (the mp4, Manim's partial files and the two `.wav` files the scene writes) is ignored by git.

Text uses Inter when it is installed and falls back to Helvetica Neue.

## Check the layout

Agent-made Manim videos tend to have overlapping or clipped text, so look at the frames before anyone watches the video:

```sh
mkdir -p /tmp/frames
ffmpeg -v error -i videos/m01-l04-spectrograms/out/spectrograms-pilot.mp4 -vf fps=1 /tmp/frames/f%03d.png
ffmpeg -v error -framerate 1 -i /tmp/frames/f%03d.png -vf "scale=640:-1,tile=3x3" /tmp/frames/sheet%02d.png
```

Each contact sheet shows nine seconds.

## Voiceover later

The captions are written to be spoken. To add a voice, record `script.md` cue by cue (each cue's seconds is its slot) and mix the track in with ffmpeg, or switch the scene to manim-voiceover and let the recording set each cue's length.
