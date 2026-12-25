// Helpers for writing captions from speech. The listening itself is in speech-worker.js.
(function (root) {
  'use strict';

  const RATE = 16000; // samples per second that the speech model expects

  function loudness(samples, from, to) {
    let sum = 0;
    for (let i = from; i < to; i++) sum += samples[i] * samples[i];
    return Math.sqrt(sum / Math.max(1, to - from));
  }

  // Cuts long audio into pieces of at most maxSeconds, each cut made at the quietest moment
  // in the last part of the piece. The model can only hear about 30 seconds at once.
  function splitAudio(samples, maxSeconds = 28, searchSeconds = 8) {
    const pieces = [];
    const max = Math.floor(maxSeconds * RATE);
    const search = Math.floor(searchSeconds * RATE);
    const step = RATE / 10;
    let from = 0;
    while (samples.length - from > max) {
      let cut = from + max;
      let quietest = Infinity;
      for (let at = from + max - search; at + step <= from + max; at += step / 2) {
        const level = loudness(samples, at, at + step);
        if (level < quietest) {
          quietest = level;
          cut = Math.floor(at + step / 2);
        }
      }
      pieces.push({ from, to: cut });
      from = cut;
    }
    if (samples.length > from) pieces.push({ from, to: samples.length });
    return pieces;
  }

  // Turns the model's answer for one piece into clean words with times in the whole video.
  function cleanWords(chunks, offset, length) {
    const words = [];
    let sound = false; // inside a note such as [Music] or (applause)
    for (const chunk of chunks || []) {
      const text = (chunk.text || '').trim();
      if (!text) continue;
      if (/^[\[(♪]/.test(text)) sound = true;
      const skip = sound;
      if (/[\])♪][.,!?]*$/.test(text)) sound = false;
      if (skip) continue;
      const last = words[words.length - 1];
      const start = Math.min(length, Math.max(last ? last.end - offset : 0, chunk.timestamp[0] ?? 0));
      let end = Math.min(length, chunk.timestamp[1] ?? length);
      if (end - start > 1.5) end = start + 1; // the model sometimes stretches a word over a pause
      if (end <= start) end = start + 0.05;
      words.push({ text, start: offset + start, end: offset + end });
    }
    return words;
  }

  // Finds the moments where sound starts again after a short silence.
  // Returns [{ at, silentFrom }] in seconds.
  function findOnsets(samples) {
    const hop = RATE / 100;
    const levels = [];
    for (let at = 0; at + 2 * hop <= samples.length; at += hop) levels.push(loudness(samples, at, at + 2 * hop));
    const sorted = [...levels].sort((a, b) => a - b);
    const quiet = sorted[Math.floor(sorted.length * 0.1)] || 0;
    const loud = sorted[Math.floor(sorted.length * 0.95)] || 0;
    const limit = Math.max(quiet * 2.5, loud * 0.1);
    if (loud < limit * 1.5) return []; // steady noise or music: no clear silences
    const onsets = [];
    let silent = 15; // hundredths of a second; the start of the audio counts as silence
    for (let i = 0; i < levels.length; i++) {
      if (levels[i] < limit) { silent++; continue; }
      const lasts = levels.slice(i, i + 6).filter((level) => level >= limit).length >= 5;
      if (silent >= 15 && lasts) onsets.push({ at: i / 100, silentFrom: Math.max(0, i - silent) / 100 });
      if (silent < 15 || lasts) silent = 0;
    }
    return onsets;
  }

  // The model's word times can be off after a pause. This moves the first word after each
  // pause to the moment its sound really starts.
  function alignWords(words, samples) {
    const fixed = words.map((word) => ({ ...word }));
    for (const { at: onset, silentFrom } of findOnsets(samples)) {
      let nearest = -1;
      let distance = 0.6;
      fixed.forEach((word, i) => {
        const away = Math.abs(word.start - onset);
        if (away < distance) { nearest = i; distance = away; }
      });
      if (nearest < 0) continue;
      const word = fixed[nearest];
      const before = fixed[nearest - 1];
      if (onset > word.end - 0.05 || (before && onset < before.start + 0.08)) continue;
      word.start = onset;
      if (before && before.end > silentFrom) before.end = Math.max(before.start + 0.08, silentFrom);
    }
    return fixed;
  }

  // Writes the words as "0:04.20 words here" lines that people can read and edit.
  function toTranscript(words) {
    const lines = [];
    let line = [];
    words.forEach((word, i) => {
      line.push(word);
      const next = words[i + 1];
      if (!next || /[.?!।…]$/.test(word.text) || next.start - word.end > 0.6 || line.length >= 14) {
        const t = line[0].start;
        const hundredths = Math.floor(t * 100 + 1e-6);
        const seconds = String(Math.floor(hundredths / 100) % 60).padStart(2, '0');
        lines.push(Math.floor(hundredths / 6000) + ':' + seconds + '.' + String(hundredths % 100).padStart(2, '0') +
          ' ' + line.map((w) => w.text).join(' '));
        line = [];
      }
    });
    return lines.join('\n');
  }

  const api = { RATE, loudness, splitAudio, cleanWords, findOnsets, alignWords, toTranscript };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CaptionSpeech = api;
})(typeof window !== 'undefined' ? window : globalThis);
