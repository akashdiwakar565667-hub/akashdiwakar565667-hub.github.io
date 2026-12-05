/* ==========================================================
   CINEMORA — Scroll animation enhancement
   Does not replace or edit the existing application script.
   ========================================================== */
(() => {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;

  // Small visual progress indicator.
  const progress = document.createElement("div");
  progress.id = "cinemoraScrollProgress";
  progress.setAttribute("aria-hidden", "true");
  document.body.appendChild(progress);

  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? window.scrollY / max : 0;
    progress.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
  };
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  updateProgress();

  if (reducedMotion) return;

  const hasGSAP = typeof window.gsap !== "undefined";
  const seen = new WeakSet();

  // Graceful fallback if the animation CDN is unavailable.
  if (!hasGSAP) {
    const fallbackObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("cinemora-in-view");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12 });

    const observeFallback = node => {
      if (node.matches?.(".content-section, .section-heading, .search-area, .footer, .social-footer, .movie-card")) {
        fallbackObserver.observe(node);
      }
      node.querySelectorAll?.(".content-section, .section-heading, .search-area, .footer, .social-footer, .movie-card")
        .forEach(el => fallbackObserver.observe(el));
    };

    document.querySelectorAll(".content-section, .section-heading, .search-area, .footer, .social-footer, .movie-card")
      .forEach(el => fallbackObserver.observe(el));

    new MutationObserver(records => {
      records.forEach(record => record.addedNodes.forEach(node => {
        if (node.nodeType === 1) observeFallback(node);
      }));
    }).observe(document.body, { childList: true, subtree: true });

    return;
  }

  const { gsap } = window;
  const hasScrollTrigger = typeof window.ScrollTrigger !== "undefined";
  if (hasScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);

  gsap.defaults({ ease: "power3.out", duration: 0.85 });

  function reveal(el, options = {}) {
    if (!el || seen.has(el)) return;
    seen.add(el);

    const from = {
      autoAlpha: 0,
      y: options.y ?? 28,
      ...(options.from || {})
    };
    const to = {
      autoAlpha: 1,
      y: 0,
      duration: options.duration ?? 0.8,
      delay: options.delay ?? 0,
      clearProps: "transform",
      ...(options.to || {})
    };

    if (hasScrollTrigger) {
      gsap.fromTo(el, from, {
        ...to,
        scrollTrigger: {
          trigger: el,
          start: options.start || "top 88%",
          once: true
        }
      });
    } else {
      gsap.fromTo(el, from, to);
    }
  }

  function animateHero() {
    const hero = document.querySelector("#hero");
    const content = hero?.querySelector(".hero-content");
    const bg = hero?.querySelector(".hero-bg");
    if (!hero || !content) return;

    gsap.killTweensOf(content.children);
    gsap.fromTo(
      content.children,
      { autoAlpha: 0, y: 26 },
      { autoAlpha: 1, y: 0, duration: 0.72, stagger: 0.09, ease: "power3.out", overwrite: true }
    );

    if (bg && hasScrollTrigger) {
      gsap.killTweensOf(bg);
      gsap.to(bg, {
        yPercent: 12,
        ease: "none",
        scrollTrigger: {
          trigger: hero,
          start: "top top",
          end: "bottom top",
          scrub: 0.7,
          invalidateOnRefresh: true
        }
      });
    }
  }

  function animateMovieCards(scope = document) {
    const cards = [];
    if (scope.matches?.(".movie-card")) cards.push(scope);
    scope.querySelectorAll?.(".movie-card").forEach(card => cards.push(card));

    cards.forEach((card, index) => {
      if (seen.has(card)) return;
      reveal(card, {
        y: 34,
        duration: 0.72,
        delay: (index % 6) * 0.055,
        start: "top 92%",
        from: { scale: 0.975 }
      });
    });
  }

  function scan(scope = document) {
    const selectors = [
      ".section-heading",
      ".search-area",
      ".filter-row",
      ".sort-row",
      ".content-section",
      ".footer",
      ".social-footer"
    ].join(",");

    if (scope.matches?.(selectors)) reveal(scope);
    scope.querySelectorAll?.(selectors).forEach(el => reveal(el));
    animateMovieCards(scope);
    animateHero();
    if (hasScrollTrigger) ScrollTrigger.refresh();
  }

  // Animate the first page render.
  scan(document);

  // The app replaces #sections and #hero as users navigate/search.
  // Observe those updates so newly-rendered cards and hero content animate too.
  const mutationObserver = new MutationObserver(records => {
    let changed = false;
    records.forEach(record => {
      if (record.type === "childList") {
        record.addedNodes.forEach(node => {
          if (node.nodeType === 1) {
            scan(node);
            changed = true;
          }
        });
      }
    });
    if (changed && hasScrollTrigger) {
      requestAnimationFrame(() => ScrollTrigger.refresh());
    }
  });

  const hero = document.querySelector("#hero");
  const sections = document.querySelector("#sections");
  if (hero) mutationObserver.observe(hero, { childList: true, subtree: true });
  if (sections) mutationObserver.observe(sections, { childList: true, subtree: true });

  // Count-up effect for the existing watchlist badge, without changing its value.
  const countBadge = document.querySelector("#watchlistCount");
  let displayedCount = 0;
  if (countBadge) {
    const animateCount = () => {
      const target = Number.parseInt(countBadge.textContent, 10) || 0;
      gsap.killTweensOf({ value: displayedCount });
      const counter = { value: displayedCount };
      gsap.to(counter, {
        value: target,
        duration: 0.55,
        ease: "power2.out",
        onUpdate: () => { countBadge.textContent = String(Math.round(counter.value)); }
      });
      displayedCount = target;
      countBadge.classList.remove("cinemora-counter-pop");
      void countBadge.offsetWidth;
      countBadge.classList.add("cinemora-counter-pop");
    };

    const countObserver = new MutationObserver(animateCount);
    countObserver.observe(countBadge, { childList: true, characterData: true, subtree: true });
    animateCount();
  }

  // Re-run the hero entrance when the app swaps featured titles every few seconds.
  // The observer above catches its new child nodes; this also refreshes scroll geometry.
  window.addEventListener("load", () => {
    scan(document);
    if (hasScrollTrigger) ScrollTrigger.refresh();
  }, { once: true });

  // Avoid stale triggers if the browser restores the page from its back-forward cache.
  window.addEventListener("pageshow", () => {
    if (hasScrollTrigger) ScrollTrigger.refresh();
  });
})();
