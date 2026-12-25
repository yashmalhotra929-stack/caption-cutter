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
      if (last && /^-[\p{L}\p{N}]/u.test(text)) { // "cold" + "-hearted"
        last.text += text;
        last.end = offset + Math.max(last.end - offset, Math.min(length, chunk.timestamp[1] ?? length));
        continue;
      }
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
    const shift = Math.min(0.35, Math.max(0.1, middle * 0.8) + LEAD);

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

  // ---- Exact word times, for English ----
  // A second model gives, for every 0.02 seconds of sound, how likely each letter is.
  // The words are already known, so this finds the times that fit their letters best.

  const FRAME = 0.02;
  const LEAD = 0.08; // captions show this much before the word: slightly early looks right, late does not
  const LETTERS = { ' ': 4, E: 5, T: 6, A: 7, O: 8, N: 9, I: 10, H: 11, S: 12, R: 13, D: 14, L: 15, U: 16, M: 17, W: 18, C: 19, F: 20, G: 21, Y: 22, P: 23, B: 24, V: 25, K: 26, "'": 27, X: 28, J: 29, Q: 30, Z: 31 };
  const BLANK = 0;
  const ANY = -1; // a sound that cannot be spelled, such as a word in another script

  const SMALL = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN'];
  const TENS = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'];

  function sayNumber(n) {
    if (n < 20) return SMALL[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + SMALL[n % 10] : '');
    for (const [size, name] of [[1e9, 'BILLION'], [1e6, 'MILLION'], [1e3, 'THOUSAND'], [100, 'HUNDRED']]) {
      if (n >= size) return sayNumber(Math.floor(n / size)) + ' ' + name + (n % size ? ' ' + sayNumber(n % size) : '');
    }
    return '';
  }

  function sayYear(n) {
    const end = n % 100;
    return sayNumber(Math.floor(n / 100)) + ' ' + (end === 0 ? 'HUNDRED' : (end < 10 ? 'OH ' : '') + sayNumber(end));
  }

  // "1938," -> "NINETEEN THIRTY EIGHT", "$5" -> "FIVE DOLLARS"
  function spell(text) {
    return text.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'")
      .replace(/(\d),(?=\d{3})/g, '$1')
      .replace(/\$(\d+(?:\.\d+)?)/g, '$1 DOLLARS').replace(/%/g, ' PERCENT').replace(/&/g, ' AND ')
      .replace(/(\d)\.(\d+)/g, (all, a, b) => a + ' POINT ' + [...b].join(' '))
      .replace(/\d+/g, (digits) => {
        const n = Number(digits);
        if (digits.length > 12) return ' ' + [...digits].map((d) => SMALL[d]).join(' ') + ' ';
        const year = digits.length === 4 && ((n >= 1100 && n < 2000) || (n >= 2010 && n < 2100));
        return ' ' + (year ? sayYear(n) : sayNumber(n)) + ' ';
      })
      .replace(/[^A-Z' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // What the letter model hears by itself, with a time mark every second. For checking.
  function readLetters(logits, size) {
    const names = Object.fromEntries(Object.entries(LETTERS).map(([name, id]) => [id, name]));
    let text = '';
    let last = BLANK;
    for (let f = 0; f * size < logits.length; f++) {
      if (f % 50 === 0) text += '[' + f / 50 + ']';
      let top = 0;
      for (let i = 1; i < size; i++) if (logits[f * size + i] > logits[f * size + top]) top = i;
      if (top !== last && names[top]) text += names[top];
      last = top;
    }
    return text;
  }

  // The letter model hears best in short pieces of even loudness. Sizes are whole frames, so times stay right.
  async function hearLetters(samples, model) {
    const hop = RATE * FRAME;
    let size = 32;
    const frames = Math.floor(samples.length / hop);
    const all = [];
    let from = 0;
    for (const { to } of splitAudio(samples, 9, 5)) {
      const end = to >= samples.length ? frames : Math.min(frames, Math.round(to / hop));
      if (end <= from) continue;
      const answer = end - from >= 5 ? await model(samples.slice(from * hop, end * hop)) : { data: new Float32Array(0), size };
      size = answer.size;
      for (let f = 0; f < end - from; f++) {
        const row = answer.data.subarray(f * size, (f + 1) * size);
        if (row.length === size) all.push(row);
        else { const blank = new Float32Array(size); blank[BLANK] = 5; all.push(blank); }
      }
      from = end;
    }
    const logits = new Float32Array(all.length * size);
    all.forEach((row, f) => logits.set(row, f * size));
    return { logits, size };
  }

  // logits: one row of `size` numbers for each frame. Returns [{ start, end, score }] in seconds, or null.
  function fitWords(texts, logits, size) {
    const frames = Math.floor(logits.length / size);
    const tokens = [];
    const spans = texts.map((text) => {
      if (tokens.length) tokens.push(LETTERS[' ']);
      const from = tokens.length;
      const letters = spell(text);
      if (letters) for (const letter of letters) tokens.push(LETTERS[letter]);
      else tokens.push(ANY);
      return [from, tokens.length - 1];
    });
    const states = 2 * tokens.length + 1; // a possible blank around every letter
    if (!tokens.length || frames < tokens.length) return null;

    const row = new Float32Array(size);
    let score = new Float32Array(states).fill(-Infinity);
    let next = new Float32Array(states);
    const steps = new Uint8Array(frames * states);
    const said = new Float32Array(frames * tokens.length);
    for (let f = 0; f < frames; f++) {
      let top = -Infinity;
      for (let i = 0; i < size; i++) top = Math.max(top, logits[f * size + i]);
      let sum = 0;
      for (let i = 0; i < size; i++) sum += Math.exp(logits[f * size + i] - top);
      for (let i = 0; i < size; i++) row[i] = logits[f * size + i] - top - Math.log(sum);
      let any = -Infinity;
      for (let i = 5; i < size; i++) any = Math.max(any, row[i]);
      for (let s = 0; s < states; s++) {
        const token = s % 2 ? tokens[(s - 1) / 2] : BLANK;
        const here = token === ANY ? any : token === LETTERS[' '] ? Math.max(row[token], row[BLANK]) : row[token];
        if (s % 2) said[f * tokens.length + (s - 1) / 2] = here;
        let best = score[s];
        let step = 0;
        if (f === 0) best = s < 2 ? 0 : -Infinity;
        else {
          if (s > 0 && score[s - 1] > best) { best = score[s - 1]; step = 1; }
          // A blank may be skipped, except between two equal letters.
          if (s > 1 && s % 2 && tokens[(s - 1) / 2] !== tokens[(s - 3) / 2] && score[s - 2] > best) { best = score[s - 2]; step = 2; }
        }
        next[s] = best + here;
        steps[f * states + s] = step;
      }
      [score, next] = [next, score];
    }

    let state = score[states - 1] > score[states - 2] ? states - 1 : states - 2;
    if (!Number.isFinite(score[state])) return null;
    const first = new Int32Array(tokens.length).fill(-1);
    const last = new Int32Array(tokens.length).fill(-1);
    for (let f = frames - 1; f >= 0; f--) {
      if (state % 2) {
        const token = (state - 1) / 2;
        first[token] = f;
        if (last[token] < 0) last[token] = f;
      }
      state -= steps[f * states + state];
    }
    return spans.map(([from, to]) => {
      let total = 0;
      for (let t = from; t <= to; t++) total += said[first[t] * tokens.length + t];
      return { start: first[from] * FRAME, end: (last[to] + 1) * FRAME, score: total / (to - from + 1) };
    });
  }

  // Gives words their exact times. Returns null when the letters don't fit the sound, such as singing.
  function exactTimes(words, logits, size, samples) {
    const fit = words.length ? fitWords(words.map((word) => word.text), logits, size) : null;
    if (!fit) return null;
    const scores = fit.map((word) => word.score).sort((a, b) => a - b);
    if (scores[Math.floor(scores.length / 2)] < -2.5) return null;
    const onsets = findOnsets(samples);
    // Where the letters fit badly for several words in a row, use the times from the first model,
    // kept between the well-placed words around them.
    const rough = alignWords(words, samples);
    for (let i = 0; i < fit.length;) {
      let to = i;
      while (to < fit.length && fit[to].score < -3) to++;
      if (to - i >= 3) {
        const from = i ? fit[i - 1].end : 0;
        const until = to < fit.length ? fit[to].start : samples.length / RATE;
        const step = (until - from) / (to - i);
        for (let k = i; k < to; k++) {
          const guess = rough[k].start + LEAD;
          const low = Math.max(from, k > i ? fit[k - 1].start + 0.05 : from);
          const high = until - (to - k) * Math.min(0.08, step);
          fit[k] = { ...fit[k], start: Math.max(low, Math.min(guess, high)), end: Math.min(until, Math.max(guess, low) + 0.4) };
        }
      }
      i = Math.max(to, i + 1);
    }
    const starts = fit.map((word, i) => {
      // After a pause, the sound of a word can start just before its first clear letter.
      const onset = onsets.findLast(({ at }) => at < word.start && word.start - at < 0.4 && (!i || fit[i - 1].end <= at + 0.04));
      return onset ? onset.at : word.start;
    });
    return words.map((word, i) => {
      const start = Math.max(0, starts[i] - LEAD);
      const end = Math.min(fit[i].end, i + 1 < words.length ? Math.max(0, starts[i + 1] - LEAD) : Infinity);
      return { ...word, start, end: Math.max(start + 0.04, end), score: fit[i].score };
    });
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

  const api = { RATE, loudness, splitAudio, cleanWords, findOnsets, alignWords, spell, readLetters, hearLetters, fitWords, exactTimes, toTranscript };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CaptionSpeech = api;
})(typeof window !== 'undefined' ? window : globalThis);
