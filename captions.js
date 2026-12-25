// Caption Cutter: turns a transcript into short, timed captions.
// Works in the browser (window.CaptionCutter) and in Node (require).
(function (root) {
  'use strict';

  const WORDS_PER_SECOND = 2.5; // normal speaking pace, used only when times are missing
  const SLOWEST_PACE = 1.2;     // so a caption doesn't stay up through a long silence
  const FILLERS = /^(um+|uh+|uhm+|erm+|hmm+)$/i;
  const SENTENCE_END = /[.?!।…]["'”’)]*$/;
  const SHORT_CAPTION = 12; // letters, including spaces: "I am so" fits
  const LONG_WORD = 8; // letters
  const PHRASE_GAP = '  '; // two or more spaces mark where a phrase ends
  // Words that read badly at the end of a caption: "the", "to", "because"...
  const WEAK_END = /^(a|an|the|of|to|in|on|at|for|from|with|by|and|or|but|so|if|as|than|that|because|my|your|his|her|its|our|their|is|are|was|were|i|we|they|he|she)$/i;
  const TIME = '\\d{1,3}(?::\\d{2}){1,2}(?:[.,]\\d{1,3})?';
  const TIMED_LINE = new RegExp('^[\\[(]?(' + TIME + ')[\\])]?(?:\\s*[-–:]\\s+|\\s+|$)(.*)$');
  const ARROW_LINE = new RegExp('(' + TIME + ')\\s*-->\\s*(' + TIME + ')');

  // "1:02:03.5" -> 3723.5
  function toSeconds(text) {
    return text.replace(',', '.').split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
  }

  function countWords(text) {
    return text.split(/\s+/).filter(Boolean).length;
  }

  // SRT and VTT files
  function parseSubtitles(text) {
    // YouTube's automatic VTT files repeat the previous line in every cue.
    const rolling = /<\d{2}:\d{2}:\d{2}\.\d{3}>/.test(text);
    const lines = text.split('\n');
    const cues = [];
    let lastLine = '';
    for (let i = 0; i < lines.length; i++) {
      const match = lines[i].match(ARROW_LINE);
      if (!match) continue;
      let body = [];
      while (i + 1 < lines.length && lines[i + 1].trim() && !ARROW_LINE.test(lines[i + 1])) {
        const clean = lines[++i].replace(/<[^>]*>/g, '').trim();
        if (clean) body.push(clean);
      }
      if (rolling) {
        const newest = body[body.length - 1];
        if (body[0] === lastLine) body = body.slice(1);
        if (newest) lastLine = newest;
      }
      const start = toSeconds(match[1]);
      const end = toSeconds(match[2]);
      if (body.length && end > start) cues.push({ start, end, text: body.join(' ') });
    }
    return cues;
  }

  // "0:05 Hello" or "0:05" with the words on the next line
  function parseTimedLines(text, duration) {
    const cues = [];
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      const match = line.match(TIMED_LINE);
      const last = cues[cues.length - 1];
      if (match && (!last || toSeconds(match[1]) >= last.start)) {
        cues.push({ start: toSeconds(match[1]), text: match[2] });
      } else if (last) {
        last.text = (last.text + PHRASE_GAP + line).trim();
      }
    }
    // Two entries with the same time become one.
    const merged = [];
    for (const cue of cues) {
      const last = merged[merged.length - 1];
      if (last && last.start === cue.start) last.text = (last.text + ' ' + cue.text).trim();
      else merged.push(cue);
    }
    merged.forEach((cue, i) => {
      const words = countWords(cue.text);
      const next = merged[i + 1];
      if (next) cue.end = Math.min(next.start, cue.start + Math.max(1, words / SLOWEST_PACE));
      else if (duration > cue.start) cue.end = Math.min(duration, cue.start + Math.max(1, words / SLOWEST_PACE));
      else cue.end = cue.start + Math.max(1, words / WORDS_PER_SECOND);
    });
    return merged.filter((cue) => cue.text);
  }

  // Returns { kind: 'subtitles' | 'timed' | 'plain' | 'empty', cues }
  function parse(input, duration) {
    const text = String(input || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
    if (!text) return { kind: 'empty', cues: [] };
    if (ARROW_LINE.test(text)) return { kind: 'subtitles', cues: parseSubtitles(text) };
    if (TIMED_LINE.test(text.split('\n')[0].trim())) {
      return { kind: 'timed', cues: parseTimedLines(text, duration) };
    }
    const end = duration > 0 ? duration : Math.max(1, countWords(text) / WORDS_PER_SECOND);
    return { kind: 'plain', cues: [{ start: 0, end, text }] };
  }

  // Shares each cue's time between its words. Longer words get more time.
  function timeWords(cues) {
    const words = [];
    for (const cue of cues) {
      const parts = cue.text.split(/\s+/).filter(Boolean);
      const phraseEnds = new Set();
      let count = 0;
      for (const phrase of cue.text.split(/\s{2,}|\n/)) phraseEnds.add((count += countWords(phrase)) - 1);
      const total = parts.reduce((sum, word) => sum + word.length + 2, 0);
      let at = cue.start;
      for (const [i, word] of parts.entries()) {
        const length = ((cue.end - cue.start) * (word.length + 2)) / total;
        words.push({ text: word, start: at, end: at + length, phraseEnd: phraseEnds.has(i) });
        at += length;
      }
    }
    return words;
  }

  function isFiller(word) {
    return FILLERS.test(word.replace(/[^\p{L}\p{M}]/gu, ''));
  }

  // Splits a sentence into captions, choosing the cuts that read best.
  function split(words, limit, maxWords, allowShortExtra, longWordAlone) {
    const long = (word) => longWordAlone && (word.text.match(/[\p{L}\p{M}\p{N}]/gu) || []).length >= LONG_WORD;
    const best = [{ cost: 0, from: 0 }];
    for (let end = 1; end <= words.length; end++) {
      let size = -1;
      let crossed = 0; // phrase ends in the middle of this caption
      for (let from = end - 1; from >= 0; from--) {
        size += words[from].text.length + 1;
        const most = maxWords + (allowShortExtra && size <= SHORT_CAPTION ? 1 : 0);
        if (from < end - 1 && (size > limit || end - from > most)) break;
        if (from < end - 1 && words[from].phraseEnd) crossed++;
        if (from < end - 1 && (long(words[from]) || long(words[end - 1]))) break;
        const empty = Math.max(0, 1 - size / limit);
        const flash = words[end - 1].end - words[from].start < 0.35 && end - from < words.length ? 0.6 : 0;
        let cost = best[from].cost + flash + 0.3 + empty * empty + crossed;
        if (end - from === 1 && words.length > 1 && !long(words[from])) cost += 0.5;
        if (end < words.length) {
          const last = words[end - 1];
          if (words[end].start - last.end > 0.25) cost -= 0.6; // a pause in the speech
          if (last.phraseEnd || /[,;:—–]$/.test(last.text)) cost -= 0.5;
          else if (WEAK_END.test(last.text)) cost += 0.8;
        }
        if (!best[end] || cost < best[end].cost) best[end] = { cost, from };
      }
    }
    const rows = [];
    for (let end = words.length; end > 0; end = best[end].from) rows.unshift(words.slice(best[end].from, end));
    return rows;
  }

  // Some YouTube transcripts give every phrase twice: "A  A  B  C  B  C".
  // Repeats are removed only when they make up a large part of the text.
  function removeRepeats(text) {
    const phrases = text.split(/\s{2,}|\n/).map((p) => p.trim()).filter(Boolean);
    const kept = [];
    for (let i = 0; i < phrases.length;) {
      let size = Math.min(6, Math.floor((phrases.length - i) / 2));
      for (; size > 0; size--) {
        const first = phrases.slice(i, i + size).join(' ');
        if (countWords(first) > 1 && first === phrases.slice(i + size, i + 2 * size).join(' ')) break;
      }
      kept.push(...phrases.slice(i, i + Math.max(size, 1)));
      i += size > 0 ? size * 2 : 1;
    }
    const result = kept.join(PHRASE_GAP);
    return countWords(result) <= countWords(text) * 0.7 ? result : text;
  }

  // longWordAlone: a word of 8 letters or more gets its own caption
  // allowShortExtra: one word more than maxWords when the words are short
  // words: [{ text, start, end }] to use exact word times instead of the input text
  // options: words, maxChars, maxWords (0 = no limit), allowShortExtra, removeFillers, removeRepeats, uppercase, duration (seconds)
  function cut(input, options) {
    const opts = Object.assign({ maxChars: 24, maxWords: 0, allowShortExtra: false, longWordAlone: false, removeFillers: true, removeRepeats: true, uppercase: false, duration: 0 }, options);
    const parsed = opts.words ? { kind: 'speech', cues: [] } : parse(input, opts.duration);
    let cues = parsed.cues;
    if (opts.removeRepeats) cues = cues.map((cue) => Object.assign({}, cue, { text: removeRepeats(cue.text) }));
    const repeatsRemoved = cues.some((cue, i) => cue.text !== parsed.cues[i].text);
    if (repeatsRemoved && parsed.kind === 'plain' && !(opts.duration > 0)) {
      cues[0].end = Math.max(1, countWords(cues[0].text) / WORDS_PER_SECOND);
    }
    let words = opts.words || timeWords(cues);
    if (opts.removeFillers) words = words.filter((word) => !isFiller(word.text));

    const sentences = [];
    let sentence = [];
    words.forEach((word, i) => {
      sentence.push(word);
      const next = words[i + 1];
      if (!next || SENTENCE_END.test(word.text) || next.start - word.end > 0.6) {
        sentences.push(sentence);
        sentence = [];
      }
    });

    const captions = sentences.flatMap((part) => split(part, opts.maxChars, opts.maxWords || Infinity, opts.allowShortExtra, opts.longWordAlone)).map((row) => {
      const text = row.map((word) => word.text).join(' ');
      return {
        start: row[0].start,
        end: row[row.length - 1].end,
        text: opts.uppercase ? text.toUpperCase() : text,
        words: row.map((word) => ({ text: opts.uppercase ? word.text.toUpperCase() : word.text, start: word.start })),
      };
    });

    // Captions stay up until the next one when the pause is short, so the text doesn't flicker.
    captions.forEach((caption, i) => {
      const next = captions[i + 1];
      const wanted = Math.max(caption.end + (next ? 0.3 : 0), caption.start + 0.5);
      if (!next) caption.end = wanted;
      else caption.end = next.start - caption.end < 0.7 ? next.start : Math.min(wanted, next.start);
    });
    return { kind: parsed.kind, captions, repeatsRemoved };
  }

  function formatTime(seconds, separator) {
    const ms = Math.max(0, Math.round(seconds * 1000));
    const pad = (value, size) => String(value).padStart(size, '0');
    return pad(Math.floor(ms / 3600000), 2) + ':' + pad(Math.floor(ms / 60000) % 60, 2) + ':' +
      pad(Math.floor(ms / 1000) % 60, 2) + separator + pad(ms % 1000, 3);
  }

  function toSRT(captions) {
    return captions.map((c, i) =>
      (i + 1) + '\n' + formatTime(c.start, ',') + ' --> ' + formatTime(c.end, ',') + '\n' + c.text + '\n').join('\n');
  }

  function toVTT(captions) {
    return 'WEBVTT\n\n' + captions.map((c) =>
      formatTime(c.start, '.') + ' --> ' + formatTime(c.end, '.') + '\n' + c.text + '\n').join('\n');
  }

  const isWeak = (word) => WEAK_END.test(word.replace(/[^\p{L}\p{M}]/gu, ''));
  const api = { cut, isWeak, parse, toSRT, toVTT, formatTime, toSeconds };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CaptionCutter = api;
})(typeof window !== 'undefined' ? window : globalThis);
