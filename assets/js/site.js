(() => {
  const root = document.documentElement;
  const header = document.getElementById("site-header");
  const themeBtn = document.getElementById("theme-toggle");
  const sunIcon = document.getElementById("icon-sun");
  const moonIcon = document.getElementById("icon-moon");
  const menuBtn = document.getElementById("menu-toggle");
  const nav = document.getElementById("site-nav");

  // Safe storage helpers (prevents SecurityError crashes in strict privacy browsers)
  const safeGet = (store, key) => {
    try {
      return store.getItem(key);
    } catch {
      return null;
    }
  };
  const safeSet = (store, key, val) => {
    try {
      store.setItem(key, val);
    } catch {
      // Ignore if storage is blocked
    }
  };

  const themeLabel = document.getElementById("theme-label");

  // 1. Theme persistence (Dark default for warm copper-gold contrast; Light toggle)
  function setTheme(theme) {
    root.setAttribute("data-theme", theme);
    safeSet(localStorage, "hb-theme", theme);
    if (sunIcon && moonIcon) {
      sunIcon.style.display = theme === "dark" ? "block" : "none";
      moonIcon.style.display = theme === "dark" ? "none" : "block";
    }
    if (themeLabel) {
      themeLabel.textContent = theme === "dark" ? "Light mode" : "Dark mode";
    }
  }

  const saved = safeGet(localStorage, "hb-theme");
  setTheme(saved === "dark" || saved === "light" ? saved : "dark");

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      setTheme(next);
    });
  }

  // 2. Sticky header shadow & isolated main scroll container awareness
  const scrollHost = document.querySelector(".page-shell main");
  const isScrollBox = () =>
    Boolean(scrollHost && getComputedStyle(scrollHost).overflowY === "auto");

  const onScroll = () => {
    if (!header) return;
    const y = isScrollBox() ? scrollHost.scrollTop : window.scrollY;
    header.classList.toggle("is-stuck", y > 8);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  if (scrollHost) scrollHost.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // 3. Mobile menu drawer
  if (menuBtn && nav) {
    menuBtn.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        nav.classList.remove("is-open");
        menuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  // 4. Scroll-spy active link in top bar
  const navLinks = Array.from(document.querySelectorAll(".site-nav a[data-section]"));
  const sections = navLinks
    .map((a) => document.getElementById(a.dataset.section))
    .filter(Boolean);

  function setActiveNav(id) {
    navLinks.forEach((a) => {
      a.classList.toggle("is-active", a.dataset.section === id);
    });
  }

  if (sections.length && "IntersectionObserver" in window) {
    const lastSectionId = sections[sections.length - 1].id;
    const obsRoot = isScrollBox() ? scrollHost : null;
    const observer = new IntersectionObserver(
      (entries) => {
        const atBottom = isScrollBox()
          ? scrollHost.clientHeight + scrollHost.scrollTop >= scrollHost.scrollHeight - 40
          : window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
        if (atBottom) {
          setActiveNav(lastSectionId);
          return;
        }
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveNav(entry.target.id);
          }
        });
      },
      { root: obsRoot, rootMargin: "-25% 0px -60% 0px", threshold: 0 }
    );
    sections.forEach((sec) => observer.observe(sec));
    const scrollTarget = isScrollBox() ? scrollHost : window;
    scrollTarget.addEventListener(
      "scroll",
      () => {
        const atBottom = isScrollBox()
          ? scrollHost.clientHeight + scrollHost.scrollTop >= scrollHost.scrollHeight - 40
          : window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
        if (atBottom) {
          setActiveNav(lastSectionId);
        }
      },
      { passive: true }
    );
  }

  // 5. Project domain filter pills (flagship + expanded archive)
  document.querySelectorAll(".filter-bar").forEach((bar) => {
    const targetSelector = bar.dataset.target || ".theme[data-cats]";
    const items = document.querySelectorAll(targetSelector);
    const btns = bar.querySelectorAll(".filter-btn");
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const f = btn.dataset.filter;
        btns.forEach((b) => b.classList.toggle("is-active", b === btn));
        items.forEach((item) => {
          const cats = item.dataset.cats.split(",");
          item.classList.toggle("is-hidden", f !== "all" && !cats.includes(f));
        });
      });
    });

    const urlFilter =
      new URLSearchParams(window.location.search).get("track") ||
      window.location.hash.replace(/^#/, "");
    if (urlFilter) {
      const matchBtn = Array.from(btns).find((b) => b.dataset.filter === urlFilter);
      if (matchBtn) matchBtn.click();
    }
  });

  // 5a. Academia projects drawer: auto-open on #academia-projects link & track opens
  const academiaDrawer = document.getElementById("academia-projects");
  if (academiaDrawer) {
    const syncAcademiaHash = () => {
      if (window.location.hash === "#academia-projects") {
        academiaDrawer.open = true;
      }
    };
    syncAcademiaHash();
    window.addEventListener("hashchange", syncAcademiaHash);
    academiaDrawer.addEventListener("toggle", () => {
      if (academiaDrawer.open) trackEvent("academia-projects-open");
    });
  }

  // 5b. Sync in-page links that jump to a specific Notes series
  document.querySelectorAll("a[data-select-track]").forEach((link) => {
    link.addEventListener("click", () => {
      const targetFilter = link.dataset.selectTrack;
      const btn = document.querySelector(`#notes .filter-btn[data-filter="${targetFilter}"]`);
      if (btn) btn.click();
    });
  });

  // 6. Clickable plot zoom lightbox
  const dialog = document.getElementById("figure-lightbox");
  const lbImg = document.getElementById("lightbox-img");
  const lbTitle = document.getElementById("lightbox-title");
  const lbClose = document.getElementById("lightbox-close");

  document.querySelectorAll(".post-figure-plate").forEach((plate) => {
    plate.addEventListener("click", () => {
      if (!dialog || !lbImg || !lbTitle) return;
      const img = plate.querySelector("img");
      if (!img) return;
      lbImg.src = img.src;
      lbImg.alt = img.alt;
      lbTitle.textContent = plate.dataset.title || img.alt;
      dialog.showModal();
    });
  });

  if (lbClose && dialog) {
    lbClose.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  // 7. One-click Copy Email
  const copyBtn = document.getElementById("copy-email");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const email = copyBtn.dataset.copy;
      try {
        await navigator.clipboard.writeText(email);
        const orig = copyBtn.textContent;
        copyBtn.textContent = "Email copied ✓";
        setTimeout(() => {
          copyBtn.textContent = orig;
        }, 1800);
      } catch {
        window.location.href = "mailto:" + email;
      }
    });
  }

  // 8. Full visitor journey + source attribution (DM / CV / LinkedIn / GitHub / ATS) via GoatCounter
  const GOATCOUNTER_SITE = "human1sh";

  const SOURCE_PATTERNS = [
    [/(^|\.)(linkedin\.com|lnkd\.in|licdn\.com)$/, "linkedin"],
    [/(^|\.)(github\.com|github\.io)$/, "github"],
    [/(^|\.)(t\.co|x\.com|twitter\.com)$/, "x-twitter"],
    [/scholar\.google\./, "google-scholar"],
    [/(mail\.google\.com|outlook\.live\.com|outlook\.office\.com)/, "email"],
    [/(^|\.)greenhouse\.io$/, "ats-greenhouse"],
    [/(^|\.)ashbyhq\.com$/, "ats-ashby"],
    [/(^|\.)lever\.co$/, "ats-lever"],
    [/myworkdayjobs\.com$/, "ats-workday"],
    [/darwinbox\.in$/, "ats-darwinbox"],
    [/(wellfound\.com|angel\.co)$/, "ats-wellfound"],
    [/instahyre\.com$/, "ats-instahyre"],
    [/(^|\.)google\./, "google-com"],
    [/(^|\.)bing\.com$/, "bing-com"],
    [/duckduckgo\.com$/, "duckduckgo"],
  ];

  function detectExternalSource() {
    if (!document.referrer) return null;
    try {
      const refHost = new URL(document.referrer).hostname.toLowerCase();
      if (!refHost || refHost === window.location.hostname) return null;
      for (const [pattern, label] of SOURCE_PATTERNS) {
        if (pattern.test(refHost)) return label;
      }
      return refHost.replace(/^www\./, "").replace(/[^a-z0-9-_]/g, "-");
    } catch {
      return null;
    }
  }

  // 8a. Resolve visitor source:
  //     ?ref= / ?utm_source= / ?src= > saved localStorage tag > browser referrer > CV deep-link heuristic > direct
  const params = new URLSearchParams(window.location.search);

  // Self-exclusion toggle: visit /?notrack=1 once to opt out (/?notrack=0 to re-enable).
  // Also respects GoatCounter's native localStorage.skipgc === "t" and skips automated webdriver browsers.
  const notrackParam = params.get("notrack");
  if (notrackParam !== null) {
    if (notrackParam === "1" || notrackParam === "true") {
      safeSet(localStorage, "hb-notrack", "1");
      safeSet(localStorage, "skipgc", "t");
    } else if (notrackParam === "0" || notrackParam === "false") {
      try {
        localStorage.removeItem("hb-notrack");
        localStorage.removeItem("skipgc");
      } catch {
        // Ignore if storage is restricted
      }
    }
    params.delete("notrack");
    const rem = params.toString();
    try {
      history.replaceState({}, "", window.location.pathname + (rem ? `?${rem}` : "") + window.location.hash);
    } catch {
      // Ignore if history API is restricted
    }
  }
  const trackingDisabled =
    safeGet(localStorage, "hb-notrack") === "1" ||
    safeGet(localStorage, "skipgc") === "t" ||
    Boolean(window.navigator?.webdriver);
  const incomingRef = params.get("ref") || params.get("utm_source") || params.get("src");
  const savedRef = safeGet(localStorage, "hb-ref");
  const isGenericRef = (r) => !r || r === "direct" || r === "cv-or-deeplink";

  let visitorRef = savedRef || "direct";

  if (incomingRef) {
    const cleanRef = incomingRef.toLowerCase().replace(/[^a-z0-9-_]/g, "");
    if (cleanRef) {
      visitorRef = cleanRef;
      safeSet(localStorage, "hb-ref", cleanRef);
      params.delete("ref");
      params.delete("utm_source");
      params.delete("src");
      const remaining = params.toString();
      const cleanUrl =
        window.location.pathname + (remaining ? `?${remaining}` : "") + window.location.hash;
      try {
        history.replaceState({}, "", cleanUrl);
      } catch {
        // Ignore if history API is restricted
      }
    }
  } else if (isGenericRef(savedRef)) {
    const detected = detectExternalSource();
    if (detected) {
      visitorRef = detected;
      safeSet(localStorage, "hb-ref", detected);
    } else if (!savedRef && /^\/(projects|notes)\b/i.test(window.location.pathname)) {
      visitorRef = "cv-or-deeplink";
      safeSet(localStorage, "hb-ref", visitorRef);
    }
  }

  // 8b. Count repeat sessions (skip when self-excluded or automated)
  let visitCount = Number(safeGet(localStorage, "hb-visits") || "0");
  const isNewSession = !trackingDisabled && !safeGet(sessionStorage, "hb-session-counted");
  if (isNewSession) {
    visitCount += 1;
    safeSet(localStorage, "hb-visits", String(visitCount));
    safeSet(sessionStorage, "hb-session-counted", "1");
  }

  // Send resolved source as GoatCounter referrer so it shows under "Top referrers"
  let gcScript = null;
  if (!trackingDisabled) {
    window.goatcounter = {
      referrer: () => (visitorRef !== "direct" ? visitorRef : document.referrer),
    };

    gcScript = document.createElement("script");
    gcScript.async = true;
    gcScript.src = "https://gc.zgo.at/count.js";
    gcScript.dataset.goatcounter = `https://${GOATCOUNTER_SITE}.goatcounter.com/count`;
    document.head.appendChild(gcScript);
  }

  // Queue events fired before count.js finishes loading (fixes fast-click race condition)
  const firedEvents = new Set();
  const pendingEvents = [];

  const sendToGoatCounter = (action) => {
    window.goatcounter.count({
      path: `event/${visitorRef}/${action}`,
      title: `${visitorRef}: ${action}`,
      event: true,
    });
  };

  const trackEvent = (action, once = false) => {
    if (trackingDisabled) return;
    if (once && firedEvents.has(action)) return;
    if (once) firedEvents.add(action);
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      sendToGoatCounter(action);
    } else {
      pendingEvents.push(action);
    }
  };

  if (gcScript) {
    gcScript.addEventListener("load", () => {
      while (pendingEvents.length) {
        const action = pendingEvents.shift();
        if (window.goatcounter && typeof window.goatcounter.count === "function") {
          sendToGoatCounter(action);
        }
      }
    });
  }

  // 8c. Flag return visits (visit 2+)
  if (isNewSession && visitCount > 1) {
    trackEvent(`return-visit-${visitCount}`, true);
  }

  // Shared IntersectionObserver dwell helper (fires once element stays visible >= delayMs)
  const observeDwell = (elements, getEventName, delayMs = 3000, threshold = 0.35) => {
    if (!elements.length || !("IntersectionObserver" in window)) return;
    const timers = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target;
          const ev = getEventName(el);
          if (!ev) return;
          if (entry.isIntersecting) {
            if (!timers.has(el)) {
              timers.set(
                el,
                setTimeout(() => {
                  trackEvent(ev, true);
                  observer.unobserve(el);
                }, delayMs)
              );
            }
          } else if (timers.has(el)) {
            clearTimeout(timers.get(el));
            timers.delete(el);
          }
        });
      },
      { threshold }
    );
    elements.forEach((el) => observer.observe(el));
  };

  // 8d. Track homepage sections & individual project-card peeks (3s dwell)
  observeDwell(sections, (sec) => (sec.id ? `read-section-${sec.id}` : null));
  const projectCards = Array.from(document.querySelectorAll(".project-card"));
  observeDwell(
    projectCards,
    (card) => {
      const link = card.querySelector('a[href*="projects/"]');
      const slug = link?.getAttribute("href")?.split("projects/")[1]?.replace(/[^a-z0-9-_]/gi, "");
      return slug ? `peek-card-${slug.toLowerCase()}` : null;
    },
    3000,
    0.45
  );

  // 8e. Track scroll depth (50% & 90%) on home, project pages, and notes
  const pageSlug =
    window.location.pathname.replace(/^\/|\/$/g, "").replace(/\//g, "-") || "home";
  window.addEventListener(
    "scroll",
    () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) return;
      const pct = (window.scrollY / maxScroll) * 100;
      if (pct >= 50) trackEvent(`scroll50-${pageSlug}`, true);
      if (pct >= 90) trackEvent(`scroll90-${pageSlug}`, true);
    },
    { passive: true }
  );

  // 8f. Context signature (5s) + active reading milestones (30s..300s) + bucketed exit dwell
  const tzSlug = (Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown").replace(/\//g, "-");
  const langSlug = (navigator.language || "unk").toLowerCase().replace(/[^a-z0-9]/g, "_");
  const rawPlat = (navigator.userAgentData?.platform || navigator.platform || "").toLowerCase();
  const platSlug = /mac|iphone|ipad/.test(rawPlat)
    ? "mac"
    : /win/.test(rawPlat)
    ? "win"
    : /linux|x11/.test(rawPlat)
    ? "linux"
    : /android/.test(rawPlat)
    ? "android"
    : "other";
  const vpSlug = `${window.innerWidth}x${window.innerHeight}`;

  const MILESTONES_SEC = [5, 30, 60, 120, 300];
  let activeMs = 0;
  let visibleSince = document.visibilityState === "visible" ? Date.now() : null;
  let milestoneTimers = [];
  let exitLogged = false;

  const getActiveMs = () => activeMs + (visibleSince !== null ? Date.now() - visibleSince : 0);

  const fetchWithTimeout = async (url, ms = 2500) => {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const tid = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
    try {
      const resp = await fetch(url, ctrl ? { signal: ctrl.signal } : {});
      if (!resp.ok) throw new Error("http");
      return await resp.json();
    } finally {
      if (tid) clearTimeout(tid);
    }
  };

  const detectCityAndOrg = async () => {
    if (trackingDisabled || safeGet(sessionStorage, "hb-geo-sent")) return;
    safeSet(sessionStorage, "hb-geo-sent", "1");
    const slug = (v, fb = "unk") =>
      String(v || fb)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 32) || fb;
    try {
      const g = await fetchWithTimeout("https://get.geojs.io/v1/ip/geo.json");
      if (g && (g.city || g.country_code)) {
        trackEvent(`geo-${slug(g.country_code)}-${slug(g.city)}-${slug(g.organization_name || g.organization)}`, true);
        return;
      }
    } catch {
      // Fallback below
    }
    try {
      const w = await fetchWithTimeout("https://ipwho.is/");
      if (w && w.success !== false && (w.city || w.country_code)) {
        trackEvent(`geo-${slug(w.country_code)}-${slug(w.city)}-${slug(w.connection?.org || w.connection?.isp)}`, true);
      }
    } catch {
      // Silent fail if adblocker/proxy blocks geo lookups
    }
  };

  const fireMilestone = (sec) => {
    if (sec === 5) {
      if (!safeGet(sessionStorage, "hb-ctx-sent")) {
        safeSet(sessionStorage, "hb-ctx-sent", "1");
        trackEvent(`ctx-${tzSlug}-${langSlug}-${platSlug}-${vpSlug}`, true);
      }
      detectCityAndOrg();
      return;
    }
    if (sec === 30) {
      trackEvent(`engaged-30s-${tzSlug}`, true);
      return;
    }
    trackEvent(`engaged-${sec}s-${pageSlug}`, true);
  };

  const clearMilestoneTimers = () => {
    milestoneTimers.forEach(clearTimeout);
    milestoneTimers = [];
  };

  const scheduleMilestones = () => {
    clearMilestoneTimers();
    if (visibleSince === null) return;
    const elapsed = activeMs;
    MILESTONES_SEC.forEach((sec) => {
      const tag = `ms-${sec}`;
      if (firedEvents.has(tag)) return;
      const delay = Math.max(0, sec * 1000 - elapsed);
      const t = setTimeout(() => {
        if (document.visibilityState === "visible") {
          firedEvents.add(tag);
          fireMilestone(sec);
        }
      }, delay);
      milestoneTimers.push(t);
    });
  };

  const logExitDwell = () => {
    if (exitLogged) return;
    const sec = Math.round(getActiveMs() / 1000);
    if (sec < 5) return;
    exitLogged = true;
    const bucket =
      sec < 15 ? "5-15s" : sec < 45 ? "15-45s" : sec < 90 ? "45-90s" : sec < 180 ? "90-180s" : sec < 300 ? "180-300s" : "300s-plus";
    trackEvent(`exit-${bucket}-${pageSlug}`, true);
  };

  if (!trackingDisabled) {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        visibleSince = Date.now();
        scheduleMilestones();
      } else {
        if (visibleSince !== null) {
          activeMs += Date.now() - visibleSince;
          visibleSince = null;
        }
        clearMilestoneTimers();
      }
    });
    window.addEventListener("pagehide", logExitDwell);
    scheduleMilestones();
  }

  // Track privacy-safe copy intent (which section a visitor copied text from, never the text)
  document.addEventListener("copy", () => {
    const selNode = window.getSelection()?.anchorNode;
    const el = selNode?.nodeType === 1 ? selNode : selNode?.parentElement;
    const secId = el?.closest?.("section[id]")?.id || pageSlug;
    trackEvent(`copy-text-${secId}`, false);
  });

  // 8g. Track all high-intent clicks (left-click + middle-click) & open external links in new tab
  if (copyBtn) {
    copyBtn.addEventListener("click", () => trackEvent("copy-email"));
  }

  const logLinkClick = (href) => {
    if (/^mailto:/i.test(href)) {
      trackEvent("click-mailto");
    } else if (/\.pdf(\?|$)/i.test(href)) {
      const pdfName = href.split("/").pop().split("?")[0].replace(/[^a-z0-9-_]/gi, "-");
      trackEvent(`pdf-${pdfName.toLowerCase()}`);
    } else if (/github\.com/i.test(href)) {
      const repo = href.split("github.com/")[1]?.replace(/\/$/, "") || "profile";
      trackEvent(`github-${repo}`);
    } else if (/linkedin\.com/i.test(href)) {
      trackEvent("outbound-linkedin");
    } else if (/scholar\.google\.|orcid\.org/i.test(href)) {
      trackEvent("outbound-scholar");
    } else if (/doi\.org|springer\.com|arxiv\.org|adsabs\.harvard\.edu|iopscience/i.test(href)) {
      trackEvent("outbound-paper");
    } else if (/^\/?projects\//i.test(href)) {
      const proj = href.split("projects/")[1]?.replace(/\/$/, "") || "project";
      trackEvent(`project-${proj}`);
    } else if (/^\/?notes\b/i.test(href)) {
      trackEvent("open-notes");
    }
  };

  document.querySelectorAll("a[href]").forEach((link) => {
    const href = link.getAttribute("href") || "";

    if (/^https?:\/\//i.test(href)) {
      try {
        if (new URL(href).hostname !== window.location.hostname && !link.getAttribute("target")) {
          link.setAttribute("target", "_blank");
          link.setAttribute("rel", "noopener noreferrer");
        }
      } catch {
        // Ignore malformed URLs
      }
    }

    link.addEventListener("click", () => logLinkClick(href));
    link.addEventListener("auxclick", (e) => {
      if (e.button === 1) logLinkClick(href);
    });
  });

  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => trackEvent(`filter-${btn.dataset.filter}`));
  });

  document.querySelectorAll(".post-figure-plate").forEach((plate) => {
    plate.addEventListener("click", () => {
      const label = (plate.dataset.title || "plot")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 30);
      trackEvent(`zoom-${label}`);
    });
  });

  // 9. Sticky right-hand "On this page" TOC on long project & note subpages
  const storyWrap = document.querySelector(".project-story-wrap > .wrap");
  const articleBody = storyWrap ? storyWrap.querySelector(".readme-body") : null;
  if (storyWrap && articleBody) {
    const headings = Array.from(articleBody.querySelectorAll("h2")).filter(
      (h) => h.textContent.trim().length > 0
    );
    if (headings.length >= 2) {
      const toc = document.createElement("aside");
      toc.className = "page-toc";
      toc.setAttribute("aria-label", "On this page");

      const title = document.createElement("div");
      title.className = "page-toc-title";
      title.textContent = "On this page";
      toc.appendChild(title);

      const list = document.createElement("ul");
      const links = [];
      const seenIds = new Set();

      headings.forEach((h, idx) => {
        if (!h.id) {
          let base = h.textContent
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
          if (!base) base = `section-${idx + 1}`;
          let slug = base;
          let n = 2;
          while (seenIds.has(slug) || document.getElementById(slug)) {
            slug = `${base}-${n++}`;
          }
          h.id = slug;
        }
        seenIds.add(h.id);

        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = `#${h.id}`;
        a.textContent = h.textContent.trim();
        li.appendChild(a);
        list.appendChild(li);
        links.push({ id: h.id, link: a });
      });

      toc.appendChild(list);
      storyWrap.classList.add("has-page-toc");
      storyWrap.appendChild(toc);

      if ("IntersectionObserver" in window && links.length) {
        const setCurrent = (id) => {
          links.forEach(({ id: itemId, link }) => {
            link.classList.toggle("is-active", itemId === id);
          });
        };
        setCurrent(links[0].id);
        const tocObs = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) setCurrent(entry.target.id);
            });
          },
          { root: isScrollBox() ? scrollHost : null, rootMargin: "-15% 0px -70% 0px", threshold: 0 }
        );
        headings.forEach((h) => tocObs.observe(h));
      }
      // Track 3s reading dwell per project/note H2 section
      observeDwell(headings, (h) => (h.id ? `read-h2-${pageSlug}-${h.id}` : null), 3000, 0.25);
    }
  }
})();

/* Clean path URLs (/about, /projects, /appointments, /toolkit, /publications, /notes, /contact) */
(function () {
  var HOME_SECTIONS = {
    about: true,
    projects: true,
    appointments: true,
    focus: true,
    toolkit: true,
    publications: true,
    notes: true,
    contact: true,
    "more-about": true
  };

  function scrollToId(id, instant) {
    if (!id) return false;
    var el = document.getElementById(id);
    if (!el) return false;
    var reduced = instant || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var behavior = reduced ? "auto" : "smooth";

    // On desktop left-rail layout, align every section's h1/h2 to the EXACT pixel Y of #home-name
    var mainEl = document.getElementById("main");
    var homeName = document.getElementById("home-name");
    if (
      document.body.classList.contains("has-left-rail") &&
      mainEl &&
      homeName &&
      getComputedStyle(mainEl).overflowY === "auto"
    ) {
      if (id === "about") {
        mainEl.scrollTo({ top: 0, behavior: behavior });
        return true;
      }
      var titleEl = el.querySelector("h1, h2") || el;
      var targetScroll = Math.max(
        0,
        Math.round(titleEl.getBoundingClientRect().top - homeName.getBoundingClientRect().top)
      );
      mainEl.scrollTo({ top: targetScroll, behavior: behavior });
      return true;
    }

    el.scrollIntoView({ behavior: behavior, block: "start" });
    return true;
  }

  document.addEventListener("click", function (e) {
    var link = e.target.closest('a[data-section], a[href^="#"]');
    if (!link) return;
    var secAttr = link.getAttribute("data-section");
    var href = link.getAttribute("href") || "";
    var id = secAttr || (href.charAt(0) === "#" ? href.slice(1) : "");
    if (!id) return;
    if (scrollToId(id, false)) {
      e.preventDefault();
      if (window.history && window.history.pushState) {
        if (document.body.classList.contains("has-left-rail") && HOME_SECTIONS[id]) {
          window.history.pushState({ section: id }, "", "/" + id);
        } else {
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
        }
      }
    }
  });

  window.addEventListener("popstate", function () {
    var seg = window.location.pathname.replace(/^\/+|\/+$/g, "");
    if (HOME_SECTIONS[seg]) {
      scrollToId(seg, false);
    } else if (!seg) {
      scrollToId("about", false);
    }
  });

  window.addEventListener("load", function () {
    var params = new URLSearchParams(window.location.search);
    var sec = params.get("section");
    if (sec && HOME_SECTIONS[sec]) {
      scrollToId(sec, true);
      if (window.history && window.history.replaceState) {
        window.history.replaceState({ section: sec }, "", "/" + sec);
      }
      return;
    }
    if (window.location.hash && window.location.hash.length > 1) {
      var initId = window.location.hash.slice(1);
      if (scrollToId(initId, true) && window.history && window.history.replaceState) {
        if (document.body.classList.contains("has-left-rail") && HOME_SECTIONS[initId]) {
          window.history.replaceState({ section: initId }, "", "/" + initId);
        }
      }
    }
  });
})();

/* Starfield removed in favor of CSS ambient golden glow (body.has-left-rail::before). */
(function () {
  return;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canvas = document.createElement("canvas");
  canvas.id = "hb-starfield";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;opacity:0.78;";
  document.body.insertBefore(canvas, document.body.firstChild);

  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  var w = 0;
  var h = 0;
  var cx = 0;
  var cy = 0;
  var NUM = 210;
  var stars = [];

  function initStar(s, randomZ) {
    // Uniform directional (angular) and areal density around viewport center
    var maxR = Math.hypot(w, h) * 0.95;
    var theta = Math.random() * Math.PI * 2;
    var rad = Math.sqrt(Math.random()) * maxR;
    s.x = rad * Math.cos(theta);
    s.y = rad * Math.sin(theta);
    s.z = randomZ ? Math.max(1, Math.random() * w) : w;
    s.color = "#ffffff";
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    cx = w * 0.5;
    cy = h * 0.5;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!stars.length) {
      for (var i = 0; i < NUM; i++) {
        var s = {};
        initStar(s, true);
        stars.push(s);
      }
    }
  }

  function drawFrame() {
    ctx.clearRect(0, 0, w, h);
    var isLight = document.documentElement.getAttribute("data-theme") === "light";
    if (isLight) return;

    var speed = reduced ? 0 : 0.65;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      s.z -= s.user ? (reduced ? 0 : 4.2) : speed;
      if (s.z <= 1) {
        if (s.user) {
          stars.splice(i, 1);
          i--;
          continue;
        }
        initStar(s, false);
      }

      var k = 280 / s.z;
      var px = s.x * k + cx;
      var py = s.y * k + cy;
      if (px < -10 || px > w + 10 || py < -10 || py > h + 10) {
        if (s.user) {
          stars.splice(i, 1);
          i--;
          continue;
        }
        initStar(s, false);
        continue;
      }

      var depth = 1 - s.z / w;
      var r = Math.max(0.9, depth * (s.user ? 7.0 : 4.2));
      ctx.globalAlpha = Math.min(0.95, 0.18 + depth * 0.82);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function loop() {
    if (!document.hidden) drawFrame();
    if (!reduced) requestAnimationFrame(loop);
  }

  resize();
  window.addEventListener("resize", resize, { passive: true });
  drawFrame();
  if (!reduced) requestAnimationFrame(loop);
})();

/* Typewriter animation for #splash-name ("Hello, my name is Human1sh." -> fade in "Himanshu") */
(function () {
  var h1 = document.getElementById("splash-name");
  if (!h1) return;
  var prefixEl = document.getElementById("typewriter-prefix");
  var nameEl = document.getElementById("typewriter-name");
  var dotEl = document.getElementById("typewriter-dot");
  var caretEl = h1.querySelector(".dfm-caret");
  if (!prefixEl || !nameEl || !dotEl) return;

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var prefixText = "Hello, my name is ";
  var handleText = "Human1sh";
  var nameText = "Himanshu";
  if (reduced) {
    document.documentElement.classList.remove("is-intro-typing", "is-intro-pre");
    if (caretEl) caretEl.classList.add("is-done");
    return;
  }

  prefixEl.textContent = "";
  nameEl.textContent = "";
  dotEl.textContent = "";
  document.documentElement.classList.remove("is-intro-pre");

  var phase = "prefix";
  var idx = 0;

  function tick() {
    if (phase === "prefix") {
      idx += 1;
      prefixEl.textContent = prefixText.slice(0, idx);
      if (idx < prefixText.length) {
        var ch = prefixText.charAt(idx - 1);
        window.setTimeout(tick, ch === "," ? 220 : 50);
      } else {
        phase = "handle";
        idx = 0;
        window.setTimeout(tick, 60);
      }
      return;
    }

    if (phase === "handle") {
      idx += 1;
      nameEl.textContent = handleText.slice(0, idx);
      if (idx < handleText.length) {
        window.setTimeout(tick, 55);
      } else {
        dotEl.textContent = ".";
        if (caretEl) caretEl.classList.add("is-done");
        window.setTimeout(function () {
          nameEl.classList.add("is-swapping");
          window.setTimeout(function () {
            nameEl.textContent = nameText;
            nameEl.classList.remove("is-swapping");
            window.setTimeout(function () {
              document.documentElement.classList.remove("is-intro-typing");
            }, 220);
          }, 320);
        }, 550);
      }
    }
  }

  window.setTimeout(tick, 220);
})();

/* Top-center (Prev) & Bottom-center (Next) journey docks + one-section-at-a-time wheel stepper */
(function () {
  var dock = document.getElementById("journey-dock");
  var linkEl = document.getElementById("journey-link");
  var labelEl = document.getElementById("journey-label");
  var arrowEl = document.getElementById("journey-arrow");

  var topDock = document.getElementById("journey-top-dock");
  var topLinkEl = document.getElementById("journey-top-link");
  var topLabelEl = document.getElementById("journey-top-label");
  var quickNav = document.getElementById("quick-jump-nav");
  var quickLinks = quickNav ? Array.prototype.slice.call(quickNav.querySelectorAll("a[data-jump]")) : [];

  var sections = [
    { id: "top", title: "Home", nextLabel: "About me" },
    { id: "about", title: "About me", nextLabel: "What I've built" },
    { id: "projects", title: "What I've built", nextLabel: "Where I've worked" },
    { id: "appointments", title: "Where I've worked", nextLabel: "What drives me" },
    { id: "focus", title: "What drives me", nextLabel: "How I think" },
    { id: "toolkit", title: "How I think", nextLabel: "What I've published" },
    { id: "publications", title: "What I've published", nextLabel: "Derivations & notes" },
    { id: "notes", title: "Derivations & notes", nextLabel: "Work with me" },
    { id: "contact", title: "Work with me", nextLabel: "More about me" },
    { id: "more-about", title: "More about me", nextLabel: "Back to top" }
  ].map(function (item) {
    item.el = document.getElementById(item.id);
    return item;
  }).filter(function (item) { return !!item.el; });

  if (!sections.length) return;

  var activeIdx = -1;
  function updateJourney() {
    var midY = window.innerHeight * 0.42;
    var bestIdx = 0;
    for (var i = 0; i < sections.length; i++) {
      var rect = sections[i].el.getBoundingClientRect();
      if (rect.top <= midY) {
        bestIdx = i;
      }
    }
    if (bestIdx === activeIdx) return;
    activeIdx = bestIdx;

    var curr = sections[bestIdx];
    var isFirst = bestIdx === 0;
    var isLast = bestIdx === sections.length - 1;

    if (dock && linkEl && labelEl && arrowEl) {
      var target = isLast ? sections[0] : sections[bestIdx + 1];
      linkEl.href = "#" + target.id;
      labelEl.textContent = curr.nextLabel;
      arrowEl.innerHTML = isLast ? "&uarr;" : "&darr;";
    }

    if (topDock && topLinkEl && topLabelEl) {
      if (isFirst) {
        topDock.classList.add("is-hidden");
      } else {
        var prev = sections[bestIdx - 1];
        topLinkEl.href = "#" + prev.id;
        topLabelEl.textContent = prev.title;
        topDock.classList.remove("is-hidden");
      }
    }

    if (quickNav) {
      quickNav.classList.remove("is-hidden");
      var mapId = curr.id === "more-about" ? "contact" : curr.id;
      for (var q = 0; q < quickLinks.length; q++) {
        quickLinks[q].classList.toggle("is-active", quickLinks[q].getAttribute("data-jump") === mapId);
      }
    }

    if (dock) {
      dock.classList.toggle("is-on-splash", isFirst);
    }

    if (window.history && window.history.replaceState) {
      var targetUrl = isFirst
        ? (window.location.pathname + window.location.search)
        : (window.location.pathname + window.location.search + "#" + curr.id);
      var currentUrl = window.location.pathname + window.location.search + window.location.hash;
      if (currentUrl !== targetUrl) {
        window.history.replaceState(null, "", targetUrl);
      }
    }
  }

  window.addEventListener("scroll", updateJourney, { passive: true });
  window.addEventListener("resize", updateJourney, { passive: true });
  updateJourney();

  /* One-section-at-a-time wheel stepper */
  var isStepping = false;
  var lockUntil = 0;

  function stepTo(idx) {
    if (idx < 0 || idx >= sections.length) return;
    isStepping = true;
    lockUntil = Date.now() + 720;
    sections[idx].el.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(function () {
      isStepping = false;
      updateJourney();
    }, 680);
  }

  window.addEventListener("wheel", function (e) {
    if (Math.abs(e.deltaY) < 4) return;
    var now = Date.now();
    if (isStepping || now < lockUntil) {
      e.preventDefault();
      return;
    }

    updateJourney();
    var curr = sections[activeIdx];
    if (!curr) return;
    var rect = curr.el.getBoundingClientRect();
    var down = e.deltaY > 0;
    var fitsViewport = curr.el.scrollHeight <= window.innerHeight + 24;

    if (down) {
      var atBottom = fitsViewport || rect.bottom <= window.innerHeight + 8;
      if (atBottom && activeIdx < sections.length - 1) {
        e.preventDefault();
        stepTo(activeIdx + 1);
      }
    } else {
      var atTop = fitsViewport || rect.top >= -8;
      if (atTop && activeIdx > 0) {
        e.preventDefault();
        stepTo(activeIdx - 1);
      }
    }
  }, { passive: false });
})();

/* Scroll-progress bar + tabbed Skills showcase */
(function () {
  var bar = document.getElementById("scroll-progress");
  if (bar) {
    var updateBar = function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var frac = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = "scaleX(" + frac.toFixed(4) + ")";
    };
    updateBar();
    window.addEventListener("scroll", updateBar, { passive: true });
    window.addEventListener("resize", updateBar, { passive: true });
  }

  var tabs = Array.prototype.slice.call(document.querySelectorAll(".skills-tab"));
  var panels = Array.prototype.slice.call(document.querySelectorAll(".skills-panel"));
  if (!tabs.length) return;

  function activate(idx) {
    tabs.forEach(function (t, i) {
      var active = i === idx;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", active ? "true" : "false");
    });
    panels.forEach(function (p, i) {
      p.hidden = i !== idx;
    });
  }

  tabs.forEach(function (tab, idx) {
    tab.addEventListener("click", function () {
      activate(idx);
    });
    tab.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowRight") {
        var next = (idx + 1) % tabs.length;
        activate(next);
        tabs[next].focus();
      } else if (ev.key === "ArrowLeft") {
        var prev = (idx - 1 + tabs.length) % tabs.length;
        activate(prev);
        tabs[prev].focus();
      }
    });
  });
})();
