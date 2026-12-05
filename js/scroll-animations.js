(() => {
  "use strict";

  if (window.cinemoraAnimationsLoaded) return;
  window.cinemoraAnimationsLoaded = true;

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  // Scroll progress bar
  let progress = document.getElementById("cinemoraScrollProgress");
  if (!progress) {
    progress = document.createElement("div");
    progress.id = "cinemoraScrollProgress";
    progress.setAttribute("aria-hidden", "true");
    document.body.appendChild(progress);
  }

  function updateProgress() {
    const scrollable =
      document.documentElement.scrollHeight - window.innerHeight;
    const amount = scrollable > 0 ? window.scrollY / scrollable : 0;
    progress.style.transform = `scaleX(${Math.min(1, Math.max(0, amount))})`;
  }

  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  updateProgress();

  if (reduceMotion) {
    window.cinemoraAnimateDynamic = () => {};
    return;
  }

  const hasGSAP = typeof window.gsap !== "undefined";
  const hasScrollTrigger =
    hasGSAP && typeof window.ScrollTrigger !== "undefined";

  if (hasScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
  }

  // Page entrance animation
  if (hasGSAP) {
    const tl = window.gsap.timeline({
      defaults: { ease: "power3.out", duration: 0.7 }
    });

    tl.from(".app-sidebar", {
      x: -24,
      opacity: 0,
      duration: 0.6,
      clearProps: "transform,opacity"
    })
      .from(
        ".site-header",
        {
          y: -16,
          opacity: 0,
          duration: 0.55,
          clearProps: "transform,opacity"
        },
        "-=0.4"
      )
      .from(
        "#hero",
        {
          y: 18,
          opacity: 0,
          duration: 0.7,
          clearProps: "transform,opacity"
        },
        "-=0.35"
      )
      .from(
        "#searchArea",
        {
          y: 14,
          opacity: 0,
          duration: 0.5,
          clearProps: "transform,opacity"
        },
        "-=0.4"
      );

    // Subtle hero parallax via ScrollTrigger
    if (hasScrollTrigger) {
      window.gsap.to(".hero-bg", {
        yPercent: 10,
        ease: "none",
        scrollTrigger: {
          trigger: "#hero",
          start: "top top",
          end: "bottom top",
          scrub: true
        }
      });
    }
  }

  // Fallback IntersectionObserver for non-GSAP environments
  const fallbackObserver = !hasGSAP
    ? new IntersectionObserver(
        (entries, observer) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add("cinemora-in-view");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
      )
    : null;

  let dynamicTriggers = [];

  function animateDynamicContent() {
    const sections = document.querySelectorAll(".content-section");
    const cards = document.querySelectorAll(".movie-card:not([data-animated])");

    if (hasGSAP && hasScrollTrigger) {
      dynamicTriggers.forEach(t => t.kill());
      dynamicTriggers = [];

      sections.forEach(sec => {
        if (sec.dataset.animated) return;
        sec.dataset.animated = "1";

        const tween = window.gsap.from(sec.querySelector(".section-title") || sec, {
          y: 18,
          opacity: 0,
          duration: 0.55,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: sec,
            start: "top 90%",
            once: true
          }
        });
        if (tween.scrollTrigger) dynamicTriggers.push(tween.scrollTrigger);
      });

      if (cards.length) {
        cards.forEach(c => {
          c.dataset.animated = "1";
        });

        const batchTriggers = window.ScrollTrigger.batch(cards, {
          start: "top 92%",
          once: true,
          onEnter: batch => {
            window.gsap.fromTo(
              batch,
              { y: 20, opacity: 0 },
              {
                y: 0,
                opacity: 1,
                duration: 0.5,
                stagger: 0.04,
                ease: "power3.out",
                clearProps: "transform,opacity"
              }
            );
          }
        });
        if (Array.isArray(batchTriggers)) {
          dynamicTriggers.push(...batchTriggers);
        }
      }

      window.ScrollTrigger.refresh();
    } else if (fallbackObserver) {
      sections.forEach(sec => {
        if (!sec.classList.contains("cinemora-reveal")) {
          sec.classList.add("cinemora-reveal");
          fallbackObserver.observe(sec);
        }
      });
    }

    updateProgress();
  }

  window.cinemoraAnimateDynamic = animateDynamicContent;

  // Run once on load in case content rendered before deferred script
  animateDynamicContent();

  // Desktop 3D tilt on movie cards
  const canHover = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
  ).matches;

  if (canHover) {
    document.addEventListener("pointermove", event => {
      const card = event.target.closest?.(".movie-card");
      if (!card) return;

      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;

      const rotateY = (x - 0.5) * 9;
      const rotateX = (0.5 - y) * 9;

      card.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`;
    });

    document.addEventListener("pointerout", event => {
      const card = event.target.closest?.(".movie-card");
      if (!card) return;
      if (event.relatedTarget && card.contains(event.relatedTarget)) return;
      card.style.transform = "";
    });
  }

  document.addEventListener(
    "load",
    event => {
      if (event.target instanceof HTMLImageElement) {
        updateProgress();
      }
    },
    true
  );
})();
