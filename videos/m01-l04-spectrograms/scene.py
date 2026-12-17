"""Pilot explainer for lesson m01-l04 (Spectrograms), drawn with ManimCE.

Render from the repo root (see README.md):

    uv run --extra video --inexact manim -qm videos/m01-l04-spectrograms/scene.py SpectrogramsPilot -o spectrograms-pilot

Captions and their timing come from script.md next to this file.
"""

from __future__ import annotations

import re
import textwrap
from contextlib import contextmanager
from pathlib import Path

import manimpango
import numpy as np
import soundfile as sf
from manim import (
    DOWN, LEFT, PI, RIGHT, UL, UP,
    AnimationGroup, Circle, FadeIn, FadeOut, Group, ImageMobject, Line, Polygon, Rectangle,
    RoundedRectangle, Scene, Text, Triangle, VGroup, VMobject, ValueTracker,
    always_redraw, config, linear, smooth,
)

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
OUT.mkdir(exist_ok=True)
config.media_dir = str(OUT / "media")
config.video_dir = str(OUT)
config.background_color = "#0f0f10"

# Site dark theme (site/src/styles/tokens.css).
BG = "#0f0f10"
RAISED = "#18181b"
INK = "#ececee"
INK_SOFT = "#b4b4bb"
INK_MUTE = "#8b8b93"
RULE = "#3a3a40"
BLUE = "#6ea8ff"
BLUE_SOLID = "#2563eb"
VIOLET = "#b39dff"
HEAT = ["#0f0f10", "#10224a", "#2160dc", "#6ea8ff", "#e3eeff"]
FONT = "Inter" if "Inter" in manimpango.list_fonts() else "Helvetica Neue"

# The lesson's tune (site/src/lessons/sound/spectrograms/sounds.ts).
SR = 16000
PARTS = [("C4", 0.0, 0.45, (262,)), ("E4", 0.45, 0.9, (330,)), ("G4", 0.9, 1.35, (392,)), ("C5 + E5", 1.35, 1.95, (523, 659))]
TAPS = [0.3, 0.75, 1.6]
WIN, HOP, NFFT = 400, 160, 512
WINDOW_CHOICES = [4, 8, 16, 32, 64, 128]


def fade(x, seconds):
    x = x.copy()
    n = min(int(seconds * SR), len(x) // 2)
    g = np.arange(n) / n
    x[:n] *= g
    x[len(x) - n:] *= g[::-1]
    return x


def note(freq, duration):
    t = np.arange(round(duration * SR)) / SR
    x = sum(a * np.sin(2 * np.pi * k * freq * t) for k, a in ((1, 0.5), (2, 0.2), (3, 0.08)))
    return fade(x, 0.015)


def melody():
    chord = fade(note(523, 0.6) + note(659, 0.6), 0.015)
    x = np.concatenate([note(262, 0.45), note(330, 0.45), note(392, 0.45), chord])
    return 0.85 * x / np.abs(x).max()


def melody_with_taps():
    x = melody()
    for t in TAPS:
        rng = np.random.default_rng(round(t * 100))
        tap = fade(0.9 * (2 * rng.random(96) - 1), 0.001)
        i = round(t * SR)
        x[i:i + len(tap)] += tap
    return x


MELODY = melody()
TAPPED = melody_with_taps()
DUR = len(MELODY) / SR
sf.write(OUT / "tune.wav", MELODY, SR)
sf.write(OUT / "tune-taps.wav", TAPPED, SR)


def stft_power(x, win, hop, nfft, center):
    if center:
        x = np.pad(x, win // 2)
    shape = np.hanning(win)
    starts = range(0, len(x) - win + 1, hop)
    return np.stack([np.abs(np.fft.rfft(x[s:s + win] * shape, n=nfft)) ** 2 for s in starts])


def to_unit_db(power, top_db):
    db = 10 * np.log10(np.maximum(power, 1e-12) / power.max())
    return np.clip((db + top_db) / top_db, 0, 1)


def heat_rgb(v):
    stops = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in HEAT], dtype=float)
    pos = np.linspace(0, 1, len(HEAT))
    return np.stack([np.interp(v, pos, stops[:, k]) for k in range(3)], axis=-1).astype(np.uint8)


def heat_hex(v):
    r, g, b = heat_rgb(np.array([v]))[0]
    return f"#{r:02x}{g:02x}{b:02x}"


def spectrogram_pixels(x, win, center, top_db, fmax=2500, width=1100, height=300, mel=False):
    nfft = 1 << (win - 1).bit_length()
    level = to_unit_db(stft_power(x, win, HOP, nfft, center), top_db)
    t = (np.arange(width) + 0.5) / width * DUR
    frame = np.round((t * SR - (0 if center else win / 2)) / HOP).astype(int).clip(0, len(level) - 1)
    up = (height - 1 - np.arange(height)) / (height - 1)
    # Mel spacing (HTK formula) gives the low frequencies more rows, as the lesson's axis switch does.
    f = 700 * (10 ** (up * np.log10(1 + fmax / 700)) - 1) if mel else up * fmax
    row = np.round(f / (SR / nfft)).astype(int)
    return heat_rgb(level[frame][:, row].T)


MAIN_PIXELS = spectrogram_pixels(MELODY, WIN, center=False, top_db=70)
FULL_PIXELS = spectrogram_pixels(MELODY, WIN, center=False, top_db=70, fmax=8000)
MEL_PIXELS = spectrogram_pixels(MELODY, WIN, center=False, top_db=70, fmax=8000, mel=True)
TAP_PIXELS = {ms: spectrogram_pixels(TAPPED, round(ms / 1000 * SR), center=True, top_db=60) for ms in WINDOW_CHOICES}
WINDOW_MAGS = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(MELODY, WIN)[::HOP] * np.hanning(WIN), n=NFFT))
MAG_MAX = WINDOW_MAGS.max()


def note_at(t):
    return next(p for p in PARTS if p[1] <= t < p[2])


# Layout, in Manim units (the 720p frame is 14.2 x 8). The waveform and the
# spectrogram share one time axis so the window lines up with its column.
L, R = -5.6, 6.0
WAVE_Y, WAVE_H = 2.15, 0.62
SPEC_B, SPEC_T = -2.15, 0.95
FMAX = 2500


def tx(t):
    return L + (R - L) * t / DUR


def fy(freq):
    return SPEC_B + (SPEC_T - SPEC_B) * freq / FMAX


def label(text, size=20, color=INK_SOFT, weight="NORMAL"):
    return Text(text, font=FONT, font_size=size, color=color, weight=weight)


def wave_shape(x, y0, half_h, x0=L, x1=R, cols=700, color=BLUE):
    edges = np.linspace(0, len(x), cols + 1).astype(int)
    hi = np.array([x[a:b].max() for a, b in zip(edges[:-1], edges[1:])])
    lo = np.array([x[a:b].min() for a, b in zip(edges[:-1], edges[1:])])
    xs = np.linspace(x0, x1, cols)
    top = [[xs[i], y0 + hi[i] * half_h, 0] for i in range(cols)]
    bottom = [[xs[i], y0 + lo[i] * half_h, 0] for i in reversed(range(cols))]
    return Polygon(*top, *bottom, stroke_width=0, fill_color=color, fill_opacity=1)


def curve(samples, x0, x1, y0, half_h, color=BLUE, width=3):
    xs = np.linspace(x0, x1, len(samples))
    return VMobject(stroke_color=color, stroke_width=width).set_points_as_corners(
        [[x, y0 + s * half_h, 0] for x, s in zip(xs, samples)])


def image(pixels, x0, x1, y0, y1):
    img = ImageMobject(pixels)
    img.stretch_to_fit_width(x1 - x0).stretch_to_fit_height(y1 - y0)
    return img.move_to([(x0 + x1) / 2, (y0 + y1) / 2, 0])


def bars(start, x0, x1, base, height, n=81):
    i0 = round(start * SR)
    mags = np.abs(np.fft.rfft(MELODY[i0:i0 + WIN] * np.hanning(WIN), n=NFFT))[:n] / MAG_MAX
    step = (x1 - x0) / (n - 1)
    return VGroup(*[
        Rectangle(width=step * 0.7, height=max(m * height, 0.01), stroke_width=0, fill_color=BLUE, fill_opacity=1)
        .move_to([x0 + i * step, base + max(m * height, 0.01) / 2, 0])
        for i, m in enumerate(mags)
    ])


def frame_box(x0, x1, y0, y1, color=RULE):
    return Rectangle(width=x1 - x0, height=y1 - y0, stroke_color=color, stroke_width=1.5).move_to(
        [(x0 + x1) / 2, (y0 + y1) / 2, 0])


CUE = re.compile(r"^- ([\d.]+) \| (.+)$")
HEADING = re.compile(r"^## \d+\. (.+?) \[([\w-]+)\]")


def load_script(path):
    titles, cues, scene = {}, [], None
    for line in path.read_text().splitlines():
        if m := HEADING.match(line):
            titles[m[2]] = m[1]
            scene = m[2]
        elif m := CUE.match(line):
            cues.append((scene, float(m[1]), m[2]))
    return titles, cues


class SpectrogramsPilot(Scene):
    def construct(self):
        self.titles, self.cues = load_script(HERE / "script.md")
        self.caption = VGroup()
        self.header = VGroup()
        self.header_id = None
        for part in (self.problem, self.predict_window, self.window, self.fft, self.stack,
                     self.predict_chord, self.read, self.predict_tradeoff, self.tradeoff, self.recap):
            part()
        assert not self.cues, f"script.md has cues no scene played: {self.cues}"

    # Captions, headers and pause cards

    def next_cue(self, scene):
        sid, secs, text = self.cues.pop(0)
        assert sid == scene, f"expected a cue for {scene}, script.md has {sid}: {text}"
        if sid != self.header_id:
            self.header_id = sid
            self.remove(self.header)
            self.header = label(self.titles[sid], 22, INK_MUTE).to_corner(UL, buff=0.4)
            self.add(self.header)
        return secs, text

    def set_caption(self, text):
        self.remove(self.caption)
        lines = textwrap.wrap(text, 68)
        self.caption = VGroup(*[label(t, 27, INK) for t in lines]).arrange(DOWN, buff=0.14)
        self.caption.move_to([0, -3.3, 0])
        self.add(self.caption)

    @contextmanager
    def cue(self, scene):
        secs, text = self.next_cue(scene)
        assert text != "(pause)", f"{scene}: script.md has a pause where the scene expects a caption"
        self.set_caption(text)
        start = self.renderer.time
        yield
        left = secs - (self.renderer.time - start)
        assert left > -0.05, f"{scene}: animation runs {-left:.2f} s past its cue: {text}"
        if left > 0.01:
            self.wait(left)

    def pause_card(self, scene, question, choices=()):
        secs, text = self.next_cue(scene)
        assert text == "(pause)", f"{scene}: expected (pause) in script.md, found: {text}"
        dim = Rectangle(width=config.frame_width + 1, height=5.9, stroke_width=0, fill_color=BG, fill_opacity=0.82).move_to([0, 0.45, 0])
        head = label("Pause and guess", 30, VIOLET, "SEMIBOLD")
        ask = label(question, 28, INK)
        rows = [head, ask]
        if choices:
            pills = VGroup()
            for c in choices:
                t = label(c, 24, INK)
                pills.add(VGroup(RoundedRectangle(corner_radius=0.22, width=t.width + 0.6, height=0.56, stroke_color=RULE, stroke_width=2,
                                                  fill_color=BG, fill_opacity=1).move_to(t), t))
            rows.append(pills.arrange(RIGHT, buff=0.3))
        content = VGroup(*rows).arrange(DOWN, buff=0.38)
        width = max(content.width + 1.2, 7)
        track = Line(LEFT * (width - 1.2) / 2, RIGHT * (width - 1.2) / 2, stroke_color=RULE, stroke_width=4)
        content.add(track)
        content.arrange(DOWN, buff=0.38)
        card = RoundedRectangle(corner_radius=0.25, width=width, height=content.height + 0.9, stroke_color=VIOLET, stroke_width=2,
                                fill_color=RAISED, fill_opacity=1)
        group = VGroup(card, content).move_to([0, 0.45, 0])
        timer = Line(track.get_left(), track.get_right(), stroke_color=VIOLET, stroke_width=4)
        self.play(FadeIn(dim), FadeIn(group), FadeIn(timer), run_time=0.3)
        self.play(timer.animate.put_start_and_end_on(track.get_left(), track.get_left() + RIGHT * 0.001), run_time=secs - 0.6, rate_func=linear)
        self.play(FadeOut(dim), FadeOut(group), FadeOut(timer), run_time=0.3)

    # Shared figure parts

    def spectrogram_axes(self):
        ticks = VGroup()
        for f in range(0, FMAX + 1, 500):
            ticks.add(label(f"{f} Hz" if f == FMAX else str(f), 17, INK_MUTE).next_to([L, fy(f), 0], LEFT, buff=0.12))
        for t in (0, 0.5, 1.0, 1.5):
            ticks.add(label(f"{t:g} s", 17, INK_MUTE).next_to([tx(t), SPEC_B, 0], DOWN, buff=0.1))
        return VGroup(frame_box(L, R, SPEC_B, SPEC_T), ticks)

    # Scenes

    def problem(self):
        y0, half = 0.25, 1.7
        self.wave = wave_shape(MELODY, y0, half)
        drawn = ValueTracker(0)
        cover = always_redraw(lambda: Rectangle(width=max(R + 0.05 - tx(drawn.get_value()), 0.001), height=2 * half + 0.2, stroke_width=0,
                                                fill_color=BG, fill_opacity=1).move_to([(tx(drawn.get_value()) + R + 0.05) / 2, y0, 0]))
        span = label("1.95 s  ·  31 200 samples", 20, INK_MUTE).next_to([0, y0 - half, 0], DOWN, buff=0.35)
        with self.cue("problem"):
            self.add(self.wave, cover)
            self.add_sound(str(OUT / "tune.wav"))
            self.play(drawn.animate.set_value(DUR), run_time=DUR, rate_func=linear)
            self.remove(cover)
        with self.cue("problem"):
            self.play(FadeIn(span), run_time=0.6)
        ask = label("Which notes?", 30, VIOLET, "SEMIBOLD").next_to([0, y0 + half, 0], UP, buff=0.3)
        with self.cue("problem"):
            self.play(FadeIn(ask), run_time=0.5)
        head = Line([L, y0 - half, 0], [L, y0 + half, 0], stroke_color=INK, stroke_width=3)
        with self.cue("problem"):
            self.add(head)
            self.add_sound(str(OUT / "tune.wav"))
            self.play(head.animate.move_to([R, y0, 0]), run_time=DUR, rate_func=linear)
            self.remove(head)
        follow = label("Follow the line, moment by moment?", 30, VIOLET, "SEMIBOLD").move_to(ask)
        head = Line([L, y0 - half, 0], [L, y0 + half, 0], stroke_color=INK, stroke_width=3)
        with self.cue("problem"):
            self.play(FadeOut(ask), FadeIn(follow), run_time=0.5)
            self.add(head)
            self.play(head.animate.move_to([R, y0, 0]), run_time=3.5, rate_func=linear)
            self.remove(head)
        preview = image(MAIN_PIXELS, L, R, SPEC_B, SPEC_T)
        mystery = label("?", 60, VIOLET, "SEMIBOLD").move_to([tx(0.45), fy(1800), 0])
        with self.cue("problem"):
            self.play(FadeOut(follow), FadeOut(span),
                      self.wave.animate.stretch(WAVE_H / half, 1, about_point=[0, y0, 0]).shift(UP * (WAVE_Y - y0)), run_time=0.8)
            self.play(FadeIn(preview), run_time=1.0)
            self.play(FadeIn(mystery), preview.animate.set_opacity(0.3), run_time=0.8)
            self.wait(2.0)
            self.play(FadeOut(preview), FadeOut(mystery), run_time=0.8)

    def predict_window(self):
        with self.cue("predict-window"):
            pass
        self.pause_card("predict-window", "What will 25 ms of this sound look like?",
                        ["A jumble of wiggles", "One shape, repeating"])

    def window_parts(self, start):
        box = always_redraw(lambda: Rectangle(
            width=tx(start.get_value() + WIN / SR) - tx(start.get_value()), height=2 * WAVE_H + 0.3,
            stroke_color=BLUE_SOLID, stroke_width=4, fill_color=BLUE_SOLID, fill_opacity=0.35,
        ).move_to([tx(start.get_value() + WIN / SR / 2), WAVE_Y, 0]))
        return box

    def window(self):
        self.start = ValueTracker(0.5)
        self.box = self.window_parts(self.start)
        zx0, zx1, zy0, zy1 = -6.0, -0.4, -2.0, 0.7
        self.zoom_frame = frame_box(zx0, zx1, zy0, zy1, BLUE_SOLID)
        self.zoom_curve = always_redraw(lambda: curve(
            MELODY[round(self.start.get_value() * SR):round(self.start.get_value() * SR) + WIN] / 0.85,
            zx0 + 0.2, zx1 - 0.2, (zy0 + zy1) / 2, (zy1 - zy0) / 2 - 0.25))
        self.lens = always_redraw(lambda: VGroup(
            Line([tx(self.start.get_value()), WAVE_Y - WAVE_H - 0.15, 0], [zx0, zy1, 0], stroke_color=BLUE_SOLID, stroke_width=1.5),
            Line([tx(self.start.get_value() + WIN / SR), WAVE_Y - WAVE_H - 0.15, 0], [zx1, zy1, 0], stroke_color=BLUE_SOLID, stroke_width=1.5),
        ))
        self.zoom_label = label("25 ms  ·  400 samples", 18, INK_SOFT).next_to([zx0, zy0, 0], DOWN, buff=0.12, aligned_edge=LEFT)
        samples = label("400 samples", 20, INK_SOFT).next_to([tx(0.5 + WIN / SR / 2), WAVE_Y - WAVE_H - 0.15, 0], DOWN, buff=0.15)
        with self.cue("window"):
            self.play(FadeIn(self.box), run_time=0.6)
            self.play(FadeIn(samples), run_time=0.5)
        with self.cue("window"):
            self.play(FadeOut(samples), FadeIn(self.lens), FadeIn(self.zoom_frame), FadeIn(self.zoom_label), run_time=0.6)
            self.play(FadeIn(self.zoom_curve), run_time=1.0)
        with self.cue("window"):
            self.play(self.start.animate.set_value(1.1), run_time=2.5, rate_func=smooth)

    def fft(self):
        bx0, bx1, base, top = 0.6, 6.0, -1.85, 2.3
        self.bar_geom = (bx0, bx1, base, top)
        self.live_bars = always_redraw(lambda: bars(self.start.get_value(), bx0, bx1, base, top))
        axis = VGroup(Line([bx0 - 0.15, base, 0], [bx1 + 0.15, base, 0], stroke_color=RULE, stroke_width=2))
        for f in range(0, FMAX + 1, 500):
            axis.add(label(f"{f} Hz" if f == FMAX else str(f), 17, INK_MUTE).next_to([bx0 + (bx1 - bx0) * f / FMAX, base, 0], DOWN, buff=0.12))
        axis.add(label("energy", 17, INK_MUTE).move_to([bx1 - 0.3, base + top + 0.12, 0]))
        self.bar_axis = axis

        def peak():
            name, _, _, freqs = note_at(self.start.get_value() + WIN / SR / 2)
            b = bars(self.start.get_value(), bx0, bx1, base, top)
            tallest = max(b, key=lambda r: r.height)
            return label(f"{name}  ·  {freqs[0]} Hz", 20, VIOLET, "SEMIBOLD").next_to(tallest, UP, buff=0.12)

        self.peak = always_redraw(peak)
        with self.cue("fft"):
            self.play(FadeIn(axis), run_time=0.6)
            self.play(FadeIn(self.live_bars), run_time=1.2)
        with self.cue("fft"):
            pass
        with self.cue("fft"):
            self.play(FadeIn(self.peak), run_time=0.6)
        with self.cue("fft"):
            self.play(self.start.animate.set_value(0.2), run_time=3.5, rate_func=smooth)

    def stack(self):
        bx0, bx1, base, top = self.bar_geom
        still = bars(self.start.get_value(), bx0, bx1, base, top)
        self.remove(self.live_bars)
        self.add(still)
        heights = [r.height / top for r in still]
        self.spec = image(MAIN_PIXELS, L, R, SPEC_B, SPEC_T)
        axes = self.spectrogram_axes()
        swept = ValueTracker(0)
        cover = always_redraw(lambda: Rectangle(
            width=max(R + 0.02 - tx(swept.get_value()), 0.001), height=SPEC_T - SPEC_B + 0.02, stroke_width=0, fill_color=BG, fill_opacity=1,
        ).move_to([(tx(swept.get_value()) + R + 0.02) / 2, (SPEC_B + SPEC_T) / 2, 0]))
        col_x = tx(self.start.get_value() + WIN / SR / 2)
        with self.cue("stack"):
            self.play(FadeOut(self.zoom_curve), FadeOut(self.zoom_frame), FadeOut(self.lens), FadeOut(self.zoom_label),
                      FadeOut(self.peak), FadeOut(self.bar_axis), FadeIn(axes), run_time=0.6)
            self.play(still.animate.rotate(PI / 2).stretch_to_fit_height(SPEC_T - SPEC_B).stretch_to_fit_width(3.2)
                      .move_to([col_x + 1.6, (SPEC_B + SPEC_T) / 2, 0]), run_time=1.6)
            self.play(AnimationGroup(*[r.animate.set_fill(heat_hex(0.15 + 0.85 * h ** 0.35)) for r, h in zip(still, heights)]),
                      run_time=1.0)
            self.wait(0.6)
            self.play(still.animate.stretch_to_fit_width(tx(WIN / SR) - tx(0)).move_to([col_x, (SPEC_B + SPEC_T) / 2, 0]),
                      run_time=0.8)
        live = always_redraw(lambda: Rectangle(
            width=tx(WIN / SR) - tx(0), height=SPEC_T - SPEC_B, stroke_color=INK, stroke_width=2,
        ).move_to([tx(self.start.get_value() + WIN / SR / 2), (SPEC_B + SPEC_T) / 2, 0]))
        with self.cue("stack"):
            self.add(self.spec, cover, live)
            self.bring_to_front(axes)
            self.play(FadeOut(still), self.start.animate.set_value(0), run_time=0.6)
            self.play(self.start.animate.set_value(DUR - WIN / SR), swept.animate.set_value(DUR), run_time=6.0, rate_func=linear)
            self.remove(cover)
        hundred = VGroup(*[Line([tx(i * 0.01), SPEC_T + 0.06, 0], [tx(i * 0.01), SPEC_T + 0.16, 0], stroke_color=INK_SOFT, stroke_width=1)
                           for i in range(101)])
        hundred_label = label("1 s  =  100 columns", 18, INK_SOFT).next_to(hundred, RIGHT, buff=0.2)
        with self.cue("stack"):
            self.play(FadeOut(live), FadeOut(self.box), FadeIn(hundred), FadeIn(hundred_label), run_time=0.8)
        legend_bar = image(heat_rgb(np.linspace(1, 0, 200)[:, None].repeat(8, 1)), R + 0.25, R + 0.45, SPEC_B + 0.6, SPEC_T - 0.6)
        legend = Group(legend_bar,
                        label("loud", 16, INK_MUTE).next_to(legend_bar, UP, buff=0.08),
                        label("quiet", 16, INK_MUTE).next_to(legend_bar, DOWN, buff=0.08))
        names = VGroup(label("time →", 18, INK).next_to([tx(1.75), SPEC_B, 0], DOWN, buff=0.1),
                       label("frequency ↑", 18, INK).next_to([L, SPEC_T, 0], UP, buff=0.12).shift(LEFT * 0.6))
        with self.cue("stack"):
            self.play(FadeOut(hundred), FadeOut(hundred_label), FadeIn(names), *[FadeIn(m) for m in legend], run_time=0.8)

    def predict_chord(self):
        with self.cue("predict-chord"):
            pass
        self.pause_card("predict-chord", "Which part of the picture is the chord?")

    def read(self):
        marks, names = VGroup(), VGroup()
        for name, t0, t1, freqs in PARTS:
            for f in freqs:
                marks.add(Rectangle(width=tx(t1) - tx(t0) - 0.16, height=0.15, stroke_color=VIOLET, stroke_width=2.5)
                          .move_to([tx((t0 + t1) / 2), fy(f), 0]))
            names.add(label(name, 22, VIOLET, "SEMIBOLD").move_to([tx((t0 + t1) / 2), SPEC_T + 0.32, 0]))
        with self.cue("read"):
            self.play(FadeOut(self.wave), run_time=0.6)
            for i in range(3):
                self.play(FadeIn(names[i]), FadeIn(marks[i]), run_time=0.7)
        with self.cue("read"):
            self.play(FadeIn(names[3]), FadeIn(marks[3]), FadeIn(marks[4]), run_time=0.8)
        over = label("overtones", 18, INK).move_to([tx(0.225), fy(1500), 0])
        arrows = VGroup(*[Line(over.get_bottom() + DOWN * 0.08, [tx(0.225), fy(f) + 0.12, 0], stroke_color=INK_SOFT, stroke_width=1.5)
                          for f in (786,)])
        with self.cue("read"):
            self.play(FadeOut(marks), FadeIn(over), FadeIn(arrows), run_time=0.8)
        head = Line([L, SPEC_B, 0], [L, SPEC_T, 0], stroke_color=INK, stroke_width=3)
        with self.cue("read"):
            self.play(FadeOut(over), FadeOut(arrows), run_time=0.5)
            self.add(head)
            self.add_sound(str(OUT / "tune.wav"))
            self.play(head.animate.move_to([R, (SPEC_B + SPEC_T) / 2, 0]), run_time=DUR, rate_func=linear)
            self.remove(head)
        self.note_names = names

    def slider_parts(self, index):
        y = 2.55
        xs = [-2.5 + i for i in range(len(WINDOW_CHOICES))]
        track = VGroup(Line([xs[0], y, 0], [xs[-1], y, 0], stroke_color=RULE, stroke_width=4))
        for x, ms in zip(xs, WINDOW_CHOICES):
            track.add(Circle(radius=0.05, stroke_width=0, fill_color=INK_MUTE, fill_opacity=1).move_to([x, y, 0]))
            track.add(label(str(ms), 17, INK_MUTE).move_to([x, y - 0.34, 0]))
        track.add(label("Window", 20, INK_SOFT).next_to([xs[0], y, 0], LEFT, buff=0.45))
        knob = always_redraw(lambda: Circle(radius=0.14, stroke_color=BG, stroke_width=3, fill_color=VIOLET, fill_opacity=1)
                             .move_to([-2.5 + index.get_value(), y, 0]))
        value = always_redraw(lambda: label(f"{WINDOW_CHOICES[round(index.get_value())]} ms", 22, INK, "SEMIBOLD")
                              .next_to([xs[-1], y, 0], RIGHT, buff=0.45))
        return track, knob, value

    def readouts(self, ms):
        time = "Sharp. Each tap is a thin line." if ms <= 8 else "Good. The taps are still clear." if ms <= 32 else "Blurred. The taps smear sideways."
        freq = ("Blurred. The notes melt into thick bands." if ms <= 8 else "Good. Each note is its own line." if ms <= 32
                else "Sharp. Notes and overtones are thin lines.")
        left = VGroup(label("Time", 19, INK_MUTE), label(time, 19, INK)).arrange(RIGHT, buff=0.18)
        right = VGroup(label("Frequency", 19, INK_MUTE), label(freq, 19, INK)).arrange(RIGHT, buff=0.18)
        left.move_to([0, 1.62, 0]).align_to([L, 0, 0], LEFT)
        right.move_to([0, 1.62, 0]).align_to([0.6, 0, 0], LEFT)
        return VGroup(left, right)

    def predict_tradeoff(self):
        self.win_index = ValueTracker(3)
        track, knob, value = self.slider_parts(self.win_index)
        self.slider = VGroup(track, knob, value)
        self.tap_spec = image(TAP_PIXELS[32], L, R, SPEC_B, SPEC_T)
        taps = VGroup()
        for t in TAPS:
            taps.add(Triangle(stroke_width=0, fill_color=VIOLET, fill_opacity=1).scale(0.09).rotate(PI).move_to([tx(t), SPEC_T + 0.16, 0]))
        taps.add(label("taps", 18, VIOLET).next_to(taps[2], RIGHT, buff=0.15))
        self.taps = taps
        self.read_row = self.readouts(32)
        with self.cue("predict-tradeoff"):
            self.play(FadeOut(self.note_names), FadeIn(self.tap_spec), FadeIn(taps), FadeIn(track), FadeIn(knob), FadeIn(value), run_time=1.0)
            self.remove(self.spec)
            self.add_sound(str(OUT / "tune-taps.wav"))
        with self.cue("predict-tradeoff"):
            pass
        self.pause_card("predict-tradeoff", "Shrink the window from 32 ms to 4 ms. What gets sharper?",
                        ["The taps", "The notes", "Both"])

    def set_window(self, index, run_time=0.7):
        ms = WINDOW_CHOICES[index]
        new = image(TAP_PIXELS[ms], L, R, SPEC_B, SPEC_T)
        row = self.readouts(ms)
        self.play(FadeOut(self.read_row), run_time=0.15)
        self.play(FadeIn(new), FadeOut(self.tap_spec), FadeIn(row), self.win_index.animate.set_value(index), run_time=run_time - 0.15)
        self.tap_spec, self.read_row = new, row

    def tradeoff(self):
        with self.cue("tradeoff"):
            self.play(FadeIn(self.read_row), run_time=0.4)
            for i in (2, 1, 0):
                self.set_window(i)
        with self.cue("tradeoff"):
            pass
        with self.cue("tradeoff"):
            for i in (1, 2, 3, 4, 5):
                self.set_window(i, 0.6)
        with self.cue("tradeoff"):
            self.set_window(4)
            self.set_window(3)
        with self.cue("tradeoff"):
            pass

    def recap(self):
        everything = [m for m in self.mobjects if m not in (self.caption, self.header)]
        self.play(*[FadeOut(m) for m in everything], run_time=0.6)
        tx0, tx1, h = 1.6, 5.9, 0.85
        ys = [2.5, 1.4, 0.3, -0.8, -1.9]
        g = bars(1.1, tx0, tx1, ys[2] - h / 2, h)
        thumbs = [
            wave_shape(MELODY, ys[0], h / 2 / 0.85, tx0, tx1, cols=400),
            VGroup(frame_box(tx0, tx1, ys[1] - h / 2, ys[1] + h / 2, BLUE_SOLID),
                   curve(MELODY[8000:8000 + WIN] / 0.85, tx0 + 0.1, tx1 - 0.1, ys[1], h / 2 - 0.08, width=2)),
            g,
            image(MAIN_PIXELS, tx0, tx1, ys[3] - h / 2, ys[3] + h / 2),
            image(TAP_PIXELS[4], tx0, tx1, ys[4] - h / 2, ys[4] + h / 2),
        ]
        texts = [
            "Waveform: pressure, but no notes",
            "Window: 25 ms, one steady shape",
            "FFT: 257 bars, one per frequency",
            "Spectrogram: each note a flat line",
            "4 ms window: sharp taps, blurred notes",
        ]
        rows = []
        for y, text, thumb in zip(ys, texts, thumbs):
            rows.append((label(text, 26, INK).move_to([-2.6, y, 0]).align_to([-6.4, 0, 0], LEFT), thumb))
        for i, (text, thumb) in enumerate(rows):
            with self.cue("recap"):
                self.play(FadeIn(text), FadeIn(thumb), *[rows[j][0].animate.set_opacity(0.35) for j in range(i)], run_time=0.8)
        full = image(FULL_PIXELS, L, R, SPEC_B, SPEC_T)
        squashed = image(MEL_PIXELS, L, R, SPEC_B, SPEC_T)
        ticks = VGroup(frame_box(L, R, SPEC_B, SPEC_T),
                       label("0", 17, INK_MUTE).next_to([L, SPEC_B, 0], LEFT, buff=0.12),
                       label("8000 Hz", 17, INK_MUTE).next_to([L, SPEC_T, 0], LEFT, buff=0.12))
        tick = label("1000", 17, INK_MUTE).next_to([L, SPEC_B + (SPEC_T - SPEC_B) / 8, 0], LEFT, buff=0.12)
        ticks.add(tick)
        with self.cue("recap"):
            self.play(*[FadeOut(m) for row in rows for m in row], run_time=0.6)
            self.play(FadeIn(full), FadeIn(ticks), run_time=0.8)
            self.wait(1.2)
            mel_1000 = np.log10(1 + 1000 / 700) / np.log10(1 + 8000 / 700)
            self.play(FadeIn(squashed), FadeOut(full),
                      tick.animate.move_to([tick.get_x(), SPEC_B + (SPEC_T - SPEC_B) * mel_1000, 0]), run_time=1.6)
        why = label("Why squash it?", 34, VIOLET, "SEMIBOLD").move_to([0, SPEC_T + 0.9, 0])
        nxt = label("Next: Mel scale and log-mel features", 22, INK_SOFT).next_to(why, DOWN, buff=0.2)
        with self.cue("recap"):
            self.play(FadeIn(why), run_time=0.6)
            self.play(FadeIn(nxt), run_time=0.6)
