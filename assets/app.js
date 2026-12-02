/* ============================================================
   IONO — app.js
   开始界面 / HUD 关卡系统 / 检查点 / 横向图库 / 光标
   ============================================================ */
(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const isMobile = () => window.innerWidth <= 900;

  document.body.classList.add("is-locked");

  /* ── 1. 开始界面 ─────────────────────────────────────────── */
  const boot = $("#boot");
  const bootPct = $("#bootPct");
  const bootBar = $("#bootBar");
  const startBtn = $("#startBtn");
  const scanWipe = $("#scanWipe");
  const beginBtn = $("#beginBtn");
  const replayBtn = $("#replayBtn");
  let ready = false;
  let started = false;

  if (boot) {
    let p = 0;
    const timer = setInterval(() => {
      p += Math.random() * 16 + 6;
      if (p >= 100) {
        p = 100;
        clearInterval(timer);
        ready = true;
        startBtn.classList.add("is-ready");
        startBtn.textContent = "";
        startBtn.insertAdjacentHTML("beforeend", "PRESS START <em>▶</em>");
      }
      bootPct.textContent = String(Math.floor(p)).padStart(2, "0");
      bootBar.style.width = p + "%";
    }, 95);
  }

  function begin() {
    if (!ready || started) return;
    started = true;
    scanWipe.classList.add("is-run");
    boot.classList.add("is-done");
    document.body.classList.remove("is-locked");
    setTimeout(() => {
      document.body.classList.add("is-loaded");
      measurePin();
    }, 260);
    setTimeout(() => {
      boot.remove();
      scanWipe.classList.remove("is-run");
    }, 1000);
  }

  startBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    begin();
  });
  boot?.addEventListener("click", begin);
  document.addEventListener("keydown", (e) => {
    if (!started && (e.key === "Enter" || e.key === " ")) begin();
  });
  $$("[data-cursor]").forEach((el) =>
    el.addEventListener("pointerenter", () => el.classList.add("is-hover"))
  );

  /* ── 2. 标题拆字 ─────────────────────────────────────────── */
  $$("[data-split]").forEach((el) => {
    const text = el.textContent.trim();
    el.setAttribute("aria-label", text);
    el.textContent = "";
    text.split("").forEach((ch, i) => {
      const span = document.createElement("span");
      span.textContent = ch;
      span.setAttribute("aria-hidden", "true");
      span.style.transitionDelay = `${0.15 + i * 0.06}s`;
      el.appendChild(span);
    });
  });

  /* ── 3. 准星光标 ─────────────────────────────────────────── */
  if (fine && !reduced) {
    document.body.classList.add("has-cursor");
    const cursor = $("#cursor");
    const label = $(".cursor__label");
    let tx = innerWidth / 2, ty = innerHeight / 2, cx = tx, cy = ty;
    let tick = 0;

    window.addEventListener("pointermove", (e) => {
      tx = e.clientX;
      ty = e.clientY;
      cursor.style.opacity = 1;
    }, { passive: true });

    const hoverables = "a, button, [data-hover], [data-cursor], .w, .tapecard, .medal, .fan";
    document.addEventListener("pointerover", (e) => {
      const t = e.target.closest(hoverables);
      if (!t) return;
      label.textContent = t.dataset.cursor || (t.classList.contains("w") ? "SCAN" : "INSPECT");
      cursor.classList.add("is-hover");
    });
    document.addEventListener("pointerout", (e) => {
      if (!e.target.closest(hoverables)) return;
      cursor.classList.remove("is-hover");
    });

    (function loop() {
      cx += (tx - cx) * 0.2;
      cy += (ty - cy) * 0.2;
      cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      if (++tick % 6 === 0) {
        // 在橙色结尾段上反色，避免同色看不清
        const under = document.elementFromPoint(tx, ty);
        cursor.classList.toggle("is-invert", !!(under && under.closest(".outro")));
      }
      requestAnimationFrame(loop);
    })();
  }

  /* ── 4. 跑马灯 ───────────────────────────────────────────── */
  const ticker = $("#ticker");
  if (ticker) ticker.innerHTML += ticker.innerHTML;

  /* ── 5. 数字滚动 ─────────────────────────────────────────── */
  function formatNum(v, dec) {
    const fixed = dec ? v.toFixed(dec) : Math.round(v).toString();
    const [int, frac] = fixed.split(".");
    const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return frac ? `${grouped}.${frac}` : grouped;
  }
  function runCounter(el, opts = {}) {
    const target = parseFloat(opts.value !== undefined ? opts.value : el.dataset.count);
    if (!Number.isFinite(target)) return;
    const dec = Number(opts.dec !== undefined ? opts.dec : el.dataset.dec || 0);
    const suffix = opts.suffix !== undefined ? opts.suffix : el.dataset.suffix || "";
    const out = opts.out || el;
    const dur = reduced ? 1 : 1600;
    const t0 = performance.now();
    function tick(now) {
      const p = clamp((now - t0) / dur, 0, 1);
      const v = target * (1 - Math.pow(1 - p, 3));
      out.textContent = formatNum(v, dec) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  function prepareCounters() {
    $$("[data-count]").forEach((el) => {
      if (el.classList.contains("hstat")) return;
      el.textContent = formatNum(0, Number(el.dataset.dec || 0));
    });
    $$(".hstat").forEach((el) => {
      const b = el.querySelector("b");
      if (!b) return;
      b.textContent = formatNum(0, Number(el.dataset.dec || 0)) + (el.dataset.suffix || "");
    });
  }

  /* ── 6. 进场显影 ─────────────────────────────────────────── */
  [".stage__head > *", ".stage__titles", ".stat", ".platform", ".trow", ".medal", ".mini", ".spec", ".hstat", ".tapecard", ".stage__foot"]
    .forEach((sel) => {
      $$(sel).forEach((el, i) => {
        el.setAttribute("data-reveal", "");
        el.style.transitionDelay = `${Math.min(i * 0.05, 0.45)}s`;
      });
    });

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add("in");
        if (el.classList.contains("hstat")) {
          runCounter(el, {
            value: el.dataset.count,
            dec: el.dataset.dec,
            suffix: el.dataset.suffix || "",
            out: el.querySelector("b"),
          });
        } else if (el.hasAttribute("data-count")) {
          runCounter(el);
        }
        io.unobserve(el);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
  );
  $$("[data-reveal], [data-count], .platform, .trow, .chart, .tapecard").forEach((el) => io.observe(el));

  /* ── 7. 菜单 ─────────────────────────────────────────────── */
  const menu = $("#menu");
  const menuBtn = $("#menuBtn");
  const menuClose = $("#menuClose");
  function setMenu(open) {
    if (!menu || !menuBtn) return;
    menu.classList.toggle("is-open", open);
    menu.setAttribute("aria-hidden", String(!open));
    menuBtn.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("is-locked", open);
  }
  menuBtn?.addEventListener("click", () => setMenu(true));
  menuClose?.addEventListener("click", () => setMenu(false));
  $$(".menu__links a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu?.classList.contains("is-open")) setMenu(false);
  });

  /* ── 8. 滚动 / HUD / 横向图库 ────────────────────────────── */
  const nav = $("#nav");
  const scrollBar = $("#scrollBar");
  const progressPct = $("#progressPct");
  const hudXp = $("#hudXp");
  const hudLevel = $("#hudLevel");
  const hudStage = $("#hudStage");
  const hudCollected = $("#hudCollected");
  const menuCollected = $("#menuCollected");
  const toasts = $("#toasts");
  const docH = () => document.documentElement.scrollHeight - innerHeight;

  const pinEl = $(".pin");
  const pinTrack = $("#pinTrack");
  const pinStage = $(".pin__stage");
  let pin = { top: 0, range: 1, max: 0 };

  let stmt = null; // 保留空位，避免旧逻辑

  /* 每个关卡前插入一页留白，过渡动画在留白页上完成 */
  function addGap(before, tag, label, quote) {
    if (!before || !before.parentNode) return;
    const g = document.createElement("div");
    g.className = "stage-gap";
    g.setAttribute("aria-hidden", "true");
    g.innerHTML = `<div class="gap__pin">
      <div class="gap__speed"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="gap__num">
        <span class="gap__num-ghost">${tag}</span>
        <span class="gap__num-cyan">${tag}</span>
        <span class="gap__num-line">${tag}</span>
      </div>
      <div class="gap__quote">${quote || ""}</div>
      <div class="gap__label mono">${label}</div>
      <div class="gap__rewind mono">T-03.00</div>
      <div class="gap__meta mono"><span>SCROLL TO CONTINUE</span><span class="gap__pct">000%</span></div>
      <div class="gap__bar"><i></i></div>
    </div>`;
    before.parentNode.insertBefore(g, before);
  }
  const GAP_QUOTES = {
    1: "Just give me one more minute",
    2: "What else",
    3: "Feels like I can't let it all go.",
    4: "qwq",
    5: "Not enough",
    6: "Come on",
  };
  $$("section[data-stage]").forEach((sec) => {
    const n = String(sec.dataset.stage).padStart(2, "0");
    addGap(sec, n, `STANDBY — STAGE ${n} / ${sec.dataset.name || ""}`, GAP_QUOTES[Number(n)]);
  });
  addGap($("#vault"), "B", "STANDBY — BONUS VAULT", "60%的日常");
  const gaps = $$(".stage-gap");

  const stages = $$("section[data-stage]").map((el) => ({
    el,
    idx: Number(el.dataset.stage),
    name: el.dataset.name,
  }));
  const collected = new Set();
  let activeStage = 0;

  function measurePin() {
    if (!pinEl || !pinTrack || !pinStage || isMobile() || reduced) {
      pin.top = 0;
      pin.range = 1;
      pin.max = 0;
      if (pinEl) pinEl.style.height = "";
      return;
    }
    pin.top = pinEl.getBoundingClientRect().top + scrollY;
    pin.max = Math.max(0, pinTrack.scrollWidth - pinStage.clientWidth);
    pinEl.style.height = `${Math.round(pinStage.offsetHeight + pin.max * 1.08)}px`;
    pin.range = Math.max(1, pinEl.offsetHeight - innerHeight);
  }

  function showToast(idx, name) {
    if (!toasts) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `<span class="toast__icon">◆</span><span class="toast__txt"><b>CHECKPOINT ${String(idx).padStart(2, "0")}</b><span>${name} — 已记录</span></span>`;
    toasts.appendChild(el);
    requestAnimationFrame(() => el.classList.add("is-in"));
    while (toasts.children.length > 2) toasts.firstElementChild.remove();
    setTimeout(() => {
      el.classList.remove("is-in");
      setTimeout(() => el.remove(), 500);
    }, 2800);
  }

  function collect(idx, name) {
    if (!started || collected.has(idx)) return;
    collected.add(idx);
    const n = String(collected.size).padStart(2, "0");
    if (hudCollected) hudCollected.textContent = `${n} / 06`;
    if (menuCollected) menuCollected.textContent = n;
    showToast(idx, name);
    if (collected.size === stages.length) {
      setTimeout(() => {
        if (!toasts) return;
        const el = document.createElement("div");
        el.className = "toast toast--rank";
        el.innerHTML = `<span class="toast__icon">★</span><span class="toast__txt"><b>S RANK — ALL CLEAR</b><span>06 / 06 CHECKPOINTS COLLECTED</span></span>`;
        toasts.appendChild(el);
        requestAnimationFrame(() => el.classList.add("is-in"));
        setTimeout(() => {
          el.classList.remove("is-in");
          setTimeout(() => el.remove(), 500);
        }, 5000);
      }, 900);
    }
  }

  const reels = $$(".reel svg");
  const heroTitle = $(".hero__title");
  const coverfan = $("#coverfan");
  const beginEl = $("#beginBtn");
  let reelAngle = 0;
  let lastY = scrollY;
  let targetX = 0;
  let currentX = 0;
  if (!reduced) reels.forEach((svg) => (svg.style.animation = "none"));

  /* 关卡过渡：由滚动进度驱动，滚多少走多少，停下即暂停 */
  const trEl = $("#tr");
  const trLabel = $("#trLabel");
  let trCur = null;
  let trRanges = [];
  function mountTr(n) {
    if (!trEl) return [];
    trEl.className = "tr";
    void trEl.offsetWidth;
    trEl.classList.add("tr--" + n);
    const anims = trEl.getAnimations({ subtree: true });
    anims.forEach((a) => {
      a.pause();
      a.currentTime = 0;
    });
    return anims;
  }
  function unmountTr() {
    if (trEl) trEl.className = "tr";
    if (trLabel) trLabel.textContent = "";
    document.body.classList.remove("is-tr");
    trCur = null;
  }
  function measureTr() {
    const vh = innerHeight;
    trRanges = [];
    const put = (gapEl, n) => {
      if (!gapEl) return;
      const gTop = gapEl.offsetTop;
      const gH = gapEl.offsetHeight;
      // 过渡在留白页完全滚出、下一页刚好占满视口时结束
      trRanges.push({ n, start: gTop + vh * 0.01, end: gTop + gH });
    };
    stages.forEach((s) => put(s.el.previousElementSibling, s.idx));
    if (vaultEl) put(vaultEl.previousElementSibling, 7);
  }
  function updateTr(y) {
    if (!trEl || reduced || !trRanges.length) return;
    let best = null;
    for (const r of trRanges) {
      if (y < r.start || y > r.end) continue;
      const p = (y - r.start) / (r.end - r.start);
      if (!best || Math.abs(p - 0.5) < Math.abs(best.p - 0.5)) best = { n: r.n, p };
    }
    if (!best) {
      if (trCur) unmountTr();
      return;
    }
    if (!trCur || trCur.n !== best.n) {
      unmountTr();
      trCur = { n: best.n, anims: mountTr(best.n) };
      if (trLabel) {
        const st = stages.find((s) => s.idx === best.n);
        trLabel.textContent = st ? `STAGE ${String(st.idx).padStart(2, "0")} — ${st.name}` : "BONUS — MEMORY VAULT";
      }
      document.body.classList.add("is-tr");
    }
    trEl.classList.toggle("is-cover", best.p > 0.42 && best.p < 0.92);
    for (const a of trCur.anims) {
      const d = (a.effect && a.effect.getTiming().duration) || 600;
      a.currentTime = Math.max(0, Math.min(d, best.p * d));
    }
  }

  let scrollMontage = () => {};
  let layoutMontage = () => {};

  function frame() {
    const y = scrollY;
    const progress = clamp(y / Math.max(1, docH()), 0, 1);
    const delta = y - lastY;
    lastY = y;

    nav?.classList.toggle("is-solid", y > 24);
    if (scrollBar) scrollBar.style.transform = `scaleX(${progress})`;
    if (hudXp) hudXp.style.transform = `scaleX(${progress})`;
    if (progressPct) progressPct.textContent = String(Math.round(progress * 100)).padStart(2, "0");

    // 当前关卡
    let cur = 0;
    for (const s of stages) {
      if (s.el.getBoundingClientRect().top < innerHeight * 0.55) cur = s;
    }
    if (cur && cur.idx !== activeStage) {
      activeStage = cur.idx;
      if (hudStage) hudStage.textContent = `STAGE ${String(cur.idx).padStart(2, "0")} — ${cur.name}`;
      $$(".nav__links a").forEach((a) => a.classList.toggle("is-active", Number(a.dataset.stageLink) === cur.idx - 1));
      collect(cur.idx, cur.name);
      if (hudLevel) hudLevel.textContent = String(15 + collected.size).padStart(2, "0");
    }
    if (!cur && activeStage !== 0) {
      activeStage = 0;
      if (hudStage) hudStage.textContent = "STAGE 00 — START";
      $$(".nav__links a").forEach((a) => a.classList.remove("is-active"));
    }
    if (progress > 0.985 && hudStage) {
      hudStage.textContent = "SIDE A — END OF TAPE";
    }

    // 横向图库
    if (pinEl && !isMobile() && !reduced) {
      const p = clamp((y - pin.top) / pin.range, 0, 1);
      targetX = -p * pin.max;
      currentX += (targetX - currentX) * 0.12;
      if (Math.abs(targetX - currentX) < 0.1) currentX = targetX;
      if (pinTrack) pinTrack.style.transform = `translate3d(${currentX}px, 0, 0)`;
    }

    // Hero 视差
    if (!reduced && y < innerHeight * 1.1) {
      const hp = clamp(y / innerHeight, 0, 1);
      if (heroTitle) heroTitle.style.transform = `translate3d(0, ${hp * 26}px, 0)`;
      if (coverfan) coverfan.style.setProperty("--lift", `${-hp * 30}px`);
    }

    // 记忆碎片蒙太奇
    scrollMontage();

    // 留白页：锁定式过渡舱
    for (const g of gaps) {
      const r = g.getBoundingClientRect();
      if (r.bottom < -240 || r.top > innerHeight + 240) continue;
      const total = Math.max(1, g.offsetHeight - innerHeight);
      const p = Math.min(1, Math.max(0, -r.top / total));
      g.style.setProperty("--p", p.toFixed(4));
      // 涂鸦轮廓：开始滚动这一页时快速闪一次，退出后重新武装
      if (p < 0.006) g.dataset.armed = "1";
      if (p > 0.02 && g.dataset.armed === "1") {
        g.dataset.armed = "0";
        g.classList.add("is-flash");
        clearTimeout(g._ft);
        g._ft = setTimeout(() => g.classList.remove("is-flash"), 520);
      }
      const pct = g.querySelector(".gap__pct");
      if (pct) pct.textContent = String(Math.round(p * 100)).padStart(3, "0") + "%";
      const rw = g.querySelector(".gap__rewind");
      if (rw) rw.textContent = "T-" + (3 - p * 3).toFixed(2);
    }

    // 关卡过渡：随滚动进度 scrub
    updateTr(y);

    if (!reduced) {
      reelAngle += 0.32 + Math.min(Math.abs(delta) * 0.22, 18);
      reels.forEach((svg, i) => {
        svg.style.transform = `rotate(${reelAngle * (i % 2 === 0 ? 1 : -1)}deg)`;
      });
    }

    requestAnimationFrame(frame);
  }

  /* ── 9. 游戏档案弹层 ────────────────────────────────────── */
  const gfile = $("#gfile");
  const gfileImg = $("#gfileImg");
  const gfileNo = $("#gfileNo");
  const gfileTitle = $("#gfileTitle");
  const gfileHours = $("#gfileHours");
  const gfileAchv = $("#gfileAchv");
  const gfilePlat = $("#gfilePlat");
  const gfileTags = $("#gfileTags");
  const gfileBar = $("#gfileBar");

  function openGfile(card) {
    if (!gfile) return;
    gfileImg.src = card.dataset.cover;
    gfileImg.alt = card.dataset.title;
    gfileNo.textContent = card.dataset.index;
    gfileTitle.textContent = card.dataset.title;
    gfileHours.textContent = card.dataset.hours;
    gfileAchv.textContent = card.dataset.achv;
    gfilePlat.textContent = card.dataset.platform;
    gfileTags.textContent = card.dataset.tags;
    const pct = Math.min(100, Math.round((parseFloat(card.dataset.hours) / 322) * 100));
    gfile.style.setProperty("--gp", pct + "%");
    gfile.classList.add("is-open");
    gfile.setAttribute("aria-hidden", "false");
    document.body.classList.add("is-locked");
    requestAnimationFrame(() => (gfileBar.style.width = pct + "%"));
  }
  function closeGfile() {
    if (!gfile) return;
    gfile.classList.remove("is-open");
    gfile.setAttribute("aria-hidden", "true");
    document.body.classList.remove("is-locked");
  }
  $$(".tapecard").forEach((card) => {
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `查看 ${card.dataset.title} 档案`);
    card.addEventListener("click", () => openGfile(card));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openGfile(card);
      }
    });
  });
  $$("[data-close]").forEach((el) => el.addEventListener("click", closeGfile));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && gfile?.classList.contains("is-open")) closeGfile();
  });

  /* ── 10. 偏好词云 ────────────────────────────────────────── */  const cloud = $("#wordcloud");
  const focusWord = $("#focusWord");
  if (cloud && focusWord) {
    const words = $$(".w", cloud);
    const setFocus = (text) => {
      if (focusWord.textContent === text) return;
      focusWord.classList.add("is-swap");
      setTimeout(() => {
        focusWord.textContent = text;
        focusWord.classList.remove("is-swap");
      }, 150);
    };
    words.forEach((w) => {
      w.addEventListener("pointerenter", () => {
        setFocus(w.textContent.trim());
        cloud.classList.add("is-dim");
        words.forEach((o) => o.classList.toggle("is-on", o === w));
      });
      w.addEventListener("pointerleave", () => {
        cloud.classList.remove("is-dim");
        words.forEach((o) => o.classList.remove("is-on"));
      });
    });
  }

  /* ── 10. 图片视差 / 磁吸按钮 ─────────────────────────────── */
  if (fine && !reduced) {
    $$(".tapecard").forEach((card) => {
      const img = card.querySelector("img");
      if (!img) return;
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        img.style.transform = `scale(1.09) translate(${nx * 12}px, ${ny * 12}px)`;
      });
      card.addEventListener("pointerleave", () => (img.style.transform = ""));
    });

    if (coverfan) {
      coverfan.addEventListener("pointermove", (e) => {
        const r = coverfan.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        coverfan.style.transform = `translate(${nx * 16}px, calc(-52% + ${ny * 12}px))`;
      });
      coverfan.addEventListener("pointerleave", () => {
        coverfan.style.transform = "";
      });
    }

    const magnet = (el, strength = 8) => {
      if (!el) return;
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const dx = ((e.clientX - r.left) / r.width - 0.5) * strength;
        const dy = ((e.clientY - r.top) / r.height - 0.5) * strength;
        el.style.transform = `translate(${dx}px, ${dy}px)`;
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    };
    magnet(beginEl, 10);
    magnet($("#startBtn"), 10);
  }

  /* ── 11. 重玩 / 进入第一关 ───────────────────────────────── */
  replayBtn?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  });
  /* 自动缓速播放：点击 BEGIN RUN 后页面缓慢向下滚动，用户一动鼠标/点击即停 */
  let autoRaf = 0;
  let autoPrev = 0;
  let autoOn = false;
  const autoOff = () => {
    autoOn = false;
    if (autoRaf) cancelAnimationFrame(autoRaf);
    autoRaf = 0;
    ["pointermove", "pointerdown", "wheel", "touchstart", "keydown"].forEach((t) =>
      window.removeEventListener(t, autoOff, true)
    );
  };
  const autoPlay = () => {
    if (reduced || autoOn) return;
    autoOn = true;
    ["pointermove", "pointerdown", "wheel", "touchstart", "keydown"].forEach((t) =>
      window.addEventListener(t, autoOff, { passive: true, capture: true })
    );
    autoPrev = performance.now();
    const step = (now) => {
      if (!autoOn) return;
      const dt = Math.min(64, now - autoPrev);
      autoPrev = now;
      if (scrollY >= document.documentElement.scrollHeight - innerHeight - 1) {
        autoOff();
        return;
      }
      window.scrollTo({ top: scrollY + (innerHeight * 0.18 * dt) / 1000, behavior: "instant" });
      autoRaf = requestAnimationFrame(step);
    };
    autoRaf = requestAnimationFrame(step);
  };
  beginBtn?.addEventListener("click", autoPlay);

  /* ── 11.5 记忆碎片库 ─────────────────────────────────────── */
  const vaultEl = $("#vault");
  const vaultField = $("#vaultField");
  const frags = $$(".frag");
  const fragCount = $("#fragCount");
  const shuffleBtn = $("#shuffleBtn");
  const pview = $("#pview");
  const pvImg = $("#pvImg");
  const pvNo = $("#pvNo");
  const pvTotal = $("#pvTotal");
  const pvRail = $("#pvRail");
  const pvPrev = $("#pvPrev");
  const pvNext = $("#pvNext");
  const seen = new Set();
  let pvIndex = 0;

  if (frags.length) {
    /* 蒙太奇布局：25 张照片散布在 3D 景深中，随滚动快速掠过 */
    const layers = [];
    scrollMontage = function () {
      if (!vaultEl || !layers.length) return;
      const r = vaultEl.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      const total = Math.max(1, vaultEl.offsetHeight - innerHeight);
      const p = Math.min(1, Math.max(0, -r.top / total));
      layers.forEach((L) => {
        const z = L.z0 + p * 3300;
        const op = z < -2560 ? 0 : z > 140 ? Math.max(0, 1 - (z - 140) / 170) : 1;
        L.el.style.transform = `translate(-50%, -50%) translate3d(${L.x.toFixed(1)}px, ${L.y.toFixed(
          1
        )}px, ${Math.round(z)}px) rotate(${L.rot}deg)`;
        L.el.style.opacity = op;
        L.el.style.zIndex = String(Math.round((z + 3000) / 10));
      });
    };
    layoutMontage = function () {
      if (!vaultField) return;
      const m = innerWidth < 720;
      const W = vaultField.clientWidth;
      const H = vaultField.clientHeight;
      layers.length = 0;
      frags.forEach((f, i) => {
        const ang = i * 2.399963;
        const rad = 0.34 + (((i * 7) % 11) / 11) * 0.78;
        const w = m ? 104 + (i % 3) * 22 : 198 + (i % 4) * 44;
        f.style.width = w + "px";
        layers.push({
          el: f,
          x: Math.cos(ang) * rad * W * 0.5,
          y: Math.sin(ang) * rad * H * 0.46,
          z0: -2780 + (i / frags.length) * 2660,
          rot: ((i * 37) % 13) - 6,
        });
        f.classList.add("is-in");
      });
      scrollMontage();
    };
    layoutMontage();

    const setCount = () => {
      if (fragCount) fragCount.textContent = String(seen.size).padStart(2, "0");
    };

    // 查看器
    function renderPview(i) {
      pvIndex = (i + frags.length) % frags.length;
      const f = frags[pvIndex];
      const src = f.querySelector("img")?.getAttribute("src");
      if (pvImg && src) {
        pvImg.src = src;
        pvImg.alt = `记忆碎片 ${f.dataset.i}`;
      }
      if (pvNo) pvNo.textContent = f.dataset.i;
      if (pvTotal) pvTotal.textContent = String(frags.length);
      if (pvRail) pvRail.style.width = `${((pvIndex + 1) / frags.length) * 100}%`;
      // 预取相邻
      [pvIndex - 1, pvIndex + 1].forEach((n) => {
        const g = frags[(n + frags.length) % frags.length];
        const s = g?.querySelector("img")?.getAttribute("src");
        if (s) new Image().src = s;
      });
    }
    function openPview(f) {
      if (!pview) return;
      renderPview(frags.indexOf(f));
      pview.classList.add("is-open");
      pview.setAttribute("aria-hidden", "false");
      document.body.classList.add("is-locked");
      if (!seen.has(f)) {
        seen.add(f);
        f.classList.add("is-seen");
        setCount();
        if (seen.size === frags.length) {
          setTimeout(() => {
            if (!toasts) return;
            const el = document.createElement("div");
            el.className = "toast toast--rank";
            el.innerHTML = `<span class="toast__icon">★</span><span class="toast__txt"><b>VAULT CLEAR</b><span>${frags.length} / ${frags.length} FRAGMENTS INSPECTED</span></span>`;
            toasts.appendChild(el);
            requestAnimationFrame(() => el.classList.add("is-in"));
            setTimeout(() => {
              el.classList.remove("is-in");
              setTimeout(() => el.remove(), 500);
            }, 5000);
          }, 700);
        }
      }
    }
    function closePview() {
      if (!pview) return;
      pview.classList.remove("is-open");
      pview.setAttribute("aria-hidden", "true");
      document.body.classList.remove("is-locked");
    }
    $$("[data-pview-close]").forEach((el) => el.addEventListener("click", closePview));
    pvPrev?.addEventListener("click", () => renderPview(pvIndex - 1));
    pvNext?.addEventListener("click", () => renderPview(pvIndex + 1));
    document.addEventListener("keydown", (e) => {
      if (!pview?.classList.contains("is-open")) return;
      if (e.key === "Escape") closePview();
      if (e.key === "ArrowLeft") renderPview(pvIndex - 1);
      if (e.key === "ArrowRight") renderPview(pvIndex + 1);
    });

    // 掠过中的碎片也可以点击查看
    frags.forEach((f) => {
      f.tabIndex = 0;
      f.setAttribute("role", "button");
      f.setAttribute("aria-label", `查看记忆碎片 ${f.dataset.i}`);
      f.addEventListener("click", () => openPview(f));
      f.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openPview(f);
        }
      });
    });

    // 重新排列（打乱景深顺序）
    shuffleBtn?.addEventListener("click", () => {
      frags.forEach((f) => {
        f.style.transition = "transform 0.6s var(--ease-out), opacity 0.6s";
        setTimeout(() => (f.style.transition = ""), 700);
      });
      layers.forEach((L, i) => {
        const n = (i * 7 + Math.floor(Math.random() * 9)) % frags.length;
        L.z0 = -2780 + (n / frags.length) * 2660;
        L.x = (Math.random() * 2 - 1) * vaultField.clientWidth * 0.28;
        L.y = (Math.random() * 2 - 1) * vaultField.clientHeight * 0.26;
      });
      scrollMontage();
    });

    setCount();
  }

  /* ── 11.6 常玩游戏图集 ───────────────────────────────────── */
  const gview = $("#gview");
  const gvImg = $("#gvImg");
  const gvName = $("#gvName");
  const gvNo = $("#gvNo");
  const gvTotal = $("#gvTotal");
  const gvThumbs = $("#gvThumbs");
  const gvPrev = $("#gvPrev");
  const gvNext = $("#gvNext");
  let gvList = [];
  let gvIndex = 0;

  function galleryOf(card) {
    const key = card.dataset.gallery;
    const n = Number(card.dataset.shots) || 1;
    if (!key) return [];
    return Array.from({ length: n }, (_, i) => `assets/showcase/${key}-${i + 1}.webp`);
  }
  function renderGv(i) {
    if (!gvList.length) return;
    gvIndex = (i + gvList.length) % gvList.length;
    gvImg.src = gvList[gvIndex];
    gvImg.alt = `${gvName.textContent} 图片 ${gvIndex + 1}`;
    gvNo.textContent = String(gvIndex + 1).padStart(2, "0");
    gvTotal.textContent = String(gvList.length).padStart(2, "0");
    Array.from(gvThumbs.children).forEach((t, k) => t.classList.toggle("is-on", k === gvIndex));
    const on = gvThumbs.querySelector(".gview__thumb.is-on");
    if (on) on.scrollIntoView({ block: "nearest", inline: "center" });
    [gvIndex - 1, gvIndex + 1].forEach((k) => {
      const src = gvList[(k + gvList.length) % gvList.length];
      if (src) new Image().src = src;
    });
  }
  function openGv(card) {
    if (!gview) return;
    gvList = galleryOf(card);
    if (!gvList.length) return;
    gvName.textContent = card.dataset.game || "";
    gvThumbs.innerHTML = "";
    gvList.forEach((src, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gview__thumb";
      b.setAttribute("aria-label", `第 ${i + 1} 张`);
      const im = document.createElement("img");
      im.src = src;
      im.alt = "";
      im.loading = "lazy";
      b.appendChild(im);
      b.addEventListener("click", () => renderGv(i));
      gvThumbs.appendChild(b);
    });
    gview.classList.add("is-open");
    gview.setAttribute("aria-hidden", "false");
    document.body.classList.add("is-locked");
    renderGv(0);
  }
  function closeGv() {
    if (!gview) return;
    gview.classList.remove("is-open");
    gview.setAttribute("aria-hidden", "true");
    document.body.classList.remove("is-locked");
  }
  $$("[data-gview-close]").forEach((el) => el.addEventListener("click", closeGv));
  gvPrev?.addEventListener("click", () => renderGv(gvIndex - 1));
  gvNext?.addEventListener("click", () => renderGv(gvIndex + 1));
  document.addEventListener("keydown", (e) => {
    if (!gview?.classList.contains("is-open")) return;
    if (e.key === "Escape") closeGv();
    if (e.key === "ArrowLeft") renderGv(gvIndex - 1);
    if (e.key === "ArrowRight") renderGv(gvIndex + 1);
  });
  $$(".gcard").forEach((card) => {
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `查看 ${card.dataset.game || ""} 全部图片`);
    card.addEventListener("click", () => openGv(card));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openGv(card);
      }
    });
  });

  /* ── 12. 事件 ─────────────────────────────────────────────── */
  let rt;
  addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      measurePin();
      layoutMontage();
      measureTr();
    }, 180);
  }, { passive: true });

  addEventListener("load", () => {
    measurePin();
    measureTr();
  });
  setTimeout(() => {
    measurePin();
    measureTr();
  }, 700);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      lastY = scrollY;
      measurePin();
      measureTr();
    }
  });

  prepareCounters();
  measurePin();
  measureTr();
  requestAnimationFrame(frame);
})();
