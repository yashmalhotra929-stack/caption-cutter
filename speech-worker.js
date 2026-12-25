// Listens to speech with the Whisper model, inside the browser. No audio leaves the computer.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

env.allowLocalModels = false;
const MODEL = 'onnx-community/whisper-base_timestamped';
let model;

function load() {
  const files = {};
  return pipeline('automatic-speech-recognition', MODEL, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (info) => {
      if (info.status !== 'progress' || !info.file) return;
      files[info.file] = info.loaded || 0;
      postMessage({ type: 'download', bytes: Object.values(files).reduce((a, b) => a + b, 0) });
    },
  });
}

onmessage = async ({ data }) => {
  try {
    model ??= await load();
    for (const [i, piece] of data.pieces.entries()) {
      postMessage({ type: 'listening', piece: i });
      const result = await model(piece, { language: data.language, task: 'transcribe', return_timestamps: 'word' });
      postMessage({ type: 'words', piece: i, chunks: result.chunks });
    }
    postMessage({ type: 'done' });
  } catch (error) {
    postMessage({ type: 'error', message: String(error?.message || error) });
  }
};
