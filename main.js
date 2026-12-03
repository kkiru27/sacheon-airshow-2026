(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const add = (parent, name, attrs = {}) => {
    const el = document.createElementNS(NS, name);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return parent.appendChild(el);
  };
  const plane = (parent, id, size) =>
    add(parent, 'use', { href: `shared/aircraft.svg#${id}`, x: -size / 2, y: -size / 2, width: size, height: size });

  /* ---------- 움직임과 상관없이 필요한 그림 ---------- */

  // T-50B 8대 편대
  const SLOTS = [[0, -90], [-40, -45], [40, -45], [-80, 0], [0, 0], [80, 0], [-40, 45], [40, 45]];
  $$('[data-formation]').forEach(g => {
    const len = +g.dataset.smoke;
    SLOTS.forEach(([x, y]) => add(g, 'rect', { x: x - 3, y: y + 24, width: 6, height: len, fill: 'url(#smoke)' }));
    SLOTS.forEach(([x, y]) => plane(add(g, 'g', { transform: `translate(${x} ${y})` }), 't50', 52));
  });

  // 돌아가는 8대. 입체 기체를 못 불러왔을 때만 보이는 그림이다.
  SLOTS.forEach((_, i) => {
    const p = i / 7; // 0 = 가장 먼 비행기
    const g = add($('.leaving svg'), 'g', { transform: `translate(${130 - 210 * p * p} ${-185 + 330 * p}) rotate(${30 - 10 * p}) scale(${0.25 + 0.75 * p})` });
    plane(g, 't50', 92);
  });

  // 관람객과 비는 입체 기체 없이도 그린다.
  const crowds = $$('[data-crowd]').map(c => [c, SCENERY.crowd(c.dataset.crowd)]);

  // 입체 기체(sky.js, scenes.js). 못 불러오면 null이고, HTML에 있는 실루엣이 그대로 보인다.
  const skyReady = SKY.load();
  let jets = null;
  const on = name => document.documentElement.classList.contains(name);
  const inside = box => {
    box.classList.add('painted');
    return $('canvas', box) || box.appendChild(Object.assign(document.createElement('canvas'), { ariaHidden: 'true' }));
  };
  const paint = sky => {
    if (!on('motion')) crowds.forEach(([c, draw]) => SCENERY.still(c, draw, 0.4));
    if (!sky || on('flying')) return;
    sky.stills();
    SCENERY.still(inside($('.leaving')), jets.leaving);
    SCENERY.still(inside($('.ending-art')), jets.formed);
    SCENERY.still($('.wet canvas'), jets.wet());
    SCENERY.still($('.expo'), jets.expo(() => 1), 0.6);
  };
  skyReady.then(sky => {
    if (sky) jets = SCENERY.withJets(sky);
    paint(sky);
    addEventListener('resize', () => paint(sky));
  });

  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  // 페이지 길이를 먼저 정해 둔다. 늦게 바꾸면 중간에서 새로고침했을 때 다른 섹션으로 밀린다.
  if (matchMedia('(prefers-reduced-motion: no-preference)').matches) document.documentElement.classList.add('motion', 'flying');

  skyReady.then(sky => {
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => motion(sky));
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  });

  /* ---------- 움직임 ---------- */

  function motion(sky) {
    const root = document.documentElement;
    root.classList.add('motion');
    const cleanups = [];
    const track = trigger => ({ trigger, start: 'top top', end: 'bottom bottom', scrub: 0.6 });

    /* 0. 오프닝과 1. 축하비행: 스크롤 위치를 하늘(sky.js)에 넘긴다 */
    root.classList.toggle('flying', !!sky);
    if (sky) {
      const opening = { open: 0, join: 1 };
      gsap.to(opening, { join: 0, duration: 2, ease: 'power3.out' });
      gsap.to(opening, { open: 1, ease: 'none', scrollTrigger: { trigger: '.opening', start: 'top top', end: 'bottom 95%', scrub: 0.6 } });
      gsap.to('.sky-layer img', { yPercent: -13, ease: 'none', scrollTrigger: { trigger: '.sky', start: 'top top', end: 'bottom bottom', scrub: true } });

      gsap.timeline({ scrollTrigger: { trigger: '.intro', start: 'top 90%', end: 'bottom 5%', scrub: true } })
        .fromTo('.sky-layer i', { opacity: 0 }, { opacity: 0.55, duration: 0.25, ease: 'none' })
        .to('.sky-layer i', { opacity: 0, duration: 0.25, ease: 'none' }, 0.75);

      const caps = gsap.timeline({ scrollTrigger: { trigger: '.open-sky .track', start: 'top 25%', end: 'bottom bottom', scrub: 0.6 } });
      $$('.wave .cap').forEach((cap, i, all) => {
        const at = i * sky.STEP;
        caps.fromTo(cap, { autoAlpha: 0, x: -24 }, { autoAlpha: 1, x: 0, duration: 0.14, ease: 'power3.out' }, at + 0.14);
        if (i < all.length - 1) caps.to(cap, { autoAlpha: 0, duration: 0.1, ease: 'power2.in' }, at + 0.94);
      });
      caps.to({}, { duration: 0.25 }, 7 * sky.STEP + 1);
      const stop = sky.fly($('.sky-layer'), () => ({ ...opening, time: caps.time() }));
      cleanups.push(() => {
        stop();
        root.classList.remove('flying');
      });
    }

    /* 2. 편성 목록 */
    const reveal = el => gsap.from(el, { y: 40, autoAlpha: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
    reveal($('.second-day .reveal'));
    gsap.from('.program li', { y: 40, autoAlpha: 0, duration: 0.6, stagger: 0.07, ease: 'power3.out', scrollTrigger: { trigger: '.program', start: 'top 80%' } });

    /* 3. 관람객 막대 */
    const man = v => {
      const k = Math.round(v * 10);
      return `${Math.floor(k / 10)}만${k % 10 ? ` ${k % 10}천` : ''}`;
    };
    const count = (el, trigger) => {
      const text = el.textContent;
      const format = el.dataset.format === 'man' ? man : Math.round;
      const o = { v: 0 };
      gsap.to(o, {
        v: +el.dataset.count, duration: 1.2, ease: 'power2.out',
        scrollTrigger: { trigger, start: 'top 85%' },
        onUpdate: () => { el.textContent = format(o.v); },
        onComplete: () => { el.textContent = text; },
      });
      cleanups.push(() => { el.textContent = text; });
    };
    count($('.total span'), '.total');
    const bars = gsap.timeline({ scrollTrigger: { trigger: '.bars', start: 'top 70%', end: 'bottom 90%', scrub: 0.6, invalidateOnRefresh: true } });
    $$('.bars li').forEach((li, i) => {
      const bar = $('.bar', li);
      bars.fromTo(bar, { scaleY: 0 }, { scaleY: 1, duration: 1, ease: 'power2.out' }, i * 0.45)
        .fromTo($('.head', li), { y: () => bar.offsetHeight }, { y: 0, duration: 1, ease: 'power2.out' }, i * 0.45);
    });

    /* 3→4. 관람객이 손을 흔드는 화면 위로 먹구름이 내려온다 */
    const visitors = $('.visitors');
    const measure = new ResizeObserver(() => visitors.style.setProperty('--tall', `${visitors.offsetHeight}px`));
    measure.observe(visitors);
    cleanups.push(() => { measure.disconnect(); visitors.style.removeProperty('--tall'); });

    /* 4. 비와 취소 */
    const storm = { level: 0 };
    const board = gsap.timeline({ scrollTrigger: track('.rain .track') });
    const covered = () => board.time() > 1.6;
    const [day, dusk] = crowds;
    cleanups.push(SKY.run(day[0], day[1], { on: () => !covered() }));
    const list = $('.board'), head = $('.rain .stage .wrap');
    cleanups.push(SKY.run($('.drops'), SCENERY.rain(() => storm.level, () => [head.offsetTop - 30, head.offsetTop + list.offsetTop]), { on: () => storm.level > 0 }));
    if (sky) cleanups.push(SKY.run($('.wet canvas'), jets.wet(), { on: () => board.time() > 0.5 }));
    board.fromTo('.cloud', { yPercent: -101 }, { yPercent: 0, duration: 1.6, ease: 'power1.inOut' }, 0)
      .to(storm, { level: 1, duration: 1.8, ease: 'none' }, 0.5)
      .fromTo('.wet', { yPercent: 101 }, { yPercent: 0, duration: 0.9, ease: 'power2.out' }, 0.95)
      .fromTo('.rain .stage .wrap > :not(ul)', { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.1, ease: 'power2.out' }, 0.95)
      .fromTo('.board li', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.07, ease: 'power2.out' }, 1.25);
    $$('.board .status').forEach((s, i) => {
      const before = document.createElement('i');
      before.textContent = '예정';
      before.setAttribute('aria-hidden', 'true');
      s.append(before);
      cleanups.push(() => before.remove());
      const at = 2.25 + i * 0.6;
      board.to(before, { rotationX: -90, duration: 0.15, ease: 'power2.in' }, at)
        .fromTo($('b', s), { rotationX: 90 }, { rotationX: 0, duration: 0.2, ease: 'power2.out' }, at + 0.15);
    });
    board.to({}, { duration: 0.5 });
    reveal($('.still'));

    /* 5. 주기장으로 들어오는 항공기 */
    $$('.apron svg').forEach(el => gsap.from(el, { y: 70, autoAlpha: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el.parentNode, start: 'top 85%' } }));

    /* 6. 5번의 칸과 같은 폭으로 올라온 파란 칸이 화면 폭으로 열린다 */
    gsap.fromTo('.side', { scaleX: 1 }, { scaleX: 0, ease: 'power1.inOut', scrollTrigger: { trigger: '.gadex', start: 'top 90%', end: 'top 50%', scrub: 0.4 } });
    const show = { p: 0 };
    gsap.to(show, { p: 1, ease: 'none', scrollTrigger: { trigger: '.expo', start: 'top 92%', end: 'bottom 72%', scrub: 0.6 } });
    if (sky) cleanups.push(SKY.run($('.expo'), jets.expo(() => show.p)));
    $$('.figures [data-count]').forEach(el => count(el, el.closest('li')));

    /* 7. 귀환과 8. 엔딩: 스크롤 위치를 같은 하늘(scenes.js)에 넘긴다 */
    cleanups.push(SKY.run(dusk[0], dusk[1], { on: () => !sky || home.cobalt < 1 }));
    const home = { back: 0, cobalt: 0, join: 0 };
    if (sky) {
      const END = 9.1;
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.return .track', start: 'top 55%', end: 'bottom bottom', scrub: 0.6 } })
        .to(home, { back: END, duration: END }, 0)
        .fromTo('.return .crowd', { yPercent: 0 }, { yPercent: 104, duration: 1.3, ease: 'power1.in' }, END - 1.6)
        .to('.return .stage .wrap', { autoAlpha: 0, duration: 0.5 }, END - 1.5)
        .to(home, { cobalt: 1, duration: 1.3 }, END - 1.3)
        .fromTo('.home-layer img + b + img', { opacity: 0 }, { opacity: 1, duration: 1.3 }, END - 1.3);
      gsap.fromTo('.home-layer img', { yPercent: 0 }, { yPercent: -13, ease: 'none', scrollTrigger: { trigger: '.homeward', start: 'top bottom', end: 'bottom bottom', scrub: true } });
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.ending .track', start: 'top 48%', end: 'bottom bottom', scrub: 0.6 } })
        .to(home, { join: 1, duration: 1 }, 0)
        .fromTo('.ending h2', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12 }, 0.2)
        .fromTo('.ending .lead', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12 }, 0.3)
        .to({}, { duration: 0.12 });
      const under = el => el.offsetTop + el.offsetHeight, words = $('.return .stage .wrap'), last = $('.ending .stage .wrap'), foot = $('footer');
      cleanups.push(jets.home($('.home-layer'), (W, H) => ({ ...home, top: under(words), base: H - dusk[0].offsetHeight * 0.94, under: under(last) }), () => foot.getBoundingClientRect().top > 0));
    }

    /* 화면을 돌리면 섹션 길이가 달라진다. 보던 곳을 기억했다가 그 자리로 되돌린다. */
    let width = innerWidth, spot;
    const remember = gsap.delayedCall(0.15, () => {
      if (innerWidth !== width) return;
      for (const el of $$('.track, section').reverse()) {
        const r = el.getBoundingClientRect(), pinned = el.matches('.track');
        // 고정 무대는 진행률로, 나머지는 화면 가운데가 섹션의 몇 % 지점인지로 기억한다.
        const at = pinned ? -r.top / (r.height - innerHeight) : (innerHeight / 2 - r.top) / r.height;
        if (at >= 0 && at <= 1) { spot = { el, at, pinned }; break; }
      }
    });
    const onScroll = () => remember.restart(true);
    const restore = () => {
      if (innerWidth === width) return;
      width = innerWidth;
      if (!spot) return;
      const r = spot.el.getBoundingClientRect(), top = r.top + scrollY;
      scrollTo(0, spot.pinned ? top + spot.at * (r.height - innerHeight) : top + spot.at * r.height - innerHeight / 2);
    };
    addEventListener('scroll', onScroll, { passive: true });
    ScrollTrigger.addEventListener('refresh', restore);
    cleanups.push(() => {
      remember.kill();
      removeEventListener('scroll', onScroll);
      ScrollTrigger.removeEventListener('refresh', restore);
    });

    ScrollTrigger.refresh();

    return () => {
      root.classList.remove('motion');
      cleanups.forEach(fn => fn());
      paint(sky);
    };
  }
})();
