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

  // 1. Theme persistence (Light default; Dark toggle)
  function setTheme(theme) {
    root.setAttribute("data-theme", theme);
    safeSet(localStorage, "hb-theme", theme);
    if (sunIcon && moonIcon) {
      sunIcon.style.display = theme === "dark" ? "block" : "none";
      moonIcon.style.display = theme === "dark" ? "none" : "block";
    }
  }

  const saved = safeGet(localStorage, "hb-theme");
  setTheme(saved === "dark" || saved === "light" ? saved : "light");

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      setTheme(next);
    });
  }

  // 2. Sticky header shadow on scroll
  const onScroll = () => {
    if (!header) return;
    header.classList.toggle("is-stuck", window.scrollY > 8);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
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
    const observer = new IntersectionObserver(
      (entries) => {
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40) {
          setActiveNav(lastSectionId);
          return;
        }
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveNav(entry.target.id);
          }
        });
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0 }
    );
    sections.forEach((sec) => observer.observe(sec));
    window.addEventListener(
      "scroll",
      () => {
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40) {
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
        const grid = document.getElementById("projects-grid");
        if (f !== "all" && grid && bar.dataset.target.indexOf("project-card") > -1) {
          grid.classList.remove("is-collapsed");
          const t = document.getElementById("projects-toggle");
          if (t) t.parentElement.hidden = true;
        }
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

  // 5a. Projects: show flagship first, expand on demand
  const pToggle = document.getElementById("projects-toggle");
  if (pToggle) {
    pToggle.addEventListener("click", () => {
      document.getElementById("projects-grid").classList.remove("is-collapsed");
      pToggle.parentElement.hidden = true;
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

  function detectExternalSource() {
    if (!document.referrer) return null;
    try {
      const refHost = new URL(document.referrer).hostname.toLowerCase();
      if (!refHost || refHost === window.location.hostname) return null;
      if (/(^|\.)(linkedin\.com|lnkd\.in|licdn\.com)$/.test(refHost)) return "linkedin";
      if (/(^|\.)(github\.com|github\.io)$/.test(refHost)) return "github";
      if (/(^|\.)(t\.co|x\.com|twitter\.com)$/.test(refHost)) return "x-twitter";
      if (/scholar\.google\./.test(refHost)) return "google-scholar";
      if (/(mail\.google\.com|outlook\.live\.com|outlook\.office\.com)/.test(refHost)) return "email";
      return refHost.replace(/^www\./, "").replace(/[^a-z0-9-_]/g, "-");
    } catch {
      return null;
    }
  }

  // 8a. Resolve visitor source:
  //     ?ref= / ?utm_source= / ?src= > saved localStorage tag > browser referrer > CV deep-link heuristic > direct
  const params = new URLSearchParams(window.location.search);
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

  // 8b. Count repeat sessions
  let visitCount = Number(safeGet(localStorage, "hb-visits") || "0");
  const isNewSession = !safeGet(sessionStorage, "hb-session-counted");
  if (isNewSession) {
    visitCount += 1;
    safeSet(localStorage, "hb-visits", String(visitCount));
    safeSet(sessionStorage, "hb-session-counted", "1");
  }

  // Send resolved source as GoatCounter referrer so it shows under "Top referrers"
  window.goatcounter = {
    referrer: () => (visitorRef !== "direct" ? visitorRef : document.referrer),
  };

  const gcScript = document.createElement("script");
  gcScript.async = true;
  gcScript.src = "https://gc.zgo.at/count.js";
  gcScript.dataset.goatcounter = `https://${GOATCOUNTER_SITE}.goatcounter.com/count`;
  document.head.appendChild(gcScript);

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
    if (once && firedEvents.has(action)) return;
    if (once) firedEvents.add(action);
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      sendToGoatCounter(action);
    } else {
      pendingEvents.push(action);
    }
  };

  gcScript.addEventListener("load", () => {
    while (pendingEvents.length) {
      const action = pendingEvents.shift();
      if (window.goatcounter && typeof window.goatcounter.count === "function") {
        sendToGoatCounter(action);
      }
    }
  });

  // 8c. Flag return visits (visit 2+)
  if (isNewSession && visitCount > 1) {
    trackEvent(`return-visit-${visitCount}`, true);
  }

  // 8d. Track which homepage sections they actually paused to read (3s dwell)
  if (sections.length && "IntersectionObserver" in window) {
    const dwellTimers = new Map();
    const readObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = entry.target.id;
          if (entry.isIntersecting) {
            if (!dwellTimers.has(id)) {
              dwellTimers.set(
                id,
                setTimeout(() => trackEvent(`read-section-${id}`, true), 3000)
              );
            }
          } else if (dwellTimers.has(id)) {
            clearTimeout(dwellTimers.get(id));
            dwellTimers.delete(id);
          }
        });
      },
      { threshold: 0.35 }
    );
    sections.forEach((sec) => readObserver.observe(sec));
  }

  // 8e. Track scroll depth (50% & 90%) on project pages and notes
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

  // 8f. Background-tab safe 30s active reading timer + timezone
  let activeMs = 0;
  let visibleSince = document.visibilityState === "visible" ? Date.now() : null;
  let engagedTimer = null;

  const scheduleEngaged = () => {
    if (firedEvents.has("engaged-30s-done") || visibleSince === null) return;
    const remaining = Math.max(0, 30000 - activeMs);
    engagedTimer = setTimeout(() => {
      if (document.visibilityState === "visible") {
        firedEvents.add("engaged-30s-done");
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown";
        trackEvent(`engaged-30s-${tz.replace(/\//g, "-")}`, true);
      }
    }, remaining);
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      visibleSince = Date.now();
      scheduleEngaged();
    } else {
      if (visibleSince !== null) {
        activeMs += Date.now() - visibleSince;
        visibleSince = null;
      }
      if (engagedTimer) {
        clearTimeout(engagedTimer);
        engagedTimer = null;
      }
    }
  });
  scheduleEngaged();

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
          { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
        );
        headings.forEach((h) => tocObs.observe(h));
      }
    }
  }
})();