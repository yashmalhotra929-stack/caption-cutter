// Draws the captions on a canvas. The preview and the saved video both use this, so they match.
(function (root) {
  'use strict';

  const BOLD = "'Inter Tight', 'Kohinoor Devanagari', 'Noto Sans Devanagari', sans-serif";
  const SCRIPT = "'Pinyon Script', cursive";
  const UNIT = 234; // sizes below are written for a video this many pixels wide

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

  // Call this before drawing, so the canvas doesn't use a stand-in font.
  async function loadFonts() {
    const fonts = ["800 40px 'Inter Tight'", "500 40px 'Inter Tight'", "400 40px 'Pinyon Script'"];
    await Promise.allSettled(fonts.map((font) => document.fonts.load(font)));
  }

  function setFont(ctx, weight, size, family, spacing) {
    ctx.font = weight + ' ' + size + 'px ' + family;
    if ('letterSpacing' in ctx) ctx.letterSpacing = spacing * size + 'px';
  }

  function shadow(ctx, unit) {
    ctx.shadowColor = 'rgb(0 0 0 / .55)';
    ctx.shadowBlur = 10 * unit;
    ctx.shadowOffsetY = 2 * unit;
  }

  // Key word bold and large, a small word beside it in script. Each word arrives as it is spoken.
  function drawAesthetic(ctx, box, words, t, isWeak) {
    const { width, unit, scale } = box;
    const room = width * 0.93 * Math.min(1, scale);
    const weak = words.map((word) => words.length > 1 && isWeak(word.text));
    if (weak.every(Boolean)) weak[weak.length - 1] = false;
    const rows = words.map((word, n) => {
      if (weak[n]) {
        const size = 52 * scale * unit;
        const shift = (n === 0 ? -0.17 : n === words.length - 1 ? 0.17 : 0) * unit * UNIT * Math.min(1, scale);
        return { word, script: true, size, height: size * 0.66, base: size * 0.5, shift };
      }
      const largest = (words.length > 2 ? 40 : 66) * scale * unit;
      setFont(ctx, 800, largest, BOLD, -0.045);
      let size = Math.min(largest, (largest * room) / ctx.measureText(word.text).width);
      const quiet = words.length === 2 && n === 0 && !weak[1];
      if (quiet) size = Math.min(size, 38 * scale * unit);
      return { word, size, weight: quiet ? 500 : 800, height: size * 0.88, base: size * 0.79, shift: 0 };
    });
    const height = rows.reduce((sum, row) => sum + row.height, 0);
    let top = place(box, height);
    for (const row of rows) { row.top = top; top += row.height; }
    ctx.fillStyle = '#fffaf5';
    shadow(ctx, unit);
    for (const row of [...rows].sort((a, b) => !!a.script - !!b.script)) { // script goes on top
      const arrived = row === rows[0] ? 1 : easeOut((t - row.word.start + 0.06) / 0.18);
      const entering = row === rows[0] ? easeOut((t - row.word.start + 0.1) / 0.18) : arrived;
      if (entering <= 0) continue;
      if (row.script) setFont(ctx, 400, row.size, SCRIPT, 0);
      else setFont(ctx, row.weight, row.size, BOLD, -0.045);
      ctx.globalAlpha = entering;
      ctx.fillText(row.word.text, width / 2 + row.shift, row.top + row.base + (1 - entering) * 14 * unit);
    }
  }

  // Words in rows. Highlight marks the word being spoken. Box puts a white label behind each row.
  function drawRows(ctx, box, words, t, look) {
    const highlight = look === 'highlight';
    const boxed = look === 'box';
    const { width, unit, scale } = box;
    let size = 38 * scale * unit;
    const measure = () => {
      setFont(ctx, 800, size, BOLD, -0.02);
      return words.map((word) => ctx.measureText(word.text).width);
    };
    let widths = measure();
    const widest = Math.max(...widths);
    if (widest > width * 0.91) { size *= (width * 0.91) / widest; widths = measure(); }
    const gap = size * 0.22;
    const rows = [];
    words.forEach((word, n) => {
      const row = rows[rows.length - 1];
      if (row && row.width + gap + widths[n] <= width * 0.91) { row.items.push(n); row.width += gap + widths[n]; }
      else rows.push({ items: [n], width: widths[n] });
    });
    const line = size * (boxed ? 1.34 : 1.08);
    const top = place(box, rows.length * line);
    const now = words.findLastIndex((word) => word.start <= t + 0.02);
    const pop = 0.88 + 0.12 * easeOut((t - words[0].start + 0.05) / 0.16);
    const middle = top + (rows.length * line) / 2;
    ctx.translate(width / 2, middle);
    ctx.scale(pop, pop);
    ctx.translate(-width / 2, -middle);
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7 * scale * unit;
    ctx.strokeStyle = '#000';
    if (boxed) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      rows.forEach((row, r) => {
        const pad = Math.min(size * 0.32, (width - row.width) / 2);
        ctx.roundRect((width - row.width) / 2 - pad, top + r * line, row.width + pad * 2, size * 1.35, size * 0.26);
      });
      ctx.fill();
    } else if (!highlight) shadow(ctx, unit);
    for (const outline of highlight ? [true, false] : [false]) {
      rows.forEach((row, r) => {
        let x = (width - row.width) / 2;
        for (const n of row.items) {
          const y = top + r * line + size * (boxed ? 1.01 : 0.86);
          ctx.fillStyle = highlight && n === now ? '#ffe14d' : boxed ? '#1c1210' : '#fff';
          if (outline) ctx.strokeText(words[n].text, x, y);
          else ctx.fillText(words[n].text, x, y);
          x += widths[n] + gap;
        }
      });
    }
  }

  // Top of a caption block of this height, kept inside the picture.
  function place(box, height) {
    const margin = box.height * 0.03;
    return clamp(box.height * (1 - box.up) - height / 2, margin, Math.max(margin, box.height - margin - height));
  }

  // options: look, scale (1 = large), up (0 = bottom, 1 = top), isWeak
  function drawCaption(ctx, width, height, caption, t, options) {
    if (!caption) return;
    const words = (caption.words || []).filter((word) => word.text);
    if (!words.length) return;
    const box = { width, height, unit: Math.min(width, height * 0.75) / UNIT, scale: options.scale, up: options.up };
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (options.look === 'aesthetic') drawAesthetic(ctx, box, words, t, options.isWeak);
    else drawRows(ctx, box, words, t, options.look);
    ctx.restore();
  }

  function captionAt(captions, t) {
    return captions.findIndex((c) => t >= c.start - 0.001 && t < c.end);
  }

  // A line fixed by hand: keeps the word times if the number of words is the same, or shares the time out.
  function retime(caption, text) {
    const parts = text.split(/\s+/).filter(Boolean);
    const old = caption.words || [];
    const step = (caption.end - caption.start) / Math.max(1, parts.length);
    return parts.map((word, n) => ({
      text: word,
      start: parts.length === old.length ? old[n].start : caption.start + n * step,
    }));
  }

  const api = { drawCaption, captionAt, retime, loadFonts };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CaptionDraw = api;
})(typeof window !== 'undefined' ? window : globalThis);
