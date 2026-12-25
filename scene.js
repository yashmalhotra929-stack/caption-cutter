// The moving picture in the phone before anyone chooses a video: an evening train over a lake.
// It is drawn with code, so there is no video file to download.
(function (root) {
  'use strict';

  const W = 234;
  const H = 416;
  const HORIZON = 238;
  const TRACK = 252;
  const WATER = 306;

  // Rolling hills that repeat without a seam every `loop` pixels.
  function ridge(ctx, base, height, loop, shift, seed, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 3; x += 3) {
      const a = ((x + shift) / loop) * Math.PI * 2;
      const y = Math.sin(a * 2 + seed) * 0.45 + Math.sin(a * 5 + seed * 2.3) * 0.3 + Math.abs(Math.sin(a * 9 + seed * 4)) * 0.25;
      ctx.lineTo(x, base - height * (0.55 + y * 0.45));
    }
    ctx.lineTo(W, H);
    ctx.fill();
  }

  function pines(ctx, base, shift, gap, color) {
    ctx.fillStyle = color;
    const first = Math.floor(shift / gap) - 1;
    for (let i = first; i * gap - shift < W + gap; i++) {
      const pick = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      if (pick < 0.25) continue;
      const x = i * gap - shift + pick * gap * 0.6;
      const tall = 13 + pick * 17;
      ctx.beginPath();
      for (let part = 0; part < 3; part++) {
        const top = base - tall + part * tall * 0.24;
        const half = tall * (0.13 + part * 0.07);
        ctx.moveTo(x, top);
        ctx.lineTo(x + half, top + tall * 0.42);
        ctx.lineTo(x - half, top + tall * 0.42);
      }
      ctx.rect(x - 0.8, base - 5, 1.6, 7);
      ctx.fill();
    }
  }

  function train(ctx, t) {
    const y = TRACK - 1 + Math.sin(t * 9) * 0.25;
    const car = 62;
    const right = W * 0.86 + Math.sin(t * 0.35) * 12;
    for (let n = 0; n < 4; n++) {
      const x = right - (n + 1) * (car + 3);
      ctx.fillStyle = '#2a1226';
      ctx.beginPath();
      if (n === 0) { // the nose
        ctx.moveTo(x, y); ctx.lineTo(x, y - 18); ctx.lineTo(x + car - 17, y - 18);
        ctx.quadraticCurveTo(x + car - 2, y - 16, x + car + 3, y - 4);
        ctx.lineTo(x + car + 2, y);
      } else ctx.roundRect(x, y - 18, car, 18, 2.5);
      ctx.fill();
      ctx.fillStyle = '#ff5a43';
      ctx.fillRect(x, y - 6, n ? car : car - 1, 1.8);
      for (let w = 0; w < (n ? 6 : 4); w++) {
        ctx.fillStyle = (n * 7 + w * 3) % 5 === 1 ? '#ffb56b' : '#ffe3a8';
        ctx.fillRect(x + 5 + w * 9.4, y - 14.5, 6.2, 5.6);
      }
      ctx.fillStyle = '#ffb98a'; // evening light on the roof
      ctx.fillRect(x + 1, y - 18.6, n ? car - 2 : car - 18, 0.9);
    }
    const nose = right - 1;
    const beam = ctx.createLinearGradient(nose, 0, nose + 70, 0);
    beam.addColorStop(0, 'rgb(255 236 190 / .55)');
    beam.addColorStop(1, 'rgb(255 236 190 / 0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(nose, y - 5); ctx.lineTo(nose + 70, y - 14); ctx.lineTo(nose + 70, y + 5); ctx.fill();
  }

  function bridge(ctx, shift) {
    const span = 46;
    ctx.fillStyle = '#1b0b1b';
    ctx.beginPath();
    ctx.rect(0, TRACK, W, WATER - TRACK + 4);
    for (let x = -(shift % span) - span; x < W + span; x += span) {
      ctx.moveTo(x + 6, WATER + 5);
      ctx.lineTo(x + 6, TRACK + 27);
      ctx.arc(x + span / 2 + 3, TRACK + 27, span / 2 - 3, Math.PI, 0);
      ctx.lineTo(x + span, WATER + 5);
      ctx.closePath();
    }
    ctx.fill('evenodd');
    ctx.fillStyle = '#5a2236';
    ctx.fillRect(0, TRACK, W, 1.4);
    ctx.fillStyle = '#1b0b1b';
    ctx.fillRect(0, TRACK + 4, W, 2);
  }

  function draw(ctx, width, height, t) {
    ctx.save();
    const scale = Math.max(width / W, height / H);
    ctx.translate((width - W * scale) / 2, (height - H * scale) / 2);
    ctx.scale(scale, scale);

    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
    [[0, '#25133a'], [0.34, '#6a2453'], [0.66, '#d8483f'], [0.88, '#ff8a52'], [1, '#ffc583']].forEach(([at, color]) => sky.addColorStop(at, color));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON + 2);
    for (let i = 0; i < 26; i++) {
      const spot = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
      ctx.globalAlpha = (0.25 + 0.45 * Math.abs(Math.sin(t * 0.9 + i * 2.1))) * (1 - spot);
      ctx.fillStyle = '#fff';
      ctx.fillRect((i * 53.7) % W, spot * 110, 1.1, 1.1);
    }
    ctx.globalAlpha = 1;

    const sunX = 152;
    const sunY = 176;
    const glow = ctx.createRadialGradient(sunX, sunY, 20, sunX, sunY, 130);
    glow.addColorStop(0, 'rgb(255 214 150 / .75)');
    glow.addColorStop(1, 'rgb(255 150 90 / 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, HORIZON);
    ctx.fillStyle = '#ffe9bf';
    ctx.beginPath(); ctx.arc(sunX, sunY, 37, 0, Math.PI * 2); ctx.fill();

    for (const [x, y, w, h, speed, color] of [[20, 96, 92, 7, 3.2, 'rgb(255 190 150 / .34)'], [150, 122, 120, 6, 4.5, 'rgb(255 205 160 / .42)'], [70, 186, 130, 5, 6, 'rgb(190 62 66 / .8)'], [210, 160, 84, 5, 5, 'rgb(214 80 70 / .75)'], [120, 60, 70, 5, 2.4, 'rgb(220 120 140 / .28)']]) {
      const travel = W + w * 2;
      const at = ((x - t * speed) % travel + travel) % travel - w;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(at, y, w, h, h / 2);
      ctx.roundRect(at + w * 0.22, y - h * 0.75, w * 0.46, h, h / 2);
      ctx.fill();
    }

    ridge(ctx, HORIZON, 62, 620, t * 4, 1.2, '#c14a4d');
    ridge(ctx, HORIZON + 6, 44, 520, t * 9, 3.1, '#8a2f49');
    ridge(ctx, HORIZON + 18, 30, 460, t * 18, 5.2, '#561d3b');
    pines(ctx, HORIZON + 12, t * 18, 15, '#451630');

    const lake = ctx.createLinearGradient(0, WATER - 40, 0, H);
    [[0, '#f0754d'], [0.3, '#b23f4b'], [0.68, '#59204a'], [1, '#25133a']].forEach(([at, color]) => lake.addColorStop(at, color));
    ctx.fillStyle = lake;
    ctx.fillRect(0, WATER - 44, W, H);
    for (let i = 0; i < 44; i++) { // light on the water
      const depth = i / 44;
      const y = WATER - 38 + depth * depth * 150;
      const near = 1 - depth * 0.5;
      const sway = Math.sin(t * 1.3 + i * 1.7) * (4 + depth * 12);
      const long = (10 + 26 * Math.abs(Math.sin(i * 3.7 + t * 0.6))) * (0.6 + depth);
      ctx.fillStyle = 'rgb(255 214 150 / ' + (0.5 * near).toFixed(2) + ')';
      ctx.fillRect(sunX - long / 2 + sway, y, long, 1 + depth * 1.4);
    }

    bridge(ctx, t * 62);
    train(ctx, t);
    ctx.fillStyle = 'rgb(20 8 22 / .3)'; // the bridge's shadow on the water
    ctx.fillRect(0, WATER + 3, W, 12);

    const shade = ctx.createLinearGradient(0, H * 0.62, 0, H);
    shade.addColorStop(0, 'rgb(20 8 22 / 0)');
    shade.addColorStop(1, 'rgb(20 8 22 / .5)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, H * 0.62, W, H);
    ctx.restore();
  }

  root.CaptionScene = { draw };
})(window);
