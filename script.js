/* ==========================================================
   PORTAL — script.js
   Handles: auth · navigation · game detection · YouTube
   ========================================================== */

'use strict';

// ----------------------------------------------------------
// CONFIG — edit these to match your setup
// ----------------------------------------------------------

const PASSWORD = 'nexus2025'; // ← change me

/**
 * List every game folder name here (must start with lowercase "g").
 * Each entry should have a corresponding folder with an index.html inside:
 *   e.g.  gSnake/index.html
 *
 * You can also use flat .html files at the root level:
 *   e.g.  gSnake.html
 *
 * The script checks both locations via fetch() and only shows
 * games that actually exist — broken entries are silently skipped.
 *
 * Image lookup order (inside the folder): .png → .jpg → .webp → .gif
 * If no image is found, the DEFAULT_ICON emoji is used instead.
 */
const GAMES = [
  'gSnake',
  'gTetris',
  'gPaperio',
  'g2048',
  'gWordle',
  'gChess',
  // Add more game folder names here
];

const DEFAULT_ICON = '🎮'; // Fallback emoji when no image is found
const IMG_EXTS     = ['png', 'jpg', 'webp', 'gif'];

// Tile entrance animation delay step (ms) — staggered grid reveal
const TILE_DELAY_STEP = 55;

// ----------------------------------------------------------
// NAVIGATION
// ----------------------------------------------------------

function goTo(url) {
  // Fade body out, then navigate
  document.body.style.transition = 'opacity 0.25s ease';
  document.body.style.opacity    = '0';
  setTimeout(() => { window.location.href = url; }, 240);
}

// ----------------------------------------------------------
// AUTH
// ----------------------------------------------------------

function isAuthed() {
  return sessionStorage.getItem('portal_auth') === '1';
}

function requireAuth() {
  if (!isAuthed()) {
    window.location.replace('index.html');
    return false;
  }
  return true;
}

// ----------------------------------------------------------
// LOGIN PAGE
// ----------------------------------------------------------

function initLogin() {
  const pwInput = document.getElementById('pw-input');
  const pwBtn   = document.getElementById('pw-btn');
  const errMsg  = document.getElementById('err-msg');
  if (!pwInput) return;

  function attempt() {
    const val = pwInput.value;
    if (val === PASSWORD) {
      sessionStorage.setItem('portal_auth', '1');
      // Brief success feedback
      pwInput.style.borderColor = 'var(--c-success)';
      setTimeout(() => goTo('hub.html'), 300);
    } else {
      errMsg.classList.add('visible');
      pwInput.value = '';
      pwInput.classList.add('shake', 'is-error');
      // Remove shake class after animation ends
      pwInput.addEventListener('animationend', () => {
        pwInput.classList.remove('shake');
      }, { once: true });
      pwInput.focus();
    }
  }

  pwBtn.addEventListener('click', attempt);
  pwInput.addEventListener('keydown', e => {
    errMsg.classList.remove('visible');
    pwInput.classList.remove('is-error');
    if (e.key === 'Enter') attempt();
  });
}

// ----------------------------------------------------------
// HUB PAGE
// ----------------------------------------------------------

function initHub() {
  if (!requireAuth()) return;

  document.getElementById('hub-games')
    ?.addEventListener('click', () => goTo('games.html'));
  document.getElementById('hub-youtube')
    ?.addEventListener('click', () => goTo('youtube.html'));
}

// ----------------------------------------------------------
// GAMES PAGE
// ----------------------------------------------------------

/**
 * Attempts to resolve a game's reachable HTML file path.
 * Tries:  1) <folder>/index.html   2) <folder>.html
 * Returns the path string on success, or null if neither exists.
 *
 * Uses a HEAD request — no page is downloaded, just the status code.
 * This works correctly on GitHub Pages (404 for missing files).
 */
async function resolveGamePath(folder) {
  const candidates = [
    `${folder}/index.html`,
    `${folder}.html`,
  ];

  for (const path of candidates) {
    try {
      const res = await fetch(path, { method: 'HEAD', cache: 'no-store' });
      if (res.ok) return path;        // 200 → file exists
    } catch (_) {
      // Network error — skip this candidate
    }
  }
  return null; // Not found
}

/**
 * Resolves the icon image for a game.
 * Looks inside the folder for an image named after the folder.
 * Tries each extension in IMG_EXTS order.
 * Returns an img src string on success, or null.
 */
async function resolveGameImage(folder) {
  for (const ext of IMG_EXTS) {
    const src = `${folder}/${folder}.${ext}`;
    try {
      const res = await fetch(src, { method: 'HEAD', cache: 'no-store' });
      if (res.ok) return src;
    } catch (_) { /* skip */ }
  }
  return null;
}

/**
 * Builds one game tile element.
 */
function buildTile(folder, gamePath, imgSrc, index) {
  const displayName = folder.slice(1); // strip leading "g"

  const a = document.createElement('a');
  a.className  = 'game-tile';
  a.href       = gamePath;
  a.title      = displayName;
  a.style.animationDelay = `${index * TILE_DELAY_STEP}ms`;

  // Icon
  const iconDiv = document.createElement('div');
  iconDiv.className = 'game-tile-icon';

  if (imgSrc) {
    const img = document.createElement('img');
    img.src = imgSrc;
    img.alt = displayName;
    img.loading = 'lazy';
    // If the image fails to load at runtime, fall back to emoji
    img.onerror = () => {
      iconDiv.removeChild(img);
      iconDiv.textContent = DEFAULT_ICON;
    };
    iconDiv.appendChild(img);
  } else {
    iconDiv.textContent = DEFAULT_ICON;
  }

  // Name
  const nameDiv = document.createElement('div');
  nameDiv.className   = 'game-tile-name';
  nameDiv.textContent = displayName;

  a.appendChild(iconDiv);
  a.appendChild(nameDiv);
  return a;
}

async function initGames() {
  if (!requireAuth()) return;

  const grid    = document.getElementById('games-grid');
  const countEl = document.getElementById('game-count');
  const backBtn = document.getElementById('back-btn');
  if (!grid) return;

  backBtn?.addEventListener('click', () => goTo('hub.html'));

  // Show loading spinner
  grid.innerHTML = `
    <div class="games-loading">
      <div class="spinner"></div>
      <span class="spinner-text">Scanning games…</span>
    </div>`;

  // Resolve all games in parallel
  const results = await Promise.all(
    GAMES.map(async folder => {
      const [gamePath, imgSrc] = await Promise.all([
        resolveGamePath(folder),
        resolveGameImage(folder),
      ]);
      return { folder, gamePath, imgSrc };
    })
  );

  // Filter to only valid (existing) games
  const valid = results.filter(r => r.gamePath !== null);

  grid.innerHTML = ''; // Clear loading spinner

  if (valid.length === 0) {
    grid.innerHTML = `
      <div class="games-empty">
        <div class="games-empty-icon">🎮</div>
        <div class="games-empty-title">No games found</div>
        <div class="games-empty-sub">
          Add game folder names to the GAMES array in script.js,
          then make sure each folder contains an index.html file.
        </div>
      </div>`;
    return;
  }

  if (countEl) countEl.textContent = valid.length;

  valid.forEach(({ folder, gamePath, imgSrc }, i) => {
    grid.appendChild(buildTile(folder, gamePath, imgSrc, i));
  });
}

// ----------------------------------------------------------
// YOUTUBE PAGE
// ----------------------------------------------------------

/**
 * Extracts an 11-character YouTube video ID from various URL formats.
 * Supports:
 *   youtube.com/watch?v=ID
 *   youtu.be/ID
 *   youtube.com/embed/ID
 *   youtube.com/shorts/ID
 *   youtube.com/live/ID
 *   Bare 11-char ID
 */
function extractVideoId(raw) {
  raw = (raw || '').trim();
  if (!raw) return null;

  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{11})(?:[&?#]|$)/,   // watch?v=
    /youtu\.be\/([A-Za-z0-9_-]{11})(?:[?#]|$)/, // youtu.be/
    /\/embed\/([A-Za-z0-9_-]{11})(?:[?#/]|$)/,  // /embed/
    /\/shorts\/([A-Za-z0-9_-]{11})(?:[?#/]|$)/, // /shorts/
    /\/live\/([A-Za-z0-9_-]{11})(?:[?#/]|$)/,   // /live/
    /^([A-Za-z0-9_-]{11})$/,                     // bare ID
  ];

  for (const p of patterns) {
    const m = raw.match(p);
    if (m) return m[1];
  }
  return null;
}

function initYouTube() {
  if (!requireAuth()) return;

  const urlInput    = document.getElementById('yt-url');
  const loadBtn     = document.getElementById('yt-load');
  const iframe      = document.getElementById('yt-iframe');
  const placeholder = document.getElementById('yt-placeholder');
  const errorMsg    = document.getElementById('yt-error');
  const infoMsg     = document.getElementById('yt-info');
  const backBtn     = document.getElementById('back-btn');
  if (!urlInput) return;

  backBtn?.addEventListener('click', () => goTo('hub.html'));

  function showError(text) {
    errorMsg.textContent = '⚠ ' + text;
    errorMsg.classList.add('visible');
    infoMsg.classList.remove('visible');
  }

  function showInfo(text) {
    infoMsg.textContent = 'ℹ ' + text;
    infoMsg.classList.add('visible');
    errorMsg.classList.remove('visible');
  }

  function clearMessages() {
    errorMsg.classList.remove('visible');
    infoMsg.classList.remove('visible');
  }

  function loadVideo() {
    clearMessages();
    urlInput.classList.remove('is-error');

    const vid = extractVideoId(urlInput.value);

    if (!vid) {
      showError("Couldn't find a valid YouTube video ID in that URL. Check the format and try again.");
      urlInput.classList.add('is-error');
      urlInput.focus();
      return;
    }

    /*
     * WHY youtube-nocookie.com?
     * ─────────────────────────
     * youtube.com/embed often returns Error 153 (player configuration
     * error) when the referrer is not a known site, or when certain
     * cookie / privacy policies are in effect.
     *
     * youtube-nocookie.com is YouTube's privacy-enhanced embed endpoint.
     * It does not set tracking cookies until the viewer interacts with
     * the player, and it is significantly more permissive about where
     * the embed can appear — making it far less likely to refuse.
     *
     * WHY no autoplay=1?
     * ────────────────────
     * Autoplay is blocked by most browsers unless the page has had user
     * interaction AND the iframe has allow="autoplay". Including it
     * often causes additional player errors. Let the user press Play.
     *
     * WHY reset to about:blank first?
     * ─────────────────────────────────
     * Setting a new src on an already-loaded YouTube iframe sometimes
     * does not fully reinitialise the player. Resetting to about:blank
     * forces the browser to tear down the old browsing context before
     * loading the fresh embed URL.
     *
     * NOTE: If a specific video still shows an error it means the video
     * owner has explicitly disabled embedding for that video. This is
     * a YouTube-side restriction — no embed URL will work for those.
     */
    const embedUrl = `https://www.youtube-nocookie.com/embed/${vid}?rel=0&modestbranding=1&fs=1`;

    // Step 1 — tear down current player
    iframe.classList.remove('visible');
    iframe.src = 'about:blank';

    // Step 2 — small delay, then load the real embed
    setTimeout(() => {
      iframe.src = embedUrl;

      // Show iframe, hide placeholder, once src is set
      requestAnimationFrame(() => {
        iframe.classList.add('visible');
        placeholder?.classList.add('hidden');
      });

      showInfo('Video loaded. If you see a player error, that video may have embedding disabled by its owner.');
    }, 100);
  }

  loadBtn.addEventListener('click', loadVideo);

  urlInput.addEventListener('keydown', e => {
    clearMessages();
    urlInput.classList.remove('is-error');
    if (e.key === 'Enter') loadVideo();
  });

  // Clear error styling on manual edit
  urlInput.addEventListener('input', () => {
    urlInput.classList.remove('is-error');
    clearMessages();
  });
}

// ----------------------------------------------------------
// ROUTER — run the right init based on data-page attribute
// ----------------------------------------------------------
(function route() {
  const page = document.body.dataset.page;
  switch (page) {
    case 'login':   initLogin();   break;
    case 'hub':     initHub();     break;
    case 'games':   initGames();   break;
    case 'youtube': initYouTube(); break;
  }
})();
