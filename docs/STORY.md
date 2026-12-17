# The story of the course

Speech From Scratch is one story told in 46 chapters. This file is that story: what the learner wants to find out, the one recording they follow, and what each lesson opens on, gets wrong on purpose, asks them to guess, explains and leaves open.

Content writers: read the rules below, then copy your lesson's entry into its `index.tsx`. The research behind the eight moves is in `reports/Engaging learning and explainer video tools.md` and `research_notes/Engaging learning and explainer video tools/psychology.md`. Storytelling never adds facts. Every number in this file already sits in a lesson or in `docs/research/`. A chapter that needs a new number gets it from `docs/research/` first.

## The central mystery

> You say "Hello, can you hear me?" to your phone, and the words appear on the screen. A phone has no ears and does not know English. How did it do that, and could you build one yourself?

Every lesson answers one piece of that question. The last lesson answers the second half: yes, and here is yours.

## The recording

In lesson 1 the learner records themselves saying **"Hello, can you hear me?"** (or plays the built-in sample). That one recording is the hero of the course. Lessons call it "your hello".

It travels through five stages, and the lesson header always shows where it is:

| Stage | What your hello is here | Lessons |
|---|---|---|
| Air | Air pressure rising and falling | 1.1 |
| Numbers | 16 000 measurements a second | 1.2 |
| Picture | A spectrogram, then 80 log-mel numbers every 10 ms | 1.3 to 1.5 |
| Model | The input to a network that learns | Acts 3, 5, 6, 7, 8, 9 |
| Text | Words a person can read, and a score for how right they are | Acts 2, 4, 10 |

The stage per module (and the per-lesson stages in Act 1) is set in one place: `site/src/engine/journey.ts`. The indicator reads it, so a lesson never sets its own stage.

Act 2 jumps ahead to the finish line on purpose: before building the machine, the learner decides what "the right text" is and how to score it. Act 4 then builds the bridge from picture to text, and Act 10 brings the hello back to the phone.

## The eight moves, as rules for every chapter

1. **Open on a mystery.** The lesson's `mystery` is the learner's question, not the topic. At most 30 words, ending in "?". It names something they can see or hear in the figure, ideally their hello.
2. **Guess before telling.** Every lesson has at least one `predict` step with `choices`, placed before the reveal. The entries below say where.
3. **Wrong idea first, then the twist.** Where an entry lists one, write it as a `myth` step: state the belief as if you hold it, then the next step (`idea`, `predict`, `try` or `case`) breaks it with the figure. The engine labels Next "See if it holds".
4. **Something to do every minute.** No more than two steps in a row where the learner only reads. Count `try`, `predict` and `check` steps, plus steps whose stage has a button, slider or drag.
5. **End on a cliffhanger.** The lesson's `cliffhanger` is the question the next lesson answers. At most 25 words, ending in "?". It shows on the recap with a "Next chapter" button. The next lesson's mystery picks it up.
6. **One recording.** Refer to "your hello" where it fits. When a lesson uses its own example (a tone, "the cat"), say why in one clause: "a pure tone is easier to see than your hello".
7. **Theory only when the story needs it.** A formula or term enters on the step where the current question cannot be answered without it. Each entry names that moment. If a term has no such moment, cut it or move it later.
8. **Quick questions from memory.** One `check` step after the twist lands (it asks for the twist, so wrong guesses get corrected while they still sting), and one more before the recap in lessons over 10 steps. No points, no streaks. Quick review at the top of the next lesson resurfaces them.

Writing voice stays the course voice: plain English, short sentences, "you", no em dashes, no semicolons, no contractions. A mystery is a real question about this lesson, never an unrelated hook: interesting but off-topic openers lower learning.

## How to read an entry

- **Mystery**: paste into `mystery`. It replaces the summary in the lesson header.
- **Wrong idea → twist**: the `myth` step and the step that breaks it. "None" means the guess carries the surprise.
- **Guess**: the `predict` step.
- **Theory enters**: the term or formula, and the moment it is needed.
- **Check**: what the `check` step asks, from memory.
- **Cliffhanger**: paste into `cliffhanger`.

---

## Act 1 · Sound: from air to a picture

The learner finds out that a computer never hears anything. It gets numbers, then turns them into a picture.

### 1.1 What sound is · "Your hello leaves your mouth"
- **Mystery:** You say "Hello, can you hear me?" and your phone writes it down. But a phone has no ears. What does it actually get from you?
- **Wrong idea → twist:** The phone hears your words, like a tiny ear. → It gets no words and no voice, only a long list of numbers: air pressure, measured again and again.
- **Guess:** Before the zoom slider, what the smooth line turns into at full zoom.
- **Theory enters:** *Pressure* when the air animation shows what the line measures. *Sample* and *sample rate* after the line breaks into dots, to name the dots and count them.
- **Check:** What a microphone hands the computer.
- **Cliffhanger:** Your phone measured your hello 16 000 times a second. Why that many, and what goes wrong if it measures less often?

### 1.2 Sampling and bit depth · "How often to listen"
- **Mystery:** A 1 000 Hz whistle goes into the computer and a 200 Hz hum comes out. Nothing is broken. Where did the whistle go?
- **Wrong idea → twist:** Fewer dots just make a tone a bit blurrier. → Below two dots per wave the tone does not blur, it turns into a different, lower tone.
- **Guess:** How many dots per wave you need.
- **Theory enters:** *Nyquist* (half the sample rate is the limit) right after the whistle turns into a hum, as the rule that explains it. *Bit depth* when the learner rounds samples and hears the hiss.
- **Check:** The highest pitch 16 000 samples a second can keep.
- **Cliffhanger:** Your hello is now a clean list of numbers. But in the numbers, a vowel is just a squiggle. What notes are hiding inside it?

### 1.3 From time to frequency · "The notes inside the squiggle"
- **Mystery:** The vowel in your hello repeats one bumpy shape again and again. It is not a smooth wave. So what is it made of?
- **Wrong idea → twist:** A bumpy wave is one messy sound. → It is a few pure sine waves added together, and you can find each one.
- **Guess:** What a frequency that is not in the sound scores in the test.
- **Theory enters:** The *Fourier transform* (FFT) after the learner builds a sound from three sines by hand and needs to run the test for every frequency at once.
- **Check:** What the FFT gives you for one stretch of sound.
- **Cliffhanger:** The FFT found the notes in the whole sound at once. But your hello changes as you speak. How do you watch the notes change?

### 1.4 Spectrograms · "Your hello becomes a picture"
- **Mystery:** The waveform shows when you spoke but hides which notes you used. How can one picture show both at once?
- **Wrong idea → twist:** Course twist: most people think the computer hears words. It does not. It looks at a picture. Lesson myth (already written): a longer window is always sharper. → A longer window sharpens pitch and blurs time.
- **Guess:** What a shorter window sharpens.
- **Theory enters:** *Window* and *frame* when the learner wants the notes of one moment. *Hop* when the windows slide.
- **Check:** Samples in one 25 ms window, and which window catches fast taps (both written).
- **Cliffhanger:** Your hello is a picture now. But half its rows show only hiss your ear barely notices. Can we squash it the way ears do?

### 1.5 Mel scale and log-mel features · "Squash it the way ears do"
- **Mystery:** Half the rows of the spectrogram show only the hiss. Your ear hears pitch differently. Why spend half the picture on it?
- **Wrong idea → twist:** A 100 Hz step sounds the same size anywhere. → Ears hear ratios, not gaps.
- **Guess:** Which 100 Hz step sounds bigger.
- **Theory enters:** The *mel scale* right after the two steps sound different. The *log* when the quiet parts vanish from the picture.
- **Check:** How many numbers a model reads every 10 ms.
- **Cliffhanger:** Your hello is 80 numbers every 10 ms. Should a model write "Hello, can you hear me?" or "hello can you hear me"?

## Act 2 · Text: the finish line first

Before building the machine, the learner decides what the right answer is, how a model writes it and how to score it.

### 2.1 Text normalization · "Four right answers"
- **Mystery:** Four people type your hello four ways: capitals or not, commas or not. Which one is right, and how would a computer score them?
- **Wrong idea → twist:** One transcript is correct and the rest are errors. → All four are right. Pick one written form and apply it to both sides before you count.
- **Guess:** The WER with every rule on.
- **Theory enters:** *Normalization* rules when the scoreboard marks a correct answer wrong. Script rules for Hindi when English rules fail on it.
- **Check:** Why the same rules go on both sides.
- **Cliffhanger:** Everyone agrees on "hello can you hear me" now. But a model cannot write letters, only numbers from a fixed list. Which list?

### 2.2 Tokenizers · "Words become numbers again"
- **Mystery:** A model writes "the cat" as 7 numbers. That is two words. Why 7?
- **Wrong idea → twist:** Models write whole words. → A word list turns every word it lacks into "unknown", so real models write subword pieces.
- **Guess:** What a word list does with "cats".
- **Theory enters:** *BPE* merges after word lists fail on "cats" and characters make the text long.
- **Check:** What happens to a word that is not in a word vocabulary.
- **Cliffhanger:** Your model now writes pieces. When it writes "hello can you here me", how wrong is that, exactly?

### 2.3 Measuring errors: WER and CER · "Keeping score"
- **Mystery:** The model dropped one word, and a simple side-by-side check counts two mistakes. How do you count errors fairly?
- **Wrong idea → twist:** An error rate cannot pass 100%. → Extra words the model made up can push WER past 100%.
- **Guess:** The number in the corner of the table, and whether WER can pass 100%.
- **Theory enters:** The *edit distance* table when side-by-side comparison double-counts one missing word.
- **Check:** The three kinds of mistake.
- **Cliffhanger:** We have the start, a picture, and the finish, scored text. What sits in between, and how does it learn anything at all?

## Act 3 · How models learn: the machine in the middle

The learner finds out that nobody writes rules for speech. A model learns them by being wrong and nudged.

### 3.1 A neural network in one picture · "A machine made of sums"
- **Mystery:** 160 dots in two colours, and no straight line splits them. How can a machine that only multiplies and adds draw the border?
- **Wrong idea → twist:** Stack more layers of sums and it gets smarter. → Without a bend, any stack of sums is still one straight line.
- **Guess:** What stacking does without a bend.
- **Theory enters:** *Neuron* and *weights* when the learner tunes one line by hand. The *bend* (activation) right after the stack stays straight.
- **Check:** What the bend adds.
- **Cliffhanger:** You set those weights by hand. A speech model has millions. Nobody sets those by hand. So who does?

### 3.2 The training loop · "Learning by being wrong"
- **Mystery:** Random weights give a random answer. Nobody tells the network the right ones. How does it find them by itself?
- **Wrong idea → twist:** A bigger step learns faster. → Too big a learning rate overshoots and the loss blows up.
- **Guess:** What a big learning rate does.
- **Theory enters:** *Loss* when "how wrong" needs a number. *Gradient* when the learner needs to know which way is downhill.
- **Check:** The four words of the loop.
- **Cliffhanger:** Your network now scores perfectly on its training data. Is it ready for your hello, or did it just memorise the answers?

### 3.3 Overfitting and validation · "The student who memorised the test"
- **Mystery:** A curve passes through all 8 points perfectly. Then a new point arrives and it misses badly. How can a perfect score be bad?
- **Wrong idea → twist:** Lower training loss always means a better model. → Training loss keeps falling while the loss on held-out data rises.
- **Guess:** What closes the gap between the two curves.
- **Theory enters:** *Validation set* when the perfect score fails. *Early stopping* and *weight decay* once the curves split.
- **Check:** Which loss to watch.
- **Cliffhanger:** One 40 ms frame of your hello holds a sliver of one sound. How can it know which word it belongs to?

### 3.4 Attention · "Frames that look at each other"
- **Mystery:** One 40 ms frame of your hello holds a sliver of one sound. How can that frame know which word it is part of?
- **Wrong idea → twist:** A frame only needs its neighbours. → It scores every frame in the clip and borrows from the ones that match, near or far.
- **Guess:** Which frames an "a" borrows from.
- **Theory enters:** *Query* and *key* when the frame needs a way to score the others. *Softmax* when scores must become shares.
- **Check:** What the shares add up to.
- **Cliffhanger:** Your model reads hundreds of frames and must write a handful of letters. Nobody says which frame is which letter. Now what?

## Act 4 · Turning sound into text: from picture to words

The learner finds out that nobody ever marks which sound is which letter, and sees four ways models cope.

### 4.1 The alignment problem · "Nobody marked the letters"
- **Mystery:** 400 frames of audio, 12 letters of text, and no map between them. How do you train a model when nobody says which frame is which letter?
- **Wrong idea → twist:** Split the frames evenly across the letters. → An even split gets 4 frames in 10 wrong, and the number of possible alignments passes 10 to the 20.
- **Guess:** How well an even split does.
- **Theory enters:** An alignment as a *path* down a grid, when the learner draws one by hand. The *blank* when silence and double letters break the grid.
- **Check:** Why speech needs a blank.
- **Cliffhanger:** There are more alignments than anyone could list. What if the model never picks one, and adds them all up instead?

### 4.2 CTC · "Count every path"
- **Mystery:** Your model writes one symbol for every frame, so "hello" comes out as a long run of letters and blanks. How does that become "hello"?
- **Wrong idea → twist:** Every l the model writes ends up in the text. → Repeats merge, so a run of l's becomes one. Only a blank between them keeps the double l.
- **Guess:** How many l's survive.
- **Theory enters:** The *CTC loss* (multiply along a path, add across paths) when the learner sees dozens of paths that all spell "cat".
- **Check:** Collapse a short string of letters and blanks.
- **Cliffhanger:** Training is solved. But at test time, picking the likeliest symbol in each frame can spell the wrong word. How?

### 4.3 Decoding CTC · "The best guess per frame is not the best text"
- **Mystery:** The blank wins both frames, yet "a" is the likelier answer overall. How can the best pick at every step give the wrong text?
- **Wrong idea → twist:** The best symbol per frame gives the best text. → Greedy drops letters. Beam search keeps several answers, and a language model fixes "the cat sad".
- **Guess:** What greedy writes. Then what too much language weight does.
- **Theory enters:** *Beam search* when greedy loses the "a". The *language model weight* when greedy hears "sad".
- **Check:** What beam width 1 is the same as.
- **Cliffhanger:** CTC decides every frame alone and forgets what it already wrote. What if a model remembered its own words?

### 4.4 RNN-Transducer · "A model that remembers what it wrote"
- **Mystery:** CTC forgets what it already wrote. Can a model remember its words and still write while you are talking?
- **Wrong idea → twist:** Remembering the text means waiting for the whole sentence. → A transducer walks a grid and writes tokens while the audio streams in.
- **Guess:** How many moves greedy needs.
- **Theory enters:** The second network (*predictor*) when CTC's forgetting is the problem. The *lattice* when the learner walks the grid.
- **Check:** What a move up and a move right mean.
- **Cliffhanger:** Walking the grid, only 3 of 27 steps wrote anything. The rest were blanks. Could the model skip the empty ones?

### 4.5 Token-and-Duration Transducer · "Skip the silence"
- **Mystery:** Only 3 of 27 transducer steps write anything. Why walk every frame when most of them say nothing?
- **Wrong idea → twist:** None. The guess carries the surprise.
- **Guess:** How many steps TDT needs.
- **Theory enters:** The *duration* prediction when the learner sees the runs of blanks.
- **Check:** What TDT predicts besides the token.
- **Cliffhanger:** CTC, transducers and TDT all walk the frames. Whisper does not walk them at all. How else could a model write?

### 4.6 Attention encoder-decoder · "Listen first, then write"
- **Mystery:** Whisper hears the whole clip first, then writes. So why does it sometimes write words over pure silence?
- **Wrong idea → twist:** A model only writes what it hears. → The decoder writes like a language model, so over silence it can make up fluent text.
- **Guess:** What it writes over silence.
- **Theory enters:** The *prompt* when one decoder must know its job. *Timestamp tokens* when the learner asks how it knows where words are.
- **Check:** Which of the four ways remembers its text, and which walks the frames.
- **Cliffhanger:** Every one of these decoders reads frames from an encoder. Your hello gives 100 frames a second. Is that too many?

## Act 5 · Encoders: the listening machine

The learner builds the part that listens, and finds out that cost, not cleverness, shapes it.

### 5.1 Convolutional subsampling · "Too many frames"
- **Mystery:** Your hello arrives as 100 frames a second, and attention compares every frame with every other. What happens to that cost on a long recording?
- **Wrong idea → twist:** Dropping frames drops speech. → Strided convolutions fold the detail into channels: fewer frames, each one richer.
- **Guess:** How much 8× subsampling saves.
- **Theory enters:** *Kernel* and *stride* when the frame count is the problem.
- **Check:** Frames per second after 4× subsampling.
- **Cliffhanger:** Fewer, richer frames are ready. What does the encoder do with them, block after block?

### 5.2 The Transformer encoder · "Attend, think, repeat"
- **Mystery:** Attention lets each frame borrow from the whole clip. Shuffle the frames of your hello. Would attention even notice?
- **Wrong idea → twist:** Attention knows which frame came first. → Shuffled frames get the same attention, so order has to be added.
- **Guess:** What shuffling does.
- **Theory enters:** *Skip* connections when a stacked block would lose its input. *Feed-forward* when each frame needs to work on what it borrowed.
- **Check:** Which part holds most of the weights.
- **Cliffhanger:** Attention treats the next frame like one ten seconds away. But one sound lasts only a few frames. Can a block see both?

### 5.3 The Conformer · "Near and far in every block"
- **Mystery:** Attention has no sense of near. A sound in your hello lasts a few frames. How does an encoder see that local detail too?
- **Wrong idea → twist:** Attention holds most of the weights. → The two feed-forward halves hold two thirds.
- **Guess:** Where the weights are.
- **Theory enters:** The *depthwise convolution* when attention misses the neighbourhood. The *macaron* layout when the block is assembled.
- **Check:** How much time a 31-frame kernel sees.
- **Cliffhanger:** Your hello is a few seconds long. A podcast is an hour. What happens when you feed an hour to this encoder?

### 5.4 FastConformer and long audio · "An hour at once"
- **Mystery:** Feed an hour of audio to an encoder and attention must compare every frame with every other. How can one pass over an hour be affordable?
- **Wrong idea → twist:** Limited context means the model only sees a tiny window. → Each layer widens the reach, so a deep stack sees far.
- **Guess:** How the cost of limited context grows with length.
- **Theory enters:** 8× subsampling (callback to 5.1) and *limited-context attention* when the cost explodes.
- **Check:** Which cost grows in a straight line.
- **Cliffhanger:** The machine is designed, but it knows nothing yet. It needs thousands of hours of recordings like yours, with their words. Where from?

## Act 6 · Data at scale: a million recordings like yours

Your hello is one clip. A model needs a mountain of them, and most of the mountain is messy.

### 6.1 The open dataset landscape · "Where the recordings come from"
- **Mystery:** A model learns from audio paired with its words. There is plenty of audio in the world. How much of it comes with the words?
- **Wrong idea → twist:** Speech data is everywhere. → Labelled audio is a sliver: on a linear axis its bar almost disappears.
- **Guess:** How much of the audio has a transcript.
- **Theory enters:** *Licences* when the learner picks a dataset to download.
- **Check:** What a licence decides.
- **Cliffhanger:** You downloaded a folder of thousands of clips and transcripts. How does a training run find, filter and read them?

### 6.2 Manifests and data loading · "A folder is not a dataset"
- **Mystery:** A training run needs every clip's path, length and text. Opening every audio file to check its length is slow. What does it read instead?
- **Wrong idea → twist:** To filter by length you must open every file. → The manifest already holds the duration, so the filter opens no files.
- **Guess:** How many files the filter opens.
- **Theory enters:** The *manifest*, one JSON line per clip, when the folder fails.
- **Check:** The three fields every line holds.
- **Cliffhanger:** Some recordings are an hour long with one transcript for the whole hour. A model wants short clips. Where do you cut?

### 6.3 Forced alignment and segmentation · "Cutting the long recordings"
- **Mystery:** A long recording comes with its full transcript but no word times. How do you cut it into short clips without slicing a word in half?
- **Wrong idea → twist:** A wrong transcript would fail to align. → It still aligns, badly, so bad pieces slip in quietly.
- **Guess:** What a wrong transcript does.
- **Theory enters:** The forced *path* (callback to CTC in 4.2) once the text is known.
- **Check:** Why the gaps are the cut points.
- **Cliffhanger:** Even after cutting, labelled audio is scarce. Most audio has no transcript. Could a model write the missing labels itself?

### 6.4 Pseudo-labelling · "Let a model do the typing"
- **Mystery:** People cannot label a million hours. A strong model can, but it makes mistakes. How do you use its labels without learning its mistakes?
- **Wrong idea → twist:** Keep every label, since more data is better. → Granary kept 60.7% and threw the rest away.
- **Guess:** How much Granary kept.
- **Theory enters:** The *teacher* model when people cannot type a million hours. The language pass when one teacher meets many languages.
- **Check:** Why a pipeline throws labels away.
- **Cliffhanger:** Some bad labels give themselves away without anyone listening. What simple rules catch them?

### 6.5 Filtering for quality · "Rules that catch bad labels"
- **Mystery:** Some audio and text pairs are wrong in ways you can spot without listening. What gives them away?
- **Wrong idea → twist:** More data always helps. → Less data, cleaner, gives a lower WER.
- **Guess:** Which training set wins.
- **Theory enters:** *Characters per second* when a label is far too long for its clip. Allowed characters and model agreement as the next bad pairs appear.
- **Check:** What characters per second catches.
- **Cliffhanger:** The clean data is mostly a few big languages. Train on it as it is. What happens to the small ones?

### 6.6 Balancing many languages · "Nobody drowned out"
- **Mystery:** One language fills almost every batch. The small ones barely appear. How do you share the batches fairly?
- **Wrong idea → twist:** Equal sampling is fairest. → It repeats small languages until the model memorises them. One number, the temperature, sits between the two.
- **Guess:** How often Telugu repeats.
- **Theory enters:** *Temperature sampling* after natural and equal sampling both fail.
- **Check:** What goes wrong with equal sampling.
- **Cliffhanger:** The mix is ready. But the model sees each clip again every epoch. Will it just learn them by heart?

## Act 7 · Training at scale: making the machine learn

The learner trains for real, and every problem is a practical one: memorising, padding, memory, time, missing labels, forgetting.

### 7.1 SpecAugment and noise · "Never the same clip twice"
- **Mystery:** The model hears the same clip every epoch, so it can learn its tiny details by heart. How do you make one clip look new every time?
- **Wrong idea → twist:** Hiding part of the input can only hurt. → Hiding bands and spans stops the model leaning on any one detail.
- **Guess:** Where the noise shows first.
- **Theory enters:** *Frequency* and *time masks* when memorising details is the threat.
- **Check:** The two kinds of mask.
- **Cliffhanger:** A batch is a rectangle, so every short clip is padded to the longest. How much of your GPU is paying for padding?

### 7.2 Batching by length · "Stop paying for padding"
- **Mystery:** A batch is a rectangle, so short clips get padded to the longest one. How much of the GPU's work goes into padding?
- **Wrong idea → twist:** Just sort every clip by length. → Sorting kills the shuffle. Buckets keep similar lengths together and the order random.
- **Guess:** What sorting saves.
- **Theory enters:** *Buckets* after plain sorting fails.
- **Check:** Why not just sort.
- **Cliffhanger:** The batches are tight now. Then training stops with "out of memory". What is filling the GPU?

### 7.3 Mixed precision and GPU memory · "What fills the GPU"
- **Mystery:** Training stops with "out of memory", yet the weights are small. So what is filling the GPU?
- **Wrong idea → twist:** The weights fill the GPU. → Activations are the biggest part, so shrink them first.
- **Guess:** What bf16 saves.
- **Theory enters:** *bf16* once the learner has seen which part is biggest.
- **Check:** Which part to shrink first.
- **Cliffhanger:** It fits now, but one GPU is slow. Add more GPUs, and each sees different clips. Do they learn different models?

### 7.4 Training on many GPUs · "Many copies, one model"
- **Mystery:** Every GPU sees a different slice of the batch and gets different gradients. How do they end up with one model, not several?
- **Wrong idea → twist:** Each GPU learns its own model. → The gradients are averaged before every step, so the copies stay identical.
- **Guess:** What the average gives.
- **Theory enters:** *Data parallel* averaging when the copies would drift apart.
- **Check:** What is averaged, and when.
- **Cliffhanger:** You can train big now. But most audio in the world has no transcript. Can a model learn anything from sound alone?

### 7.5 Self-supervised pretraining · "Learning without the words"
- **Mystery:** Most audio has no text, and a speech model needs text to learn. Or does it?
- **Wrong idea → twist:** No transcript, no learning. → Hide spans of audio and make the encoder guess what was there.
- **Guess:** What longer gaps do.
- **Theory enters:** *Codes* for each frame when the model needs a target to guess.
- **Check:** What the encoder predicts.
- **Cliffhanger:** Your model knows three languages well. Teach it a fourth. What happens to the first three?

### 7.6 Fine-tuning without forgetting · "Learn the new, keep the old"
- **Mystery:** A model knows three languages. You train it on a fourth. What happens to the first three?
- **Wrong idea → twist:** The old languages stay where they were. → It forgets them. Mixing old data, smaller steps and freezing the encoder stop it.
- **Guess:** What happens to A, B and C.
- **Theory enters:** Why it forgets, right after the learner watches it happen.
- **Check:** The three fixes.
- **Cliffhanger:** You know every piece now. How did the big labs put the pieces together, and why did they choose differently?

## Act 8 · How the labs did it: other machines, same journey

Every lab's model takes the same journey as your hello. The learner reads their choices with everything from Acts 1 to 7.

### 8.1 OpenAI Whisper · "Bet on quantity"
- **Mystery:** OpenAI trained Whisper on 680 000 hours of web audio with imperfect transcripts. Can messy labels at huge scale beat clean ones?
- **Wrong idea → twist:** None. The guess about Hindi carries the surprise.
- **Guess:** Whisper's Hindi score.
- **Theory enters:** The *prompt* (callback to 4.6) when one decoder does three jobs.
- **Check:** What the prompt picks.
- **Cliffhanger:** Whisper is big. NVIDIA's Parakeet transcribes far faster and makes fewer English errors. What did it do differently?

### 8.2 NVIDIA Parakeet · "Fewer frames, skipped frames"
- **Mystery:** Parakeet v3 transcribes 6 322 seconds of audio per second of compute. Whisper large-v3 manages 471. Where does that speed come from?
- **Wrong idea → twist:** Faster must mean worse. → It also makes fewer English errors: 7.04 WER against 8.24.
- **Guess:** What half the frames saves.
- **Theory enters:** Nothing new. FastConformer (5.4), TDT (4.5) and pseudo-labels (6.4) come back as callbacks.
- **Check:** The two design choices behind the speed.
- **Cliffhanger:** Parakeet v3 knows 25 European languages and no Indian ones. Say your hello in Hindi. Which models can write it down?

### 8.3 Sarvam and Indian-language ASR · "Many scripts, one sentence"
- **Mystery:** One sentence can mix Hindi and English, in two scripts. Which models can write it down, and what data taught them?
- **Wrong idea → twist:** None. The guess carries the surprise.
- **Guess:** Nemotron's best setting.
- **Theory enters:** *Code-switching* in step 1, because the mystery is made of it.
- **Check:** Where most open Indian speech data lives.
- **Cliffhanger:** Some of the strongest models are closed: you can call them but not read them. What can you learn about a model you cannot open?

### 8.4 Closed models · "A box you can only call"
- **Mystery:** You can send your hello to a closed model and get text back, but you cannot see its weights or its data. What can you find out?
- **Wrong idea → twist:** The published average tells you how it does on your audio. → One clip moves two averages differently, so measure it yourself.
- **Guess:** Which average a short clip moves.
- **Theory enters:** Nothing new. WER (2.3) and normalisation (2.1) come back.
- **Check:** What you can measure without the weights.
- **Cliffhanger:** You have seen how the labs built theirs. Now build your own. Can a model trained on a laptop learn anything at all?

## Act 9 · Build your model: your own machine

Your hello now goes through a model you trained.

### 9.1 Build sfs-tiny · "Five parts, one run"
- **Mystery:** You have a manifest, features, a Conformer, CTC and a checkpoint. Join them and press go. How do you know it learns before you pay for a GPU?
- **Wrong idea → twist:** Start with the full run. → Overfit 40 clips first: if it cannot learn those, it cannot learn anything.
- **Guess:** The mistakes it makes at step 100.
- **Theory enters:** Nothing new. Every part is a callback.
- **Check:** Why overfit a few clips first.
- **Cliffhanger:** It learns 40 clips on a laptop. The real run needs a GPU. How do you rent one without losing your work?

### 9.2 Train on a rented GPU · "Rent, train, copy, stop"
- **Mystery:** Your laptop is too slow, so you rent a GPU by the hour. When you stop it, what survives?
- **Wrong idea → twist:** Everything on the pod survives a stop. → Only the network volume does.
- **Guess:** What survives a stop.
- **Theory enters:** The *volume* right after the guess.
- **Check:** The last command of every session.
- **Cliffhanger:** sfs-tiny writes English. Say your hello in Hindi and it cannot. Can you teach a strong model a new script?

### 9.3 Fine-tune Parakeet for new languages · "It hears Hindi, it cannot write it"
- **Mystery:** Parakeet v3 has no pieces for Indian scripts. How do you teach it 11 Indian languages without forgetting its 25 European ones?
- **Wrong idea → twist:** New tokens can start from zero. → Guess what zero rows would write, then copy weights across instead.
- **Guess:** What zero rows would write.
- **Theory enters:** Growing the *tokenizer* (callback to 2.2) when the pieces are missing.
- **Check:** Grow, copy, protect: what each one does.
- **Cliffhanger:** Your model gets one WER, a paper reports another for the same test set. Which number do you trust?

### 9.4 Evaluate like a lab · "Same clips, same rules"
- **Mystery:** One model, one test set, two different WERs. Nobody cheated. How?
- **Wrong idea → twist:** The lower WER is the better model. → Change the normaliser and the winner changes.
- **Guess:** Where Model C lands.
- **Theory enters:** Nothing new. Normalisation (2.1) and corpus WER (2.3) come back.
- **Check:** Why three clips rank nothing.
- **Cliffhanger:** You can train and measure a model. What would the strong one, in 36 languages, cost, and who would pay for it?

### 9.5 The flagship run · "A plan you can check"
- **Mystery:** A 36-language model trained from scratch on 97 474 hours of open data. What would it cost, and how would you know before spending?
- **Wrong idea → twist:** Twice the pieces means a much bigger model. → It adds 1.7% more parameters.
- **Guess:** What twice the pieces costs.
- **Theory enters:** Hours to dollars when the learner needs a budget: $2 650 to $14 200.
- **Check:** What a sponsor pays for.
- **Cliffhanger:** You have a trained model. But it waits for you to finish talking. Can it write your hello while you are still saying it?

## Act 10 · Ship it: back to your phone

The hello comes back to where it started, and comes out as text.

### 10.1 Streaming recognition · "Text while you talk"
- **Mystery:** Your phone writes your words while you are still saying them. A model waiting for the end cannot. How do you write half a sentence?
- **Wrong idea → twist:** The model needs the whole recording. → Cut it into chunks, remember the past, peek a little ahead, and write a fixed delay behind.
- **Guess:** What the past is worth.
- **Theory enters:** *Cache* when recomputing the past gets slow.
- **Check:** What you trade for a shorter delay.
- **Cliffhanger:** It streams. But every weight is a 32-bit number, too big for a phone. Can you shrink it without breaking it?

### 10.2 Smaller and faster · "Smaller is not automatically faster"
- **Mystery:** Every weight is 32 bits. Store each in 8 and the model is a quarter of the size. Does it also run four times faster?
- **Wrong idea → twist:** Smaller means faster. → Measure both: one does not imply the other.
- **Guess:** Whether int8 runs faster.
- **Theory enters:** *Quantization* when the learner sees all the weights sit near zero.
- **Check:** What int8 changes and what you must measure.
- **Cliffhanger:** Small and fast. Now your phone has to reach it. What does it cost to transcribe an hour of audio?

### 10.3 Serving and a demo app · "Full circle"
- **Mystery:** Your model sits on your laptop where nobody can reach it. How does your phone's hello get to it and come back as text?
- **Wrong idea → twist:** None. The guess about cost carries the surprise.
- **Guess:** What an hour of audio costs.
- **Theory enters:** *Batch* and *streaming* APIs when the learner picks how audio arrives.
- **Check:** Batch or streaming for a live caption.
- **Cliffhanger:** You followed one hello from air to text, through a model you built. Whose voice, in which language, will your model hear next?
