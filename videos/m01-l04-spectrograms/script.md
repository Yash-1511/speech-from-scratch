# Spectrograms (m01-l04): pilot video script

Narration for a later voiceover. The same lines are burned into the video as captions.

`scene.py` reads this file. Each `##` heading is one scene, named by the id in brackets, and each `- N | text` line is one caption cue that stays on screen for N seconds while that part of the animation plays. `(pause)` is a "Pause and guess" card held for N seconds with no new caption. To retime the video, change the numbers here and render again. The start times in the headings are for reading only.

The story runs like a detective case: open on a mystery (how does a computer find notes in a wiggly line?), show the believable wrong idea (it listens along the line), twist (it reads a picture), make the viewer guess before each reveal, and end on the next lesson's question.

Facts come from the lesson (`site/src/lessons/sound/spectrograms/index.tsx`). The tune is the lesson's own: C4, E4 and G4 for 0.45 s each, then the chord C5 + E5 for 0.6 s, 1.95 s in all.

## 1. The waveform hides the notes [problem] · 0:00

- 5.0 | Your phone can hear you. But a microphone only records air pressure, going up and down.
- 5.5 | This is that pressure, measured 16 000 times a second. It is called a waveform.
- 5.5 | So how does a computer find the notes, or the words, in a wiggly line like this?
- 5.0 | Try it yourself. This tune plays three notes, then a chord. Which notes are they?
- 5.5 | You might think the computer listens the way we do, following the line moment by moment.
- 6.5 | It doesn't. It turns the sound into a picture first, then reads the picture. Let's build one.

## 2. Guess what 25 ms shows [predict-window] · 0:33

- 5.0 | Cut out just 25 milliseconds of the sound. What will that short piece look like?
- 3.5 | (pause)

## 3. Cut out 25 ms of sound [window] · 0:41

- 6.0 | At 16 000 samples a second, 25 ms is 400 samples. That piece is a window: the blue box.
- 6.0 | Zoomed in, it is one steady shape, repeating. Inside a window the note does not change.
- 5.5 | Slide the window onto another note, and the shape changes.

## 4. The FFT finds the notes in one window [fft] · 0:59

- 6.5 | Which frequencies are in this window? The FFT answers with one bar per frequency.
- 6.0 | There are 257 bars, 31.25 Hz apart, from 0 to 8 000 Hz. Here are the ones up to 2 500.
- 5.0 | The tallest bar sits near 392 Hz: the note G4.
- 6.5 | Slide the window back to the first note. The tallest bar moves down to C4.

## 5. Slide the window and stack the bars [stack] · 1:23

- 5.0 | Now turn the bar chart on its side, and colour each bar by its height.
- 7.0 | Slide the window along 10 ms at a time. Take the FFT of each piece, and line the columns up.
- 4.5 | A 10 ms step gives 100 columns for every second of sound.
- 6.0 | This picture is a spectrogram: time runs across, frequency runs up, and colour shows energy.

## 6. Guess where the chord is [predict-chord] · 1:45

- 4.5 | Before the labels go on: which part of the picture is the chord?
- 3.5 | (pause)

## 7. Each note is a flat line [read] · 1:53

- 6.0 | Each note is a flat line of strong colour at its pitch. They step up: C4, E4, G4.
- 5.0 | The chord, C5 plus E5, is two lines at once.
- 5.5 | The fainter lines above each note are overtones. They give an instrument its sound.
- 5.0 | Listen again and follow the lines. The waveform could not show you any of this.

## 8. Guess what a shorter window sharpens [predict-tradeoff] · 2:15

- 5.5 | Now three short taps sit on top of the tune, marked in violet. The window is 32 ms.
- 5.5 | Shrink the window to 4 ms. What gets sharper: the taps, or the notes?
- 3.5 | (pause)

## 9. Short windows sharpen time and blur pitch [tradeoff] · 2:29

- 6.0 | At 4 ms, each tap becomes a thin vertical line. Time is sharp.
- 6.0 | But the notes melt into thick bands. A 4 ms window holds too few waves to measure pitch.
- 7.0 | Go up to 128 ms and it flips. The notes are thin lines, and the taps smear sideways.
- 5.5 | This is the time–frequency trade-off. Somewhere in between, both look clear.
- 5.5 | Speech models use 25 ms windows that start every 10 ms: 100 columns a second.

## 10. Slice, transform, stack [recap] · 2:59 (ends 3:35)

- 5.0 | The waveform showed pressure, 16 000 times a second, but no notes.
- 4.5 | The blue 25 ms window held one steady shape.
- 4.5 | The FFT turned that window into 257 bars, one per frequency.
- 5.0 | Columns every 10 ms turned C4, E4 and G4 into flat lines.
- 5.0 | At 4 ms the taps were sharp and the notes blurred.
- 6.0 | One mystery is left. A speech model does not read this picture as it is. It squashes the high frequencies first.
- 5.5 | Why squash a picture you just built? That is the next lesson: the mel scale.
