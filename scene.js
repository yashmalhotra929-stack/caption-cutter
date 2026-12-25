// The moving pictures in the phone before anyone chooses a video: a perfume ad, an evening train and a night drive.
// They are drawn with code, so there are no video files to download.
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

  const noise = (n) => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5453) % 1;
  function fit(ctx, width, height) {
    const scale = Math.max(width / W, height / H);
    ctx.translate((width - W * scale) / 2, (height - H * scale) / 2);
    ctx.scale(scale, scale);
  }
  function blend(ctx, x0, y0, x1, y1, stops) {
    const fill = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, color]) => fill.addColorStop(at, color));
    return fill;
  }

  // A drive through a wet city at night. Everything sits at a distance z and comes towards the camera.
  const EYE = 186;
  const LENS = 150;
  const across = (x, z) => W / 2 + (x * LENS) / z;
  const down = (y, z) => EYE + (y * LENS) / z;
  function quad(ctx, points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fill();
  }
  const NEON = ['#ff4fa3', '#36e0ff', '#ffb23e', '#a06bff', '#ff5a43'];

  function drawNight(ctx, width, height, t) {
    ctx.save();
    fit(ctx, width, height);
    const travel = t * 9;
    ctx.fillStyle = blend(ctx, 0, 0, 0, EYE, [[0, '#070a24'], [0.55, '#261552'], [0.86, '#8a2a7c'], [1, '#ff7a6b']]);
    ctx.fillRect(0, 0, W, EYE + 1);
    ctx.fillStyle = 'rgb(255 236 214 / .92)';
    ctx.beginPath(); ctx.arc(150, 66, 13, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 22; i++) { // the far skyline
      const tall = 14 + noise(i) * 40;
      ctx.fillStyle = '#2a1450';
      ctx.fillRect(i * 11 - 2, EYE - tall, 10, tall + 2);
      ctx.fillStyle = 'rgb(255 205 140 / .55)';
      for (let w = 0; w < 5; w++) if (noise(i * 9 + w) > 0.45) ctx.fillRect(i * 11 + noise(i + w) * 6, EYE - tall + 5 + w * 7, 1.4, 1.8);
    }
    ctx.fillStyle = blend(ctx, 0, EYE, 0, H, [[0, '#7a2c74'], [0.12, '#2a1746'], [1, '#080a1c']]);
    ctx.fillRect(0, EYE, W, H - EYE);

    const depth = 9;
    const first = Math.floor(travel / depth);
    for (let n = first + 11; n >= first; n--) { // far to near
      const near = Math.max(1.6, n * depth - travel);
      const far = (n + 1) * depth - travel - 0.7;
      if (far <= 1.7) continue;
      for (const side of [-1, 1]) {
        const id = n * 2 + (side > 0 ? 1 : 0);
        const tall = 7 + noise(id) * 11;
        const x = side * 5.2;
        const haze = Math.min(1, near / 80);
        const [a, b] = [across(x, near), across(x, far)];
        quad(ctx, [[a, down(1.6, near)], [a, down(-tall, near)], [b, down(-tall, far)], [b, down(1.6, far)]], 'rgb(' + [18 + haze * 60, 13 + haze * 18, 42 + haze * 58].map(Math.round) + ')');
        quad(ctx, [[a, down(-tall, near)], [across(x * 3, near), down(-tall, near)], [across(x * 3, near), down(1.6, near)], [a, down(1.6, near)]], '#0d0a26');
        for (let c = 0; c < 5; c++) for (let r = 0; r < 8; r++) { // windows
          const lit = noise(id * 53 + c * 7 + r * 13);
          const y = -0.9 - r * 1.75;
          const z0 = n * depth - travel + 0.6 + c * 1.55;
          if (lit < 0.42 || y - 1 < -tall || z0 < 1.7) continue;
          const z1 = z0 + 0.95;
          quad(ctx, [[across(x, z0), down(y, z0)], [across(x, z0), down(y - 1, z0)], [across(x, z1), down(y - 1, z1)], [across(x, z1), down(y, z1)]], lit > 0.9 ? '#7fe9ff' : lit > 0.68 ? '#ffd9a0' : 'rgb(255 176 110 / .6)');
        }
        const zs = n * depth - travel + 4;
        if (zs > 2 && noise(id + 5) > 0.3) { // a neon sign and its reflection on the wet road
          const color = NEON[Math.floor(noise(id + 8) * NEON.length)];
          const [sx, sy, sw, sh] = [across(side * 4.4, zs), down(-4.6, zs), (0.85 * LENS) / zs, (2.5 * LENS) / zs];
          ctx.save();
          ctx.shadowColor = color; ctx.shadowBlur = 14;
          ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.6, sw * 0.14);
          ctx.globalAlpha = noise(Math.floor(t * 11) + id) > 0.06 ? 1 : 0.35;
          ctx.strokeRect(sx - sw / 2, sy, sw, sh);
          ctx.fillStyle = color;
          for (let k = 0; k < 3; k++) ctx.fillRect(sx - sw * 0.25, sy + sh * (0.18 + k * 0.25), sw * 0.5, sh * 0.13);
          ctx.restore();
          const wet = blend(ctx, 0, down(1.6, zs), 0, down(1.6, zs) + sh * 1.6, [[0, color], [1, color + '00']]);
          ctx.globalAlpha = 0.42; ctx.fillStyle = wet;
          for (let k = 0; k < 7; k++) ctx.fillRect(sx - side * sw - (sw * (1.3 - k * 0.15)) / 2 + Math.sin(t * 5 + k * 2 + id) * sw * 0.12, down(1.6, zs) + (k * sh * 1.6) / 7, sw * (1.3 - k * 0.15), (sh * 0.9) / 7);
          ctx.globalAlpha = 1;
        }
        const zl = n * depth - travel + 1.2;
        if (zl > 1.7) { // street lamps
          const lx = across(side * 3.5, zl);
          const thick = Math.max(0.5, (0.09 * LENS) / zl);
          ctx.fillStyle = '#0b0920';
          ctx.fillRect(lx - thick / 2, down(-4, zl), thick, (5.6 * LENS) / zl);
          const glow = (0.9 * LENS) / zl;
          const light = ctx.createRadialGradient(lx, down(-4, zl), 0, lx, down(-4, zl), glow);
          light.addColorStop(0, 'rgb(255 240 205 / .95)'); light.addColorStop(0.16, 'rgb(255 205 130 / .6)'); light.addColorStop(1, 'rgb(255 170 90 / 0)');
          ctx.fillStyle = light;
          ctx.fillRect(lx - glow, down(-4, zl) - glow, glow * 2, glow * 2);
        }
      }
    }
    for (let i = 0; i < 16; i++) { // lane marks
      const z = ((i * 3.2 - travel) % 51.2 + 51.2) % 51.2 + 1.2;
      for (const x of [-1.15, 1.15]) quad(ctx, [[across(x - 0.06, z), down(1.6, z)], [across(x + 0.06, z), down(1.6, z)], [across(x + 0.06, z + 1.4), down(1.6, z + 1.4)], [across(x - 0.06, z + 1.4), down(1.6, z + 1.4)]], 'rgb(255 232 214 / .75)');
    }
    for (const [lane, pace, start] of [[-2.3, 17, 0], [-2.3, 14, 31], [2.3, -3.4, 22]]) { // oncoming cars, and one that is overtaken
      const z = lane < 0 ? 62 - ((t * pace + start) % 60) : ((start - t * 3.4) % 40 + 40) % 40 + 2;
      if (z < 2) continue;
      const [cx, cy, unit] = [across(lane, z), down(1.6, z), LENS / z];
      ctx.fillStyle = '#0a0818';
      ctx.beginPath(); ctx.roundRect(cx - 0.85 * unit, cy - 0.85 * unit, 1.7 * unit, 0.72 * unit, 0.18 * unit); ctx.roundRect(cx - 0.6 * unit, cy - 1.3 * unit, 1.2 * unit, 0.6 * unit, 0.2 * unit); ctx.fill();
      for (const k of [-0.58, 0.58]) {
        const size = 0.75 * unit;
        const lamp = ctx.createRadialGradient(cx + k * unit, cy - 0.55 * unit, 0, cx + k * unit, cy - 0.55 * unit, size);
        const tone = lane < 0 ? '255 248 228' : '255 48 52';
        lamp.addColorStop(0, 'rgb(' + tone + ' / 1)'); lamp.addColorStop(0.2, 'rgb(' + tone + ' / .7)'); lamp.addColorStop(1, 'rgb(' + tone + ' / 0)');
        ctx.fillStyle = lamp;
        ctx.fillRect(cx + k * unit - size, cy - 0.55 * unit - size, size * 2, size * 2);
        ctx.fillStyle = blend(ctx, 0, cy, 0, cy + 2 * unit, [[0, 'rgb(' + tone + ' / .5)'], [1, 'rgb(' + tone + ' / 0)']]);
        ctx.fillRect(cx + (k - 0.13) * unit, cy, 0.26 * unit, 2 * unit);
      }
    }
    ctx.strokeStyle = 'rgb(200 214 255 / .3)'; // rain
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let i = 0; i < 60; i++) {
      const y = ((noise(i) * 460 + t * (330 + noise(i + 90) * 160)) % 460) - 30;
      const x = noise(i + 40) * W;
      ctx.moveTo(x, y); ctx.lineTo(x + (x - W / 2) * 0.03, y + 13);
    }
    ctx.stroke();
    ctx.fillStyle = blend(ctx, 0, H * 0.6, 0, H, [[0, 'rgb(6 6 20 / 0)'], [1, 'rgb(6 6 20 / .6)']]);
    ctx.fillRect(0, H * 0.6, W, H);
    ctx.restore();
  }

  // A perfume ad: moving leaf shadows, a slow push in, falling petals, a sweep of light and a spray of mist.
  function leaf(ctx, x, y, long, turn) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.beginPath();
    for (let i = 1; i < 12; i++) {
      const at = (i / 12) * long;
      const reach = Math.sin((i / 12) * Math.PI) * long * 0.42 + 8;
      for (const side of [-1, 1]) { // one slim, curved blade
        const [tipX, tipY] = [at + reach * 0.75, side * reach];
        ctx.moveTo(at, 0);
        ctx.quadraticCurveTo(at + reach * 0.62, side * reach * 0.38, tipX, tipY);
        ctx.quadraticCurveTo(at + reach * 0.22, side * reach * 0.62, at, 0);
      }
    }
    ctx.rect(0, -0.8, long, 1.6);
    ctx.fill();
    ctx.restore();
  }

  function petal(ctx, x, y, size, turn, flip, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(flip)));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, size);
    ctx.bezierCurveTo(-size * 1.1, size * 0.2, -size * 0.7, -size, 0, -size * 0.75);
    ctx.bezierCurveTo(size * 0.7, -size, size * 1.1, size * 0.2, 0, size);
    ctx.fill();
    ctx.restore();
  }

  function drawPerfume(ctx, width, height, t) {
    ctx.save();
    fit(ctx, width, height);
    const loop = t % 11.4;
    const push = 1 + 0.13 * (0.5 - 0.5 * Math.cos((loop / 11.4) * Math.PI * 2));
    ctx.translate(W / 2, 200); ctx.scale(push, push); ctx.translate(-W / 2, -200);

    ctx.fillStyle = blend(ctx, 0, -30, W, 300, [[0, '#ffd9bd'], [0.5, '#f7ab94'], [1, '#d9706c']]);
    ctx.fillRect(-20, -40, W + 40, 340);
    ctx.save(); // sunlight through a window, with leaves moving in front of it
    ctx.beginPath();
    ctx.moveTo(26, 20); ctx.lineTo(190, -14); ctx.lineTo(226, 238); ctx.lineTo(62, 262); ctx.closePath();
    ctx.clip();
    ctx.fillStyle = 'rgb(255 243 218 / .72)';
    ctx.fillRect(0, -30, W, 320);
    ctx.fillStyle = 'rgb(214 112 98 / .42)';
    const sway = Math.sin(t * 0.8) * 0.07;
    leaf(ctx, 250, 20, 190, 2.5 + sway);
    leaf(ctx, 262, 128, 170, 2.9 - sway * 1.2);
    leaf(ctx, 4, -12, 150, 0.95 + sway * 1.4);
    ctx.fillStyle = 'rgb(222 124 108 / .55)';
    ctx.fillRect(100, -30, 5, 320); ctx.fillRect(0, 112, W, 5);
    ctx.restore();

    ctx.fillStyle = blend(ctx, 0, 268, 0, H + 30, [[0, '#f3a08c'], [1, '#a8434f']]);
    ctx.fillRect(-20, 272, W + 40, 200);
    ctx.fillStyle = 'rgb(120 30 45 / .22)';
    ctx.beginPath(); ctx.ellipse(146, 306, 104, 15, 0, 0, Math.PI * 2); ctx.fill();
    for (const [y, r, deep, top, side] of [[292, 82, 22, '#ffd8c4', ['#f7b39e', '#ffe3d1', '#d97e74']], [270, 58, 22, '#ffe9da', ['#ffc9b2', '#fff0e2', '#e59384']]]) { // two round steps
      ctx.fillStyle = blend(ctx, W / 2 - r, 0, W / 2 + r, 0, [[0, side[0]], [0.3, side[1]], [1, side[2]]]);
      ctx.beginPath(); ctx.ellipse(W / 2, y + deep, r, r * 0.17, 0, 0, Math.PI); ctx.lineTo(W / 2 - r, y); ctx.lineTo(W / 2 + r, y); ctx.fill();
      ctx.beginPath(); ctx.rect(W / 2 - r, y, r * 2, deep); ctx.fill();
      ctx.fillStyle = top;
      ctx.beginPath(); ctx.ellipse(W / 2, y, r, r * 0.17, 0, 0, Math.PI * 2); ctx.fill();
    }

    const [bx, by, bw, bh] = [W / 2 - 37, 164, 74, 106]; // the bottle
    ctx.fillStyle = 'rgb(255 170 90 / .38)'; // light through the glass falls on the step
    ctx.beginPath(); ctx.ellipse(W / 2 + 26, 272, 42, 6, 0, 0, Math.PI * 2); ctx.fill();
    const press = loop > 4.2 && loop < 4.6 ? 3 : 0;
    ctx.fillStyle = blend(ctx, W / 2 - 13, 0, W / 2 + 13, 0, [[0, '#a8672c'], [0.28, '#ffe9b0'], [0.55, '#d99a45'], [1, '#8a4f20']]);
    ctx.fillRect(W / 2 - 9, by - 13, 18, 15);
    ctx.beginPath(); ctx.roundRect(W / 2 - 15, by - 42 + press, 30, 31, 4); ctx.fill();
    ctx.fillStyle = 'rgb(255 255 255 / .45)';
    ctx.fillRect(W / 2 - 9, by - 40 + press, 3, 27);
    ctx.fillStyle = 'rgb(255 246 236 / .62)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 13); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.roundRect(bx + 6, by + 7, bw - 12, bh - 15, 8); ctx.clip();
    ctx.fillStyle = 'rgb(255 236 216 / .5)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = blend(ctx, bx, by, bx + bw, by + bh, [[0, '#ffc173'], [0.45, '#f58a45'], [1, '#b8402f']]);
    ctx.beginPath(); ctx.moveTo(bx, by + bh);
    for (let x = 0; x <= bw; x += 4) ctx.lineTo(bx + x, by + 27 + Math.sin(x * 0.09 + t * 2.2) * 1.5);
    ctx.lineTo(bx + bw, by + bh); ctx.fill();
    ctx.fillStyle = 'rgb(255 235 200 / .6)';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(bx + 10 + noise(i) * (bw - 20), by + bh - 8 - ((t * (7 + noise(i + 3) * 9) + noise(i + 6) * 70) % 68), 0.7 + noise(i + 9) * 1.2, 0, Math.PI * 2); ctx.fill(); }
    const sweep = ((loop % 3.8) / 3.8) * 260 - 70; // light passing over the glass
    ctx.fillStyle = blend(ctx, bx + sweep - 22, by, bx + sweep + 22, by + 16, [[0, 'rgb(255 255 255 / 0)'], [0.5, 'rgb(255 255 255 / .75)'], [1, 'rgb(255 255 255 / 0)']]);
    ctx.fillRect(bx, by, bw, bh);
    ctx.restore();
    ctx.strokeStyle = 'rgb(255 255 255 / .85)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(bx + 0.6, by + 0.6, bw - 1.2, bh - 1.2, 12.5); ctx.stroke();
    ctx.fillStyle = 'rgb(255 255 255 / .7)';
    ctx.beginPath(); ctx.roundRect(bx + 9, by + 12, 4, bh - 32, 2); ctx.fill();
    ctx.fillStyle = 'rgb(255 247 236 / .94)';
    ctx.fillRect(W / 2 - 20, by + 44, 40, 33);
    ctx.strokeStyle = '#a8542f'; ctx.lineWidth = 0.8;
    ctx.beginPath(); // a drawn flower in place of a brand
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.moveTo(W / 2, by + 60.5); ctx.ellipse(W / 2 + Math.cos(a) * 5, by + 60.5 + Math.sin(a) * 5, 5, 2.4, a, Math.PI, Math.PI * 3); }
    ctx.stroke();

    const age = loop - 4.35; // the spray
    if (age > 0 && age < 3.2) {
      for (let i = 0; i < 130; i++) {
        const reach = (1 - Math.exp(-age * (1.6 + noise(i) * 2.4))) * (46 + noise(i + 200) * 74);
        const angle = -Math.PI + 0.2 + (noise(i + 400) - 0.5) * 0.85;
        const x = W / 2 - 15 + Math.cos(angle) * reach + Math.sin(t + i) * 2;
        const y = by - 30 + Math.sin(angle) * reach * 0.8 + age * age * (1.6 + noise(i + 60) * 3);
        const r = 0.7 + noise(i + 77) * 2.2 + age * 0.8;
        ctx.fillStyle = 'rgb(255 250 240 / ' + (0.5 * (1 - age / 3.2) * (0.4 + noise(i + 31) * 0.6)).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const [x, y, size, turn] of [[62, 303, 8, 0.6], [178, 316, 9, 2.1], [84, 318, 6, 1.7], [160, 299, 6, 4]]) petal(ctx, x, y, size, turn, 1.1, '#ffb9b4');
    for (let i = 0; i < 15; i++) {
      const close = noise(i + 12);
      const y = ((noise(i) * 480 + t * (20 + close * 30)) % 480) - 40;
      const x = noise(i + 25) * 270 - 18 + Math.sin(t * (0.6 + close * 0.5) + i * 2) * 20;
      petal(ctx, x, y, 4 + close * 6, t * (0.5 + close * 0.6) + i, t * (1.2 + close) + i, ['#ffd0c9', '#ff9d9a', '#fff0e6'][i % 3]);
    }
    ctx.fillStyle = blend(ctx, 0, 250, 0, H + 20, [[0, 'rgb(110 25 45 / 0)'], [1, 'rgb(110 25 45 / .5)']]);
    ctx.fillRect(-20, 250, W + 40, 220);
    ctx.restore();
  }

  root.CaptionScene = { draw };
  root.CaptionNight = { draw: drawNight };
  root.CaptionPerfume = { draw: drawPerfume };
})(window);
