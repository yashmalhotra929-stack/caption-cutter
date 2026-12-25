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

  // The model reports words late, usually by 0.1 to 0.5 seconds. The pauses in the speech show how late:
  // the first word after a pause is moved to where its sound starts, and the words between
  // pauses are moved earlier by the usual amount.
  const USUAL_LAG = 0.2;
  const LETTER = 0.05; // the shortest time a letter takes to say, in fast speech

  function alignWords(words, samples) {
    const onsets = findOnsets(samples);
    const anchors = new Map(); // word number -> onset
    for (const onset of onsets) {
      let nearest = -1;
      let distance = Infinity;
      words.forEach((word, i) => {
        const lag = word.start - onset.at;
        if (lag < -0.12 || lag > 0.6) return; // the model is late, hardly ever early
        // The word before must have been said before the silence.
        if (i && words[i - 1].start - USUAL_LAG > onset.silentFrom) return;
        const away = Math.abs(lag - USUAL_LAG);
        if (away < distance) { nearest = i; distance = away; }
      });
      if (nearest >= 0 && !anchors.has(nearest)) anchors.set(nearest, onset);
    }
    const lags = [...anchors].map(([i, onset]) => words[i].start - onset.at).sort((a, b) => a - b);
    const middle = lags.length >= 3 ? lags[Math.floor(lags.length / 2)] : USUAL_LAG;
    const shift = Math.min(0.3, Math.max(0.1, middle * 0.8));

    const fixed = words.map((word, i) => {
      const start = anchors.has(i) ? anchors.get(i).at : Math.max(0, word.start - shift);
      return { ...word, start, end: Math.max(start + 0.05, word.end - (anchors.has(i) ? 0 : shift * 0.5)) };
    });
    // Words must fit before the silence that follows them, and stay in order.
    let limit = Infinity;
    for (let i = fixed.length - 1; i >= 0; i--) {
      const next = fixed[i + 1];
      if (next) {
        const pause = anchors.get(i + 1);
        limit = pause ? pause.silentFrom : next.start;
        fixed[i].end = Math.min(fixed[i].end, limit);
      }
      if (anchors.has(i)) { fixed[i].end = Math.max(fixed[i].end, fixed[i].start + 0.05); continue; }
      const letters = (words[i].text.match(/[\p{L}\p{N}]/gu) || []).length;
      const previous = fixed[i - 1];
      if (anchors.has(i + 1)) fixed[i].start = Math.min(fixed[i].start, limit - letters * LETTER);
      fixed[i].start = Math.max(0, Math.min(fixed[i].start, limit - 0.05));
      if (previous && anchors.has(i - 1)) fixed[i].start = Math.max(fixed[i].start, previous.start + 0.08);
      fixed[i].end = Math.max(fixed[i].end, fixed[i].start + 0.05);
    }
    for (let i = 1; i < fixed.length; i++) {
      fixed[i].start = Math.max(fixed[i].start, fixed[i - 1].start + 0.04);
      fixed[i - 1].end = Math.max(fixed[i - 1].start + 0.03, Math.min(fixed[i - 1].end, fixed[i].start));
      fixed[i].end = Math.max(fixed[i].end, fixed[i].start + 0.05);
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
