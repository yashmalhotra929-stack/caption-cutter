// A second moving picture for the phone: hot-air balloons over green hills in the morning. Also drawn with code.
(function (root) {
  'use strict';

  const W = 234;
  const H = 416;

  function hill(ctx, base, height, loop, shift, seed, colors) {
    const fill = ctx.createLinearGradient(0, base - height, 0, base + 90);
    fill.addColorStop(0, colors[0]);
    fill.addColorStop(1, colors[1]);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 3; x += 3) {
      const a = ((x + shift) / loop) * Math.PI * 2;
      ctx.lineTo(x, base - height * (0.5 + 0.34 * Math.sin(a + seed) + 0.16 * Math.sin(a * 3 + seed * 2)));
    }
    ctx.lineTo(W, H);
    ctx.fill();
  }

  function balloon(ctx, x, y, size, colors, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(size, size);
    const shape = new Path2D();
    shape.moveTo(-7, 40);
    shape.bezierCurveTo(-14, 26, -31, 14, -31, -8);
    shape.bezierCurveTo(-31, -27, -17, -38, 0, -38);
    shape.bezierCurveTo(17, -38, 31, -27, 31, -8);
    shape.bezierCurveTo(31, 14, 14, 26, 7, 40);
    shape.closePath();
    ctx.save();
    ctx.clip(shape);
    ctx.fillStyle = colors[0];
    ctx.fillRect(-32, -40, 64, 82);
    ctx.fillStyle = colors[1];
    for (const [wide, inner] of [[23, 13], [5, -5]]) { // panels that follow the round shape
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.bezierCurveTo(-wide * 1.05, -30, -wide * 1.15, 10, -wide * 0.24, 41);
      ctx.lineTo(-inner * 0.24, 41);
      ctx.bezierCurveTo(-inner * 1.15, 10, -inner * 1.05, -30, 0, -38);
      if (inner > 0) {
        ctx.moveTo(0, -38);
        ctx.bezierCurveTo(wide * 1.05, -30, wide * 1.15, 10, wide * 0.24, 41);
        ctx.lineTo(inner * 0.24, 41);
        ctx.bezierCurveTo(inner * 1.15, 10, inner * 1.05, -30, 0, -38);
      }
      ctx.fill();
    }
    const light = ctx.createLinearGradient(-31, 0, 31, 0);
    light.addColorStop(0, 'rgb(255 255 255 / .3)');
    light.addColorStop(0.45, 'rgb(255 255 255 / 0)');
    light.addColorStop(1, 'rgb(20 40 90 / .32)');
    ctx.fillStyle = light;
    ctx.fillRect(-32, -40, 64, 82);
    ctx.restore();
    ctx.strokeStyle = '#4a3428';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-6, 40); ctx.lineTo(-4.5, 50); ctx.moveTo(6, 40); ctx.lineTo(4.5, 50);
    ctx.stroke();
    ctx.fillStyle = '#7a4a2a';
    ctx.beginPath(); ctx.roundRect(-5.5, 49.5, 11, 8, 2); ctx.fill();
    ctx.fillStyle = '#a56a3e';
    ctx.fillRect(-5.5, 49.5, 11, 2);
    ctx.restore();
  }

  function cloud(ctx, x, y, size) {
    ctx.beginPath();
    for (const [dx, dy, r] of [[0, 0, 11], [13, -7, 14], [29, -3, 12], [42, 2, 8]]) {
      ctx.moveTo(x + (dx + r) * size, y + dy * size);
      ctx.arc(x + dx * size, y + dy * size, r * size, 0, Math.PI * 2);
    }
    ctx.roundRect(x - 11 * size, y, 61 * size, 11 * size, 5.5 * size);
    ctx.fill();
  }

  function draw(ctx, width, height, t) {
    ctx.save();
    const scale = Math.max(width / W, height / H);
    ctx.translate((width - W * scale) / 2, (height - H * scale) / 2);
    ctx.scale(scale, scale);

    const sky = ctx.createLinearGradient(0, 0, 0, 310);
    [[0, '#2f8fe0'], [0.55, '#8fd0f2'], [1, '#fdf1cf']].forEach(([at, color]) => sky.addColorStop(at, color));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(40, 250, 4, 40, 250, 150);
    glow.addColorStop(0, 'rgb(255 244 200 / .95)');
    glow.addColorStop(1, 'rgb(255 244 200 / 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 80, W, 240);

    for (const [x, y, size, speed, alpha] of [[20, 52, 0.8, 3, 0.75], [170, 96, 1.1, 5, 0.9], [90, 168, 0.65, 2.4, 0.65], [230, 204, 0.8, 3.6, 0.7]]) {
      const wide = 80 * size;
      const travel = W + wide * 2;
      ctx.fillStyle = 'rgb(255 255 255 / ' + alpha + ')';
      cloud(ctx, ((x - t * speed) % travel + travel) % travel - wide + 12, y, size);
    }

    balloon(ctx, 196 + Math.sin(t * 0.21) * 8, 214 + Math.sin(t * 0.5) * 4, 0.27, ['#f4a300', '#fff3d6'], 0);
    balloon(ctx, 34 + Math.sin(t * 0.25 + 2) * 8, 196 + Math.sin(t * 0.45 + 1) * 5, 0.38, ['#7a3fc4', '#ffc9ec'], 0.02);
    hill(ctx, 306, 46, 460, t * 4, 0.6, ['#9ccfae', '#6fb08c']);
    balloon(ctx, 178 + Math.sin(t * 0.3 + 1) * 9, 128 + Math.sin(t * 0.55 + 2) * 7, 0.72, ['#0f9d8a', '#ffe9a8'], Math.sin(t * 0.5) * 0.03);
    balloon(ctx, 84 + Math.sin(t * 0.33) * 12, 118 + Math.sin(t * 0.6) * 9, 1.15, ['#f2452f', '#ffd23f'], Math.sin(t * 0.45 + 1) * 0.035);
    hill(ctx, 336, 48, 520, t * 9, 2.4, ['#5cb06a', '#2f8a55']);
    hill(ctx, 372, 50, 400, t * 17, 4.4, ['#2f8f4e', '#17603a']);
    ctx.restore();
  }

  root.CaptionScene2 = { draw };
})(window);
