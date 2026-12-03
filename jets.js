// 입체 항공기 모형. 숏폼의 video/assets/livery.js(solid)를 캔버스로 옮긴 것이다. 색과 치수는 그 파일과 같다.
// SVG는 자세가 바뀔 때마다 속성을 수백 개 고쳐야 해서 휴대폰 스크롤에 무겁다. 여기서는 같은 면을 캔버스에 바로 칠한다.
// 좌표는 shared/aircraft.svg 심볼과 같다(기수 0,0 · 꼬리 y≈200). 실제 도색을 단순화한 것이고 엠블럼·번호·글자는 그리지 않는다.
(() => {
  const CANOPY = '#26334a';
  // parts: d는 오른쪽 절반만 적고 뒤집어 한 번 더 그린다. free는 날개 밖으로 나가도 된다.
  const LIVERY = {
    t50b: { id: 't50', base: '#10141d', parts: [
      { d: 'M8 82L21 93L46 119L29 116L35 138L18 128L0 162L0 132L9 112Z', fill: '#e6eaf1' },
      { d: 'M69 154L69 133Q56 145 31 145L28 154Z', fill: '#e6eaf1' },
      { d: 'M42 198L42 184Q33 191 16 187L16 198Z', fill: '#e6eaf1' },
      { d: 'M9 46L12 56L23 91Q11 82 8 60Z', fill: '#ffc928' },
      { d: 'M67.5 118H72.5V157H67.5Z', fill: '#ffc928', free: true },
    ], glass: [50, 5, 19, '#7f95b8'] },
    f16: { id: 'f16', base: '#bcc7d4', parts: [
      { d: 'M0 84L20 88L46 113L30 148L20 150L19 162L9 190L0 190Z', fill: '#a9b5c4' },
    ], glass: [42, 5, 15, CANOPY] },
    fa50: { id: 't50', base: '#b3bec9', parts: [
      { d: 'M0 0L9 20L0 20Z', fill: '#616e7e' },
      { d: 'M23 91L46 111L38 149L20 151L10 128Z', fill: '#a5b1bd' },
    ], glass: [50, 5, 19, CANOPY] },
    f15k: { id: 'f15k', base: '#3d4858', parts: [
      { d: 'M4 180L20 180L20 202L4 202Z', fill: '#9a8f86' },
    ], glass: [40, 5.2, 15, '#8fa3c2'] },
    f35a: { id: 'f35a', base: '#717d8d', parts: [
      { d: 'M0 182L9 182L9 202L0 202Z', fill: '#465160' },
    ], glass: [39, 6, 14, CANOPY] },
    kf21: { id: 'kf21', base: '#8b97a5', parts: [
      { d: 'M23 59L26.3 81.4L67.1 133', stroke: '#98a4b1', w: 9 },
      { d: 'M28 158L50 180L50 190', stroke: '#98a4b1', w: 7 },
    ], glass: [40, 5.6, 15, CANOPY] },
    kc330: { id: 'kc330', base: '#dbe1e8', parts: [
      { d: 'M0 10L5.6 10L4 6L0 5Z', fill: CANOPY },
      { d: 'M26.2 64Q31.2 61 36.2 64L36.4 76L34 92H28.4L26 76Z', fill: 'nacelle', free: true },
      { d: 'M26.2 64Q31.2 61 36.2 64Q31.2 67 26.2 64Z', fill: '#1b2536', free: true },
    ] },
  };
  // 동체(오른쪽 절반 외곽)와 수직꼬리날개 [뿌리 x, 뿌리 앞 y, 뿌리 뒤 y, 끝 앞 y, 끝 뒤 y, 높이, 벌어진 각도, 색]
  const BODY = {
    t50b: ['0 0 4.5 16.7 8.8 37.9 10.9 56 12 80 12 150 9.1 187.9 7.3 200 0 200', [0, 142, 190, 176, 195, 46, 0, '#10141d']],
    fa50: ['0 0 4.5 16.7 8.8 37.9 10.9 56 12 80 12 150 9.1 187.9 7.3 200 0 200', [0, 142, 190, 176, 195, 46, 0, '#8693a2']],
    f16: ['0 0 3.9 13.2 8.2 34.2 9.9 52.6 11 70 12 90 12 150 8.6 189.5 7.2 200 0 200', [0, 142, 190, 176, 195, 46, 0, '#8794a6']],
    f15k: ['0 0 4.7 13.6 8.9 33.5 10.5 52.4 14 62 18 85 19 150 18.8 188.5 17.3 200 5.2 200 3.7 185.3 0 185.3', [21, 146, 184, 172, 190, 40, 2, '#4d5a6d']],
    f35a: ['0 0 6.4 12.8 13.5 33.3 17 50 19 80 19 140 15.4 185.9 9 185.9 7.7 197.4 0 200', [19, 142, 176, 166, 184, 34, 25, '#5f6b7b']],
    kf21: ['0 0 6 14.4 11.4 34.7 14.4 55.1 17 80 19 140 20 186 18 200 5.4 200 3.6 185.6 0 185.6', [20, 144, 180, 168, 188, 35, 25, '#6d7988']],
    kc330: ['0 0 4 2.7 7.3 9.3 9.3 21.6 9.3 108 9 136.2 5 166 1.3 195.3 0 195.3', [0, 146, 184, 180, 194, 38, 0, '#c3ccd6']],
  };
  const PIPE = { t50b: [0, 199, 6.4], fa50: [0, 199, 6.4], f16: [0, 199, 6.4], f15k: [11.2, 199, 5.6], f35a: [0, 198, 7.2], kf21: [11.8, 199, 5.8] };

  // 빛은 화면 왼쪽 위 앞에서 온다. GLINT는 빛과 보는 방향의 중간이다.
  const SUN = [-0.42, -0.56, 0.714], GLINT = [-0.227, -0.303, 0.926], DARK = [5, 11, 28], DK = DARK.join();
  // 표면 값의 뜻은 livery.js의 MATTE 설명과 같다.
  const MATTE = { grain: 0.22, sheen: 0.2, spec: 0.08, tight: 5, sky: 0.22, round: 0.74, blend: 0.55, line: 0.5, pale: 0.42 };
  const SKIN = {
    t50b: { ...MATTE, grain: 0.16, sheen: 0.22, spec: 0.12, tight: 7, sky: 0.3, round: 0.75, pale: 0.34 },
    f35a: { ...MATTE, grain: 0.26, sheen: 0.28, spec: 0.11, tight: 6, blend: 0.8 },
    kf21: { ...MATTE, blend: 0.75 },
    kc330: { ...MATTE, grain: 0.08, sheen: 0.1, round: 0.8, blend: 0.1 },
  };
  const SHEEN = [[0, -0.75], [0.2, -0.45], [0.36, 0], [0.44, 0.55], [0.5, 1], [0.56, 0.55], [0.64, 0], [0.8, -0.45], [1, -0.75]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // k가 양수면 흰색, 음수면 어두운 남색을 그만큼 섞는다.
  const tint = (hex, k) => `rgb(${[1, 3, 5].map((i, j) => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(v + ((k > 0 ? 255 : DARK[j]) - v) * Math.min(1, Math.abs(k)));
  })})`;
  const veil = k => `rgba(${k > 0 ? '255,255,255' : DK},${Math.min(0.7, Math.abs(k)).toFixed(3)})`;
  // 원본 좌표를 기체 중심이 (0, 0)이 되게 옮기고, 필요하면 좌우를 뒤집는다.
  const path = (d, flip) => {
    const p = new Path2D();
    p.addPath(new Path2D(d), new DOMMatrix([flip ? -1 : 1, 0, 0, 1, 0, -100]));
    return p;
  };

  // aircraft: shared/aircraft.svg의 글, grain: 질감 이미지
  window.makeJets = (aircraft, grain) => {
    const doc = new DOMParser().parseFromString(aircraft, 'image/svg+xml');
    const models = {};
    for (const name in LIVERY) {
      const L = LIVERY[name], [half, fin] = BODY[name], M = SKIN[name] || MATTE;
      const v = half.split(' ').map(Number), pts = [];
      for (let i = 0; i < v.length; i += 2) pts.push([v[i], v[i + 1] - 100]);
      models[name] = {
        L, M, fin, pipe: PIPE[name],
        shape: path(doc.querySelector(`[id="${L.id}"] path`).getAttribute('d')),
        tube: new Path2D(`M${[...pts, ...pts.slice(1).reverse().map(([x, y]) => [-x, y])].map(p => p.join(' ')).join('L')}Z`),
        parts: L.parts.flatMap(p => [false, true].map(flip => ({ ...p, path: path(p.d, flip), flip }))),
        wide: pts.find(p => p[1] >= -50)[0], belly: Math.max(...pts.map(p => p[0])),
        rim: tint(L.base, M.pale), side: tint(L.base, -0.55), pipeRim: tint(L.base, 0.3),
        sheen: SHEEN.map(([o, k]) => [o, `rgba(${k < 0 ? DK : '242,246,255'},${(Math.abs(k) * M.sheen).toFixed(3)})`]),
      };
    }

    const patterns = new WeakMap();
    const skin = ctx => {
      if (!patterns.has(ctx)) {
        const p = ctx.createPattern(grain, 'repeat');
        p.setTransform(new DOMMatrix([240 / grain.width, 0, 0, 240 / grain.width, -120, -120]));
        patterns.set(ctx, p);
      }
      return patterns.get(ctx);
    };

    const paint = (ctx, p) => {
      if (p.stroke) {
        ctx.strokeStyle = p.stroke;
        ctx.lineWidth = p.w;
        return ctx.stroke(p.path);
      }
      let fill = p.fill;
      if (fill === 'nacelle') {
        const s = p.flip ? -1 : 1;
        fill = ctx.createLinearGradient(p.flip ? -36.4 : 26, 0, p.flip ? -26 : 36.4, 0);
        (s > 0 ? [[0, '#97a3b3'], [0.45, '#dbe1e8'], [0.6, '#d3dae3'], [1, '#7c899b']]
          : [[0, '#7c899b'], [0.4, '#d3dae3'], [0.55, '#dbe1e8'], [1, '#97a3b3']]).forEach(c => fill.addColorStop(...c));
      }
      ctx.fillStyle = fill;
      ctx.fill(p.path);
    };

    // 기체 중심을 (x, y)에 두고, 화면에 투영한 세 축(오른쪽 R, 앞 F, 위 U)의 자세로 그린다. size는 기체 길이(px).
    return (ctx, name, size, x, y, R, F, U) => {
      const { L, M, fin, pipe, shape, tube, parts, wide, belly, rim, side, pipeRim, sheen } = models[name];
      const edge = Math.min(2.6, 204 / size) * M.line * 2;
      const m = Math.hypot(F[0], F[1]) || 1, f = [F[0] / m, F[1] / m];
      const turn = -F[1] * R[0] + F[0] * R[1] < 0 ? -1 : 1, W = [-f[1] * turn, f[0] * turn];
      // 화면 밖으로 나오는 성분은 세 축이 서로 수직이라는 조건에서 얻는다.
      const z = (A, B) => A[1] * B[0] - A[0] * B[1];
      const R3 = [...R, z(F, U)], F3 = [...F, z(U, R)], U3 = [...U, z(R, F)];
      const on = (X, ox, oy, fn) => {
        ctx.save();
        ctx.transform(X[0], X[1], -F[0], -F[1], ox, oy);
        fn();
        ctx.restore();
      };
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size / 204, size / 204);
      ctx.lineJoin = 'round';

      on(W, 0, 0, () => {
        ctx.fillStyle = ctx.strokeStyle = rim;
        ctx.lineWidth = edge;
        ctx.stroke(tube);
        ctx.fill(tube);
      });
      // 날개 두께: 같은 판을 아래쪽으로 겹쳐 어두운 옆면을 만든다.
      [4.2, 2.8, 1.4].forEach(h => on(R, -U[0] * h, -U[1] * h, () => {
        ctx.fillStyle = ctx.strokeStyle = side;
        ctx.lineWidth = edge;
        ctx.stroke(shape);
        ctx.fill(shape);
      }));

      const sun = dot(U3, SUN) - 0.7, flat = sun * (sun > 0 ? 0.7 : 0.42);
      on(R, 0, 0, () => {
        ctx.strokeStyle = rim;
        ctx.lineWidth = edge;
        ctx.stroke(shape);
        ctx.fillStyle = L.base;
        ctx.fill(shape);
        ctx.save();
        ctx.clip(shape);
        parts.forEach(p => p.free || paint(ctx, p));
        ctx.restore();
        parts.forEach(p => p.free && paint(ctx, p));
        ctx.fillStyle = veil(flat);
        ctx.fill(shape);
        ctx.globalAlpha *= M.grain;
        ctx.fillStyle = skin(ctx);
        ctx.fill(shape);
        ctx.globalAlpha /= M.grain;
        // 넓은 반사: 기울기와 기수 방향에 따라 날개를 가로질러 미끄러진다.
        const face = Math.max(0.3, dot(U3, GLINT)), mid = 190 * (dot(R3, GLINT) / face + 0.16), along = 45 * dot(F3, GLINT) / face;
        const g = ctx.createLinearGradient(mid - 150, 12 - along - 80, mid + 150, 12 - along + 80);
        sheen.forEach(([o, c]) => g.addColorStop(o, c));
        const keep = ctx.globalAlpha;
        ctx.globalAlpha = keep * Math.min(1, Math.max(0, dot(U3, GLINT)) ** 2 * 1.3);
        ctx.fillStyle = g;
        ctx.fill(shape);
        ctx.globalAlpha = keep;
        // 동체가 날개에 드리우는 그늘. 빛 반대쪽으로만 비켜 나온다.
        ctx.clip(shape);
        ctx.translate(-dot(R3, SUN) * 11, 0);
        ctx.fillStyle = `rgba(${DK},${0.24 * (1 - M.blend * 0.6)})`;
        ctx.fill(tube);
      });

      on(W, 0, 0, () => {
        ctx.clip(tube);
        const lean = U[0] * W[0] + U[1] * W[1], shift = lean * wide * 0.4;
        ctx.save();
        ctx.translate(shift, 0);
        ctx.fillStyle = L.base;
        ctx.fillRect(-60, -110, 120, 220);
        parts.forEach(p => p.free || paint(ctx, p));
        ctx.restore();
        ctx.globalAlpha *= M.grain;
        ctx.fillStyle = skin(ctx);
        ctx.fillRect(-60, -110, 120, 220);
        ctx.globalAlpha /= M.grain;
        if (L.glass) {
          const [gy, rx, ry, color] = L.glass;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.ellipse(lean * wide * 0.7, gy - 100, rx, ry, 0, 0, 7);
          ctx.fill();
        }
        // 둥근 명암: 동체를 가로지르는 부드러운 그라데이션
        const lw = SUN[0] * W[0] + SUN[1] * W[1], top = [-f[0] * F3[2], -f[1] * F3[2], m], lv = dot(top, SUN);
        const g0 = GLINT[0] * W[0] + GLINT[1] * W[1], g1 = dot(top, GLINT), gl = Math.hypot(g0, g1) || 1, spec = M.spec * gl * gl;
        const g = ctx.createLinearGradient(-belly, 0, belly, 0);
        for (let i = 0; i <= 12; i++) {
          const u = i / 6 - 1, h = Math.sqrt(1 - u * u), b = u * lw + h * lv - 0.62;
          const body = M.round * b * (b > 0 ? 1 : 0.62) + spec * Math.max(0, (u * g0 + h * g1) / gl) ** M.tight;
          const k = body + (flat - body) * M.blend * u ** 4, q = M.sky * u * u;
          // 그늘진 가장자리에는 하늘빛이 옅게 되비친다.
          const c = k > 0 ? '255,255,255' : DARK.map((d, j) => Math.round(d + ([96, 142, 240][j] - d) * q)).join();
          g.addColorStop(i / 12, `rgba(${c},${Math.min(0.7, Math.abs(k)).toFixed(3)})`);
        }
        ctx.fillStyle = g;
        ctx.fillRect(-60, -110, 120, 220);
      });

      const at = (px, py, h) => [px * R[0] - (py - 100) * F[0] + h * U[0], px * R[1] - (py - 100) * F[1] + h * U[1]];
      const open = -F3[2];
      if (pipe && open > 0.01) (pipe[0] ? [-1, 1] : [0]).forEach(s => {
        const [px, py] = at(s * pipe[0], pipe[1], 0);
        ctx.save();
        ctx.globalAlpha *= Math.min(1, open * 8);
        ctx.transform(W[0], W[1], f[0], f[1], px, py);
        ctx.beginPath();
        ctx.ellipse(0, 0, pipe[2], pipe[2] * open, 0, 0, 7);
        ctx.fillStyle = '#141a26';
        ctx.fill();
        ctx.strokeStyle = pipeRim;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      });

      const [x0, ra, rb, ta, tb, high, cant, color] = fin, a = cant * Math.PI / 180;
      (x0 ? [-1, 1] : [1]).forEach(s => {
        const P = (q, y0, y1) => at(s * (x0 + high * q * Math.sin(a)), y0 + (y1 - y0) * q, 6 + high * q * Math.cos(a));
        const quad = (lo, hi) => {
          ctx.beginPath();
          ctx.moveTo(...P(lo, ra, ta));
          ctx.lineTo(...P(hi, ra, ta));
          ctx.lineTo(...P(hi, rb, tb));
          ctx.lineTo(...P(lo, rb, tb));
          ctx.closePath();
        };
        const face = cross([0, 1, 2].map(i => s * Math.sin(a) * R3[i] + Math.cos(a) * U3[i]), F3);
        // 옆면이 거의 선으로 보일 때 색이 튀지 않게 부드럽게 넘긴다.
        const lit = dot(face, SUN) * Math.max(-1, Math.min(1, face[2] / 0.3)) - 0.25;
        const g = ctx.createLinearGradient(...P(0, ra, ta), ...P(1, rb, tb));
        [[0, -0.5], [0.45, 0.45], [1, -0.35]].forEach(([o, k]) => g.addColorStop(o, tint(color, lit * 0.34 + k * M.sheen)));
        quad(0, 1);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = tint(color, lit * 0.34 + 0.16);
        ctx.lineWidth = edge * 0.55;
        ctx.stroke();
        if (name !== 't50b') return;
        ctx.save();
        ctx.globalAlpha *= Math.min(1, Math.max(0, Math.abs(face[2]) - 0.12) / 0.3);
        quad(0.45, 0.72);
        ctx.fillStyle = tint('#f8faff', Math.min(0, lit * 0.5));
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    };
  };
})();
