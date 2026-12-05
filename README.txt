# CINEMORA Scroll Animation Upgrade (Phase 1)

This is an additive enhancement for the existing HTML/CSS/JavaScript CINEMORA project.
It does not replace `css/style.css` or `js/script.js`, and it does not change TMDB or Supabase logic.

## Files
- `index.html` — your supplied HTML with two stylesheet/script additions.
- `css/scroll-animations.css` — subtle 3D poster hover, progress line and motion styling.
- `js/scroll-animations.js` — GSAP scroll reveals, hero entrance/parallax, dynamic card reveals and watchlist count-up.

## Install
1. Back up your current website folder first.
2. Replace the project's `index.html` with this updated `index.html`.
3. Copy `css/scroll-animations.css` into your project's `css/` folder.
4. Copy `js/scroll-animations.js` into your project's `js/` folder.
5. Keep your existing `css/style.css` and `js/script.js` unchanged.
6. Commit and deploy to GitHub Pages.

The updated HTML loads GSAP 3.13.0 and ScrollTrigger from cdnjs. An internet connection is required for the CDN animations. If GSAP does not load, the script falls back to Intersection Observer reveals.

## Notes
- The animated counter uses the existing `#watchlistCount` badge; it does not invent site statistics.
- Animations respect `prefers-reduced-motion`.
- The hero parallax and reveal effects are intentionally subtle.
- Test the deployed site on desktop and mobile after installation.
