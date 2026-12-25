// Listens to speech inside the browser. No audio leaves the computer.
// Whisper writes the words. For English, a second model then finds exactly when each word is spoken.
import { pipeline, env, AutoProcessor, AutoModelForCTC } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
import './speech.js?v=0.6.0';

const S = self.CaptionSpeech;
env.allowLocalModels = false;
const WORDS = 'onnx-community/whisper-base_timestamped';
const TIMES = 'Xenova/wav2vec2-base-960h';
const files = {};
const settings = {
  dtype: 'q8',
  device: 'wasm',
  progress_callback: (info) => {
    if (info.status !== 'progress' || !info.file) return;
    files[info.name + info.file] = info.loaded || 0;
    postMessage({ type: 'download', bytes: Object.values(files).reduce((a, b) => a + b, 0) });
  },
};
let listener;
let timer;

async function loadTimer() {
  const [processor, model] = await Promise.all([
    AutoProcessor.from_pretrained(TIMES, settings), AutoModelForCTC.from_pretrained(TIMES, settings),
  ]);
  return async (samples) => {
    const { logits } = await model(await processor(samples));
    return { data: logits.data, size: logits.dims[2] };
  };
}

onmessage = async ({ data }) => {
  try {
    const exact = data.language === 'english';
    [listener, timer] = await Promise.all([
      listener ?? pipeline('automatic-speech-recognition', WORDS, settings),
      timer ?? (exact ? loadTimer().catch((error) => { console.warn(error); return undefined; }) : undefined),
    ]);
    for (const [i, samples] of data.pieces.entries()) {
      postMessage({ type: 'listening', piece: i });
      const result = await listener(samples, { language: data.language, task: 'transcribe', return_timestamps: 'word' });
      const words = S.cleanWords(result.chunks, 0, samples.length / S.RATE);
      let timed = null;
      let letters;
      if (exact && timer && words.length) {
        try {
          const { logits, size } = await S.hearLetters(samples, timer);
          if (data.debug) letters = S.readLetters(logits, size);
          timed = S.exactTimes(words, logits, size, samples);
        } catch (error) { console.warn(error); }
      }
      postMessage({ type: 'words', piece: i, letters, exact: !!timed, words: timed || S.alignWords(words, samples) });
    }
    postMessage({ type: 'done' });
  } catch (error) {
    postMessage({ type: 'error', message: String(error?.message || error) });
  }
};
