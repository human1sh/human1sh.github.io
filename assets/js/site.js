(() => {
  const root = document.documentElement;
  const header = document.getElementById("site-header");
  const themeBtn = document.getElementById("theme-toggle");
  const sunIcon = document.getElementById("icon-sun");
  const moonIcon = document.getElementById("icon-moon");
  const menuBtn = document.getElementById("menu-toggle");
  const nav = document.getElementById("site-nav");

  // 1. Theme persistence (Light default like Antonio's; Dark toggle like al-folio)
  function setTheme(theme) {
    root.setAttribute("data-theme", theme);
    localStorage.setItem("hb-theme", theme);
    if (sunIcon && moonIcon) {
      sunIcon.style.display = theme === "dark" ? "block" : "none";
      moonIcon.style.display = theme === "dark" ? "none" : "block";
    }
  }

  const saved = localStorage.getItem("hb-theme");
  if (saved === "dark" || saved === "light") {
    setTheme(saved);
  } else {
    setTheme("light");
  }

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

  // 4. Scroll-spy active link in al-folio top bar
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
    const observer = new IntersectionObserver(
      (entries) => {
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40) {
          setActiveNav("contact");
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
          setActiveNav("contact");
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

  // 8. Full visitor journey + return-visit tracking (GoatCounter)
  const GOATCOUNTER_SITE = "human1sh";

  // 8a. Persist ?ref=... in localStorage so return visits days later stay tagged
  const params = new URLSearchParams(window.location.search);
  const incomingRef = params.get("ref") || params.get("utm_source");
  if (incomingRef) {
    const cleanRef = incomingRef.toLowerCase().replace(/[^a-z0-9-_]/g, "");
    if (cleanRef) {
      localStorage.setItem("hb-ref", cleanRef);
      params.delete("ref");
      params.delete("utm_source");
      const remaining = params.toString();
      const cleanUrl =
        window.location.pathname + (remaining ? `?${remaining}` : "") + window.location.hash;
      history.replaceState({}, "", cleanUrl);
    }
  }
  const visitorRef = localStorage.getItem("hb-ref") || "direct";

  // 8b. Count repeat sessions (increments once per new browser tab/session)
  let visitCount = Number(localStorage.getItem("hb-visits") || "0");
  const isNewSession = !sessionStorage.getItem("hb-session-counted");
  if (isNewSession) {
    visitCount += 1;
    localStorage.setItem("hb-visits", String(visitCount));
    sessionStorage.setItem("hb-session-counted", "1");
  }

  // Send company tag as GoatCounter referrer so it appears under "Top referrers"
  window.goatcounter = {
    referrer: () => (visitorRef !== "direct" ? visitorRef : document.referrer),
  };

  const gcScript = document.createElement("script");
  gcScript.async = true;
  gcScript.src = "https://gc.zgo.at/count.js";
  gcScript.dataset.goatcounter = `https://${GOATCOUNTER_SITE}.goatcounter.com/count`;
  document.head.appendChild(gcScript);

  const firedEvents = new Set();
  const trackEvent = (action, once = false) => {
    if (once && firedEvents.has(action)) return;
    if (once) firedEvents.add(action);
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      window.goatcounter.count({
        path: `event/${visitorRef}/${action}`,
        title: `${visitorRef}: ${action}`,
        event: true,
      });
    }
  };

  // 8c. Flag return visits (visit 2+) once count.js finishes loading
  if (isNewSession && visitCount > 1) {
    gcScript.addEventListener("load", () => trackEvent(`return-visit-${visitCount}`, true));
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

  // 8f. Track 30s active reading + timezone
  setTimeout(() => {
    if (document.visibilityState === "visible") {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown";
      trackEvent(`engaged-30s-${tz.replace(/\//g, "-")}`, true);
    }
  }, 30000);

  // 8g. Track high-intent clicks (Email, GitHub, Projects, Filters, Plot Zooms)
  if (copyBtn) {
    copyBtn.addEventListener("click", () => trackEvent("copy-email"));
  }

  document.querySelectorAll("a[href]").forEach((link) => {
    link.addEventListener("click", () => {
      const href = link.getAttribute("href") || "";
      if (/github\.com/i.test(href)) {
        const repo = href.split("github.com/")[1]?.replace(/\/$/, "") || "profile";
        trackEvent(`github-${repo}`);
      } else if (/^\/?projects\//i.test(href)) {
        const proj = href.split("projects/")[1]?.replace(/\/$/, "") || "project";
        trackEvent(`project-${proj}`);
      }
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
})();