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

    const urlFilter = new URLSearchParams(window.location.search).get("track") || window.location.hash.replace(/^#/, "");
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

  // 8. Independent viewer tracking + "You are user number XX" footer badge (GoatCounter)
  const GOATCOUNTER_SITE = "human1sh";
  const footerRow = document.querySelector(".site-footer .footer-row");

  const gcScript = document.createElement("script");
  gcScript.async = true;
  gcScript.src = "https://gc.zgo.at/count.js";
  gcScript.dataset.goatcounter = `https://${GOATCOUNTER_SITE}.goatcounter.com/count`;
  document.head.appendChild(gcScript);

  if (footerRow) {
    const badge = document.createElement("span");
    badge.className = "viewer-counter";
    badge.id = "viewer-counter";
    footerRow.appendChild(badge);

    const renderVisitorNum = (num) => {
      if (num) badge.textContent = `You are user number ${num}`;
    };

    const cachedNum = localStorage.getItem("hb-visitor-num");
    if (cachedNum && cachedNum !== "0") {
      renderVisitorNum(cachedNum);
    } else {
      const fetchCount = () => {
        setTimeout(async () => {
          try {
            const res = await fetch(`https://${GOATCOUNTER_SITE}.goatcounter.com/counter/TOTAL.json`);
            if (!res.ok) return;
            const data = await res.json();
            const raw = data && (data.count_unique ?? data.count);
            const rawStr = raw !== undefined && raw !== null ? String(raw).trim() : "";
            const parsed = Number(rawStr.replace(/,/g, ""));
            const count = rawStr && Number.isFinite(parsed) && parsed < 1 ? "1" : rawStr;
            if (count) {
              localStorage.setItem("hb-visitor-num", count);
              renderVisitorNum(count);
            }
          } catch {
            // Silently ignore if offline, adblocked, or counter endpoint not enabled yet
          }
        }, 800);
      };
      fetchCount();
    }
  }
  // 9. Physical First Principles carousel & 4-Layer Architecture tabs
  const axiomSlides = Array.from(document.querySelectorAll(".axiom-slide[data-axiom]"));
  const axiomCounter = document.getElementById("axiom-counter");
  const axiomPrev = document.getElementById("axiom-prev");
  const axiomNext = document.getElementById("axiom-next");
  if (axiomSlides.length && axiomCounter && axiomPrev && axiomNext) {
    let idx = 0;
    const showAxiom = (nextIdx) => {
      idx = (nextIdx + axiomSlides.length) % axiomSlides.length;
      axiomSlides.forEach((s, i) => {
        s.hidden = i !== idx;
        s.classList.toggle("is-active", i === idx);
      });
      axiomCounter.textContent = `Principle ${idx + 1} of ${axiomSlides.length}`;
    };
    axiomPrev.addEventListener("click", () => showAxiom(idx - 1));
    axiomNext.addEventListener("click", () => showAxiom(idx + 1));
  }

  const layerTabs = Array.from(document.querySelectorAll(".layer-tabs [data-layer]"));
  const layerViews = Array.from(document.querySelectorAll(".layer-views .layer-view[data-layer]"));
  if (layerTabs.length && layerViews.length) {
    layerTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.layer;
        layerTabs.forEach((t) => {
          const active = t.dataset.layer === target;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        layerViews.forEach((v) => {
          const active = v.dataset.layer === target;
          v.hidden = !active;
          v.classList.toggle("is-active", active);
        });
      });
    });
  }
})();
