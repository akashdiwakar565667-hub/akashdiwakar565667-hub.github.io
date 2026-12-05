
(() => {
  "use strict";

  // Avoid initializing twice
  if (window.cinemoraAnimationsLoaded) return;
  window.cinemoraAnimationsLoaded = true;

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  // Add animation styles
  const style = document.createElement("style");
  style.textContent = `
    html {
      scroll-behavior: smooth;
    }

    #cinemora-scroll-progress {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 3px;
      background: linear-gradient(90deg, #8b5cf6, #ec4899);
      transform: scaleX(0);
      transform-origin: left;
      z-index: 99999;
      pointer-events: none;
    }

    .cinemora-reveal {
      opacity: 0;
      transform: translateY(35px);
      transition:
        opacity 0.7s ease,
        transform 0.7s cubic-bezier(.2,.7,.2,1);
    }

    .cinemora-reveal.is-visible {
      opacity: 1;
      transform: translateY(0);
    }

    .movie-card {
      transition:
        transform 0.35s ease,
        box-shadow 0.35s ease;
      will-change: transform;
    }

    .movie-card:hover {
      box-shadow: 0 15px 35px rgba(0,0,0,0.28);
    }

    .hero-bg {
      will-change: transform;
    }

    @media (prefers-reduced-motion: reduce) {
      *,
      *::before,
      *::after {
        scroll-behavior: auto !important;
        animation-duration: 0.01ms !important;
        transition-duration: 0.01ms !important;
      }

      .cinemora-reveal {
        opacity: 1;
        transform: none;
      }
    }
  `;
  document.head.appendChild(style);

  // Scroll progress bar
  const progress = document.createElement("div");
  progress.id = "cinemora-scroll-progress";
  document.body.appendChild(progress);

  function updateProgress() {
    const scrollable =
      document.documentElement.scrollHeight - window.innerHeight;

    const amount = scrollable > 0
      ? window.scrollY / scrollable
      : 0;

    progress.style.transform =
      `scaleX(${Math.min(1, Math.max(0, amount))})`;
  }

  window.addEventListener("scroll", updateProgress, {
    passive: true
  });

  window.addEventListener("resize", updateProgress);
  updateProgress();

  if (reduceMotion) return;

  // Elements that appear while scrolling
  const revealSelectors = [
    ".section-heading",
    ".search-area",
    ".filter-row",
    ".sort-row",
    ".content-section",
    ".footer",
    ".social-footer",
    "#sections > *",
    "#hero .hero-content"
  ];

  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.12,
      rootMargin: "0px 0px -40px 0px"
    }
  );

  function addReveal(element) {
    if (!(element instanceof HTMLElement)) return;
    if (element.classList.contains("cinemora-reveal")) return;

    element.classList.add("cinemora-reveal");
    revealObserver.observe(element);
  }

  function scanReveals(root = document) {
    revealSelectors.forEach(selector => {
      if (root.matches?.(selector)) addReveal(root);

      root.querySelectorAll?.(selector).forEach(addReveal);
    });
  }

  scanReveals();

  // Observe dynamically added content
  const contentObserver = new MutationObserver(mutations => {
    mutations.forEach(mutation => {
      mutation.addedNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          scanReveals(node);
        }
      });
    });
  });

  contentObserver.observe(document.body, {
    childList: true,
    subtree: true
  });

  // Movie card 3D hover effect (desktop pointer only)
  const canHover = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
  ).matches;

  if (canHover) {
    document.addEventListener("pointermove", event => {
      const card = event.target.closest(".movie-card");

      if (!card) return;

      const rect = card.getBoundingClientRect();

      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;

      const rotateY = (x - 0.5) * 10;
      const rotateX = (0.5 - y) * 10;

      card.style.transform =
        `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.025,1.025,1.025)`;
    });

    document.addEventListener("pointerout", event => {
      const card = event.target.closest(".movie-card");

      if (!card) return;

      if (event.relatedTarget && card.contains(event.relatedTarget)) {
        return;
      }

      card.style.transform = "";
    });
  }

  // Gentle hero background parallax
  let ticking = false;

  function updateHeroParallax() {
    const hero = document.querySelector("#hero");
    const heroBackground = document.querySelector(".hero-bg");

    if (!hero || !heroBackground) {
      ticking = false;
      return;
    }

    const rect = hero.getBoundingClientRect();

    if (rect.bottom > 0 && rect.top < window.innerHeight) {
      const offset = Math.max(
        -35,
        Math.min(35, rect.top * -0.08)
      );

      heroBackground.style.transform =
        `translate3d(0, ${offset}px, 0) scale(1.05)`;
    }

    ticking = false;
  }

  window.addEventListener("scroll", () => {
    if (!ticking) {
      window.requestAnimationFrame(updateHeroParallax);
      ticking = true;
    }
  }, { passive: true });

  updateHeroParallax();

  // Refresh after images load
  document.addEventListener("load", event => {
    if (event.target instanceof HTMLImageElement) {
      updateProgress();
    }
  }, true);

  window.addEventListener("resize", updateProgress);

  console.log("CINEMORA scroll animations initialized!");
})();
