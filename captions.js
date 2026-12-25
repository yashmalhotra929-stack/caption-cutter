// Caption Cutter: turns a transcript into short, timed captions.
// Works in the browser (window.CaptionCutter) and in Node (require).
(function (root) {
  'use strict';

  const WORDS_PER_SECOND = 2.5; // normal speaking pace, used only when times are missing
  const SLOWEST_PACE = 1.2;     // so a caption doesn't stay up through a long silence
  const FILLERS = /^(um+|uh+|uhm+|erm+|hmm+)$/i;
  const SENTENCE_END = /[.?!।…]["'”’)]*$/;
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
        last.text = (last.text + ' ' + line).trim();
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
      const total = parts.reduce((sum, word) => sum + word.length + 2, 0);
      let at = cue.start;
      for (const word of parts) {
        const length = ((cue.end - cue.start) * (word.length + 2)) / total;
        words.push({ text: word, start: at, end: at + length });
        at += length;
      }
    }
    return words;
  }

  function isFiller(word) {
    return FILLERS.test(word.replace(/[^\p{L}\p{M}]/gu, ''));
  }

  function fill(words, limit) {
    const rows = [];
    let row = [];
    let size = 0;
    for (const word of words) {
      if (row.length && size + 1 + word.text.length > limit) {
        rows.push(row);
        row = [];
        size = 0;
      }
      size += (row.length ? 1 : 0) + word.text.length;
      row.push(word);
    }
    if (row.length) rows.push(row);
    return rows;
  }

  // Same number of captions, but evenly sized, so no single word is left alone.
  function balance(words, limit) {
    let best = fill(words, limit);
    const count = best.length;
    for (let size = limit - 1; size > 0; size--) {
      const rows = fill(words, size);
      if (rows.length > count) break;
      best = rows;
    }
    return best;
  }

  // options: maxChars, removeFillers, uppercase, duration (seconds)
  function cut(input, options) {
    const opts = Object.assign({ maxChars: 24, removeFillers: true, uppercase: false, duration: 0 }, options);
    const parsed = parse(input, opts.duration);
    let words = timeWords(parsed.cues);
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

    const captions = sentences.flatMap((part) => balance(part, opts.maxChars)).map((row) => {
      const text = row.map((word) => word.text).join(' ');
      return {
        start: row[0].start,
        end: row[row.length - 1].end,
        text: opts.uppercase ? text.toUpperCase() : text,
      };
    });

    // Very short captions stay up a little longer when there is room.
    captions.forEach((caption, i) => {
      const next = captions[i + 1];
      const wanted = Math.max(caption.end, caption.start + 0.5);
      caption.end = next ? Math.max(caption.start, Math.min(wanted, next.start)) : wanted;
    });
    return { kind: parsed.kind, captions };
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

  const api = { cut, parse, toSRT, toVTT, formatTime, toSeconds };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CaptionCutter = api;
})(typeof window !== 'undefined' ? window : globalThis);
