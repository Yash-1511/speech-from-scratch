# Open speech datasets for the course

All facts were checked on **2026-12-10**. Each row cites a source tag; the tags resolve in the Sources list at the end.

## How to read the table

- **Hours**: *labelled* means audio paired with a transcript. *Unlabelled* means audio with no transcript.
- **Commercial use?** is my reading of the stated licence:
  - CC0, CC BY, MIT, Apache-2.0 and OpenMDW all allow commercial use, with attribution or notice where the licence requires it.
  - CC BY-SA also allows it, but anything derived from the data must be shared under the same licence.
  - "Check" means the licence or access terms are unclear or conflict between sources.
  - None of this is legal advice.
- **Download size**:
  - Where a distributor lists archive sizes (OpenSLR, the VoxPopuli README), those are used.
  - Otherwise the figure is the Hugging Face repo's `usedStorage`. That can **overstate** a single download, because it counts every file and format in the repo, including old revisions.

## The table

| Name | Languages | Hours (labelled / unlabelled) | Licence | Commercial use? | Download size | URL |
|---|---|---|---|---|---|---|
| **LibriSpeech** [D1] | English (read audiobooks) | ~1,000 h labelled (train 960 h: clean-100, clean-360, other-500) | CC BY 4.0 | Yes | train-clean-100 6.3 GB; clean-360 23 GB; other-500 30 GB; dev/test ~0.3 GB each | https://www.openslr.org/12/ |
| **Common Voice Scripted Speech 27.0** (2026-09-11) [D2] | 295 locales | 42,593 h recorded, of which 29,295 h validated | CC0 | Yes | ~946.8 GB (all locales) | https://commonvoice.mozilla.org/en/datasets (download via Mozilla Data Collective) |
| **FLEURS** [D3] | 102 | ~12 h labelled per language (n-way parallel sentences) | CC BY 4.0 | Yes | HF repo 891.5 GB (usedStorage; overstates) | https://huggingface.co/datasets/google/fleurs |
| **MLS** (Multilingual LibriSpeech) [D4] | 8 (en, de, nl, fr, es, it, pt, pl) | ~44.5k h English + ~6k h across the other 7 | CC BY 4.0 | Yes | English 2.4 TB FLAC / 651 GB Opus; German 115 GB / 29 GB; Polish 6.2 GB / 1.6 GB | https://www.openslr.org/94/ |
| **VoxPopuli** [D5] | 23 (EU) | 1.8K h transcribed (16 languages) / 400K h unlabelled; plus 17.3K h of interpretation | CC0 (data); models and code CC BY-NC 4.0 | Yes for the data | 400k-h set 6.4 TB; 100k 1.7 TB; 10k 170 GB; one language 44–75 GB | https://github.com/facebookresearch/voxpopuli |
| **YODAS** (v1.1 / v2.1) [D6] | 149 (v1.1) | 369,510 h in the manual/automatic-caption subset (v1.1). The paper says >500k h across 100+ languages. YODAS2 is long-form audio at 24 kHz | CC BY 3.0 | Yes | yodas1.1 34.9 TB; yodas2.1 60.3 TB (HF usedStorage) | https://huggingface.co/datasets/espnet/yodas1.1 |
| **YouTube-Commons** [D7] | Many; 71% English | **Transcripts only, no audio**: 2,063,066 CC-BY videos | CC BY 4.0 | Yes (but the audio must be fetched from YouTube yourself) | 168 GB (text) | https://huggingface.co/datasets/PleIAs/YouTube-Commons |
| **People's Speech** [D8] | English | 30,000+ h labelled | Mixed: CC BY-SA and CC BY subsets | Yes, but CC BY-SA parts carry share-alike | HF repo 4.8 TB | https://huggingface.co/datasets/MLCommons/peoples_speech |
| **GigaSpeech** [D9] | English | 10,000 h transcribed / 33,005 h total. Subsets XS 10 h, S 250 h, M 1k h, L 2.5k h, XL 10k h; dev 12 h, test 40 h | Repo tagged Apache-2.0; access requires a Google form | **Check**: the audio terms behind the form were not verified | HF repo 3.04 TB (gated) | https://huggingface.co/datasets/speechcolab/gigaspeech |
| **Granary v1** [D10] | 25 European | 643,238 h ASR pseudo-labels + 351,048 h X→En (labels only) | CC BY 4.0 labels; YODAS part CC BY 3.0 | Yes (labels; audio follows the source licence) | Manifests 203.5 GB; audio from sources | https://huggingface.co/datasets/nvidia/Granary |
| **Granary v2** [D11] | 48, including 12 Indian | 419,974 h ASR labels (public) | OpenMDW-1.1; People's Speech subset CC BY-SA 4.0 | Yes | Manifests 306.5 GB; audio from sources | https://huggingface.co/datasets/nvidia/Granary-v2 |
| **IndicVoices** [D12] | 22 Indian | 11.2K h transcribed / 23.7K h total; 51K speakers (card, updated 2025-12-23). The paper reported 7,348 h, of which 1,639 h transcribed, at an earlier release | HF tag CC BY 4.0; gated | Yes per the tag. **Check** the access form terms | HF repo 3.31 TB (gated) | https://huggingface.co/datasets/ai4bharat/IndicVoices |
| **IndicVoices-R** [D13] | 22 Indian | 1,704 h, 48 kHz (built for **text-to-speech**, not ASR) | CC BY 4.0 | Yes | HF repo 1.05 TB | https://huggingface.co/datasets/ai4bharat/indicvoices_r |
| **Kathbath** [D14] | 12 Indian | 1,684 h labelled (read speech) | **Conflict**: HF tag says CC BY 4.0, card text says CC0 | Yes under either | HF repo 174 GB | https://huggingface.co/datasets/ai4bharat/Kathbath |
| **Vistaar** benchmark [D15] | 12 Indian | 59 benchmark test sets. The training sets combined are >10,700 h across 12 languages, drawn from the other corpora listed here | Repo MIT; each test set keeps its source licence | Repo yes; check each set | Not totalled | https://github.com/AI4Bharat/vistaar |
| **Shrutilipi** [D16] | 12 Indian | 6,400+ h labelled (All India Radio news bulletins) | CC BY 4.0 | Yes | HF repo 271 GB | https://huggingface.co/datasets/ai4bharat/Shrutilipi |
| **Lahaja** [D17] | Hindi (many accents) | 12.5 h labelled; 132 speakers | **Conflict**: card says CC BY 4.0, HF tag says MIT | Yes under either | 1.42 GB | https://huggingface.co/datasets/ai4bharat/Lahaja |
| **Svarah** [D18] | Indian-accented English | 9.6 h labelled; 117 speakers | CC BY 4.0 | Yes | 1.1 GB | https://huggingface.co/datasets/ai4bharat/Svarah |
| MOSEL [D10] | 24 EU | 441k h Whisper labels for VoxPopuli + LibriLight (labels only) | CC BY 4.0 | Yes | — | via Granary card |
| Omnilingual ASR corpus [D19] | 1,600+ | Hours not recorded here | CC BY 4.0 | Yes | HF repo 491 GB | https://huggingface.co/datasets/facebook/omnilingual-asr-corpus |

### Common Voice 27.0: languages relevant to the course

Sources: [D2].

| Locale | Total h | Validated h | Size (GB) |
|---|---|---|---|
| en | 3,795.9 | 2,826.8 | 95 |
| bn | 1,277.9 | 54.4 | 26.7 |
| ta | 425.4 | 234.8 | 9.2 |
| ur | 295.0 | 79.8 | not recorded |
| or | 37.3 | 6.3 | not recorded |
| mr | 27.7 | 18.9 | not recorded |
| hi | 26.7 | 15.7 | 0.57 |
| ml | 11.4 | 4.1 | not recorded |
| as | 7.7 | 3.0 | not recorded |
| pa-IN | 4.4 | 2.4 | not recorded |
| te | 3.2 | 0.9 | not recorded |
| gu-IN, kn | absent from CV 27.0 | — | — |

Common Voice is small for Indian languages. **Hindi has 15.7 validated hours.**

## Recommended data mix per release

These recommendations use only the numbers and licences in the table above. The hour totals are simple sums of table rows.

### sfs-tiny (Conformer-CTC from scratch, ~100 h English)

**Train**
- LibriSpeech `train-clean-100`: 100 h, 6.3 GB, CC BY 4.0 [D1].
- It is exactly the size the curriculum asks for, small enough to download in one go, and the licence allows commercial use.

**Validate and test**
- LibriSpeech `dev-clean`, `test-clean` and `test-other`, about 0.3 GB each.
- These are the standard reference numbers that every paper reports.

**Stretch run (optional)**
- Add `train-clean-360` (23 GB) to reach 460 h.

**Not recommended for tiny**
- GigaSpeech XS/S: its commercial terms are unverified.
- Common Voice English: the data is noisier, and the download is 95 GB.

### sfs-indic (fine-tune a pretrained model for Hindi and other Indian languages)

**Training candidates** (all CC BY 4.0 or CC0):

| Source | Labelled hours | Languages | Notes |
|---|---|---|---|
| IndicVoices | 11.2K h transcribed | 22 | Main source. Gated access: read the form terms [D12] |
| Shrutilipi | 6.4K h | 12 | Read news speech from radio, so the speaking style is narrow [D16] |
| Kathbath | 1,684 h | 12 | Read speech [D14] |
| Common Voice 27 | hi 15.7 h validated; bn, ta, ur larger (see table) | several | CC0 [D2] |

That sums to about 19.3K h of labelled Indian-language audio before deduplication. **Hindi's share of IndicVoices and Shrutilipi was not collected for this file**; measure it from the manifests before planning a Hindi-only run.

**Evaluation (do not train on these):**
- Vistaar test sets [D15];
- FLEURS test split for the Indian languages [D3];
- Lahaja for Hindi accents [D17];
- Svarah for Indian English [D18].

**Do not count on Granary v2 for Indian data.** Its public release has only FLEURS and Common Voice audio for Indian languages, about 6–45 h per language. It would also overlap with the FLEURS evaluation set. See [granary.md](granary.md#indian-languages-in-granary-v2).

**Base-model caveat** (from [models.md](models.md#nvidia-parakeet)):
- Parakeet v3 covers no Indian language, so fine-tuning it on Indian languages almost certainly needs a new tokenizer. This is unverified.
- NVIDIA's OpenMDW-licensed `nemotron-3.5-asr-streaming-0.6b` already transcribes Hindi.

### sfs-multilingual (FastConformer-TDT from scratch, open data)

**European languages**
- Granary v1 labels: 643k h, CC BY 4.0, with the YODAS part under CC BY 3.0 [D10].
- Audio comes from:
  - VoxPopuli: CC0; 6.4 TB for the full 400k h [D5];
  - LibriLight (through MOSEL);
  - YODAS: CC BY 3.0; tens of TB [D6].
- YouTube-Commons labels need the audio fetched from YouTube itself, which the dataset does not distribute [D7].

**Human-labelled anchors**
- MLS: 8 languages [D4].
- Common Voice 27: 295 locales, CC0 [D2].
- Granary v2's public 419,974 h of labels: OpenMDW-1.1 [D11].

**Indian languages**
- The same AI4Bharat sources as sfs-indic: about 19.3K h.

**Evaluation**
- FLEURS, 102 languages [D3].

**Storage is the main constraint.**
- VoxPopuli's full set is 6.4 TB.
- The YODAS repos are 34.9 TB (v1.1) and 60.3 TB (v2.1) on HF.
- MLS English is 651 GB even as Opus.

Plan the release around a subset sized to the sponsor budget. [compute.md](compute.md) gives the cost arithmetic.

## Could not verify

- **GigaSpeech:** commercial-use terms of the audio behind the access form.
- **IndicVoices:** terms of the gated access form. Also, the paper's hours (7,348 h) are much lower than the current card's (23.7K h). The card is newer.
- **Kathbath:** CC0 vs CC BY 4.0 conflict.
- **Lahaja:** CC BY 4.0 vs MIT conflict.
- **Download sizes:** exact per-file sizes for FLEURS, People's Speech, GigaSpeech, IndicVoices and YODAS. Only HF `usedStorage` was recorded.
- **VoxPopuli unlabelled hours:** the first paper said 100K h, the current README says 400K h. Use the README.
- **YODAS total hours:** the paper says >500k h, the v1.1 card's subset is 369,510 h. The Granary v2 report mentions a YODAS v3 of over 1.1M h; I found no primary source for that.
- **Omnilingual corpus:** hours not recorded.

## Sources

All accessed 2026-12-10.

- [D1] OpenSLR 12, LibriSpeech — https://www.openslr.org/12/
- [D2] Common Voice datasets page and the release statistics JSON — https://commonvoice.mozilla.org/en/datasets ; https://raw.githubusercontent.com/common-voice/cv-dataset/main/datasets/scripted-speech/cv-corpus-27.0-2026-09-11.json ; Mozilla Data Collective https://mozilladatacollective.com/organization/cmfh0j9o10006ns07jq45h7xk
- [D3] google/fleurs — https://huggingface.co/datasets/google/fleurs
- [D4] OpenSLR 94, MLS — https://www.openslr.org/94/
- [D5] facebookresearch/voxpopuli README (subsets, sizes, licence) — https://github.com/facebookresearch/voxpopuli
- [D6] espnet/yodas1.1 and espnet/yodas2.1 (the old `espnet/yodas` and `espnet/yodas2` names redirect here) — https://huggingface.co/datasets/espnet/yodas1.1 , https://huggingface.co/datasets/espnet/yodas2.1 ; YODAS-Granary https://huggingface.co/datasets/espnet/yodas-granary
- [D7] PleIAs/YouTube-Commons and its announcement — https://huggingface.co/datasets/PleIAs/YouTube-Commons , https://huggingface.co/blog/Pclanglais/youtube-commons
- [D8] MLCommons People's Speech — https://huggingface.co/datasets/MLCommons/peoples_speech , https://mlcommons.org/en/peoples-speech/
- [D9] GigaSpeech — https://github.com/SpeechColab/GigaSpeech , https://huggingface.co/datasets/speechcolab/gigaspeech
- [D10] nvidia/Granary and arXiv 2505.13404 — https://huggingface.co/datasets/nvidia/Granary , https://arxiv.org/abs/2505.13404
- [D11] nvidia/Granary-v2 — https://huggingface.co/datasets/nvidia/Granary-v2
- [D12] ai4bharat/IndicVoices — https://huggingface.co/datasets/ai4bharat/IndicVoices
- [D13] ai4bharat/indicvoices_r — https://huggingface.co/datasets/ai4bharat/indicvoices_r
- [D14] ai4bharat/Kathbath (IndicSUPERB, arXiv 2208.11761) — https://huggingface.co/datasets/ai4bharat/Kathbath , https://github.com/AI4Bharat/IndicSUPERB
- [D15] AI4Bharat Vistaar — https://github.com/AI4Bharat/vistaar
- [D16] ai4bharat/Shrutilipi — https://huggingface.co/datasets/ai4bharat/Shrutilipi
- [D17] ai4bharat/Lahaja — https://huggingface.co/datasets/ai4bharat/Lahaja
- [D18] ai4bharat/Svarah — https://huggingface.co/datasets/ai4bharat/Svarah
- [D19] facebook/omnilingual-asr-corpus — https://huggingface.co/datasets/facebook/omnilingual-asr-corpus
