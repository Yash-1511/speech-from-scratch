// Written by build/_shared/make_data.py from real run artifacts. Do not edit by hand.
export interface Example { ref: string; hyp: string }
export interface RunData {
  overfit: {
    train: { step: number; loss: number; seconds: number }[]
    val: { step: number; loss: number; wer: number; cer: number; seconds: number; examples: Example[] }[]
  }
  model: {
    clip: string
    text: string
    duration: number
    vocab: number
    total: number
    parts: { subsampling: number; blocks: number; head: number; other: number }
    frames_trained: string[]
    frames_untrained: string[]
  }
}

export const RUN: RunData = {
 "overfit": {
  "train": [
   {
    "step": 1,
    "loss": 3.7446677684783936,
    "seconds": 8.4
   },
   {
    "step": 25,
    "loss": 2.5485734939575195,
    "seconds": 29.4
   },
   {
    "step": 50,
    "loss": 1.5920181274414062,
    "seconds": 53.9
   },
   {
    "step": 75,
    "loss": 0.5540652275085449,
    "seconds": 67.7
   },
   {
    "step": 100,
    "loss": 0.10909184068441391,
    "seconds": 83.1
   },
   {
    "step": 125,
    "loss": 0.01345076598227024,
    "seconds": 104.0
   },
   {
    "step": 150,
    "loss": 0.029293090105056763,
    "seconds": 121.6
   },
   {
    "step": 175,
    "loss": 0.03662532567977905,
    "seconds": 139.0
   },
   {
    "step": 200,
    "loss": 0.0038774521090090275,
    "seconds": 168.4
   },
   {
    "step": 225,
    "loss": 0.0024784342385828495,
    "seconds": 179.6
   },
   {
    "step": 250,
    "loss": 0.0007420838810503483,
    "seconds": 188.4
   },
   {
    "step": 275,
    "loss": 0.00022968975827097893,
    "seconds": 198.3
   },
   {
    "step": 300,
    "loss": 0.0003296240174677223,
    "seconds": 205.8
   },
   {
    "step": 325,
    "loss": 0.00015222522779367864,
    "seconds": 214.0
   },
   {
    "step": 350,
    "loss": 0.00022066041128709912,
    "seconds": 221.2
   },
   {
    "step": 375,
    "loss": 0.00018925384210888296,
    "seconds": 229.3
   },
   {
    "step": 400,
    "loss": 0.00010195431241299957,
    "seconds": 239.0
   },
   {
    "step": 425,
    "loss": 0.00013384917110670358,
    "seconds": 248.5
   },
   {
    "step": 450,
    "loss": 0.00012367323506623507,
    "seconds": 258.7
   },
   {
    "step": 475,
    "loss": 0.00012766329746227711,
    "seconds": 270.1
   },
   {
    "step": 500,
    "loss": 6.993040005909279e-05,
    "seconds": 277.6
   },
   {
    "step": 525,
    "loss": 9.648145351093262e-05,
    "seconds": 285.9
   },
   {
    "step": 550,
    "loss": 6.174361624289304e-05,
    "seconds": 294.3
   },
   {
    "step": 575,
    "loss": 5.876413342775777e-05,
    "seconds": 303.1
   },
   {
    "step": 600,
    "loss": 9.497433347860351e-05,
    "seconds": 311.0
   }
  ],
  "val": [
   {
    "step": 100,
    "loss": 0.972908079624176,
    "wer": 0.7369230769230769,
    "cer": 0.29061371841155237,
    "seconds": 87.4,
    "examples": [
     {
      "ref": "how would the papers talk about it",
      "hyp": "how would the han s talk abnuin it"
     },
     {
      "ref": "she had not been able to get away this morning",
      "hyp": "he had no been ablei iogeiai inhisninsning"
     },
     {
      "ref": "he would have some arrangement of this thing",
      "hyp": "he would haesome aangeinta ff isnsthing"
     }
    ]
   },
   {
    "step": 200,
    "loss": 0.04338458739221096,
    "wer": 0.06,
    "cer": 0.010830324909747292,
    "seconds": 170.0,
    "examples": [
     {
      "ref": "how would the papers talk about it",
      "hyp": "how would the papers talk about it"
     },
     {
      "ref": "she had not been able to get away this morning",
      "hyp": "she had not been able to get away this morning"
     },
     {
      "ref": "he would have some arrangement of this thing",
      "hyp": "he would have some arrangementi of this thing"
     }
    ]
   },
   {
    "step": 300,
    "loss": 0.00031048509481479414,
    "wer": 0.0,
    "cer": 0.0,
    "seconds": 206.4,
    "examples": [
     {
      "ref": "how would the papers talk about it",
      "hyp": "how would the papers talk about it"
     },
     {
      "ref": "she had not been able to get away this morning",
      "hyp": "she had not been able to get away this morning"
     },
     {
      "ref": "he would have some arrangement of this thing",
      "hyp": "he would have some arrangement of this thing"
     }
    ]
   },
   {
    "step": 400,
    "loss": 0.00016550052896491252,
    "wer": 0.0,
    "cer": 0.0,
    "seconds": 239.5,
    "examples": [
     {
      "ref": "how would the papers talk about it",
      "hyp": "how would the papers talk about it"
     },
     {
      "ref": "she had not been able to get away this morning",
      "hyp": "she had not been able to get away this morning"
     },
     {
      "ref": "he would have some arrangement of this thing",
      "hyp": "he would have some arrangement of this thing"
     }
    ]
   },
   {
    "step": 500,
    "loss": 0.0001110868379328167,
    "wer": 0.0,
    "cer": 0.0,
    "seconds": 278.2,
    "examples": [
     {
      "ref": "how would the papers talk about it",
      "hyp": "how would the papers talk about it"
     },
     {
      "ref": "she had not been able to get away this morning",
      "hyp": "she had not been able to get away this morning"
     },
     {
      "ref": "he would have some arrangement of this thing",
      "hyp": "he would have some arrangement of this thing"
     }
    ]
   },
   {
    "step": 600,
    "loss": 8.776851973379962e-05,
    "wer": 0.0,
    "cer": 0.0,
    "seconds": 311.6,
    "examples": [
     {
      "ref": "how would the papers talk about it",
      "hyp": "how would the papers talk about it"
     },
     {
      "ref": "she had not been able to get away this morning",
      "hyp": "she had not been able to get away this morning"
     },
     {
      "ref": "he would have some arrangement of this thing",
      "hyp": "he would have some arrangement of this thing"
     }
    ]
   }
  ]
 },
 "model": {
  "clip": "2277-149896-0000.flac",
  "text": "he was in a fevered state of mind owing to the blight his wife's action threatened to cast upon his entire future",
  "duration": 6.59,
  "vocab": 29,
  "total": 4661165,
  "parts": {
   "subsampling": 603072,
   "blocks": 4053888,
   "head": 4205,
   "other": 0
  },
  "frames_trained": [
   "h",
   "e",
   " ",
   " ",
   "w",
   "a",
   "s",
   " ",
   " ",
   "i",
   "i",
   "n",
   " ",
   " ",
   "a",
   "a",
   " ",
   " ",
   "f",
   "e",
   "e",
   "v",
   "e",
   "e",
   "r",
   "e",
   "d",
   " ",
   " ",
   "s",
   "t",
   "a",
   "t",
   "t",
   "e",
   " ",
   "o",
   "o",
   "f",
   " ",
   " ",
   "m",
   "i",
   "i",
   "n",
   "n",
   "d",
   " ",
   " ",
   "o",
   "o",
   "w",
   "i",
   "i",
   "",
   "n",
   "g",
   " ",
   " ",
   " "
  ],
  "frames_untrained": [
   "d",
   "h",
   "h",
   "h",
   "h",
   "d",
   "d",
   "d",
   "h",
   "h",
   "h",
   "h",
   "h",
   "h",
   "h",
   "h",
   "h",
   "h",
   "h",
   "d",
   "h",
   "h",
   "h",
   "h",
   "d",
   "h",
   "h",
   "d",
   "d",
   "h",
   "d",
   "h",
   "h",
   "d",
   "h",
   "d",
   "d",
   "d",
   "d",
   "d",
   "d",
   "d",
   "d",
   "h",
   "h",
   "d",
   "d",
   "d",
   "h",
   "d",
   "d",
   "d",
   "d",
   "d",
   "d",
   "h",
   "h",
   "h",
   "d",
   "d"
  ]
 }
}
