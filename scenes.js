// 3~8번의 그림. 숏폼의 visitors·rain·gadex·return·ending 장면을 캔버스로 옮긴 것이다. 그리는 도구는 sky.js에 있다.
// 정지 화면에서도 같은 함수로 한 번 그린다(still).
(() => {
  const { run, fit, pilot, drift, rand, wob, clamp, smooth, mix, SLOTS } = SKY;
  const TAU = Math.PI * 2;

  const still = (canvas, draw, t = 1) => {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (W && H) draw(fit(canvas, W, H, Math.min(devicePixelRatio || 1, 2)), W, H, t, 0);
  };

  /* ---------- 관람객: 네 겹. 줄마다 몸은 길 하나, 팔은 선 하나로 그린다 ---------- */

  // 값은 숏폼 1080폭 좌표다. y는 첫 줄 머리 위에서 잰 거리, k는 사람 크기.
  const ROWS = {
    day: { tall: 610, swing: [-14, 18], rows: [[20, 1.15, '#b3c3e2', 11, 0.6], [130, 1.6, '#7f9ad6', 23, 0.6], [270, 2.2, '#214ccb', 37, 0.6], [435, 3, '#11295e', 51, 0.6]] },
    dusk: { tall: 460, swing: [-16, 22], rows: [[20, 1.2, '#3c5a8e', 47, 0.4], [40, 1.5, '#2a4573', 61, 0.7], [160, 2.1, '#172f5a', 73, 0.7], [300, 2.9, '#0b1930', 87, 0.6]] },
  };
  const crowd = kind => {
    const { tall, swing, rows } = ROWS[kind];
    let width = 0, made;
    const build = w => rows.map(([y, k, color, seed, wave]) => {
      const r = rand(seed), body = new Path2D(), arms = [];
      for (let x = -40; x < w + 30; x += 52 * k) {
        const s = k * (0.92 + r() * 0.16), X = x + r() * 10, Y = y + r() * 22 * k;
        const p = new Path2D('M41 22A11 11 0 1 1 19 22A11 11 0 1 1 41 22ZM10 120V52Q10 36 26 36H34Q50 36 50 52V120Z');
        body.addPath(p, new DOMMatrix([s, 0, 0, s, X, Y]));
        if (r() < wave) arms.push([X, Y, s, arms.length % 7]);
      }
      body.rect(-40, y + 115 * k, w + 80, tall);
      return { k, color, body, arms };
    });
    return (ctx, W, H, t) => {
      const z = H / tall;
      if (width !== W / z) made = build(width = W / z);
      ctx.save();
      ctx.scale(z, z);
      ctx.lineCap = ctx.lineJoin = 'round';
      made.forEach(({ k, color, body, arms }) => {
        ctx.fillStyle = ctx.strokeStyle = color;
        ctx.fill(body);
        ctx.lineWidth = 8 * k;
        ctx.beginPath();
        arms.forEach(([X, Y, s, n]) => {
          const a = mix(swing[0], swing[1], 0.5 - 0.5 * Math.cos(Math.PI * (t - n * 0.06) / 0.58)) * Math.PI / 180, c = Math.cos(a) * s, d = Math.sin(a) * s;
          [[0, 2], [-10, -24], [-6, -50]].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](X + 15 * s + x * c - y * d, Y + 44 * s + x * d + y * c));
        });
        ctx.stroke();
      });
      ctx.restore();
    };
  };

  /* ---------- 비: 굵기와 속도가 다른 세 겹 ---------- */

  // level(): 0~1. 글자가 있는 위쪽(clear: [위, 아래] 화면 비율)에서는 빗줄기를 옅게 한다.
  const rain = (level, clear) => {
    const r = rand(5), layers = [[80, 22, 1, 0.24, 0.62], [52, 36, 1.2, 0.32, 0.86], [22, 62, 1.6, 0.36, 1.12]]
      .map(([n, len, w, o, v]) => ({ w, o, v, drops: Array.from({ length: n }, () => [r(), r(), len * (0.7 + r() * 0.6)]) }));
    return (ctx, W, H, t) => {
      const [top, bottom] = clear(), many = Math.min(2.4, Math.max(1, W / 500));
      ctx.lineCap = 'round';
      layers.forEach(({ w, o, v, drops }) => {
        const soft = new Path2D(), full = new Path2D(), n = drops.length * level();
        for (let m = 0; m < many; m++) for (let i = 0; i < n; i++) {
          const [a, b, l] = drops[i], y = ((b + m * 0.37 + t * v) % 1) * (H + 80) - 60, x = ((a + m * 0.41) % 1) * (W + 20);
          const p = y > top && y < bottom ? soft : full;
          p.moveTo(x, y);
          p.lineTo(x - l * 0.12, y + l);
        }
        ctx.lineWidth = w;
        ctx.strokeStyle = `rgba(205,222,238,${o})`;
        ctx.stroke(full);
        ctx.strokeStyle = `rgba(205,222,238,${o * 0.35})`;
        ctx.stroke(soft);
      });
    };
  };

  // sky: SKY.load()의 결과(입체 기체 그림)
  const withJets = sky => {
    const { sprites, stream } = sky;

    /* ---------- 젖은 주기장: 멈춰 선 8대와 물결 ---------- */

    const wet = () => {
      const r = rand(91), rings = Array.from({ length: 30 }, () => [r(), r(), r() * 1.35, 30 + r() * 26]);
      let sheet = null, key = '';
      const parked = (px, dpr) => {
        if (key === `${px} ${dpr}`) return sheet;
        key = `${px} ${dpr}`;
        sheet = document.createElement('canvas');
        const one = document.createElement('canvas'), side = px * 1.3, ctx = fit(one, side, side, dpr), out = fit(sheet, side, side, dpr);
        sprites.plane(ctx, 't50b', px, side / 2, side / 2, [0, -1], 0, 0.28);
        const tint = color => { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = color; ctx.fillRect(0, 0, side, side); };
        // 비 오는 날의 빛: 밤색을 섞어 도색을 가라앉힌다. 그림자는 같은 그림을 짙은 색으로 채워 아래에 깐다.
        tint('rgba(27,51,88,.42)');
        const jet = document.createElement('canvas');
        fit(jet, side, side, dpr).drawImage(one, 0, 0, side, side);
        tint('#07101f');
        out.drawImage(one, px * 0.06, px * 0.078, side, side);
        out.drawImage(jet, 0, 0, side, side);
        return sheet;
      };
      return (ctx, W, H, t) => {
        const cols = W < 700 ? 4 : 8, cell = Math.min(W / cols, 260), x0 = (W - cell * cols) / 2, px = cell * 0.86, k = cell / 270;
        const row = cell * clamp(H / (8 / cols) / cell, 1.15, 1.5), y0 = cols > 4 && H < row ? Math.min(0, (H - row) / 2) : 0;
        ctx.fillStyle = '#3b5072';
        for (let i = -20; i <= 40; i++) ctx.fillRect(x0 + i * cell - 0.5, 0, 1, H);
        ctx.fillStyle = '#536682';
        for (let y = y0 + row; y < H; y += row) ctx.fillRect(0, y, W, 1);
        ctx.strokeStyle = '#cddeee';
        ctx.lineWidth = 1;
        rings.forEach(([a, b, d, max]) => {
          const q = ((t + d) % 1.35) / 1.1;
          if (q >= 1) return;
          const e = 1 - (1 - q) ** 2;
          ctx.globalAlpha = 0.55 * (1 - e);
          ctx.beginPath();
          ctx.arc(a * W, 8 + b * H, mix(3, max, e) * Math.max(k, 0.36), 0, TAU);
          ctx.stroke();
        });
        ctx.globalAlpha = 1;
        sprites.frame();
        const one = parked(Math.round(px), ctx.dpr), side = Math.round(px) * 1.3;
        for (let i = 0; i < 8; i++) ctx.drawImage(one, x0 + (i % cols + 0.5) * cell - side / 2, y0 + (Math.floor(i / cols) + 0.5) * row - side / 2, side, side);
      };
    };

    /* ---------- GADEX: 선으로 그려지고 모형으로 채워지는 KF-21과 FA-50 ---------- */

    const TILT = 0.34, LIFT = Math.sqrt(1 - TILT * TILT);
    // at(): 0~1 스크롤
    const expo = at => {
      const jets = [['kf21', 'kf21', -0.5, 0, 561, [-11.8, 11.8]], ['fa50', 't50', 0.5, 24, 490, [0]]].map(([name, id, x, y, size, pipes], i) => {
        const d = sky.outline(id), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', d);
        return { name, x, y, size, pipes, i, path: new Path2D(d), len: p.getTotalLength() };
      });
      return (ctx, W, H, t) => {
        const u = Math.min(W / 1010, H / 720), p = at();
        sprites.frame();
        jets.forEach(({ name, x, y, size, pipes, i, path, len }) => {
          const line = smooth((p - i * 0.08) / 0.42), fill = smooth((p - 0.34 - i * 0.16) / 0.3), puff = smooth((p - 0.56 - i * 0.16) / 0.26);
          const w = wob(t, i + 2, 0.8), px = size * u, X = W / 2 + x * 490 * u + w[0] * 16 * u * puff, Y = H * 0.02 + (300 + y) * u + w[1] * 18 * u * puff, bank = w[0] * 13 * puff;
          const keep = ctx.globalAlpha;
          if (line && fill < 1) {
            const k = px / 204, B = bank * Math.PI / 180;
            ctx.save();
            ctx.transform(Math.cos(B) * k, TILT * Math.sin(B) * k, 0, LIFT * k, X, Y);
            ctx.translate(0, -100);
            ctx.globalAlpha = 0.12 * line * (1 - fill);
            ctx.fillStyle = ctx.strokeStyle = '#b9d2ff';
            ctx.fill(path);
            ctx.globalAlpha = 1 - fill;
            ctx.lineWidth = 1.4 / k;
            ctx.setLineDash([line * len / 2, (1 - line) * len, line * len / 2]);
            ctx.stroke(path);
            ctx.restore();
          }
          if (puff) pipes.forEach(o => {
            const y0 = Y + px * 0.46, pts = Array.from({ length: 9 }, (_, j) => [X + o * px / 204 + w[0] * j * u, mix(y0, H, j / 8)]);
            ctx.globalAlpha = puff;
            stream(ctx, pts, 190 * u, t + i);
          });
          ctx.globalAlpha = fill;
          if (fill) sprites.plane(ctx, name, px, X, Y, [0, -1], bank, TILT);
          ctx.globalAlpha = keep;
        });
      };
    };

    /* ---------- 귀환: 한 대씩 관람객 너머에서 떠올라 날개를 흔들며 멀어진다 ---------- */

    const START = [0, 0.62, 1.4, 2, 2.8, 3.4, 3.95, 4.7], LAST = 3.4;
    // v: 장면 시간(스크롤이 정한다). top: 글 아래 끝(px). base: 관람객 윗줄(px)
    const leave = (ctx, W, H, v, t, stick, top, base) => {
      const wide = W > H * 1.1, u = Math.min(W / 930, H / 1250), px = 338 * u, end = Math.min(top + 46 * u, base * 0.62), [x0, x1, x2, x3] = wide ? [0.5, 0.55, 0.68, 0.91] : [0.14, 0.23, 0.48, 0.87];
      const draws = START.map((at, i) => {
        const r = wob(i, i), flap = 0.16 + 0.02 * (i * 5 % 4), o = clamp((1 - (v - at) / LAST) / 0.07);
        if (v < at - 0.6 || !o) return null;
        const A = [[x0 * W + r[0] * 78 * u, base + px * 0.75], [x1 * W + r[0] * 78 * u, mix(end, base, 0.86)], [x2 * W + r[1] * 78 * u, mix(end, base, 0.36) + r[0] * 34 * u], [x3 * W + r[1] * 40 * u, end + (r[0] + 1) * 34 * u]];
        const along = q => (q < 0 ? q * 1.5 : 1 - (1 - Math.min(1, q)) ** 1.5);
        const P = (time, live) => {
          const q = along((time - at) / LAST), b = [(1 - q) ** 3, 3 * q * (1 - q) ** 2, 3 * q * q * (1 - q), q ** 3], s = 1 / (1 + 4.8 * Math.max(0, q) ** 2), w = wob(live, i);
          const xy = k => (q < 0 ? A[0][k] + 3 * q * (A[1][k] - A[0][k]) : A.reduce((m, a, j) => m + a[k] * b[j], 0));
          return [xy(0) + w[0] * 11 * u * s, xy(1) + w[1] * 16 * u * s, s];
        };
        const p = P(v, t), a = P(v - 0.04, t), b = P(v + 0.04, t), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, pull = stick(t - i * 0.06);
        const yaw = -0.07 * pull, f0 = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], f = [f0[0] * Math.cos(yaw) - f0[1] * Math.sin(yaw), f0[0] * Math.sin(yaw) + f0[1] * Math.cos(yaw)];
        const k = clamp(((v - at) / LAST - flap) / 0.5), rock = 46 * Math.sin(k * Math.PI * 4) * Math.sin(Math.PI * k) ** 0.7;
        const pts = Array.from({ length: 13 }, (_, j) => { const q = P(v - 0.6 * j / 12, t - 0.5 * j / 12), back = px * q[2] * 0.4; return [q[0] - f[0] * back, q[1] - f[1] * back]; });
        return { p, f, pts, o, bank: rock - 14 * pull + 7 * wob(t, i + 3)[0] };
      }).filter(Boolean);
      draws.forEach(({ p, pts, o }) => { ctx.globalAlpha = o; stream(ctx, pts, Math.max(px * p[2] * 1.15, 26 * u), t); });
      draws.forEach(({ p, f, o, bank }) => {
        // 멀어질수록 작아진다. 크기 세 가지만 구워 두고 줄여 쓴다.
        const size = p[2] > 0.5 ? 1 : p[2] > 0.25 ? 0.5 : 0.25;
        ctx.globalAlpha = o;
        sprites.plane(ctx, 't50b', px * size, p[0], p[1], f, bank, 0.55, p[2] / size);
      });
      ctx.globalAlpha = 1;
    };

    /* ---------- 엔딩: 한 대씩 아래에서 올라와 편대를 이룬다 ---------- */

    // p: 0~1 스크롤. top: 글 아래 끝(px)
    const gather = (ctx, W, H, p, t, stick, top) => {
      const wide = W > H * 1.1, c = Math.min(W / 255, H / (wide ? 400 : 500)), px = 52 * c;
      const fx = W * (wide ? 0.74 : 0.5), fy = wide ? H * 0.5 : Math.max(H * 0.69, top + 136 * c);
      const draws = SLOTS.map(([sx, sy], i) => {
        const join = (1 - clamp((p - i * 0.085) / 0.4)) ** 3, pull = stick(t - i * 0.05);
        const at = (back, time) => {
          const w = wob(time, i);
          return [fx + sx * c + w[0] * 4 * c + 2.4 * c * Math.sin(1.9 * time) - 5 * c * pull, fy + sy * c + w[1] * 5 * c + 2.6 * c * Math.sin(1.5 * time + 1) + join * (H - fy + 130 * c) + back];
        };
        const q = at(0, t), yaw = -0.05 * pull;
        return { q, f: [Math.sin(yaw), -Math.cos(yaw)], pts: Array.from({ length: 13 }, (_, j) => at(px * 0.44 + 300 * c * j / 12, t - 0.9 * j / 12)), bank: -24 * pull + 9 * wob(t, i + 3)[0] };
      }).filter(d => d.q[1] < H + px);
      draws.forEach(d => stream(ctx, d.pts, px * 1.5, t));
      draws.forEach(d => sprites.plane(ctx, 't50b', px, ...d.q, d.f, d.bank, 0.3));
    };

    // 7번과 8번이 함께 쓰는 하늘. read(): { back: 귀환 장면 시간, cobalt: 코발트 하늘이 덮은 정도, join: 엔딩 0~1, top, base, under }
    const home = (layer, read, on) => {
      const { feed, stick, reset } = pilot(), wisps = drift();
      // 위는 투명, 아래는 불투명한 띠. 큰 캔버스에 그라데이션을 바로 칠하면 첫 그리기에서 GPU가 150ms쯤 멈춰, 작은 캔버스에 한 번 그려 두고 늘려 쓴다.
      const fade = document.createElement('canvas'), f = fade.getContext('2d', { willReadFrequently: true });
      fade.width = 1;
      fade.height = 128;
      const g = f.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
      f.fillStyle = g;
      f.fillRect(0, 0, 1, 128);
      return run(layer.querySelector('canvas'), (ctx, W, H, t, dt) => {
        const now = read(W, H);
        feed(t, dt, now.back * 0.45 + now.join * 2.2);
        sprites.frame();
        if (now.back < START[7] + LAST) {
          leave(ctx, W, H, now.back, t, stick, now.top, now.base);
          // 관람객 사이 빈틈으로 기체가 비치지 않게, 머리선 둘레를 부드럽게 지운다. 직선으로 자른 경계는 생기지 않는다.
          const px = 338 * Math.min(W / 930, H / 1250);
          ctx.globalCompositeOperation = 'destination-out';
          ctx.drawImage(fade, 0, now.base - 0.2 * px, W, 0.22 * px);
          ctx.fillStyle = '#000';
          ctx.fillRect(0, now.base + 0.02 * px - 1, W, H); // 1px 겹쳐 이음매를 막는다
          ctx.globalCompositeOperation = 'source-over';
        }
        if (now.cobalt > 0) { ctx.globalCompositeOperation = 'destination-over'; ctx.globalAlpha = now.cobalt; wisps(ctx, W, H, t, now.join * 0.6); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
        if (now.join > 0) gather(ctx, W, H, now.join, t, stick, now.under);
      }, { box: layer, on, hide: reset });
    };

    const rest = () => 0;
    return {
      wet, expo, home,
      // 정지 그림: 여덟 대가 길 위에 늘어선 모습과 편대가 모인 모습
      leaving: (ctx, W, H) => { sprites.frame(); leave(ctx, W, H, 4.75, 1, rest, H * 0.02, H); },
      formed: (ctx, W, H) => { sprites.frame(); const c = Math.min(W / 255, H / 300); ctx.save(); ctx.translate(W / 2, H * 0.48); gatherStill(ctx, c); ctx.restore(); },
    };

    function gatherStill(ctx, c) {
      SLOTS.forEach(([x, y]) => stream(ctx, Array.from({ length: 13 }, (_, j) => [x * c, y * c + 23 * c + 260 * c * j / 12]), 78 * c, 1));
      SLOTS.forEach(([x, y]) => sprites.plane(ctx, 't50b', 52 * c, x * c, y * c, [0, -1], 0, 0.3));
    }
  };

  window.SCENERY = { still, crowd, rain, withJets };
})();
