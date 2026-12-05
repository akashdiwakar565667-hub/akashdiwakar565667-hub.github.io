(() => {
  "use strict";

  if (window.cinemoraAnimationsLoaded) return;
  window.cinemoraAnimationsLoaded = true;

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  let progress = document.getElementById("cinemoraScrollProgress");
  if (!progress) {
    progress = document.createElement("div");
    progress.id = "cinemoraScrollProgress";
    progress.setAttribute("aria-hidden", "true");
    document.body.appendChild(progress);
  }

  let progressRaf = 0;
  function updateProgress() {
    progressRaf = 0;
    const scrollable =
      document.documentElement.scrollHeight - window.innerHeight;
    const amount = scrollable > 0 ? window.scrollY / scrollable : 0;
    progress.style.transform = `scaleX(${Math.min(1, Math.max(0, amount))})`;
  }

  function scheduleProgress() {
    if (!progressRaf) {
      progressRaf = window.requestAnimationFrame(updateProgress);
    }
  }

  window.addEventListener("scroll", scheduleProgress, { passive: true });
  window.addEventListener("resize", scheduleProgress, { passive: true });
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

  // Lightweight one-shot entrance choreography
  if (hasGSAP) {
    const tl = window.gsap.timeline({
      defaults: { ease: "power2.out", duration: 0.48 }
    });

    tl.from(".app-sidebar", {
      x: -16,
      opacity: 0,
      clearProps: "transform,opacity"
    })
      .from(
        ".site-header",
        {
          y: -12,
          opacity: 0,
          clearProps: "transform,opacity"
        },
        "-=0.35"
      )
      .from(
        "#hero",
        {
          y: 14,
          opacity: 0,
          clearProps: "transform,opacity"
        },
        "-=0.3"
      );
  }

  // Lightweight IntersectionObserver reveal for sections (no per-frame scroll scrub lag)
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const sec = entry.target;
        observer.unobserve(sec);

        if (hasGSAP) {
          const cards = sec.querySelectorAll(".movie-card");
          window.gsap.fromTo(
            sec,
            { y: 14, opacity: 0.35 },
            {
              y: 0,
              opacity: 1,
              duration: 0.4,
              ease: "power2.out",
              clearProps: "transform,opacity"
            }
          );
          if (cards.length) {
            window.gsap.fromTo(
              cards,
              { y: 12, opacity: 0.3 },
              {
                y: 0,
                opacity: 1,
                duration: 0.36,
                stagger: 0.025,
                ease: "power2.out",
                clearProps: "transform,opacity"
              }
            );
          }
        } else {
          sec.classList.add("cinemora-in-view");
        }
      });
    },
    { threshold: 0.04, rootMargin: "40px 0px -20px 0px" }
  );

  function animateDynamicContent() {
    const sections = document.querySelectorAll(".content-section");
    sections.forEach(sec => {
      if (sec.dataset.animated) return;
      sec.dataset.animated = "1";
      if (!hasGSAP) sec.classList.add("cinemora-reveal");
      revealObserver.observe(sec);
    });
    scheduleProgress();
  }

  window.cinemoraAnimateDynamic = animateDynamicContent;
  animateDynamicContent();
})();
