(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const pricing = $("#pricing");
  if (pricing && window.M2MT_SITE_CONFIG?.showPricing === true) pricing.hidden = false;

  // Nav state, mobile CTA, active section link
  const nav = $(".nav"), mcta = $(".mobile-cta"), access = $("#access");
  const onScroll = () => {
    nav.classList.toggle("scrolled", scrollY > 20);
    const nearEnd = access.getBoundingClientRect().top < innerHeight;
    mcta.classList.toggle("show", scrollY > innerHeight * 0.8 && !nearEnd);
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const links = $$(".nav nav a");
  const sio = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) links.forEach((a) => a.classList.toggle("on", a.hash === "#" + e.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  links.forEach((a) => { const s = $(a.hash); if (s) sio.observe(s); });

  // Reveal on scroll, staggered within a group
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const sibs = [...e.target.parentElement.children].filter((c) => c.classList.contains("reveal"));
    e.target.style.transitionDelay = Math.min(sibs.indexOf(e.target), 6) * 70 + "ms";
    e.target.classList.add("in");
    io.unobserve(e.target);
  }), { threshold: 0.12 });
  $$(".reveal").forEach((el) => io.observe(el));

  // Hero toasts: one after another, looping
  const toasts = $$(".toast");
  if (!reduce && toasts.length) {
    let i = 0;
    const next = () => {
      const t = toasts[i % toasts.length];
      t.classList.remove("show"); void t.offsetWidth; t.classList.add("show");
      i++;
    };
    setTimeout(() => { next(); setInterval(next, 1700); }, 900);
  }

  // Hero parallax
  const art = $(".hero-art");
  if (art && !reduce && matchMedia("(pointer:fine)").matches) {
    const win = $(".window", art), ch = $(".hero-char", art);
    addEventListener("pointermove", (e) => {
      const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
      win.style.transform = `perspective(1600px) rotateY(${-16 + x * 6}deg) rotateX(${5 - y * 4}deg)`;
      ch.style.transform = `translate(${x * -16}px, ${y * -8}px)`;
    }, { passive: true });
  }

  // Bento spotlight follows the cursor
  $$(".tile").forEach((t) => t.addEventListener("pointermove", (e) => {
    const r = t.getBoundingClientRect();
    t.style.setProperty("--mx", e.clientX - r.left + "px");
    t.style.setProperty("--my", e.clientY - r.top + "px");
  }));

  // Typed notice and counter, started when visible
  const once = (el, fn) => {
    const o = new IntersectionObserver((es) => { if (es[0].isIntersecting) { fn(); o.disconnect(); } }, { threshold: 0.5 });
    o.observe(el);
  };
  $$(".type").forEach((el) => {
    const text = el.dataset.text;
    if (reduce) { el.textContent = text; return; }
    once(el, () => {
      let n = 0;
      const step = () => {
        el.textContent = text.slice(0, n);
        if (n++ < text.length) setTimeout(step, 45);
        else setTimeout(() => { n = 0; step(); }, 3200);
      };
      step();
    });
  });
  $$(".count").forEach((el) => {
    const to = parseFloat(el.dataset.to);
    if (reduce) { el.textContent = to.toFixed(1); return; }
    once(el, () => {
      const t0 = performance.now(), d = 1400;
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / d), v = to * (1 - Math.pow(1 - p, 3));
        el.textContent = v.toFixed(1);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  });

  // Demo phones: muted preview while visible
  const vio = new IntersectionObserver((entries) => entries.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting && !reduce) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause();
  }), { threshold: 0.6 });
  $$(".phone video").forEach((v) => vio.observe(v));
  const reel = $("#reel");
  $$(".reel-nav .round").forEach((b) => b.addEventListener("click", () =>
    reel.scrollBy({ left: +b.dataset.dir * 544, behavior: reduce ? "auto" : "smooth" })));

  // Lightbox with sound
  const box = $("#lightbox"), lv = $("#lightbox-video");
  const open = (name) => {
    lv.src = `assets/clips/${name}-sound.mp4`;
    lv.poster = `assets/clips/${name}.jpg`;
    box.showModal();
    lv.muted = false;
    lv.play().catch(() => {});
  };
  const close = () => { lv.pause(); lv.removeAttribute("src"); lv.load(); box.close(); };
  $$("[data-video]").forEach((b) => b.addEventListener("click", () => open(b.dataset.video)));
  $(".close", box).addEventListener("click", close);
  box.addEventListener("click", (e) => { if (e.target === box) close(); });
  box.addEventListener("cancel", (e) => { e.preventDefault(); close(); });

  // Tool tabs
  const tabs = $$(".tabs button");
  tabs.forEach((t) => t.addEventListener("click", () => {
    tabs.forEach((x) => x.setAttribute("aria-selected", x === t));
    $$(".chip-set").forEach((s) => {
      s.hidden = s.dataset.group !== t.dataset.group;
      if (!s.hidden) $$("span", s).forEach((c, i) => { c.style.animationDelay = i * 35 + "ms"; c.style.animationName = "none"; void c.offsetWidth; c.style.animationName = ""; });
    });
  }));

  // Latest TikToks from assets/tiktok.json (newest first); section stays hidden while empty
  const tt = $("#tiktok"), row = $("#tt-row");
  if (tt && row) fetch("assets/tiktok.json", { cache: "no-cache" }).then((r) => r.ok ? r.json() : []).then((list) => {
    if (!Array.isArray(list) || !list.length) return;
    list.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 8).forEach((v) => {
      if (!/^https:\/\/www\.tiktok\.com\/@metin2multitool\/video\/\d+$/.test(v.url || "")) return;
      const a = document.createElement("a");
      a.className = "tt-card"; a.href = v.url; a.target = "_blank"; a.rel = "noopener";
      const img = document.createElement("img");
      const cover = /^assets\/tiktok\/[a-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(v.cover || "") ? v.cover : "assets/icon/icon-512.png";
      img.src = cover; img.alt = ""; img.loading = "lazy";
      const cap = document.createElement("span"); cap.className = "tt-cap"; cap.textContent = v.title || "Watch on TikTok";
      if (v.date) { const d = document.createElement("small"); d.textContent = new Date(v.date + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }); cap.appendChild(d); }
      a.append(img, cap); row.appendChild(a);
    });
    if (row.children.length) tt.hidden = false;
  }).catch(() => {});

  // Embers
  const c = $("#embers");
  if (!c || reduce) return;
  const ctx = c.getContext("2d");
  let w, h, dpr, parts = [];
  const spawn = (any) => ({
    x: Math.random() * w, y: any ? Math.random() * h : h + 10,
    r: (Math.random() * 1.6 + 0.5) * dpr, vy: (Math.random() * 0.45 + 0.15) * dpr,
    vx: (Math.random() - 0.5) * 0.3 * dpr, a: Math.random() * 0.55 + 0.2,
    hue: Math.random() < 0.7 ? 268 : 210, t: Math.random() * 100
  });
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = c.width = innerWidth * dpr; h = c.height = innerHeight * dpr;
    parts = Array.from({ length: Math.round(Math.min(60, innerWidth / 24)) }, () => spawn(true));
  };
  let running = true;
  document.addEventListener("visibilitychange", () => { running = !document.hidden; if (running) requestAnimationFrame(tick); });
  const tick = () => {
    if (!running) return;
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.t += 0.02; p.y -= p.vy; p.x += p.vx + Math.sin(p.t) * 0.25 * dpr;
      if (p.y < -10) Object.assign(p, spawn(false));
      ctx.beginPath();
      ctx.fillStyle = `hsla(${p.hue},90%,70%,${p.a * (0.6 + 0.4 * Math.sin(p.t * 2))})`;
      ctx.shadowBlur = 8 * dpr; ctx.shadowColor = `hsla(${p.hue},90%,65%,.8)`;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(tick);
  };
  addEventListener("resize", resize);
  resize(); tick();
})();
