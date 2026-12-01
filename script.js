(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- Page transitions ---------- */
  const curtain = $('.curtain');
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || reduced || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.protocol === 'mailto:') return;
    if (url.pathname === location.pathname && url.hash) return; // same-page anchor
    e.preventDefault();
    curtain.classList.add('leave');
    setTimeout(() => (location.href = url.href), 420);
  });
  window.addEventListener('pageshow', (e) => { if (e.persisted) curtain.classList.remove('leave'); });

  /* ---------- Header, menu, footer year ---------- */
  const header = $('.site-header');
  const onScrollHeader = () => header.classList.toggle('scrolled', scrollY > 40);
  const menuBtn = $('.menu-btn');
  const nav = $('#nav');
  menuBtn?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? 'Close' : 'Menu';
  });
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Cursor light + panel spotlight ---------- */
  const cursor = $('.cursor');
  const mouse = { x: -999, y: -999 };
  window.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (cursor) cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  });
  $$('.panel').forEach((p) => p.addEventListener('pointermove', (e) => {
    const r = p.getBoundingClientRect();
    p.style.setProperty('--mx', `${e.clientX - r.left}px`);
    p.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));

  /* ---------- Reveal on scroll + counters ---------- */
  const countUp = (el) => {
    const end = parseFloat(el.dataset.count);
    const dec = Number(el.dataset.decimals || 0);
    if (reduced) return;
    const t0 = performance.now();
    const tick = (t) => {
      const k = ease(clamp((t - t0) / 1400));
      el.textContent = (end * k).toFixed(dec);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      en.target.classList.add('in');
      $$('[data-count]', en.target).forEach(countUp);
      io.unobserve(en.target);
    }
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach((el) => io.observe(el));

  /* ---------- Marquee: duplicate content for a seamless loop ---------- */
  $$('.marquee-inner').forEach((m) => { m.innerHTML += m.innerHTML; });

  /* ---------- Statement: words light up as you scroll ---------- */
  const statement = $('#statement');
  let words = [];
  if (statement) {
    statement.innerHTML = statement.textContent.split(' ').map((w) => `<span class="w">${w}</span>`).join(' ');
    words = $$('.w', statement);
  }
  const updateStatement = () => {
    if (!words.length) return;
    const r = statement.getBoundingClientRect();
    const p = reduced ? 1 : clamp((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35));
    const lit = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle('lit', i < lit));
  };

  /* ---------- Timeline line draws with scroll ---------- */
  const timeline = $('#timeline');
  const updateTimeline = () => {
    if (!timeline) return;
    const r = timeline.getBoundingClientRect();
    const p = reduced ? 1 : clamp((innerHeight * 0.6 - r.top) / r.height);
    timeline.style.setProperty('--p', p.toFixed(3));
  };

  /* ---------- Hero: particles gather into the portrait ---------- */
  const hero = $('.hero');
  const canvas = $('#particles');
  const photo = $('#hero-photo');
  const hint = $('#scroll-hint');
  let heroP = 0;
  let particles = [];
  let layout = null;
  const ctx = canvas?.getContext('2d');
  const buffer = document.createElement('canvas');
  const bctx = buffer.getContext('2d');
  const glow = document.createElement('canvas');
  const gctx = glow.getContext('2d');
  let settled = false;

  function heroLayout() {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    const mobile = W < 760;
    const ratio = photo.naturalWidth / photo.naturalHeight;
    const h = mobile ? H * 0.54 : H * 0.9;
    const w = h * ratio;
    const x = mobile ? (W - w) / 2 : W * 0.7 - w / 2;
    const y = mobile ? H * 0.08 : H - h;
    return { W, H, w, h, x, y, step: mobile ? 4 : 3 };
  }

  function buildParticles() {
    layout = heroLayout();
    const { W, H, w, h, x, y, step } = layout;
    canvas.width = buffer.width = W;
    canvas.height = buffer.height = H;
    glow.width = Math.ceil(W / 4);
    glow.height = Math.ceil(H / 4);
    settled = false;
    Object.assign(photo.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });

    const s = document.createElement('canvas');
    s.width = Math.round(w); s.height = Math.round(h);
    const sctx = s.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(photo, 0, 0, s.width, s.height);
    const data = sctx.getImageData(0, 0, s.width, s.height).data;
    particles = [];
    for (let py = 0; py < s.height; py += step) {
      for (let px = 0; px < s.width; px += step) {
        const i = (py * s.width + px) * 4;
        if (data[i + 3] < 140) continue;
        particles.push({
          tx: x + px, ty: y + py,
          // start as an even field of dust over the whole screen (a little beyond its edges)
          sx: (Math.random() * 1.2 - 0.1) * W, sy: (Math.random() * 1.2 - 0.1) * H,
          r: data[i], g: data[i + 1], b: data[i + 2],
          d: Math.random() * 0.35, ph: Math.random() * Math.PI * 2, sp: 0.4 + Math.random(),
          fade: clamp((s.height * 0.98 - py) / (s.height * 0.28)),
        });
      }
    }
  }

  function drawHero(time) {
    const { W, H } = layout;
    // Once the sharp photo has fully replaced the particles there's nothing to animate.
    const isSettled = heroP >= 0.9;
    if (isSettled && settled) return;
    settled = isSettled;
    if (!layout.img) layout.img = bctx.createImageData(W, H);
    const img = layout.img;
    const px = img.data;
    px.fill(0);
    const t = time / 1000;
    const a = ease(clamp(heroP / 0.72));
    for (const p of particles) {
      const k = ease(clamp((a - p.d) / 0.65));
      // drifting dust when scattered
      const drift = (1 - k) * 18;
      let x = lerp(p.sx, p.tx, k) + Math.sin(t * p.sp + p.ph) * drift;
      let y = lerp(p.sy, p.ty, k) + Math.cos(t * p.sp * 0.8 + p.ph) * drift;
      // cursor pushes assembled particles aside
      const dx = x - mouse.x, dy = y - mouse.y;
      const dist2 = dx * dx + dy * dy;
      if (dist2 < 6400) {
        const f = (1 - Math.sqrt(dist2) / 80) * 22 * k;
        const dd = Math.sqrt(dist2) || 1;
        x += (dx / dd) * f; y += (dy / dd) * f;
      }
      const xi = x | 0, yi = y | 0;
      // particles grow to fill their cell as they land, so no grid gaps show
      const size = k > 0.85 ? layout.step : 2;
      if (xi < 0 || yi < 0 || xi >= W - size || yi >= H - size) continue;
      // pale glowing dust that takes on the photo's colours as it lands
      const r = lerp(255, p.r * 1.08, k), g = lerp(228, p.g * 1.05, k), b = lerp(206, p.b, k);
      // p.fade softens the bottom of the portrait (matches the photo's CSS mask)
      const al = lerp(90 + 60 * Math.sin(t * 2 + p.ph), 255 * p.fade, k);
      for (let oy = 0; oy < size; oy++) {
        let o = ((yi + oy) * W + xi) * 4;
        for (let ox = 0; ox < size; ox++, o += 4) {
          px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = al;
        }
      }
    }
    bctx.putImageData(img, 0, 0);
    // Glow: shrink to 1/4 and scale back up (bilinear upscaling blurs it), far cheaper than ctx.filter blur.
    gctx.clearRect(0, 0, glow.width, glow.height);
    gctx.drawImage(buffer, 0, 0, glow.width, glow.height);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.7;
    ctx.drawImage(glow, 0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(buffer, 0, 0);
    // crisp photo fades in once the particles have landed
    const sharp = clamp((heroP - 0.74) / 0.16);
    photo.style.opacity = sharp.toFixed(3);
    canvas.style.opacity = (1 - sharp).toFixed(3);
  }

  function updateHeroProgress() {
    if (!hero) return;
    const total = hero.offsetHeight - innerHeight;
    heroP = clamp(-hero.getBoundingClientRect().top / total);
    if (hint) hint.style.opacity = heroP > 0.04 ? 0 : 1;
  }

  /* ---------- Work: curved 3D carousel driven by scroll ---------- */
  const work = $('#work');
  const track = $('#track');
  const cards = track ? $$('.card', track) : [];
  const counter = $('#counter');
  const bar = $('#progress');
  const workBg = $('#work-bg');
  let visible = cards;
  let current = 0, target = 0, activeIdx = -1;

  function sizeWork() {
    if (!work) return;
    work.style.height = `${innerHeight * (1 + Math.max(1, visible.length - 1) * 0.55)}px`;
  }
  function workProgress() {
    const total = work.offsetHeight - innerHeight;
    return clamp(-work.getBoundingClientRect().top / total);
  }
  function renderCarousel() {
    if (!visible.length) return;
    const first = visible[0];
    const stepX = visible.length > 1 ? visible[1].offsetLeft - first.offsetLeft : 0;
    track.style.transform = `translate3d(${-current * stepX}px,0,0)`;
    const vw = innerWidth;
    const center = vw / 2;
    let best = 0, bestD = Infinity;
    visible.forEach((c, i) => {
      const cx = c.offsetLeft - current * stepX + c.offsetWidth / 2;
      const d = (cx - center) / vw;            // -1..1 roughly
      const ad = Math.abs(d);
      const rot = clamp(d * -55, -62, 62);
      const z = -Math.pow(ad, 1.3) * 520;
      c.style.transform = `translateZ(${z}px) rotateY(${rot}deg)`;
      c.style.opacity = clamp(1.15 - ad * 0.9, 0.15, 1);
      c.style.zIndex = String(100 - Math.round(ad * 100));
      if (ad < bestD) { bestD = ad; best = i; }
    });
    if (best !== activeIdx) {
      activeIdx = best;
      visible.forEach((c, i) => c.classList.toggle('active', i === best));
      const c = visible[best];
      counter.textContent = `${String(best + 1).padStart(2, '0')} / ${String(visible.length).padStart(2, '0')}`;
      workBg.style.background = `radial-gradient(circle at 30% 40%, ${c.dataset.c2}, transparent 60%), radial-gradient(circle at 70% 60%, ${c.dataset.c1}, transparent 60%)`;
    }
    bar.style.transform = `scaleX(${visible.length > 1 ? current / (visible.length - 1) : 1})`;
  }
  $$('.filters button').forEach((btn) => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    $$('.filters button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    cards.forEach((c) => c.classList.toggle('hidden', f !== 'all' && !c.dataset.cats.split(' ').includes(f)));
    visible = cards.filter((c) => !c.classList.contains('hidden'));
    activeIdx = -1;
    sizeWork();
    window.scrollTo({ top: work.offsetTop, behavior: reduced ? 'auto' : 'smooth' });
    current = target = 0;
  }));
  // Keyboard: focusing a card scrolls it to the centre
  cards.forEach((c) => c.addEventListener('focus', () => {
    const i = visible.indexOf(c);
    if (i < 0) return;
    const total = work.offsetHeight - innerHeight;
    window.scrollTo({ top: work.offsetTop + (visible.length > 1 ? i / (visible.length - 1) : 0) * total, behavior: 'auto' });
  }));

  /* ---------- Main loop ---------- */
  let heroReady = false;
  function frame(time) {
    onScrollHeader();
    updateStatement();
    updateTimeline();
    if (hero && heroReady) {
      updateHeroProgress();
      const r = hero.getBoundingClientRect();
      if (r.bottom > 0) drawHero(time);
    }
    if (work && visible.length) {
      target = workProgress() * (visible.length - 1);
      current = reduced ? target : lerp(current, target, 0.12);
      if (Math.abs(current - target) < 0.0005) current = target;
      renderCarousel();
    }
    requestAnimationFrame(frame);
  }

  function init() {
    sizeWork();
    if (hero && photo) {
      const start = () => {
        if (reduced) {
          // no animation: show the finished portrait straight away
          const l = heroLayout();
          Object.assign(photo.style, { left: `${l.x}px`, top: `${l.y}px`, width: `${l.w}px`, height: `${l.h}px`, opacity: 1 });
          canvas.style.display = 'none';
          hero.style.height = '100vh';
          return;
        }
        buildParticles();
        heroReady = true;
      };
      photo.complete && photo.naturalWidth ? start() : photo.addEventListener('load', start, { once: true });
    }
    requestAnimationFrame(frame);
  }

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      sizeWork();
      if (heroReady) buildParticles();
      activeIdx = -1;
    }, 150);
  });

  if (reduced) $$('svg').forEach((s) => s.pauseAnimations?.());

  /* ---------- Contact form: open the visitor's email app ---------- */
  const form = $('#contact-form');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const subject = `${data.get('topic')} - from ${data.get('name')}`;
    const body = `${data.get('message')}\n\n${data.get('name')}\n${data.get('email')}`;
    window.location.href = `mailto:liliyoumkarim@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    $('#thanks').classList.add('show');
  });

  init();
})();
