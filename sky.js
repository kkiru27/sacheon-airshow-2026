// 오프닝과 축하비행의 하늘. 캔버스 한 장에 기체·연기·플레어·구름을 그린다. 3~8번 그림(scenes.js)도 여기의 도구를 쓴다.
// 스크롤 위치가 경로 위의 자리를 정하고, 스크롤 속도가 기울기를 정한다. 시간은 들썩임과 연기의 흐름에만 쓴다.
// 그래서 어느 위치에서 새로고침하거나 거꾸로 올려도 같은 자리에 같은 그림이 나온다.
(() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = v => { v = clamp(v); return v * v * v * (v * (v * 6 - 15) + 10); };
  const bump = v => Math.sin(Math.PI * clamp(v)) ** 2;
  const mix = (a, b, e) => a + (b - a) * e;
  // 시드가 있는 난수: 새로고침해도 같은 그림이 나온다.
  const rand = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const table = (() => { const r = rand(71); return Array.from({ length: 256 }, () => r() * 2 - 1); })();
  const noise = x => { const i = Math.floor(x), f = x - i; return mix(table[i & 255], table[(i + 1) & 255], f * f * (3 - 2 * f)); };

  // 기체마다 박자가 다른 들썩임(-1~1). 숏폼 flight.js와 같은 식이다.
  const wob = (t, i, f = 1) => [
    0.8 * Math.sin((2.7 + (i % 3) * 0.35) * f * t + i * 2.4) + 0.2 * Math.sin((4.9 + (i % 4) * 0.3) * f * t + i * 1.3),
    0.8 * Math.sin((2.2 + (i % 4) * 0.3) * f * t + i * 1.7 + 1) + 0.2 * Math.sin((4.3 + (i % 3) * 0.4) * f * t + i * 2.9),
  ];

  // 기수 방향 f, 기울기 bank(도, 오른쪽이 양수), 기수가 화면 안쪽으로 들린 정도 tilt에서 세 축을 만든다.
  const axes = (f, bank, tilt) => {
    const B = 54 * Math.tanh(bank / 54) * Math.PI / 180, c = Math.cos(B), n = Math.sin(B), lift = Math.sqrt(1 - tilt * tilt);
    return [
      [-f[1] * c - f[0] * tilt * n, f[0] * c - f[1] * tilt * n],
      [f[0] * lift, f[1] * lift],
      [f[0] * tilt * c - f[1] * n, f[1] * tilt * c + f[0] * n],
    ];
  };

  // 기체를 매 프레임 면으로 칠하면 무겁다. 자세(방향·기울기)를 잘게 나눠 작은 그림으로 구워 두고 다시 쓴다.
  // 한 프레임에 새로 굽는 수를 막아, 모자라면 가장 가까운 자세로 대신한다.
  const makeSprites = paint => {
    const HEAD = 10, BANK = 3, LIMIT = 12e6, cache = new Map();
    let left = 0, used = 0, pause = 0;
    // willReadFrequently: 굽는 그림을 CPU에 둔다. GPU에 두면 큰 기체를 처음 구울 때 화면이 100ms쯤 멈춘다(되읽기).
    const bake = (key, name, px, X) => {
      const c = document.createElement('canvas'), side = c.width = c.height = Math.ceil(px * 1.14) + 4;
      paint(c.getContext('2d', { willReadFrequently: true }), name, px, side / 2, side / 2, ...X);
      cache.set(key, c);
      used += side * side;
      for (const [k, old] of cache) {
        if (used < LIMIT || old === c) break;
        used -= old.width ** 2;
        old.width = 0;
        cache.delete(k);
      }
      left--;
      if (side > 300) { left = 0; pause = 2; } // 큰 기체는 하나 굽고 두 프레임을 쉰다
      return c;
    };
    const put = (ctx, c, x, y, turn, scale) => {
      const w = c.width * scale;
      ctx.translate(x, y);
      if (turn) ctx.rotate(turn);
      ctx.drawImage(c, -w / 2, -w / 2, w, w);
      if (turn) ctx.rotate(-turn);
      ctx.translate(-x, -y);
    };
    const reuse = key => {
      const c = cache.get(key);
      if (c) { cache.delete(key); cache.set(key, c); } // 최근에 쓴 것을 뒤로 보내 오래된 것부터 지운다
      return c;
    };
    const dots = (ctx, px) => Math.max(8, Math.round(px * ctx.dpr));
    return {
      frame: () => { left = pause-- > 0 ? 0 : 2; },
      // f: 기수 방향, bank: 기울기(도), tilt: 비스듬히 본 정도
      // scale: 구운 그림을 줄여 쓰는 비율. 크기가 계속 바뀌는 기체가 프레임마다 새로 굽지 않게 한다.
      plane(ctx, name, px, x, y, f, bank, tilt, scale = 1) {
        const deg = Math.atan2(f[0], -f[1]) * 180 / Math.PI, d = dots(ctx, px), H = Math.round(deg / HEAD), B = Math.round(54 * Math.tanh(bank / 54) / BANK);
        const id = (h, b) => `${name} ${d} ${tilt} ${(h + 36) % 36} ${b}`;
        let h = H, c = reuse(id(H, B));
        // 구울 차례가 아니면 이미 있는 것 가운데 가장 가까운 자세를 쓴다.
        if (!c && left <= 0) {
          let best = 99;
          for (let dh = -3; dh <= 3; dh++) for (let db = -12; db <= 12; db++) {
            const far = Math.abs(dh) + Math.abs(db);
            if (far < best && cache.has(id(H + dh, B + db))) { best = far; h = H + dh; c = cache.get(id(h, B + db)); }
          }
        }
        if (!c) { const a = H * HEAD * Math.PI / 180; c = bake(id(H, B), name, d, axes([Math.sin(a), -Math.cos(a)], B * BANK, tilt)); }
        put(ctx, c, x, y, (deg - h * HEAD) * Math.PI / 180, scale / ctx.dpr);
      },
      // 곧 나올 기체의 첫 자세를 한 프레임에 하나씩 미리 굽는다. 큰 기체 둘을 한꺼번에 처음 구우면 화면이 잠깐 멈춘다.
      warm(ctx, name, px, deg, tilt) {
        const d = dots(ctx, px), H = Math.round(deg / HEAD), key = `${name} ${d} ${tilt} ${(H + 36) % 36} 0`, a = H * HEAD * Math.PI / 180;
        if (left < 2 || cache.has(key)) return;
        bake(key, name, d, axes([Math.sin(a), -Math.cos(a)], 0, tilt));
        left = 0;
      },
      // 나선: 한 바퀴를 4도씩 나눈 자세. pose(각도)가 세 축을 준다.
      orbit(ctx, name, px, x, y, angle, scale, pose) {
        const d = dots(ctx, px), n = ((Math.round(angle * 45 / Math.PI) % 90) + 90) % 90, key = `${name} ${d} o${n}`;
        put(ctx, reuse(key) || bake(key, name, d, pose(n * Math.PI / 45)), x, y, 0, scale / ctx.dpr);
      },
    };
  };

  // 궤적 SVG의 길(M·L·C와 반원 A만 쓴다)을 촘촘한 점으로 편다. getPointAtLength는 휴대폰에서 수백 ms가 걸린다.
  const flatten = d => {
    const out = [];
    let p;
    for (const [, cmd, args] of d.matchAll(/([MLCA])([^MLCA]*)/g)) {
      const v = args.match(/-?[\d.]+/g).map(Number);
      const size = cmd === 'C' ? 6 : cmd === 'A' ? 7 : 2;
      for (let i = 0; i < v.length; i += size) {
        const a = v.slice(i, i + size), e = a.slice(-2), N = cmd === 'C' ? 48 : 60;
        if (cmd === 'C') for (let j = 1; j < N; j++) {
          const t = j / N, u = 1 - t;
          out.push([0, 1].map(k => u * u * u * p[k] + 3 * u * u * t * a[k] + 3 * u * t * t * a[k + 2] + t * t * t * a[k + 4]));
        }
        if (cmd === 'A') {
          const cx = (p[0] + e[0]) / 2, cy = (p[1] + e[1]) / 2, a0 = Math.atan2(p[1] - cy, p[0] - cx), way = a[4] ? Math.PI : -Math.PI;
          for (let j = 1; j < N; j++) out.push([cx + a[0] * Math.cos(a0 + way * j / N), cy + a[0] * Math.sin(a0 + way * j / N)]);
        }
        out.push(p = e);
      }
    }
    return out;
  };
  const lengthOf = pts => pts.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  const resample = (pts, gap) => {
    const out = [pts[0]];
    let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let s = gap - carry;
      for (; s <= l; s += gap) out.push([mix(a[0], b[0], s / l), mix(a[1], b[1], s / l)]);
      carry = l - s + gap;
    }
    return out;
  };

  const SLOTS = [[0, -90], [-40, -45], [40, -45], [-80, 0], [0, 0], [80, 0], [-40, 45], [40, 45]];

  // 부드러운 연기 한 덩이. 이것을 궤적을 따라 촘촘히 찍는다. 필터를 쓰지 않아 가볍다.
  const blob = (stops, color) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    stops.forEach(([o, a]) => g.addColorStop(o, `rgba(${color},${a})`));
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return c;
  };
  const PUFF = blob([[0, 0.5], [0.2, 0.4], [0.42, 0.14], [0.7, 0.035], [1, 0]], '255,255,255');
  const MIST = blob([[0, 0.5], [0.4, 0.28], [0.75, 0.06], [1, 0]], '185,210,255');

  // 장면: 통과는 [기체, 편대 안의 x, y, 크기, 무게]. 값은 숏폼 flyover.html에서 가져왔다.
  const SCENES = [
    { jets: [['f16', 0, 0, 440]] },
    { jets: [['kc330', 0, -20, 600, 1.7], ['f16', -265, 230, 180], ['f16', 265, 230, 180]] },
    { jets: [['f35a', 0, 0, 540]] },
    { trail: 'spiral', jet: 'f15k', size: 116, climb: 0.3, legs: [['M320 180C210 202 80 211', 'C-60 -138 -170 -138 -330 -112', 0]] },
    { jets: [['kf21', -180, -60, 380], ['fa50', 200, 110, 330]] },
    { jets: SLOTS.map(([x, y]) => ['t50b', x * 3.5, y * 3.5, 180]), rot: 56 },
    { trail: 'heart', jet: 't50b', size: 48, legs: [
      ['M34 260C34 120 24 -6', 'C40 198 90 250 190 330', 0],
      ['M-34 260C-34 120 -24 -6', 'C-40 198 -90 250 -190 330', 0.06],
    ] },
    { trail: 'taegeuk', jet: 't50b', size: 48, legs: [
      ['M-40 330C0 220 69 130', 'C-147 -14 -230 60 -330 90', 0, 'M108.2 72.1A130 130 0 0 0 -108.2 -72.1'],
      ['M300 -130C100 -150 -64 -139', 'C147 14 200 -20 300 -40', 0.12],
      ['M300 -130C100 -150 -64 -139', 'C90 99 110 200 230 330', 0],
    ] },
  ];
  const STEP = 1.05; // 타임라인에서 한 장면이 차지하는 길이

  const fit = (canvas, W, H, dpr) => {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.dpr = dpr;
    return ctx;
  };

  // 캔버스 한 장을 화면에 보일 때만 매 프레임 그린다. draw(ctx, W, H, t, dt, ms): t는 이 캔버스가 보인 시간(초).
  // on()이 거짓이면 쉬고, 계속 느리면 해상도를 한 단계씩 낮춘다. 돌려준 함수를 부르면 멈춘다.
  const run = (canvas, draw, { box = canvas, on = () => true, hide = () => {} } = {}) => {
    let W = 0, H = 0, ctx, seen = false, dirty = true, t = 0, cap = 2, slow = 0;
    const size = new ResizeObserver(() => { dirty = true; });
    size.observe(box);
    const look = new IntersectionObserver(([e]) => { seen = e.isIntersecting; hide(); });
    look.observe(box);
    const tick = (_, ms) => {
      if (!seen || !on()) return;
      if (dirty) {
        dirty = false;
        W = box.clientWidth;
        H = box.clientHeight;
        if (W && H) ctx = fit(canvas, W, H, Math.min(devicePixelRatio || 1, cap));
      }
      if (!W || !H) return;
      const dt = Math.min(0.05, ms / 1000);
      t += dt;
      slow = Math.max(0, slow + (ms > 28 && ms < 200 ? 1 : -0.5));
      if (slow > 40 && cap > 1.25) { cap = cap > 1.5 ? 1.5 : 1.25; slow = 0; dirty = true; }
      ctx.clearRect(0, 0, W, H);
      draw(ctx, W, H, t, dt);
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      size.disconnect();
      look.disconnect();
      canvas.width = canvas.height = 0;
    };
  };

  // 조종간: 스크롤 속도를 부드럽게 따라가는 값(-1~1). 뒤 기체는 지난 값을 조금 늦게 따라 한다.
  const pilot = () => {
    const past = [];
    let prev = null, speed = 0;
    return {
      reset: () => { prev = null; },
      feed(t, dt, where) {
        const v = prev === null ? 0 : (where - prev) / Math.max(dt, 0.008);
        prev = where;
        speed += (v - speed) * (1 - Math.exp(-dt / 0.16));
        past.push([t, Math.tanh(speed * 1.3)]);
        if (past.length > 80) past.shift();
        return past[past.length - 1][1];
      },
      stick(at) {
        for (let i = past.length - 1; i > 0; i--) if (past[i - 1][0] <= at) return mix(past[i - 1][1], past[i][1], clamp((at - past[i - 1][0]) / (past[i][0] - past[i - 1][0] || 1)));
        return past.length ? past[0][1] : 0;
      },
    };
  };

  // 비행 반대 방향으로 흐르는 옅은 구름
  const drift = () => {
    const r = rand(53), wisps = Array.from({ length: 8 }, () => [r(), r(), 0.55 + r() * 0.75, r()]);
    return (ctx, W, H, t, where) => {
      const span = W + 700, keep = ctx.globalAlpha;
      wisps.forEach(([a, b, far, c]) => {
        const x = (((a * span - (26 * t + 620 * where) * far) % span) + span) % span - 350, y = H * (0.42 + b * 0.62) - (x - W / 2) * 0.28;
        const w = (170 + c * 230) * far, h = (15 + c * 20) * far;
        ctx.save();
        ctx.globalAlpha = keep * (0.34 + 0.3 * c) * clamp((y / H - 0.36) / 0.14);
        ctx.translate(x, y);
        ctx.rotate(-0.36);
        ctx.drawImage(MIST, -w, -h, w * 2, h * 2);
        ctx.drawImage(MIST, -w * 0.3, -h * 1.9, w * 1.3, h * 1.7);
        ctx.restore();
      });
    };
  };

  const text = async url => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url);
    return r.text();
  };

  const load = async () => {
    const grain = new Image();
    grain.src = 'img/metal-grain.webp';
    const [aircraft, ...svgs] = await Promise.all([
      ...['aircraft', 'trail-spiral', 'trail-heart', 'trail-taegeuk'].map(n => text(`shared/${n}.svg`)), grain.decode(),
    ]);
    const sprites = makeSprites(makeJets(aircraft, grain));
    const shapes = {};
    ['spiral', 'heart', 'taegeuk'].forEach((n, i) => {
      const doc = new DOMParser().parseFromString(svgs[i], 'image/svg+xml');
      shapes[n] = [];
      doc.querySelectorAll('[data-trail]').forEach(p => { shapes[n][+p.dataset.trail] = p.getAttribute('d'); });
    });

    /* ---------- 통과: 곧은 길을 날아가는 기체와 길게 끌리는 연기 ---------- */

    // pts: 꼬리부터 뒤로 이어지는 점. 굵기가 다른 세 겹을 겹쳐 뒤로 갈수록 넓고 옅게 한다.
    const stream = (ctx, pts, size, t) => {
      const N = pts.length - 1, a = pts[0], b = pts[N];
      const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      [[0, 0.9], [0.35, 0.5], [1, 0]].forEach(([o, v]) => g.addColorStop(o, `rgba(255,255,255,${v})`));
      ctx.fillStyle = g;
      const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
      const keep = ctx.globalAlpha;
      [[0.145, 0.2], [0.08, 0.3], [0.0325, 0.7]].forEach(([w, o]) => {
        const h = j => w * size * (0.12 + 0.88 * Math.sqrt(j / N)) / 2;
        ctx.beginPath();
        for (let j = 0; j <= N; j++) ctx.lineTo(pts[j][0] + nx * h(j), pts[j][1] + ny * h(j));
        for (let j = N; j >= 0; j--) ctx.lineTo(pts[j][0] - nx * h(j), pts[j][1] - ny * h(j));
        ctx.globalAlpha = keep * o;
        ctx.fill();
      });
      // 뒤로 흘러가는 연기 덩이: 멈춰 있어도 앞으로 날고 있는 것처럼 보인다.
      for (let i = 0; i < 9; i++) {
        const u = (i / 9 + t * 0.55) % 1, k = u * N, j = Math.min(N - 1, Math.floor(k)), p = pts[j], q = pts[j + 1];
        const r = size * (0.05 + 0.1 * u) * (1 + 0.3 * table[i]), L = r * 3.4;
        ctx.save();
        ctx.globalAlpha = keep * 0.5 * Math.sin(Math.PI * u) ** 0.7 * (1 - u * 0.6);
        ctx.translate(mix(p[0], q[0], k - j), mix(p[1], q[1], k - j));
        ctx.rotate(Math.atan2(dy, dx));
        ctx.drawImage(PUFF, -L, -r, L * 2, r * 2);
        ctx.restore();
      }
      ctx.globalAlpha = keep;
    };

    const pass = (ctx, V, { jets, rot = 68 }, q, t, stick) => {
      const s = q * 2 - 1, big = jets[0][4] > 1, A = (rot - 90) * Math.PI / 180, S = V.S;
      const reach = Math.max(1840 * S, Math.max(V.cx, V.W - V.cx) / Math.cos(A) + 420 * S);
      const draws = jets.map(([name, ox, oy, size, heavy = 1], i) => {
        const u = s - (big ? 0 : i * (jets.length > 3 ? 0.012 : 0.05));
        const near = clamp(1 - u * u) ** 2;
        // 화면 가운데에서는 천천히 지나가고 양 끝에서 빠르다. 속도 곡선이 하나라 꺾이는 지점이 없다.
        const slow = 180 * S, k = slow * u + (reach - slow) * (big ? u ** 3 : 0.35 * u ** 3 + 0.65 * u ** 5);
        // 조종간: 스크롤을 내리면 왼쪽 위로, 올리면 오른쪽 아래로 부드럽게 당긴다.
        const lead = t - i * 0.13, pull = stick(lead) / heavy;
        const at = (dist, time) => {
          const w = wob(time, i + size % 7, 1 / heavy), amp = (jets.length > 3 ? 12 : 24) * S * near / heavy;
          const x = ox * S + w[0] * amp - 26 * S * near * pull, y = oy * S + w[1] * amp;
          const turn = 0.1 * dist * dist / reach; // 위로 휘는 완만한 호
          const c = Math.cos(A), n = Math.sin(A);
          // 편대의 앞뒤(y)는 진행 방향, 좌우(x)는 그 오른쪽이다.
          return [V.cx + c * (dist - y) - n * (x - turn), V.cy + n * (dist - y) + c * (x - turn)];
        };
        const a = at(k - 4, t), b = at(k + 4, t), d = Math.hypot(b[0] - a[0], b[1] - a[1]), w = wob(t, i + 5, 1 / heavy);
        const yaw = -0.09 * pull * near, f0 = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
        const f = [f0[0] * Math.cos(yaw) - f0[1] * Math.sin(yaw), f0[0] * Math.sin(yaw) + f0[1] * Math.cos(yaw)];
        const p = at(k, t), px = size * S, len = 1500 * S, pts = [];
        for (let j = 0; j <= 14; j++) {
          const back = len * j / 14, c = at(k - back, t - 0.7 * j / 14);
          pts.push([c[0] - f0[0] * px * 0.44, c[1] - f0[1] * px * 0.44]);
        }
        pts[0] = [p[0] - f[0] * px * 0.44, p[1] - f[1] * px * 0.44];
        return { name, px, p, f, pts, bank: (-30 * pull + w[0] * 7 * near) / heavy };
      });
      draws.forEach(d => stream(ctx, d.pts, Math.min(d.px, 400 * S), t));
      draws.forEach(d => sprites.plane(ctx, d.name, d.px, ...d.p, d.f, d.bank, 0.3));
    };

    /* ---------- 궤적: 진입로 + 모양 + 이탈로를 한 길로 잇는다 ---------- */

    const GAP = 2.6; // 연기 덩이 간격(궤적 좌표)
    const Q0 = 0.195, DRAW = 0.485; // 장면 안에서 모양을 그리기 시작하는 때와 걸리는 길이
    const roads = (V, { trail, legs, climb = 0 }) => {
      const far = Math.max(V.cx, V.W - V.cx, V.H - V.cy) / V.k;
      return legs.map(([enter, exit, delay, d = null], id) => {
        d ||= shapes[trail][id];
        const [, x0, y0, rest] = d.match(/^M(-?[\d.]+) (-?[\d.]+)(.*)$/);
        const line = flatten(`${enter} ${x0} ${y0}${rest}${exit}`), pts = resample(line, GAP);
        const leadLen = lengthOf(flatten(`${enter} ${x0} ${y0}`)), shapeLen = lengthOf(flatten(d));
        // 넓은 화면에서도 화면 밖에서 들어와 밖으로 나가도록 양 끝을 곧게 늘인다.
        const more = Math.ceil(Math.max(0, far - 250) / GAP + 30), n = pts.length - 1;
        const [a, b, y, z] = [pts[0], pts[2], pts[n - 2], pts[n]];
        const ext = (p, from, to, i) => { const l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1; return [p[0] + (to[0] - from[0]) / l * i * GAP, p[1] + (to[1] - from[1]) / l * i * GAP]; };
        for (let i = 1; i <= more; i++) pts.push(ext(z, y, z, i));
        pts.unshift(...Array.from({ length: more }, (_, i) => ext(a, b, a, more - i)));
        const lead = leadLen + more * GAP, all = (pts.length - 1) * GAP;
        const at = s => { const x = clamp(s / GAP, 0, pts.length - 1.001), i = Math.floor(x); return [mix(pts[i][0], pts[i + 1][0], x - i), mix(pts[i][1], pts[i + 1][1], x - i)]; };
        // 나선은 원본 점이 같은 회전 각도로 찍혀 있다. 점 순서대로 날면 도는 속도가 일정하다.
        const sum = [0];
        if (climb) `${x0} ${y0}${rest}`.split('L').map(c => c.trim().split(' ').map(Number)).forEach((c, i, q) => { if (i) sum.push(sum[i - 1] + Math.hypot(c[0] - q[i - 1][0], c[1] - q[i - 1][1])); });
        const m = sum.length - 1, v0 = m ? sum[1] * m / DRAW : shapeLen / DRAW, v1 = m ? (sum[m] - sum[m - 1]) * m / DRAW : v0;
        const t0 = Q0 + delay, t1 = t0 + DRAW, out = 0.96;
        const c0 = Math.max(0, lead - v0 * (t0 - 0.01)) / (t0 - 0.01) ** 2, c1 = Math.max(0, all + 60 - lead - shapeLen - v1 * (out - t1)) / (out - t1) ** 2;
        const pos = q => {
          if (q < t0) return lead - v0 * (t0 - q) - c0 * (t0 - q) ** 2;
          if (q > t1) return lead + shapeLen + v1 * (q - t1) + c1 * (q - t1) ** 2;
          if (!m) return lead + v0 * (q - t0);
          const x = (q - t0) / DRAW * m, i = Math.min(m - 1, Math.floor(x));
          return lead + sum[i] + (sum[i + 1] - sum[i]) * (x - i);
        };
        return { pts, at, pos, lead, shapeLen, all, t0, turns: m / 40 };
      });
    };

    const F15_NOSE = [0.39, 0.725]; // 기수가 위를 향하는 순간
    const orbitPose = a => {
      const c = Math.cos(a), n = Math.sin(a);
      return [[0.98 * n, 0.16 - 0.61 * c], [-0.98 * c, -0.61 * n - 0.15], [0.19 * c + 0.2 * n, 0.12 * n - 0.12 * c - 0.79]];
    };
    const legState = (V, scene, r, i, q, t, stick) => {
      const s = r.pos(q), size = scene.size * V.k, { climb = 0 } = scene;
      const w = wob(t, i + 2), live = clamp(s / 40) * clamp((r.all - s) / 40);
      if (climb) {
        // 위에서 비스듬히 본 오른쪽 상승 선회. 배기구를 궤적에 놓아야 연기가 꼬리에서 나온다.
        const a = clamp((q - r.t0) / DRAW) * r.turns * TAU + 0.07 * w[0], F = orbitPose(a)[1];
        const k = 1 - climb * clamp((s - r.lead) / r.shapeLen), p = r.at(s), reach = size * k * 0.48;
        const x = V.cx + p[0] * V.k + F[0] * reach, y = V.cy + p[1] * V.k + F[1] * reach;
        return { live, tail: s, draw: ctx => sprites.orbit(ctx, scene.jet, size, x, y, a, k, orbitPose) };
      }
      const a = r.at(s - 6), b = r.at(s + 6), c = r.at(s - 22), e = r.at(s + 22), p = r.at(s);
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
      const bend = (e[0] - 2 * p[0] + c[0]) * -f[1] + (e[1] - 2 * p[1] + c[1]) * f[0];
      const bank = 40 * Math.tanh(bend * 0.2) + 14 * stick(t) + 6 * w[0], hop = 2.4 * w[1];
      const x = V.cx + (p[0] - f[1] * hop) * V.k, y = V.cy + (p[1] + f[0] * hop) * V.k;
      return { live, tail: s - scene.size * 0.4, draw: ctx => sprites.plane(ctx, scene.jet, size, x, y, f, bank, 0) };
    };

    const trail = (ctx, V, scene, q, t, flow, stick, flares) => {
      const list = V.roads.get(scene) || V.roads.set(scene, roads(V, scene)).get(scene);
      const legs = list.map((r, i) => ({ r, ...legState(V, scene, r, i, q, t, stick) })), keep = ctx.globalAlpha;
      const wide = 1 + 0.3 * smooth((q - 0.7) / 0.5), { k } = V;
      legs.forEach(({ r, tail }, id) => {
        const from = r.lead, to = r.lead + r.shapeLen - (scene.climb ? 62 : 0), n = Math.min(r.pts.length - 1, Math.floor(tail / GAP));
        for (let i = Math.max(0, n - 1600); i <= n; i++) {
          const d = i * GAP, age = tail - d;
          // 진입로와 이탈로의 연기는 오래된 쪽부터 걷히고 모양만 남는다.
          const road = d < from ? 1 - smooth((age - 170) / 260) : d > to ? 1 - smooth((age - 60) / 240) : 1;
          if (road < 0.01) continue;
          const [x, y] = r.pts[i], X = V.cx + x * k, Y = V.cy + y * k;
          if (X < -30 || X > V.W + 30 || Y < -30 || Y > V.H + 30) continue;
          // 잡음이 궤적을 따라 뒤로 흘러, 멈춰 있어도 연기가 움직인다.
          const u = i * 0.21 + flow[id], g = 0.3 + 0.7 * Math.min(1, age / 46), R = 10.4 * k * wide * g * (1 + 0.26 * noise(u));
          ctx.globalAlpha = keep * road * (0.86 + 0.14 * noise(u * 0.6 + 40)) * Math.min(1, age / 5);
          ctx.drawImage(PUFF, X + 1.5 * k * noise(u + 90) - R, Y + 1.5 * k * noise(u + 170) - R, R * 2, R * 2);
        }
      });
      ctx.globalAlpha = keep;
      if (flares) F15_NOSE.forEach((at, i) => burst(ctx, V, list[0], at, i, flares[i]));
      legs.forEach(l => {
        if (l.live <= 0) return;
        ctx.globalAlpha = keep * l.live;
        l.draw(ctx);
      });
      ctx.globalAlpha = keep;
    };

    // 플레어: 꼬리 뒤 한 점에서 좌우 부채꼴로 터진다. 불꽃 줄기 뒤로 연기가 남는다. age는 터진 뒤 지난 초.
    const SPARKS = F15_NOSE.map((_, b) => {
      const r = rand(137 + b * 50);
      return Array.from({ length: 14 }, (_, i) => {
        const ang = (4 + (i >> 1) * 13 + r() * 6) * Math.PI / 180, v = 250 + r() * 60;
        return { vx: (i % 2 ? 1 : -1) * v * Math.cos(ang), vy: v * Math.sin(ang), wait: (i >> 1) * 0.022 + r() * 0.02, fall: 26 + r() * 12, life: 0.85 + r() * 0.25 };
      });
    });
    const burst = (ctx, V, road, k0, b, age) => {
      if (!(age > 0 && age < 2.4)) return;
      const o = road.at(road.pos(road.t0 + DRAW * k0)), keep = ctx.globalAlpha;
      ctx.save();
      ctx.translate(V.cx + o[0] * V.k, V.cy + o[1] * V.k);
      ctx.scale(V.k, V.k);
      ctx.lineCap = 'round';
      const line = (pts, color, w, alpha) => {
        ctx.globalAlpha = keep * alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        pts.forEach(p => ctx.lineTo(...p));
        ctx.stroke();
      };
      const fly = SPARKS[b].map(p => {
        const a = age - p.wait, head = clamp(a, 0, p.life);
        return { p, a, head, at: x => { const e = (1 - Math.exp(-2.7 * x)) / 2.7; return [p.vx * e, p.vy * e + p.fall * x * x]; } };
      }).filter(f => f.a > 0);
      fly.forEach(({ p, a, head, at }) => {
        const gone = 1 - clamp((a - p.life) / 1);
        for (let j = 0; j < 44; j++) {
          const x = head * (j + 0.5) / 44, old = a - x, [X, Y] = at(x), r = 3.6 + Math.min(old, 1.4) * 6;
          ctx.globalAlpha = keep * 0.42 * Math.exp(-old * 1.1) * gone;
          ctx.drawImage(PUFF, X - r, Y - r, r * 2, r * 2);
        }
      });
      fly.forEach(({ p, a, head, at }) => {
        const burn = a < p.life ? clamp((p.life - a) / 0.35) : 0;
        if (!burn) return;
        const tail = [0.16, 0.12, 0.08, 0.04, 0].map(x => at(Math.max(0, head - x)));
        line(tail, '#ffd873', 5, burn * 0.35);
        line(tail, '#ffd873', 2.6, burn);
        line(tail.slice(3), '#fff', 1.8, burn);
      });
      ctx.restore();
    };

    /* ---------- 오프닝 편대 ---------- */

    // u: 오프닝 스크롤 0~1, join: 처음 열 때 아래에서 올라오는 정도 1→0
    const formation = (ctx, V, u, join, t, stick) => {
      const c = V.k8, rot = 22 * Math.PI / 180, cos = Math.cos(rot), sin = Math.sin(rot), px = 52 * c;
      const gone = Math.max(V.W, V.H) * 1.25 + 300 * c;
      const draws = SLOTS.map(([sx, sy], i) => {
        const late = (sy + 90) / 45 * 0.035 + (i % 2) * 0.014;
        const e = clamp((u - 0.2 - late) / 0.62), calm = 1 - smooth(e * 1.6), pull = stick(t - i * 0.05);
        const at = (back, time) => {
          const w = wob(time, i);
          const x = sx * c + (w[0] * 3.6 * c + 2.4 * c * Math.sin(1.9 * time) - 5 * c * pull) * calm;
          // 살짝 처졌다가 선두부터 차례로 치고 나간다.
          const y = sy * c + (w[1] * 4.4 * c + 2.6 * c * Math.sin(1.5 * time + 1)) * calm
            + 13 * c * bump((u - late) / 0.42) - gone * e ** 2.75 + join * (V.H * 0.75 + (sy + 90) * c * 1.6) + back;
          // 넓은 화면에서는 올라오는 길이 왼쪽 제목을 지나지 않게 곧게 위로 온다.
          return [V.fx + x * cos - y * sin + (V.W > V.H * 1.1 ? join * V.H * 0.75 * sin : 0), V.fy + x * sin + y * cos];
        };
        const p = at(0, t), w = wob(t, i + 3), yaw = rot - 0.05 * pull, f = [Math.sin(yaw), -Math.cos(yaw)], pts = [];
        for (let j = 0; j <= 14; j++) pts.push(at(px * 0.44 + 320 * c * j / 14, t - 0.9 * j / 14));
        return { p, f, pts, bank: -24 * pull + (w[0] * 9) * calm };
      });
      draws.forEach(d => stream(ctx, d.pts, px * 1.5, t));
      draws.forEach(d => sprites.plane(ctx, 't50b', px, ...d.p, d.f, d.bank, 0.3));
    };

    /* ---------- 한 장면 ---------- */

    // 화면(또는 정지 그림) 크기에 맞춘 자리. 글자는 위나 왼쪽, 기체는 그 아래나 오른쪽에 둔다.
    const view = (W, H, still) => {
      const wideScreen = W > H * 1.1;
      const V = { W, H, roads: new Map() };
      if (still) return Object.assign(V, { cx: W / 2, cy: H / 2, ty: H / 2, S: Math.min(W / 1000, H / 800), k: Math.min(W / 380, H / 440), fx: W / 2, fy: H / 2, k8: Math.min(W / 250, H / 330) });
      const top = wideScreen ? 0 : H * 0.3;
      return Object.assign(V, {
        cx: wideScreen ? W * 0.6 : W / 2, cy: H * (wideScreen ? 0.58 : 0.6), ty: H * (wideScreen ? 0.57 : 0.62),
        S: Math.min(W / 930, H / 1400),
        k: Math.min(W * 0.94 / 360, (H - top) / (wideScreen ? 500 : 430)),
        fx: W * (wideScreen ? 0.74 : 0.53), fy: H * (wideScreen ? 0.48 : 0.66),
        k8: Math.min(W / 235, H / (wideScreen ? 365 : 470)),
      });
    };
    const trailView = V => V.forTrail ??= Object.assign(Object.create(V), { cy: V.ty });

    const scene = (ctx, V, i, q, t, flow, stick, flares) => {
      const sc = SCENES[i];
      if (sc.jets) pass(ctx, V, sc, q, t, stick);
      else trail(ctx, trailView(V), sc, q, t, flow, stick, sc.climb && flares);
    };

    /* ---------- 정지 그림: 움직임을 줄였거나 GSAP을 못 불러왔을 때 ---------- */

    const still = (box, draw, whole) => {
      sprites.frame();
      let canvas = box.querySelector('canvas');
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        box.append(canvas);
        box.classList.add('painted');
      }
      const W = box.clientWidth, H = box.clientHeight;
      if (W && H) draw(fit(canvas, W, H, Math.min(devicePixelRatio || 1, 2)), view(W, H, !(whole && W > H * 1.1)));
    };
    const rest = () => 0;
    const AT = [0.52, 0.52, 0.52, Q0 + DRAW * 0.837, 0.52, 0.5, 1, 1];
    const stills = () => {
      still(document.querySelector('.opening-art'), (ctx, V) => formation(ctx, V, 0, 0, 1, rest), true);
      document.querySelectorAll('.wave .art').forEach((box, i) => still(box, (ctx, V) => scene(ctx, V, i, AT[i], 1, [0, 0, 0], rest, [1.6, 0.55])));
    };

    /* ---------- 움직이는 하늘 ---------- */

    // read(): { open: 오프닝 0~1, join, time: 축하비행 타임라인 시간 }. 돌려준 함수를 부르면 멈춘다.
    const fly = (layer, read) => {
      const wisps = drift(), { feed, stick, reset } = pilot();
      let V, prev = null;
      const flow = [0, 0, 0], flares = [Infinity, Infinity];
      return run(layer.querySelector('canvas'), (ctx, W, H, t, dt) => {
        if (!V || V.W !== W || V.H !== H) {
          V = view(W, H);
          // 작은 휴대폰에서도 오프닝 편대가 글 아래에서 시작하게 한다.
          const title = document.querySelector('.opening-text');
          if (W <= H * 1.1) V.fy = Math.max(V.fy, title.offsetTop + title.offsetHeight + 138 * V.k8);
        }
        const now = read(), where = now.time + now.open, pull = feed(t, dt, where);

        // 플레어는 그 지점을 앞으로 지날 때 터지고, 되돌리면 지워진다.
        F15_NOSE.forEach((k, i) => {
          const at = 3 * STEP + Q0 + DRAW * k;
          if (now.time < at) flares[i] = Infinity;
          else if (prev !== null && prev < at) flares[i] = 0;
          flares[i] += dt * 0.85;
        });
        for (let i = 0; i < 3; i++) flow[i] += dt * (1.5 + 3 * Math.abs(pull));
        prev = now.time;

        sprites.frame();
        wisps(ctx, W, H, t, where);
        if (now.open < 1) formation(ctx, V, now.open, now.join, t, stick);
        SCENES.forEach((sc, i) => {
          const q = now.time - i * STEP, last = i === SCENES.length - 1;
          if (q <= 0 || (!last && q >= 1.12)) return;
          ctx.globalAlpha = last ? 1 : 1 - smooth((q - 1) / 0.12);
          scene(ctx, V, i, q, t, flow, stick, flares);
        });
        ctx.globalAlpha = 1;
        const next = SCENES[now.time > 0 ? Math.floor(now.time / STEP) + 1 : 0];
        if (next?.jets && (now.time > 0 || now.open > 0.3)) next.jets.forEach(([name, , , size]) => sprites.warm(ctx, name, size * V.S, next.rot || 68, 0.3));
      }, { box: layer, hide: () => { prev = null; reset(); } });
    };

    const outline = id => new DOMParser().parseFromString(aircraft, 'image/svg+xml').querySelector(`[id="${id}"] path`).getAttribute('d');
    return { stills, fly, STEP, sprites, stream, outline };
  };

  window.SKY = { load: () => load().catch(() => null), run, fit, pilot, drift, rand, wob, clamp, smooth, bump, mix, SLOTS };
})();
