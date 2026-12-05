const SUPABASE_URL = "https://arbndmdtymvbxoepatfa.supabase.co";
const SUPABASE_KEY = "sb_publishable_OnRaBC60COjHC0S-ra-Puw_kAe9Sq5I";

const supabaseClient = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

const TMDB_PROXY = "https://akashdiwakar565667-hub-github-io.vercel.app/api/tmdb";
const IMG = "https://image.tmdb.org/t/p/";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const state = {
  view: "home",
  filter: "All",
  query: "",
  sort: "popularity",
  movies: [],
  series: [],
  all: [],
  heroItems: [],
  heroIndex: 0,
  searchResults: [],
  catalog: new Map(),
  watchlist: read("cinemora-watchlist", []),
  watchlistItems: read("cinemora-watchlist-items", {}),
  recent: read("cinemora-recent", []),
  session: null
};

const VIEW_LABELS = {
  home: "Discover",
  movies: "Movies",
  series: "TV Series",
  genres: "Genres",
  trending: "Trending"
};

function read(k, fallback) {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

function save(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
}

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, m => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[m]));
}

function toast(message) {
  const stack = $("#toastStack");
  if (!stack) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 300);
  }, 2300);
}

/* =========================
   AUTHENTICATION (Supabase)
   ========================= */

let authMode = "login";

function openAuth(mode = "login") {
  authMode = mode;
  $("#authBackdrop")?.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  updateAuthUI();
}

function closeAuth() {
  $("#authBackdrop")?.classList.add("hidden");
  if ($("#modalBackdrop")?.classList.contains("hidden")) {
    document.body.style.overflow = "";
  }
}

function updateAuthUI() {
  const signup = authMode === "signup";

  $("#authTitle").textContent = signup ? "Create Account" : "Login";
  $("#authSubtitle").textContent = signup
    ? "Create your Cinemora account."
    : "Continue your cinematic journey.";
  $("#authSubmit").textContent = signup ? "Create Account" : "Login";
  $("#authSwitchText").textContent = signup
    ? "Already have an account?"
    : "Don't have an account?";
  $("#authSwitch").textContent = signup ? "Login" : "Sign Up";

  $$(".signup-only").forEach(el => {
    el.classList.toggle("hidden", !signup);
  });

  $("#authMessage").textContent = "";
}

async function handleAuth(event) {
  event.preventDefault();
  if (!supabaseClient) {
    toast("Authentication service unavailable.");
    return;
  }

  const email = $("#authEmail").value.trim();
  const password = $("#authPassword").value;
  const username = $("#authName").value.trim();

  const message = $("#authMessage");
  const submit = $("#authSubmit");

  message.textContent = "";
  submit.disabled = true;

  try {
    if (authMode === "signup") {
      if (!username) {
        throw new Error("Please enter a username.");
      }

      const { error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: { username }
        }
      });

      if (error) throw error;

      message.textContent =
        "Account created! Check your email to confirm your account.";
      $("#authForm").reset();
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      closeAuth();
      toast("Welcome back to Cinemora");
      await updateAuthButton();
    }
  } catch (error) {
    console.error(error);
    message.textContent = error.message || "Authentication failed.";
  } finally {
    submit.disabled = false;
    submit.textContent = authMode === "signup" ? "Create Account" : "Login";
  }
}

async function updateAuthButton() {
  if (!supabaseClient) return;

  try {
    const {
      data: { session }
    } = await supabaseClient.auth.getSession();

    state.session = session || null;

    const button = $("#profileBtn");
    const sbAvatar = $("#sidebarAvatar");
    const sbName = $("#sidebarProfileName");
    const sbSub = $("#sidebarProfileSub");

    if (session?.user) {
      const username =
        session.user.user_metadata?.username ||
        session.user.email?.split("@")[0] ||
        "User";
      const initial = username.charAt(0).toUpperCase();

      if (button) {
        button.textContent = initial;
        button.title = `Signed in as ${username}`;
      }
      if (sbAvatar) sbAvatar.textContent = initial;
      if (sbName) sbName.textContent = username;
      if (sbSub) sbSub.textContent = session.user.email || "Signed in";
    } else {
      if (button) {
        button.textContent = "A";
        button.title = "Login / Sign Up";
      }
      if (sbAvatar) sbAvatar.textContent = "A";
      if (sbName) sbName.textContent = "Guest Explorer";
      if (sbSub) sbSub.textContent = "Sign in to sync";
    }
  } catch (err) {
    console.error("Session check failed:", err);
  }
}

function handleProfileClick() {
  if (state.session?.user) {
    openProfile(state.session);
  } else {
    openAuth("login");
  }
}

function bindAuthUI() {
  $("#profileBtn")?.addEventListener("click", handleProfileClick);
  $("#sidebarProfile")?.addEventListener("click", handleProfileClick);
  $("#authClose")?.addEventListener("click", closeAuth);

  $("#authBackdrop")?.addEventListener("click", e => {
    if (e.target.id === "authBackdrop") {
      closeAuth();
    }
  });

  $("#authSwitch")?.addEventListener("click", () => {
    authMode = authMode === "login" ? "signup" : "login";
    updateAuthUI();
  });

  $("#authForm")?.addEventListener("submit", handleAuth);

  if (supabaseClient) {
    supabaseClient.auth.onAuthStateChange(() => {
      updateAuthButton();
    });
  }

  updateAuthButton();
}

/* =========================
   CATALOG & TMDB API
   ========================= */

function isSaved(id) {
  return state.watchlist.includes(Number(id));
}

function updateCount() {
  const count = state.watchlist.length;
  const badge = $("#watchlistCount");
  const sbBadge = $("#sidebarWatchlistBadge");
  if (badge) {
    badge.textContent = count;
    badge.classList.remove("cinemora-counter-pop");
    void badge.offsetWidth;
    badge.classList.add("cinemora-counter-pop");
  }
  if (sbBadge) {
    sbBadge.textContent = count;
  }
}

function image(path, size = "w500") {
  return path ? IMG + size + path : placeholder();
}

function placeholder() {
  return (
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#19102e"/>
            <stop offset="100%" stop-color="#0b0716"/>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#g)"/>
        <text x="50%" y="50%" fill="#c084fc" text-anchor="middle" font-family="Inter, Arial" font-weight="800" font-size="34" letter-spacing="4">CINEMORA</text>
      </svg>`
    )
  );
}

async function api(path, params = {}) {
  const url = new URL(TMDB_PROXY);
  url.searchParams.set("path", path);

  Object.entries(params).forEach(([k, v]) => {
    url.searchParams.set(k, v);
  });

  const res = await fetch(url.toString());

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`TMDB request failed: ${res.status} ${text}`);
  }

  return res.json();
}

function normalize(x, type) {
  return {
    id: Number(x.id),
    tmdbId: Number(x.id),
    title: x.title || x.name || "Untitled",
    type,
    year: (x.release_date || x.first_air_date || "").slice(0, 4) || "N/A",
    rating: Number(x.vote_average || 0).toFixed(1),
    popularity: Number(x.popularity || 0),
    genres: [],
    description: x.overview || "No description is available.",
    poster: image(x.poster_path, "w500"),
    backdrop: image(x.backdrop_path, "w1280"),
    language: (x.original_language || "").toUpperCase(),
    voteCount: x.vote_count || 0
  };
}

function registerItems(items) {
  items.forEach(item => {
    if (item && item.id) {
      state.catalog.set(`${item.type}-${item.id}`, item);
    }
  });
}

function findItem(id, type) {
  const numId = Number(id);
  if (type && state.catalog.has(`${type}-${numId}`)) {
    return state.catalog.get(`${type}-${numId}`);
  }
  return (
    state.all.find(x => x.id === numId && (!type || x.type === type)) ||
    state.watchlistItems[numId] ||
    null
  );
}

function dedupe(arr) {
  const map = new Map();
  arr.forEach(x => map.set(`${x.type}-${x.id}`, x));
  return [...map.values()];
}

async function loadHome() {
  $("#sections").innerHTML = `<div class="loading glass-panel">Loading CINEMORA from TMDB…</div>`;
  try {
    const [trending, movies, tv, genresM, genresT] = await Promise.all([
      api("/trending/all/week", { language: "en-US" }),
      api("/movie/popular", { language: "en-US", page: 1 }),
      api("/tv/popular", { language: "en-US", page: 1 }),
      api("/genre/movie/list", { language: "en-US" }),
      api("/genre/tv/list", { language: "en-US" })
    ]);

    const genreMap = new Map();
    [...(genresM.genres || []), ...(genresT.genres || [])].forEach(g =>
      genreMap.set(g.id, g.name)
    );

    const make = (items, type) =>
      items.map(x => {
        const item = normalize(x, type);
        item.genres = (x.genre_ids || [])
          .map(id => genreMap.get(id))
          .filter(Boolean);
        return item;
      });

    state.movies = make(movies.results || [], "Movie");
    state.series = make(tv.results || [], "Series");

    const trend = (trending.results || [])
      .filter(x => x.media_type === "movie" || x.media_type === "tv")
      .map(x => {
        const item = normalize(x, x.media_type === "movie" ? "Movie" : "Series");
        item.genres = (x.genre_ids || [])
          .map(id => genreMap.get(id))
          .filter(Boolean);
        return item;
      });

    state.all = dedupe([...trend, ...state.movies, ...state.series]);
    state.heroItems = trend.length ? trend.slice(0, 6) : state.all.slice(0, 6);
    registerItems(state.all);

    renderHero(state.heroItems);
    renderCurrent();
  } catch (err) {
    console.error(err);
    $("#hero").innerHTML = `<div class="hero-error"><h1>TMDB connection needed</h1><p>${esc(err.message)}</p></div>`;
    $("#sections").innerHTML = `<div class="empty-state glass-panel"><h3>Could not load movies</h3><p>Check your API key and refresh the page.</p></div>`;
  }
}

/* =========================
   UI RENDERING
   ========================= */

function card(item, delay = 0) {
  const saved = isSaved(item.id);
  return `<article class="movie-card" data-id="${item.id}" data-type="${item.type}" style="animation-delay:${delay}ms">
    <div class="poster-wrap">
      <img class="poster" loading="lazy" src="${item.poster}" alt="${esc(item.title)} poster"
           onerror="this.onerror=null;this.src='${placeholder()}'">
      <div class="card-badges">
        <span class="card-type-badge">${esc(item.type)}</span>
        <span class="card-rating-badge">★ ${esc(item.rating)}</span>
      </div>
      <div class="card-overlay">
        <div class="card-actions">
          <button type="button" class="mini-btn mini-watch" data-action="watch" data-id="${item.id}" data-type="${item.type}" data-title="${esc(item.title)}" title="Watch Now">▶ Watch</button>
          <button type="button" class="mini-btn" data-action="details" data-id="${item.id}" data-type="${item.type}" title="More Info">ⓘ</button>
          <button type="button" class="mini-btn ${saved ? "is-saved" : ""}" data-action="save" data-id="${item.id}" data-type="${item.type}" title="${saved ? "Remove from Watchlist" : "Add to Watchlist"}">${saved ? "♥" : "♡"}</button>
        </div>
      </div>
    </div>
    <div class="card-info">
      <p class="card-title">${esc(item.title)}</p>
      <div class="card-sub"><span>${esc(item.year)} • ${esc(item.type)}</span><span class="rating">★ ${esc(item.rating)}</span></div>
    </div>
  </article>`;
}

function renderHero(items) {
  if (!items || !items.length) return;
  const maxHero = Math.min(items.length, 6);
  const idx = ((state.heroIndex % maxHero) + maxHero) % maxHero;
  const item = items[idx];

  const dots = Array.from({ length: maxHero }, (_, i) =>
    `<button type="button" class="hero-dot ${i === idx ? "active" : ""}" data-hero-dot="${i}" aria-label="Show featured item ${i + 1}"></button>`
  ).join("");

  $("#hero").innerHTML = `
    <div class="hero-bg" style="background-image:url('${item.backdrop}')"></div>
    <div class="hero-content">
      <p class="eyebrow">FEATURED ${item.type.toUpperCase()}</p>
      <h1>${esc(item.title)}</h1>
      <div class="meta">
        <span class="meta-pill rating">★ ${esc(item.rating)}</span>
        <span class="meta-pill">${esc(item.year)}</span>
        <span class="meta-pill">${esc(item.language || "TMDB")}</span>
        ${item.genres.slice(0, 3).map(g => `<span class="tag">${esc(g)}</span>`).join("")}
      </div>
      <p class="hero-desc">${esc(item.description)}</p>
      <div class="hero-actions">
        <button type="button" class="primary-btn" data-action="watch" data-id="${item.id}" data-type="${item.type}" data-title="${esc(item.title)}">▶ Watch Now</button>
        <button type="button" class="secondary-btn" data-action="details" data-id="${item.id}" data-type="${item.type}">More Info</button>
        <button type="button" class="secondary-btn" data-action="save" data-id="${item.id}" data-type="${item.type}">${isSaved(item.id) ? "♥ Saved" : "♡ Watchlist"}</button>
      </div>
    </div>
    ${maxHero > 1 ? `<div class="hero-dots">${dots}</div>` : ""}`;

  requestAnimationFrame(() => $(".hero-bg")?.classList.add("zoom"));
  bindDynamic();
}

function filters() {
  const values = [
    "All",
    "Movies",
    "Series",
    "Action",
    "Adventure",
    "Comedy",
    "Drama",
    "Fantasy",
    "Sci-Fi",
    "Thriller",
    "Animation",
    "Horror",
    "Romance"
  ];
  $("#filterRow").innerHTML = values
    .map(
      v =>
        `<button type="button" class="filter-chip ${state.filter === v ? "active" : ""}" data-filter="${v}">${v}</button>`
    )
    .join("");
}

function currentItems() {
  let items =
    state.view === "movies"
      ? state.movies
      : state.view === "series"
      ? state.series
      : state.view === "trending"
      ? [...state.all].sort((a, b) => b.popularity - a.popularity)
      : state.all;

  if (state.filter === "Movies") items = items.filter(x => x.type === "Movie");
  if (state.filter === "Series") items = items.filter(x => x.type === "Series");
  if (!["All", "Movies", "Series"].includes(state.filter)) {
    items = items.filter(x => x.genres.includes(state.filter));
  }

  const q = state.query.trim().toLowerCase();
  if (q) {
    items = items.filter(x =>
      `${x.title} ${x.year} ${x.type} ${x.genres.join(" ")}`
        .toLowerCase()
        .includes(q)
    );
  }
  return sortItems(items);
}

function sortItems(items) {
  const a = [...items];
  if (state.sort === "rating") a.sort((x, y) => Number(y.rating) - Number(x.rating));
  if (state.sort === "newest") a.sort((x, y) => (Number(y.year) || 0) - (Number(x.year) || 0));
  if (state.sort === "oldest") a.sort((x, y) => (Number(x.year) || 9999) - (Number(y.year) || 9999));
  if (state.sort === "az") a.sort((x, y) => x.title.localeCompare(y.title));
  if (state.sort === "popularity") a.sort((x, y) => y.popularity - x.popularity);
  return a;
}

function section(title, items) {
  if (!items.length) return "";
  return `<section class="content-section">
    <div class="section-title"><h3>${esc(title)}</h3></div>
    <div class="movie-grid">${items.map((x, i) => card(x, i * 25)).join("")}</div>
  </section>`;
}

function renderHome() {
  $("#pageTitle").textContent =
    state.query || state.filter !== "All" ? "Filtered Results" : "Trending Now";
  $("#sortRow").classList.toggle("hidden", !(state.query || state.filter !== "All"));
  filters();

  if (state.query || state.filter !== "All") {
    const items = currentItems();
    $("#sections").innerHTML = items.length
      ? section(`${items.length} result${items.length === 1 ? "" : "s"}`, items)
      : `<div class="empty-state glass-panel"><div class="empty-icon">⌕</div><h3>No stories found</h3><p>Try another title or genre.</p></div>`;
    bindDynamic();
    window.cinemoraAnimateDynamic?.();
    return;
  }

  $("#sections").innerHTML =
    section("Trending This Week", state.all.slice(0, 12)) +
    section("Popular Movies", state.movies.slice(0, 12)) +
    section("Popular Series", state.series.slice(0, 12)) +
    section(
      "Top Rated",
      [...state.all]
        .sort((a, b) => Number(b.rating) - Number(a.rating))
        .slice(0, 12)
    );
  bindDynamic();
  window.cinemoraAnimateDynamic?.();
}

function renderLibrary(title, items) {
  $("#pageTitle").textContent = title;
  $("#sortRow").classList.remove("hidden");
  filters();
  const out = sortItems(
    items.filter(x => {
      if (state.filter === "All") return true;
      if (state.filter === "Movies") return x.type === "Movie";
      if (state.filter === "Series") return x.type === "Series";
      return x.genres.includes(state.filter);
    })
  );
  $("#sections").innerHTML = out.length
    ? section(`${out.length} titles`, out)
    : `<div class="empty-state glass-panel"><div class="empty-icon">◈</div><h3>Nothing found</h3><p>Try another filter.</p></div>`;
  bindDynamic();
  window.cinemoraAnimateDynamic?.();
}

function renderCurrent() {
  if (state.view === "home") renderHome();
  else if (state.view === "movies") renderLibrary("Movies", state.movies);
  else if (state.view === "series") renderLibrary("TV Series", state.series);
  else if (state.view === "trending") renderLibrary("Trending", state.all);
  else if (state.view === "genres") renderLibrary("Browse Genres", state.all);
  updateCount();
}

/* =========================
   DETAILS, WATCH & WATCHLIST
   ========================= */

function openWatchUrl(title) {
  const cleanTitle = String(title || "").trim();
  if (!cleanTitle) return;
  const targetUrl =
    "https://1shows.watch/search?keyword=" + encodeURIComponent(cleanTitle);
  const win = window.open(targetUrl, "_blank", "noopener,noreferrer");
  if (!win) {
    window.location.href = targetUrl;
  }
}

async function openDetails(id, type) {
  const numId = Number(id);
  const endpoint = type === "Series" ? `/tv/${numId}` : `/movie/${numId}`;
  try {
    const item = await api(endpoint, { language: "en-US" });
    const normalized = normalize(item, type);
    normalized.genres = (item.genres || []).map(g => g.name);
    registerItems([normalized]);

    state.recent = [numId, ...state.recent.filter(x => x !== numId)].slice(0, 12);
    save("cinemora-recent", state.recent);

    const runtimeInfo = item.runtime
      ? `${item.runtime} min`
      : item.number_of_seasons
      ? `${item.number_of_seasons} season${item.number_of_seasons > 1 ? "s" : ""}`
      : "";

    $("#modalContent").innerHTML = `
      <div class="detail-hero" style="background-image:url('${image(item.backdrop_path, "w1280")}')"></div>
      <div class="detail-content">
        <div class="detail-main">
          <img class="detail-poster" src="${image(item.poster_path, "w500")}" alt="${esc(normalized.title)} poster">
          <div class="detail-text">
            <p class="eyebrow">${esc(type.toUpperCase())}</p>
            <h2>${esc(normalized.title)}</h2>
            <div class="meta">
              <span class="meta-pill rating">★ ${esc(normalized.rating)}</span>
              <span class="meta-pill">${esc(normalized.year)}</span>
              ${runtimeInfo ? `<span class="meta-pill">${esc(runtimeInfo)}</span>` : ""}
              ${normalized.genres.map(g => `<span class="tag">${esc(g)}</span>`).join("")}
            </div>
            <p class="detail-description">${esc(normalized.description)}</p>
            <p class="detail-description"><b>Original language:</b> ${esc(normalized.language || "N/A")}</p>
            <div class="hero-actions">
              <button type="button" class="primary-btn" data-action="watch" data-id="${numId}" data-type="${type}" data-title="${esc(normalized.title)}">▶ Watch Now</button>
              <button type="button" class="secondary-btn" data-action="save" data-id="${numId}" data-type="${type}">${isSaved(numId) ? "♥ Saved" : "♡ Watchlist"}</button>
              ${item.homepage ? `<a class="secondary-btn" href="${esc(item.homepage)}" target="_blank" rel="noopener noreferrer">Official Site</a>` : ""}
            </div>
          </div>
        </div>
      </div>`;

    $("#modalBackdrop").classList.remove("hidden");
    document.body.style.overflow = "hidden";
    bindDynamic();
  } catch (e) {
    toast("Could not load title details.");
    console.error(e);
  }
}

function toggleWatchlist(id, type) {
  const numId = Number(id);
  const item = findItem(numId, type);

  if (isSaved(numId)) {
    state.watchlist = state.watchlist.filter(x => x !== numId);
    delete state.watchlistItems[numId];
    toast("Removed from Watchlist");
  } else {
    state.watchlist.push(numId);
    if (item) {
      state.watchlistItems[numId] = item;
    }
    toast("Added to Watchlist");
  }

  save("cinemora-watchlist", state.watchlist);
  save("cinemora-watchlist-items", state.watchlistItems);
  updateCount();

  const saved = isSaved(numId);
  $$(`[data-action="save"][data-id="${numId}"]`).forEach(btn => {
    btn.classList.toggle("is-saved", saved);
    if (btn.classList.contains("secondary-btn")) {
      btn.textContent = saved ? "♥ Saved" : "♡ Watchlist";
    } else {
      btn.textContent = saved ? "♥" : "♡";
      btn.title = saved ? "Remove from Watchlist" : "Add to Watchlist";
    }
  });

  // Refresh open drawer if watchlist drawer is currently shown
  if ($("#drawer")?.classList.contains("open") && $("#drawer")?.dataset.mode === "watchlist") {
    openWatchlist();
  }
}

function openDrawer(mode) {
  const drawer = $("#drawer");
  const backdrop = $("#drawerBackdrop");
  if (!drawer) return;
  drawer.dataset.mode = mode;
  drawer.classList.add("open");
  backdrop?.classList.remove("hidden");
}

function closeDrawer() {
  $("#drawer")?.classList.remove("open");
  $("#drawerBackdrop")?.classList.add("hidden");
}

function openWatchlist() {
  const items = state.watchlist
    .map(id => findItem(id))
    .filter(Boolean);

  $("#drawerContent").innerHTML =
    `<p class="eyebrow">YOUR LIBRARY</p><h2>My Watchlist (${items.length})</h2>` +
    (items.length
      ? items
          .map(
            x => `
      <div class="drawer-card">
        <img src="${x.poster}" alt="${esc(x.title)}">
        <div>
          <h4>${esc(x.title)}</h4>
          <p>${esc(x.year)} • ${esc(x.type)} • ★ ${esc(x.rating)}</p>
          <div class="card-actions">
            <button type="button" class="mini-btn mini-watch" data-action="watch" data-id="${x.id}" data-type="${x.type}" data-title="${esc(x.title)}">▶ Watch</button>
            <button type="button" class="mini-btn" data-action="details" data-id="${x.id}" data-type="${x.type}" title="Details">ⓘ</button>
            <button type="button" class="mini-btn is-saved" data-action="save" data-id="${x.id}" data-type="${x.type}" title="Remove">♥</button>
          </div>
        </div>
      </div>`
          )
          .join("")
      : `<div class="empty-state"><div class="empty-icon">♡</div><h3>Your watchlist is empty</h3><p>Save movies and series to access them anytime.</p></div>`);

  openDrawer("watchlist");
  bindDynamic();
}

function openProfile(session) {
  const user = session?.user;
  const username =
    user?.user_metadata?.username ||
    user?.email?.split("@")[0] ||
    "Movie Explorer";
  const initial = username.charAt(0).toUpperCase();

  $("#drawerContent").innerHTML = `
    <p class="eyebrow">ACCOUNT</p>
    <h2>Your Profile</h2>
    <div class="glass-panel profile-box">
      <div class="avatar-btn big-avatar">${esc(initial)}</div>
      <h3>${esc(username)}</h3>
      ${user?.email ? `<p>${esc(user.email)}</p>` : ""}
      <p>Watchlist: <b>${state.watchlist.length}</b></p>
      <p>Recently viewed: <b>${state.recent.length}</b></p>
    </div>
    <div class="hero-actions">
      ${
        user
          ? `<button type="button" class="primary-btn" id="signOutBtn">Sign Out</button>`
          : `<button type="button" class="primary-btn" id="openLoginFromDrawer">Login / Sign Up</button>`
      }
      <button type="button" class="secondary-btn" id="clearData">Reset local data</button>
    </div>`;

  openDrawer("profile");

  $("#signOutBtn")?.addEventListener("click", async () => {
    if (!supabaseClient) return;
    await supabaseClient.auth.signOut();
    closeDrawer();
    toast("Signed out of Cinemora");
    updateAuthButton();
  });

  $("#openLoginFromDrawer")?.addEventListener("click", () => {
    closeDrawer();
    openAuth("login");
  });

  $("#clearData")?.addEventListener("click", resetLocalData);
}

function openSettings() {
  const isSidebarPinned = document.body.classList.contains("sidebar-expanded");
  $("#drawerContent").innerHTML = `
    <p class="eyebrow">PREFERENCES</p>
    <h2>Settings</h2>
    <div class="glass-panel profile-box">
      <p><b>CINEMORA Streaming OS</b></p>
      <p>TMDB-powered discovery with neon glassmorphism.</p>
      <p>Sidebar mode: <b>${isSidebarPinned ? "Expanded" : "Compact (Hover to expand)"}</b></p>
    </div>
    <div class="hero-actions">
      <button type="button" class="secondary-btn" id="toggleSidebarSetting">Toggle Sidebar</button>
      <a class="secondary-btn" href="https://github.com/akashdiwakar565667-hub/akashdiwakar565667-hub.github.io" target="_blank" rel="noopener noreferrer">GitHub Repo ↗</a>
      <button type="button" class="secondary-btn" id="clearData2">Clear local data</button>
    </div>`;

  openDrawer("settings");

  $("#toggleSidebarSetting")?.addEventListener("click", () => {
    toggleSidebarPinned();
    openSettings();
  });
  $("#clearData2")?.addEventListener("click", resetLocalData);
}

function resetLocalData() {
  state.watchlist = [];
  state.watchlistItems = {};
  state.recent = [];
  save("cinemora-watchlist", []);
  save("cinemora-watchlist-items", {});
  save("cinemora-recent", []);
  updateCount();
  renderCurrent();
  if (state.heroItems.length) renderHero(state.heroItems);
  closeDrawer();
  toast("Local watchlist & history cleared");
}

/* =========================
   SEARCH & LIVE SUGGESTIONS
   ========================= */

let suggestTimer = null;

async function searchTMDB(q) {
  const trimmed = q.trim();
  state.query = trimmed;
  hideSuggestions();

  if (!trimmed) {
    renderHome();
    return;
  }

  try {
    $("#sections").innerHTML = `<div class="loading glass-panel">Searching TMDB for "${esc(trimmed)}"…</div>`;
    const data = await api("/search/multi", {
      query: trimmed,
      language: "en-US",
      include_adult: "false",
      page: 1
    });

    const results = (data.results || [])
      .filter(x => x.media_type === "movie" || x.media_type === "tv")
      .map(x => normalize(x, x.media_type === "movie" ? "Movie" : "Series"));

    registerItems(results);
    state.searchResults = results;

    renderSearchResults(trimmed);
  } catch (e) {
    toast("Search failed.");
    console.error(e);
  }
}

function renderSearchResults(trimmed) {
  $("#pageTitle").textContent = `Search: "${trimmed}"`;
  $("#sortRow").classList.remove("hidden");
  $("#filterRow").innerHTML = "";

  const sorted = sortItems(state.searchResults);
  $("#sections").innerHTML = sorted.length
    ? section(`${sorted.length} result${sorted.length === 1 ? "" : "s"}`, sorted)
    : `<div class="empty-state glass-panel"><div class="empty-icon">⌕</div><h3>No results</h3><p>Try a different search.</p></div>`;

  bindDynamic();
  window.cinemoraAnimateDynamic?.();
}

function renderSuggestions(items) {
  const box = $("#suggestions");
  if (!box) return;
  if (!items.length) {
    hideSuggestions();
    return;
  }

  box.innerHTML = items
    .slice(0, 6)
    .map(
      x => `
      <button type="button" class="suggestion" role="option" data-suggest-id="${x.id}" data-suggest-type="${x.type}">
        <img class="suggestion-thumb" src="${x.poster}" alt="">
        <div class="suggestion-meta">
          <p class="suggestion-title">${esc(x.title)}</p>
          <p class="suggestion-sub">${esc(x.year)} • ${esc(x.type)} • ★ ${esc(x.rating)}</p>
        </div>
      </button>`
    )
    .join("");

  box.classList.remove("hidden");

  $$("[data-suggest-id]").forEach(btn => {
    btn.onclick = () => {
      const id = Number(btn.dataset.suggestId);
      const type = btn.dataset.suggestType;
      hideSuggestions();
      openDetails(id, type);
    };
  });
}

function hideSuggestions() {
  $("#suggestions")?.classList.add("hidden");
}

function handleSearchInput(value) {
  const q = value.trim();
  clearTimeout(suggestTimer);

  if (!q) {
    hideSuggestions();
    if (state.query) {
      state.query = "";
      renderCurrent();
    }
    return;
  }

  const localMatches = [...state.catalog.values()].filter(x =>
    x.title.toLowerCase().includes(q.toLowerCase())
  );
  if (localMatches.length) {
    renderSuggestions(localMatches);
  }

  if (q.length < 2) return;

  suggestTimer = setTimeout(async () => {
    try {
      const data = await api("/search/multi", {
        query: q,
        language: "en-US",
        include_adult: "false",
        page: 1
      });
      const results = (data.results || [])
        .filter(x => x.media_type === "movie" || x.media_type === "tv")
        .map(x => normalize(x, x.media_type === "movie" ? "Movie" : "Series"));
      registerItems(results);
      if ($("#searchInput")?.value.trim() === q) {
        renderSuggestions(results);
      }
    } catch {
      // Keep local suggestions silently on network hiccup
    }
  }, 280);
}

/* =========================
   DYNAMIC BINDINGS & NAVIGATION
   ========================= */

function bindDynamic() {
  $$(".movie-card").forEach(el => {
    el.onclick = e => {
      if (e.target.closest("button")) return;
      const id = Number(el.dataset.id);
      const type = el.dataset.type;
      openDetails(id, type);
    };
  });

  $$("[data-action]").forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      const id = Number(btn.dataset.id);
      const type = btn.dataset.type;
      const action = btn.dataset.action;

      if (action === "watch") {
        const item = findItem(id, type);
        const fallbackTitle =
          btn.dataset.title ||
          btn.closest(".movie-card")?.querySelector(".card-title")?.textContent ||
          btn.closest(".drawer-card")?.querySelector("h4")?.textContent ||
          btn.closest(".detail-text")?.querySelector("h2")?.textContent ||
          btn.closest(".hero-content")?.querySelector("h1")?.textContent;
        openWatchUrl(item?.title || fallbackTitle);
      } else if (action === "details") {
        openDetails(id, type);
      } else if (action === "save") {
        toggleWatchlist(id, type);
      }
    };
  });

  $$("[data-filter]").forEach(btn => {
    btn.onclick = () => {
      state.filter = btn.dataset.filter;
      state.query = "";
      $("#searchInput").value = "";
      renderCurrent();
    };
  });

  $$("[data-hero-dot]").forEach(dot => {
    dot.onclick = () => {
      state.heroIndex = Number(dot.dataset.heroDot) || 0;
      renderHero(state.heroItems);
    };
  });
}

function setActiveNav(view) {
  $$(".nav-link, .sidebar-link[data-nav], .mobile-nav-item[data-nav]").forEach(x => {
    x.classList.toggle("active", x.dataset.nav === view);
  });

  const label = $("#headerSectionLabel");
  if (label) {
    label.textContent = VIEW_LABELS[view] || "Discover";
  }
}

function bindNavigation() {
  $$("[data-nav]").forEach(btn => {
    btn.onclick = e => {
      if (btn.tagName === "A") e.preventDefault();
      state.view = btn.dataset.nav;
      state.query = "";
      state.filter = "All";

      $("#searchInput").value = "";
      hideSuggestions();
      $("#mobileMenu")?.classList.remove("open");

      setActiveNav(state.view);
      renderCurrent();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  });
}

function toggleSidebarPinned(forceState) {
  const expanded =
    typeof forceState === "boolean"
      ? forceState
      : !document.body.classList.contains("sidebar-expanded");

  document.body.classList.toggle("sidebar-expanded", expanded);
  const toggleBtn = $("#sidebarToggle");
  if (toggleBtn) {
    toggleBtn.setAttribute("aria-expanded", String(expanded));
  }
  save("cinemora-sidebar-expanded", expanded);
}

function bindUI() {
  const savedExpanded = read("cinemora-sidebar-expanded", false);
  if (savedExpanded && window.innerWidth > 1024) {
    toggleSidebarPinned(true);
  }

  $("#sidebarToggle")?.addEventListener("click", () => toggleSidebarPinned());
  $("#sidebarWatchlist")?.addEventListener("click", openWatchlist);
  $("#sidebarSearch")?.addEventListener("click", () => $("#searchToggle")?.click());
  $("#sidebarSettings")?.addEventListener("click", openSettings);

  bindNavigation();

  $("#searchToggle")?.addEventListener("click", () => {
    $("#searchArea")?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
    setTimeout(() => $("#searchInput")?.focus(), 200);
  });

  $("#searchInput")?.addEventListener("input", e => {
    handleSearchInput(e.target.value);
  });

  $("#searchInput")?.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      searchTMDB(e.target.value);
    }
  });

  $("#clearSearch")?.addEventListener("click", () => {
    state.query = "";
    $("#searchInput").value = "";
    hideSuggestions();
    renderCurrent();
  });

  $("#sortSelect")?.addEventListener("change", e => {
    state.sort = e.target.value;
    if (state.query) {
      renderSearchResults(state.query);
    } else {
      renderCurrent();
    }
  });

  $("#surpriseBtn")?.addEventListener("click", () => {
    if (!state.all.length) return;
    const pick = state.all[Math.floor(Math.random() * state.all.length)];
    openDetails(pick.id, pick.type);
  });

  $("#watchlistBtn")?.addEventListener("click", openWatchlist);
  $("#mobileWatchlist")?.addEventListener("click", () => {
    $("#mobileMenu")?.classList.remove("open");
    openWatchlist();
  });
  $("#mobileNavWatchlist")?.addEventListener("click", openWatchlist);
  $("#mobileNavSearch")?.addEventListener("click", () => $("#searchToggle")?.click());

  $("#settingsBtn")?.addEventListener("click", openSettings);
  $("#mobileSettings")?.addEventListener("click", () => {
    $("#mobileMenu")?.classList.remove("open");
    openSettings();
  });

  $("#menuToggle")?.addEventListener("click", () => {
    $("#mobileMenu")?.classList.toggle("open");
  });

  $("#modalClose")?.addEventListener("click", closeModal);
  $("#drawerClose")?.addEventListener("click", closeDrawer);
  $("#drawerBackdrop")?.addEventListener("click", closeDrawer);

  $("#modalBackdrop")?.addEventListener("click", e => {
    if (e.target.id === "modalBackdrop") closeModal();
  });

  $("#backTop")?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  window.addEventListener(
    "scroll",
    () => {
      $("#backTop")?.classList.toggle("show", window.scrollY > 360);
    },
    { passive: true }
  );

  document.addEventListener("click", e => {
    if (!e.target.closest("#searchArea")) {
      hideSuggestions();
    }
    if (
      !e.target.closest("#mobileMenu") &&
      !e.target.closest("#menuToggle")
    ) {
      $("#mobileMenu")?.classList.remove("open");
    }
  });

  document.addEventListener("keydown", e => {
    if (
      e.key === "/" &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
    ) {
      e.preventDefault();
      $("#searchToggle")?.click();
    }

    if (e.key === "Escape") {
      closeModal();
      closeAuth();
      closeDrawer();
      hideSuggestions();
      $("#mobileMenu")?.classList.remove("open");
    }
  });
}

function closeModal() {
  $("#modalBackdrop")?.classList.add("hidden");
  if ($("#authBackdrop")?.classList.contains("hidden")) {
    document.body.style.overflow = "";
  }
}

async function init() {
  bindUI();
  bindAuthUI();
  updateCount();
  await loadHome();

  setInterval(() => {
    if (!state.heroItems.length) return;
    const modalOpen =
      !$("#modalBackdrop")?.classList.contains("hidden") ||
      !$("#authBackdrop")?.classList.contains("hidden");
    if (modalOpen) return;

    state.heroIndex = (state.heroIndex + 1) % state.heroItems.length;
    renderHero(state.heroItems);
  }, 7000);
}

init();
