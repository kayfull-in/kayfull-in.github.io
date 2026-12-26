/* ============================================================================
   KAYFULL.IN — Интерактивность, перевод RU/EN, галерея и движок рекламы РСЯ
   ============================================================================ */

(function () {
  "use strict";

  const config = window.SITE_CONFIG || {};
  const apps = window.APPS_DATA || [];
  const guides = window.GUIDES_DATA || [];
  const translations = window.UI_TRANSLATIONS || {};

  const state = {
    lang: "ru",
    filter: "all",
    search: "",
    activeModalApp: null,
    activeGuideId: null,
    activePrivacy: false,
    galleryIndex: 0
  };

  // Восстановление сохранённого языка
  try {
    const savedLang = localStorage.getItem("kd_site_lang");
    if (savedLang === "ru" || savedLang === "en") {
      state.lang = savedLang;
    }
  } catch (_) {}

  function t(key) {
    return (translations[state.lang] && translations[state.lang][key]) || translations.ru[key] || key;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* --------------------------------------------------------------------------
     ПРИМЕНЕНИЕ ПЕРЕВОДА И СТАТИЧЕСКОГО ТЕКСТА
     -------------------------------------------------------------------------- */

  function applyLanguage() {
    document.documentElement.lang = state.lang;
    document.title = t("pageTitle");

    // Переключатель RU / EN
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      const isCurrent = btn.dataset.lang === state.lang;
      btn.classList.toggle("active", isCurrent);
      btn.setAttribute("aria-pressed", String(isCurrent));
    });

    // Элементы с data-i18n
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = t(key);
    });

    // Плейсхолдеры
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      el.setAttribute("placeholder", t(key));
    });

    renderHeroShowcase();
    renderFilterCounts();
    renderApps();
    renderGuides();
    renderAdPlaceholders();

    // Если открыто модальное окно — перерисуем его на выбранном языке
    if (state.activeModalApp) {
      openAppModal(state.activeModalApp, state.galleryIndex);
    } else if (state.activeGuideId) {
      openGuideModal(state.activeGuideId);
    } else if (state.activePrivacy) {
      openPrivacyModal();
    }
  }

  /* --------------------------------------------------------------------------
     ВИТРИНА В HERO-БЛОКЕ
     -------------------------------------------------------------------------- */

  function renderHeroShowcase() {
    const container = document.getElementById("heroShowcaseGrid");
    if (!container) return;

    const featured = apps.slice(0, 6);
    container.innerHTML = featured
      .map((app) => {
        const loc = app[state.lang];
        return `
          <button type="button" class="showcase-mini" data-open-app="${escapeHtml(app.id)}" aria-label="${escapeHtml(loc.title)}">
            <img src="${escapeHtml(app.icon)}" alt="${escapeHtml(loc.title)}" loading="eager" />
            <div class="showcase-mini-info">
              <div class="showcase-mini-title">${escapeHtml(loc.title)}</div>
              <div class="showcase-mini-cat">${escapeHtml(loc.categoryLabel)}</div>
            </div>
          </button>
        `;
      })
      .join("");

    container.querySelectorAll("[data-open-app]").forEach((btn) => {
      btn.addEventListener("click", () => openAppModal(btn.dataset.openApp, 0));
    });
  }

  /* --------------------------------------------------------------------------
     СЧЁТЧИКИ ФИЛЬТРОВ И СЕТКА ПРИЛОЖЕНИЙ
     -------------------------------------------------------------------------- */

  function renderFilterCounts() {
    const allCount = apps.length;
    const gamesCount = apps.filter((a) => a.category === "games").length;
    const toolsCount = apps.filter((a) => a.category === "tools").length;

    const setCount = (id, n) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(n);
    };
    setCount("countAll", allCount);
    setCount("countGames", gamesCount);
    setCount("countTools", toolsCount);

    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filter === state.filter);
    });
  }

  function getFilteredApps() {
    const q = state.search.trim().toLowerCase();
    return apps.filter((app) => {
      if (state.filter !== "all" && app.category !== state.filter) return false;
      if (!q) return true;
      const ru = app.ru;
      const en = app.en;
      const haystack = [
        ru.title, ru.categoryLabel, ru.shortDesc, ru.fullDesc, ...(ru.tags || []),
        en.title, en.categoryLabel, en.shortDesc, en.fullDesc, ...(en.tags || []),
        app.packageId
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  function renderApps() {
    const grid = document.getElementById("appsGrid");
    if (!grid) return;

    const list = getFilteredApps();

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <p>${escapeHtml(t("emptySearch"))}</p>
          <button type="button" class="btn-secondary" id="resetSearchBtn">${escapeHtml(t("resetSearch"))}</button>
        </div>
      `;
      const resetBtn = document.getElementById("resetSearchBtn");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          state.filter = "all";
          state.search = "";
          const input = document.getElementById("searchInput");
          if (input) input.value = "";
          renderFilterCounts();
          renderApps();
        });
      }
      return;
    }

    grid.innerHTML = list
      .map((app) => {
        const loc = app[state.lang];
        const catClass = app.category === "games" ? "games" : "tools";
        const tagsHtml = (loc.tags || [])
          .map((tag) => `<span class="app-tag">${escapeHtml(tag)}</span>`)
          .join("");

        return `
          <article class="app-card" style="--card-accent: ${escapeHtml(app.accent || "#ff254f")}">
            <div>
              <div class="app-card-top">
                <div class="app-icon-wrap" data-open-app="${escapeHtml(app.id)}" role="button" tabindex="0" aria-label="${escapeHtml(loc.title)}">
                  <img src="${escapeHtml(app.icon)}" alt="${escapeHtml(loc.title)}" loading="lazy" />
                </div>
                <div class="app-head-info">
                  <div class="app-cat-row">
                    <span class="app-cat-badge ${catClass}">${escapeHtml(loc.categoryLabel)}</span>
                    <span class="app-spec-mini">v${escapeHtml(app.version)} · ${escapeHtml(app.size)} · ${escapeHtml(app.minAndroid)}</span>
                  </div>
                  <h3 class="app-title" data-open-app="${escapeHtml(app.id)}">${escapeHtml(loc.title)}</h3>
                </div>
              </div>
              <p class="app-desc">${escapeHtml(loc.shortDesc)}</p>
            </div>

            <div>
              <div class="app-tags" style="margin-bottom: 14px;">
                ${tagsHtml}
              </div>
              <div class="app-card-footer">
                <a class="btn-card-primary" href="${escapeHtml(app.rustoreUrl)}" target="_blank" rel="noopener noreferrer">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="7 10 12 15 17 10"/>
                    <line x1="12" y1="15" x2="12" y2="3"/>
                  </svg>
                  <span>${escapeHtml(t("btnDownload"))}</span>
                </a>
                <button type="button" class="btn-card-secondary" data-open-app="${escapeHtml(app.id)}">
                  <span>${escapeHtml(t("btnDetails"))}</span>
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-open-app]").forEach((el) => {
      el.addEventListener("click", () => openAppModal(el.dataset.openApp, 0));
      if (el.getAttribute("role") === "button") {
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openAppModal(el.dataset.openApp, 0);
          }
        });
      }
    });
  }

  /* --------------------------------------------------------------------------
     ПОЛЕЗНЫЕ СТАТЬИ И ОБЗОРЫ
     -------------------------------------------------------------------------- */

  function renderGuides() {
    const grid = document.getElementById("guidesGrid");
    if (!grid) return;

    grid.innerHTML = guides
      .map((g) => {
        const loc = g[state.lang];
        return `
          <article class="guide-card" data-open-guide="${escapeHtml(g.id)}" role="button" tabindex="0">
            <div>
              <div class="guide-meta" style="margin-bottom: 12px;">
                <span class="guide-tag">${escapeHtml(loc.tag)}</span>
                <span class="guide-time">${escapeHtml(g.readTime[state.lang])}</span>
              </div>
              <h3 class="guide-title" style="margin-bottom: 10px;">${escapeHtml(loc.title)}</h3>
              <p class="guide-excerpt">${escapeHtml(loc.excerpt)}</p>
            </div>
            <span class="guide-read-link">
              <span>${escapeHtml(t("guideReadMore"))}</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12"/>
                <polyline points="12 5 19 12 12 19"/>
              </svg>
            </span>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-open-guide]").forEach((card) => {
      card.addEventListener("click", () => openGuideModal(card.dataset.openGuide));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openGuideModal(card.dataset.openGuide);
        }
      });
    });
  }

  /* --------------------------------------------------------------------------
     МОДАЛЬНОЕ ОКНО ПРИЛОЖЕНИЯ (СКРИНШОТЫ + ОПИСАНИЕ + RUSTORE)
     -------------------------------------------------------------------------- */

  function openAppModal(appId, screenIndex = 0) {
    const app = apps.find((a) => a.id === appId);
    if (!app) return;

    state.activeModalApp = appId;
    state.activeGuideId = null;
    state.activePrivacy = false;
    state.galleryIndex = Math.max(0, Math.min(screenIndex, (app.screens || []).length - 1));

    const loc = app[state.lang];
    const overlay = document.getElementById("mainModal");
    const content = document.getElementById("modalContent");
    if (!overlay || !content) return;

    const paragraphs = (loc.fullDesc || "")
      .split("\n\n")
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("");

    const featuresHtml = (loc.features || [])
      .map((f) => `<li><span class="feature-bullet">▸</span><span>${escapeHtml(f)}</span></li>`)
      .join("");

    const screens = app.screens || [];
    const currentScreen = screens[state.galleryIndex] || screens[0] || app.icon;

    const thumbsHtml = screens
      .map(
        (src, idx) => `
          <button type="button" class="gallery-thumb ${idx === state.galleryIndex ? "active" : ""}" data-thumb-idx="${idx}" aria-label="Screenshot ${idx + 1}">
            <img src="${escapeHtml(src)}" alt="${escapeHtml(loc.title)} #${idx + 1}" />
          </button>
        `
      )
      .join("");

    const reviewHtml = loc.review
      ? `
        <div class="modal-review">
          <div class="modal-review-head">
            <span><strong>${escapeHtml(t("modalReview"))}</strong> — ${escapeHtml(loc.review.author)} (${escapeHtml(loc.review.date)})</span>
            <span class="modal-review-stars" aria-label="5 stars">★★★★★</span>
          </div>
          <p>«${escapeHtml(loc.review.text)}»</p>
        </div>
      `
      : "";

    content.innerHTML = `
      <div class="modal-app-header">
        <img class="modal-app-icon" src="${escapeHtml(app.icon)}" alt="${escapeHtml(loc.title)}" />
        <div>
          <span class="app-cat-badge ${app.category === "games" ? "games" : "tools"}">${escapeHtml(loc.categoryLabel)}</span>
          <h2 class="modal-app-title" style="margin-top: 8px;">${escapeHtml(loc.title)}</h2>
          <a class="btn-primary" href="${escapeHtml(app.rustoreUrl)}" target="_blank" rel="noopener noreferrer" style="padding: 10px 20px; font-size: 0.88rem; margin-top: 6px;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            <span>${escapeHtml(t("modalInstall"))}</span>
          </a>
        </div>
      </div>

      <div class="modal-specs">
        <div class="spec-cell">
          <div class="spec-cell-label">${escapeHtml(t("modalUpdated"))}</div>
          <div class="spec-cell-val">v${escapeHtml(app.version)} · ${escapeHtml(app.updated[state.lang])}</div>
        </div>
        <div class="spec-cell">
          <div class="spec-cell-label">${escapeHtml(t("modalSize"))}</div>
          <div class="spec-cell-val">${escapeHtml(app.size)}</div>
        </div>
        <div class="spec-cell">
          <div class="spec-cell-label">${escapeHtml(t("modalAndroid"))}</div>
          <div class="spec-cell-val">${escapeHtml(app.minAndroid)}</div>
        </div>
        <div class="spec-cell">
          <div class="spec-cell-label">${escapeHtml(t("modalAge"))}</div>
          <div class="spec-cell-val">${escapeHtml(app.age)}</div>
        </div>
      </div>

      ${
        screens.length > 0
          ? `
        <h3 class="modal-section-title">${escapeHtml(t("modalScreenshots"))} (${state.galleryIndex + 1}/${screens.length})</h3>
        <div class="gallery-stage">
          ${
            screens.length > 1
              ? `<button type="button" class="gallery-nav gallery-prev" id="galleryPrev" aria-label="Previous">‹</button>`
              : ""
          }
          <img class="gallery-main-img" id="galleryMainImg" src="${escapeHtml(currentScreen)}" alt="${escapeHtml(loc.title)}" />
          ${
            screens.length > 1
              ? `<button type="button" class="gallery-nav gallery-next" id="galleryNext" aria-label="Next">›</button>`
              : ""
          }
        </div>
        <div class="gallery-thumbs">${thumbsHtml}</div>
      `
          : ""
      }

      <h3 class="modal-section-title">${escapeHtml(t("modalAbout"))}</h3>
      <div class="modal-text">${paragraphs}</div>

      <h3 class="modal-section-title">${escapeHtml(t("modalFeatures"))}</h3>
      <ul class="modal-features">${featuresHtml}</ul>

      ${reviewHtml}

      <div class="modal-verified">
        <span>🛡 ${escapeHtml(t("modalVerifiedNote"))}</span>
        <code>${escapeHtml(app.packageId)}</code>
      </div>
    `;

    // Обработчики галереи
    const prevBtn = document.getElementById("galleryPrev");
    const nextBtn = document.getElementById("galleryNext");
    const mainImg = document.getElementById("galleryMainImg");

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        const nextIdx = (state.galleryIndex - 1 + screens.length) % screens.length;
        openAppModal(appId, nextIdx);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        const nextIdx = (state.galleryIndex + 1) % screens.length;
        openAppModal(appId, nextIdx);
      });
    }
    if (mainImg) {
      mainImg.addEventListener("click", () => openLightbox(mainImg.src));
    }
    content.querySelectorAll("[data-thumb-idx]").forEach((thumb) => {
      thumb.addEventListener("click", () => {
        openAppModal(appId, Number(thumb.dataset.thumbIdx));
      });
    });

    overlay.classList.add("open");
    overlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  /* --------------------------------------------------------------------------
     МОДАЛЬНОЕ ОКНО СТАТЬИ
     -------------------------------------------------------------------------- */

  function openGuideModal(guideId) {
    const g = guides.find((x) => x.id === guideId);
    if (!g) return;

    state.activeGuideId = guideId;
    state.activeModalApp = null;
    state.activePrivacy = false;

    const loc = g[state.lang];
    const overlay = document.getElementById("mainModal");
    const content = document.getElementById("modalContent");
    if (!overlay || !content) return;

    const bodyHtml = (loc.body || []).map((p) => `<p>${escapeHtml(p)}</p>`).join("");

    content.innerHTML = `
      <div style="padding-right: 44px; margin-bottom: 18px;">
        <div class="guide-meta" style="justify-content: flex-start; gap: 12px; margin-bottom: 12px;">
          <span class="guide-tag">${escapeHtml(loc.tag)}</span>
          <span class="guide-time">${escapeHtml(g.readTime[state.lang])}</span>
        </div>
        <h2 class="modal-app-title">${escapeHtml(loc.title)}</h2>
      </div>
      <div class="modal-text">${bodyHtml}</div>
      ${
        g.relatedAppId
          ? `
        <div style="margin-top: 22px; padding-top: 16px; border-top: 1px solid var(--border-subtle);">
          <button type="button" class="btn-primary" id="openRelatedAppBtn" style="padding: 11px 20px; font-size: 0.88rem;">
            ${escapeHtml(t("guideRelatedApp"))}
          </button>
        </div>
      `
          : ""
      }
    `;

    const relBtn = document.getElementById("openRelatedAppBtn");
    if (relBtn && g.relatedAppId) {
      relBtn.addEventListener("click", () => openAppModal(g.relatedAppId, 0));
    }

    overlay.classList.add("open");
    overlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  /* --------------------------------------------------------------------------
     МОДАЛЬНОЕ ОКНО ПОЛИТИКИ КОНФИДЕНЦИАЛЬНОСТИ
     -------------------------------------------------------------------------- */

  function openPrivacyModal() {
    state.activePrivacy = true;
    state.activeModalApp = null;
    state.activeGuideId = null;

    const overlay = document.getElementById("mainModal");
    const content = document.getElementById("modalContent");
    if (!overlay || !content) return;

    const body = translations[state.lang].privacyBody || [];
    content.innerHTML = `
      <div style="padding-right: 44px; margin-bottom: 18px;">
        <h2 class="modal-app-title">${escapeHtml(t("privacyTitle"))}</h2>
      </div>
      <div class="modal-text">
        ${body.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}
      </div>
    `;

    overlay.classList.add("open");
    overlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeMainModal() {
    const overlay = document.getElementById("mainModal");
    if (!overlay) return;
    overlay.classList.remove("open");
    overlay.setAttribute("aria-hidden", "true");
    state.activeModalApp = null;
    state.activeGuideId = null;
    state.activePrivacy = false;
    document.body.style.overflow = "";
  }

  /* --------------------------------------------------------------------------
     LIGHTBOX ДЛЯ СКРИНШОТОВ
     -------------------------------------------------------------------------- */

  function openLightbox(src) {
    const lb = document.getElementById("lightboxOverlay");
    const lbImg = document.getElementById("lightboxImg");
    if (!lb || !lbImg) return;
    lbImg.src = src;
    lb.classList.add("open");
  }

  function closeLightbox() {
    const lb = document.getElementById("lightboxOverlay");
    if (lb) lb.classList.remove("open");
  }

  /* --------------------------------------------------------------------------
     ЯНДЕКС РСЯ: ДЕМО-ЗАГЛУШКИ ИЛИ РЕАЛЬНЫЕ РЕКЛАМНЫЕ БЛОКИ
     -------------------------------------------------------------------------- */

  function renderAdPlaceholders() {
    const adsEnabled = Boolean(config.ads && config.ads.enabled);
    const slots = (config.ads && config.ads.slots) || {};

    const slotMeta = [
      { elId: "adSlotTop", key: "topBanner", titleKey: "adSlot1Title", subKey: "adSlot1Sub", renderId: "yandex_rtb_top" },
      { elId: "adSlotMid", key: "midBanner", titleKey: "adSlot2Title", subKey: "adSlot2Sub", renderId: "yandex_rtb_mid" },
      { elId: "adSlotFooter", key: "footerFeed", titleKey: "adSlot3Title", subKey: "adSlot3Sub", renderId: "yandex_rtb_footer" }
    ];

    slotMeta.forEach((meta) => {
      const box = document.getElementById(meta.elId);
      if (!box) return;

      const blockId = (slots[meta.key] || "").trim();
      if (adsEnabled && blockId) {
        box.setAttribute("data-live", "true");
        const safeBlockId = escapeHtml(blockId);
        box.innerHTML = `<div id="${meta.renderId}"></div>`;
        window.yaContextCb = window.yaContextCb || [];
        window.yaContextCb.push(() => {
          if (window.Ya && window.Ya.Context && window.Ya.Context.AdvManager) {
            window.Ya.Context.AdvManager.render({
              blockId: blockId,
              renderTo: meta.renderId
            });
          }
        });
      } else {
        box.setAttribute("data-live", "false");
        box.innerHTML = `
          <span class="ad-demo-badge">RSYa Ready</span>
          <div class="ad-demo-title">${escapeHtml(t(meta.titleKey))}</div>
          <div class="ad-demo-sub">${escapeHtml(t(meta.subKey))}</div>
        `;
      }
    });
  }

  /* --------------------------------------------------------------------------
     УВЕДОМЛЕНИЕ ПРИ КОПИРОВАНИИ EMAIL
     -------------------------------------------------------------------------- */

  let toastTimer = null;
  function showToast(msg) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
  }

  /* --------------------------------------------------------------------------
     ФОНОВАЯ АНИМАЦИЯ ЧАСТИЦ (КИБЕР-СЕТЬ В КРАСНО-ФИОЛЕТОВО-ЦИАНОВЫХ ТОНАХ)
     -------------------------------------------------------------------------- */

  function initCyberCanvas() {
    const canvas = document.getElementById("bgCanvas");
    if (!canvas) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let particles = [];
    let rafId = null;

    const palette = [
      "rgba(255, 37, 79, 0.55)",
      "rgba(168, 85, 247, 0.48)",
      "rgba(6, 182, 212, 0.45)"
    ];

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      const count = Math.min(48, Math.max(20, Math.floor((width * height) / 36000)));
      particles = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.36,
        vy: (Math.random() - 0.5) * 0.36,
        r: 1.4 + Math.random() * 1.8,
        color: palette[i % palette.length]
      }));
    }

    function draw() {
      if (document.hidden) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 135) {
            const alpha = (1 - dist / 135) * 0.13;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(255, 58, 102, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });
    draw();

    window.addEventListener("beforeunload", () => {
      if (rafId) cancelAnimationFrame(rafId);
    });
  }

  /* --------------------------------------------------------------------------
     ПОЯВЛЕНИЕ СЕКЦИЙ ПРИ ПРОКРУТКЕ
     -------------------------------------------------------------------------- */

  function initScrollReveal() {
    const els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    els.forEach((el) => observer.observe(el));
  }

  /* --------------------------------------------------------------------------
     ИНИЦИАЛИЗАЦИЯ СОБЫТИЙ
     -------------------------------------------------------------------------- */

  function bindEvents() {
    // Переключение языка
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextLang = btn.dataset.lang;
        if (nextLang && nextLang !== state.lang) {
          state.lang = nextLang;
          try {
            localStorage.setItem("kd_site_lang", nextLang);
          } catch (_) {}
          applyLanguage();
        }
      });
    });

    // Фильтры категорий
    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filter = btn.dataset.filter || "all";
        renderFilterCounts();
        renderApps();
      });
    });

    // Поиск
    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.search = e.target.value || "";
        renderApps();
      });
    }

    // Закрытие модалок
    const mainModal = document.getElementById("mainModal");
    const modalCloseBtn = document.getElementById("modalCloseBtn");
    if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeMainModal);
    if (mainModal) {
      mainModal.addEventListener("click", (e) => {
        if (e.target === mainModal) closeMainModal();
      });
    }

    const lightbox = document.getElementById("lightboxOverlay");
    if (lightbox) lightbox.addEventListener("click", closeLightbox);

    // Политика конфиденциальности
    const privacyBtn = document.getElementById("openPrivacyBtn");
    if (privacyBtn) privacyBtn.addEventListener("click", openPrivacyModal);

    // Копирование email
    const copyBtn = document.getElementById("copyEmailBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        const email = config.email || "kayfull.in@yandex.ru";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(email).then(() => showToast(t("copiedEmail")));
        } else {
          showToast(email);
        }
      });
    }

    // Клавиша Escape
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const lb = document.getElementById("lightboxOverlay");
        if (lb && lb.classList.contains("open")) {
          closeLightbox();
        } else {
          closeMainModal();
        }
      }
    });
  }

  // Запуск
  document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    applyLanguage();
    initCyberCanvas();
    initScrollReveal();
  });
})();
