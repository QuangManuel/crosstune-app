import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile, spawn } from 'child_process';
import { promisify } from 'util';
import { Readable } from 'stream';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
const PORT = process.env.PORT || 3001;

// Security headers for Web & Desktop
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Strict CORS: allow localhost, Electron loopback, and own Vercel deployment
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      try {
        const u = new URL(origin);
        const h = u.hostname.toLowerCase();
        if (
          h === 'localhost' ||
          h === '127.0.0.1' ||
          h.endsWith('.vercel.app') ||
          (process.env.ALLOWED_ORIGIN && origin === process.env.ALLOWED_ORIGIN)
        ) {
          return cb(null, true);
        }
      } catch {}
      return cb(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '15mb' }));

// Lightweight in-memory sliding-window Rate Limiter for heavy/auth endpoints
const rateBucket = new Map();
function createRateLimit(maxReq, windowMs) {
  return (req, res, next) => {
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local')
      .split(',')[0]
      .trim();
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const entry = rateBucket.get(key) || { count: 0, resetAt: now + windowMs };
    if (now > entry.resetAt) {
      entry.count = 0;
      entry.resetAt = now + windowMs;
    }
    entry.count += 1;
    rateBucket.set(key, entry);
    if (rateBucket.size > 2000) rateBucket.clear();
    if (entry.count > maxReq) {
      return res.status(429).json({ error: 'Too many requests. Please slow down.' });
    }
    next();
  };
}

// Cap Map cache sizes to prevent unbounded RAM growth during long sessions
function setBoundedCache(map, key, value, maxEntries = 400) {
  if (map.size >= maxEntries) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
  map.set(key, value);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafePublicHttpsUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '::1' ||
      h.startsWith('127.') ||
      h.startsWith('10.') ||
      h.startsWith('192.168.') ||
      h.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const RUNTIME_HMAC_FALLBACK = crypto.randomBytes(32).toString('hex');
function getCookieSigningKey() {
  const cfg = loadCloudConfig();
  return (
    process.env.AUTH_SESSION_SECRET ||
    cfg.googleClientSecret ||
    RUNTIME_HMAC_FALLBACK
  );
}

function signCookieValue(payloadObj) {
  const b64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getCookieSigningKey())
    .update(b64)
    .digest('base64url');
  return `${b64}.${sig}`;
}

function verifyCookieValue(rawToken) {
  if (!rawToken || !rawToken.includes('.')) return null;
  const [b64, sig] = rawToken.split('.');
  if (!b64 || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getCookieSigningKey())
    .update(b64)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

// Persistent data directory & App /download directory
const IS_VERCEL = Boolean(process.env.VERCEL);
let activeDataDir = IS_VERCEL
  ? '/tmp/crosstune_data'
  : process.env.CROSSTUNE_DATA_DIR || path.join(__dirname, 'data');
let activeDownloadDir = IS_VERCEL
  ? '/tmp/crosstune_download'
  : process.env.CROSSTUNE_DOWNLOAD_DIR || path.join(__dirname, '..', 'download');

const PKG_VERSION = (() => {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    return pkg.version || '1.0.0';
  } catch {
    return '1.0.0';
  }
})();

function getLibraryFile() {
  if (!fs.existsSync(activeDataDir)) {
    fs.mkdirSync(activeDataDir, { recursive: true });
  }
  return path.join(activeDataDir, 'library.json');
}

function getOfflineDirs() {
  let root = activeDownloadDir;
  try {
    if (!fs.existsSync(root)) fs.mkdirSync(root, { recursive: true });
    // Verify write permission inside app/download (fallback to userData/download if read-only)
    fs.accessSync(root, fs.constants.W_OK);
  } catch {
    root = path.join(activeDataDir, 'download');
  }
  const cacheRoot = path.join(root, '.cache');
  const covers = path.join(cacheRoot, 'covers');
  const bgClips = path.join(cacheRoot, 'bg_clips');
  const lyrics = path.join(cacheRoot, 'lyrics');
  const tmp = path.join(cacheRoot, 'tmp');
  for (const dir of [root, cacheRoot, covers, bgClips, lyrics, tmp]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
  return { root, covers, bgClips, lyrics, tmp };
}

// ============================================================================
// GOOGLE OAUTH 2.0 + UPSTASH REDIS CLOUD SYNC + AUTO-UPDATE ENGINE
// ============================================================================
function getCloudConfigPath() {
  if (!fs.existsSync(activeDataDir)) fs.mkdirSync(activeDataDir, { recursive: true });
  return path.join(activeDataDir, 'cloud_config.json');
}

function getAuthUserPath() {
  if (!fs.existsSync(activeDataDir)) fs.mkdirSync(activeDataDir, { recursive: true });
  return path.join(activeDataDir, 'auth_user.json');
}

function loadCloudConfig() {
  let fileCfg = {};
  try {
    const fp = getCloudConfigPath();
    if (fs.existsSync(fp)) fileCfg = JSON.parse(fs.readFileSync(fp, 'utf8')) || {};
  } catch {}
  return {
    googleClientId: (process.env.GOOGLE_CLIENT_ID || fileCfg.googleClientId || '').trim(),
    googleClientSecret: (process.env.GOOGLE_CLIENT_SECRET || fileCfg.googleClientSecret || '').trim(),
    upstashUrl: (process.env.UPSTASH_REDIS_REST_URL || fileCfg.upstashUrl || '').trim().replace(/\/+$/, ''),
    upstashToken: (process.env.UPSTASH_REDIS_REST_TOKEN || fileCfg.upstashToken || '').trim(),
    updateManifestUrl: (
      process.env.UPDATE_MANIFEST_URL ||
      fileCfg.updateManifestUrl ||
      'https://crosstune.vercel.app/version.json'
    ).trim(),
  };
}

function saveCloudConfig(partial) {
  const current = loadCloudConfig();
  const next = {
    googleClientId: partial.googleClientId !== undefined ? String(partial.googleClientId).trim() : current.googleClientId,
    googleClientSecret: partial.googleClientSecret !== undefined ? String(partial.googleClientSecret).trim() : current.googleClientSecret,
    upstashUrl: partial.upstashUrl !== undefined ? String(partial.upstashUrl).trim().replace(/\/+$/, '') : current.upstashUrl,
    upstashToken: partial.upstashToken !== undefined ? String(partial.upstashToken).trim() : current.upstashToken,
    updateManifestUrl: partial.updateManifestUrl !== undefined ? String(partial.updateManifestUrl).trim() : current.updateManifestUrl,
  };
  try {
    fs.writeFileSync(getCloudConfigPath(), JSON.stringify(next, null, 2), 'utf8');
  } catch {}
  return next;
}

function parseCookies(req) {
  const header = req.headers?.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

const ADMIN_EMAIL_SET = new Set(
  String(process.env.ADMIN_EMAILS || 'quangnetruiui101@gmail.com')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);

function isAdminUser(user) {
  if (!user?.email) return false;
  return ADMIN_EMAIL_SET.has(String(user.email).trim().toLowerCase());
}

function getAuthenticatedUser(req) {
  // On Vercel Web, read & cryptographically verify HMAC-SHA256 HttpOnly cookie
  if (req) {
    const cookies = parseCookies(req);
    if (cookies.crosstune_user) {
      const decoded = verifyCookieValue(cookies.crosstune_user);
      if (decoded && decoded.sub) return decoded;
    }
  }
  // On Desktop Electron, read local auth_user.json
  if (!IS_VERCEL) {
    try {
      const fp = getAuthUserPath();
      if (fs.existsSync(fp)) {
        const u = JSON.parse(fs.readFileSync(fp, 'utf8'));
        if (u && u.sub) return u;
      }
    } catch {}
  }
  return null;
}

function sanitizePublicUser(u) {
  if (!u || !u.sub) return null;
  return {
    sub: u.sub,
    name: u.name,
    email: u.email,
    picture: u.picture || '',
    signedInAt: u.signedInAt || 0,
  };
}

const DEFAULT_CLOUD_ORIGIN = 'https://crosstune.vercel.app';

function getCloudOriginForUser(user) {
  const o = String(user?.cloudOrigin || DEFAULT_CLOUD_ORIGIN).replace(/\/+$/, '');
  return /^https:\/\//i.test(o) ? o : DEFAULT_CLOUD_ORIGIN;
}

async function fetchDesktopCloudProxy(user, apiPath, options = {}) {
  const origin = getCloudOriginForUser(user);
  const headers = { ...(options.headers || {}) };
  if (user?.cloudToken) {
    headers.Cookie = `crosstune_user=${user.cloudToken}`;
  }
  const res = await fetch(`${origin}${apiPath}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: 'no-store',
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {}
  return { ok: res.ok, status: res.status, data };
}

let lastCloudSyncAt = 0;

async function upstashCommand(cmdArgs) {
  const cfg = loadCloudConfig();
  if (!cfg.upstashUrl || !cfg.upstashToken) return null;
  const res = await fetch(cfg.upstashUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.upstashToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(cmdArgs),
  });
  if (!res.ok) {
    throw new Error(`Upstash HTTP ${res.status}`);
  }
  const data = await res.json();
  return data?.result ?? null;
}

async function upstashSetJson(key, value) {
  const cfg = loadCloudConfig();
  if (!cfg.upstashUrl || !cfg.upstashToken) return false;
  await upstashCommand(['SET', key, JSON.stringify(value)]);
  lastCloudSyncAt = Date.now();
  return true;
}

async function upstashGetJson(key) {
  const raw = await upstashCommand(['GET', key]);
  if (!raw) return null;
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
}

function sanitizeSyncedDownloads(list = []) {
  return (Array.isArray(list) ? list : [])
    .filter((d) => d && d.id && d.title)
    .slice(0, 200)
    .map((d) => {
      const safeCover =
        d.originalCover && /^https?:\/\//i.test(d.originalCover)
          ? d.originalCover
          : d.cover && /^https?:\/\//i.test(d.cover)
            ? d.cover
            : '';
      return {
        id: d.id,
        rawId: d.rawId || '',
        videoId: d.videoId || '',
        title: d.title,
        artist: d.artist || '',
        album: d.album || '',
        platform: d.platform || 'spotify',
        cover: safeCover,
        originalCover: safeCover,
        duration: Number(d.duration || 0),
        time: d.time || '',
        mp3SizeBytes: Number(d.mp3SizeBytes || 0),
        downloadedAt: Number(d.downloadedAt || Date.now()),
        isOffline: Boolean(d.isOffline),
        syncedFromCloud: Boolean(d.syncedFromCloud),
      };
    });
}

function mergeLibraryItemsById(primary = [], secondary = []) {
  const out = [];
  const seen = new Set();
  for (const item of [...(Array.isArray(primary) ? primary : []), ...(Array.isArray(secondary) ? secondary : [])]) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

async function syncUserToUpstash(user, { library = null, session = null } = {}) {
  if (!user?.sub) return false;
  const cfg = loadCloudConfig();
  if (!cfg.upstashUrl || !cfg.upstashToken) {
    // Desktop App: transparently proxy library/session writes to Vercel Cloud!
    if (!IS_VERCEL && user.cloudToken) {
      try {
        if (library) {
          await fetchDesktopCloudProxy(user, '/api/library', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: {
              playlists: library.playlists || [],
              likedTracks: library.likedTracks || [],
              likedTrackIds:
                library.likedTrackIds || (library.likedTracks || []).map((t) => t.id),
              downloads: sanitizeSyncedDownloads(library.downloads || []),
              savedAlbums: library.savedAlbums || [],
            },
          });
        }
        if (session) {
          await fetchDesktopCloudProxy(user, '/api/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: session,
          });
        }
        return true;
      } catch (_e) {
        return false;
      }
    }
    return false;
  }
  try {
    if (library) {
      const likedTracks = Array.isArray(library.likedTracks) ? library.likedTracks : [];
      const likedTrackIds = Array.from(
        new Set([...(Array.isArray(library.likedTrackIds) ? library.likedTrackIds : []), ...likedTracks.map((t) => t.id)])
      );
      await upstashSetJson(`crosstune:user:${user.sub}:library`, {
        playlists: Array.isArray(library.playlists) ? library.playlists : [],
        likedTracks,
        likedTrackIds,
        downloads: sanitizeSyncedDownloads(library.downloads || []),
        savedAlbums: Array.isArray(library.savedAlbums) ? library.savedAlbums : [],
        updatedAt: Date.now(),
      });
    }
    if (session) {
      await upstashSetJson(`crosstune:user:${user.sub}:session`, {
        ...session,
        updatedAt: Date.now(),
      });
    }
    return true;
  } catch (err) {
    console.warn('Upstash sync warning:', err.message);
    return false;
  }
}

function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

function toSafeOfflineId(trackId) {
  return String(trackId || 'track')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
}

function toSafeFileLabel(str) {
  return String(str || '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 70);
}

let cachedBins = null;
function getCliBinaries() {
  if (cachedBins) return cachedBins;
  const localApp = process.env.LOCALAPPDATA || '';
  let ytdlp = 'yt-dlp';
  let ffmpeg = 'ffmpeg';
  let ytdlpFoundOnDisk = false;

  // 1. Prioritize standalone yt-dlp.exe bundled inside CrossTune Desktop installer (works on 100% of customer PCs with ZERO Python!)
  const bundledYtCandidates = [
    process.resourcesPath ? path.join(process.resourcesPath, 'bin', 'yt-dlp.exe') : '',
    path.join(path.dirname(process.execPath), 'resources', 'bin', 'yt-dlp.exe'),
    path.join(__dirname, '..', 'electron', 'bin', 'yt-dlp.exe'),
  ].filter(Boolean);
  for (const cand of bundledYtCandidates) {
    if (fs.existsSync(cand)) {
      ytdlp = cand;
      ytdlpFoundOnDisk = true;
      break;
    }
  }

  const bundledFfCandidates = [
    process.resourcesPath ? path.join(process.resourcesPath, 'bin', 'ffmpeg.exe') : '',
    path.join(path.dirname(process.execPath), 'resources', 'bin', 'ffmpeg.exe'),
    path.join(__dirname, '..', 'electron', 'bin', 'ffmpeg.exe'),
  ].filter(Boolean);
  for (const cand of bundledFfCandidates) {
    if (fs.existsSync(cand)) {
      ffmpeg = cand;
      break;
    }
  }

  if (localApp && fs.existsSync(localApp)) {
    // 2. Fallback: Discover Python Scripts / WinGet yt-dlp.exe on developer PCs
    if (!ytdlpFoundOnDisk) {
      const pyRoot = path.join(localApp, 'Programs', 'Python');
      if (fs.existsSync(pyRoot)) {
        for (const sub of fs.readdirSync(pyRoot)) {
          const candidate = path.join(pyRoot, sub, 'Scripts', 'yt-dlp.exe');
          if (fs.existsSync(candidate)) {
            ytdlp = candidate;
            ytdlpFoundOnDisk = true;
            break;
          }
        }
      }
      const wingetLinkYt = path.join(localApp, 'Microsoft', 'WinGet', 'Links', 'yt-dlp.exe');
      if (!ytdlpFoundOnDisk && fs.existsSync(wingetLinkYt)) {
        ytdlp = wingetLinkYt;
        ytdlpFoundOnDisk = true;
      }
    }

    // Discover WinGet FFmpeg ffmpeg.exe
    if (ffmpeg === 'ffmpeg') {
      const wingetLinkFf = path.join(localApp, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe');
      if (fs.existsSync(wingetLinkFf)) {
        ffmpeg = wingetLinkFf;
      } else {
        const pkgRoot = path.join(localApp, 'Microsoft', 'WinGet', 'Packages');
        if (fs.existsSync(pkgRoot)) {
          for (const pkg of fs.readdirSync(pkgRoot)) {
            if (!pkg.toLowerCase().includes('ffmpeg')) continue;
            const pkgPath = path.join(pkgRoot, pkg);
            for (const inner of fs.readdirSync(pkgPath)) {
              const candidate = path.join(pkgPath, inner, 'bin', 'ffmpeg.exe');
              if (fs.existsSync(candidate)) {
                ffmpeg = candidate;
                break;
              }
            }
            if (ffmpeg !== 'ffmpeg') break;
          }
        }
      }
    }
  }

  cachedBins = { ytdlp, ffmpeg, ytdlpAvailable: !IS_VERCEL && ytdlpFoundOnDisk };
  return cachedBins;
}

// Caches
let cachedScClientId = null;
let scClientIdFetchedAt = 0;
let scClientIdPromise = null;
const scTranscodingCache = new Map();
const scResolvedUrlCache = new Map();
const spotifyToYtCache = new Map();
const spotifyToScCache = new Map();
const ytDirectUrlCache = new Map();
const resolvedPlayApiCache = new Map();

// Format seconds -> mm:ss
function formatDuration(sec) {
  if (!sec || Number.isNaN(sec) || sec <= 0) return '03:30';
  const total = Math.round(sec);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function parseDurationText(txt) {
  if (!txt) return 210;
  const parts = String(txt).trim().split(':').map(Number);
  if (parts.some(Number.isNaN)) return 210;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 210;
}

// ============================================================================
// 1. SOUNDCLOUD API V2 ENGINE (UPSTASH-CACHED + PARALLEL BUNDLE SCRAPE)
// ============================================================================
async function getSoundCloudClientId(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedScClientId && now - scClientIdFetchedAt < 1000 * 60 * 60 * 4) {
    return cachedScClientId;
  }
  if (!forceRefresh && scClientIdPromise) {
    return scClientIdPromise;
  }

  scClientIdPromise = (async () => {
    const cfgUpstash = loadCloudConfig();
    if (!forceRefresh && cfgUpstash.upstashUrl && cfgUpstash.upstashToken) {
      try {
        const cachedCloudId = await Promise.race([
          upstashCommand(['GET', 'crosstune:sc_client_id']),
          new Promise((r) => setTimeout(() => r(null), 500)),
        ]);
        if (typeof cachedCloudId === 'string' && /^[a-zA-Z0-9]{28,40}$/.test(cachedCloudId)) {
          cachedScClientId = cachedCloudId;
          scClientIdFetchedAt = Date.now();
          return cachedScClientId;
        }
      } catch (_e) {}
    }

    const res = await fetch('https://soundcloud.com', {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(3500),
    });
    const html = await res.text();
    const scripts = [...html.matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js/g)].map(
      (m) => m[0]
    );
    const tailScripts = scripts.slice(-5).reverse();

    const foundId = await Promise.any(
      tailScripts.map(async (scriptUrl) => {
        const jsRes = await fetch(scriptUrl, { signal: AbortSignal.timeout(3200) });
        const js = await jsRes.text();
        const match =
          js.match(/client_id:"([a-zA-Z0-9]{32})"/) || js.match(/client_id=([a-zA-Z0-9]{32})/);
        if (!match) throw new Error('no_id');
        return match[1];
      })
    ).catch(() => null);

    if (foundId) {
      cachedScClientId = foundId;
      scClientIdFetchedAt = Date.now();
      if (cfgUpstash.upstashUrl && cfgUpstash.upstashToken) {
        upstashCommand(['SET', 'crosstune:sc_client_id', foundId, 'EX', '14400']).catch(() => {});
      }
      return cachedScClientId;
    }
    throw new Error('Could not extract SoundCloud client_id');
  })();

  try {
    return await scClientIdPromise;
  } finally {
    scClientIdPromise = null;
  }
}

// Pre-warm SoundCloud client_id asynchronously so first request never pays scrape latency
setTimeout(() => {
  getSoundCloudClientId(false).catch(() => {});
}, 50);

function normalizeScTrack(item) {
  if (!item || !item.id) return null;
  const rawArt = item.artwork_url || item.user?.avatar_url || '';
  const cover = rawArt
    ? rawArt.replace('-large', '-t500x500')
    : 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&q=80';
  const durationSec = Math.round((item.full_duration || item.duration || 200000) / 1000);
  if (item.media?.transcodings?.length) {
    scTranscodingCache.set(String(item.id), {
      transcodings: item.media.transcodings,
      trackAuth: item.track_authorization || '',
    });
  }
  return {
    id: `sc_${item.id}`,
    rawId: String(item.id),
    title: item.title || 'Untitled Track',
    artist: item.user?.username || 'SoundCloud Artist',
    platform: 'soundcloud',
    album: item.publisher_metadata?.album_title || item.genre || 'SoundCloud Underground',
    duration: durationSec,
    time: formatDuration(durationSec),
    cover,
    permalinkUrl: item.permalink_url || null,
    isPreview: item.policy === 'SNIP',
  };
}

async function searchSoundCloud(query, limit = 10) {
  let clientId = await getSoundCloudClientId(false);
  let url = `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(query)}&limit=${limit + 6}&client_id=${clientId}`;
  let res = await fetch(url);
  if (res.status === 401 || res.status === 403) {
    clientId = await getSoundCloudClientId(true);
    url = `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(query)}&limit=${limit + 6}&client_id=${clientId}`;
    res = await fetch(url);
  }
  if (!res.ok) return [];
  const data = await res.json();
  const valid = (data.collection || []).filter((t) => t && t.media?.transcodings?.length > 0);
  const fullOnly = valid.filter((t) => t.policy !== 'SNIP');
  const sourceList = fullOnly.length >= 3 ? fullOnly : valid;
  const items = sourceList
    .sort((a, b) => (a.policy === 'SNIP' ? 1 : 0) - (b.policy === 'SNIP' ? 1 : 0))
    .map(normalizeScTrack)
    .filter(Boolean);
  return items.slice(0, limit);
}

// ============================================================================
// 2. YOUTUBE INNERTUBE FAST SEARCH ENGINE
// ============================================================================
async function searchYouTube(query, limit = 10) {
  const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
    body: JSON.stringify({
      context: {
        client: {
          clientName: 'WEB',
          clientVersion: '2.20241120.01.00',
          hl: 'vi',
          gl: 'VN',
        },
      },
      query,
    }),
  });
  if (!res.ok) return [];
  const data = await res.json();

  const sections =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
  const videos = [];
  for (const sec of sections) {
    const items = sec?.itemSectionRenderer?.contents || [];
    for (const item of items) {
      const v = item.videoRenderer;
      if (!v || !v.videoId) continue;
      const title = v.title?.runs?.map((r) => r.text).join('') || 'YouTube Track';
      const artist =
        v.ownerText?.runs?.[0]?.text ||
        v.longBylineText?.runs?.[0]?.text ||
        'YouTube Music';
      const timeText = v.lengthText?.simpleText || v.lengthText?.runs?.[0]?.text || '03:45';
      const durationSec = parseDurationText(timeText);
      const thumbs = v.thumbnail?.thumbnails || [];
      const cover =
        thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`;

      videos.push({
        id: `yt_${v.videoId}`,
        rawId: v.videoId,
        videoId: v.videoId,
        title,
        artist,
        platform: 'youtube',
        album: 'YouTube Music',
        duration: durationSec,
        time: formatDuration(durationSec),
        cover,
      });
      if (videos.length >= limit) break;
    }
    if (videos.length >= limit) break;
  }
  return videos;
}

async function searchYouTubePlaylists(query, limit = 6) {
  try {
    const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(4500),
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: '2.20241120.01.00',
            hl: 'vi',
            gl: 'VN',
          },
        },
        query,
        params: 'EgIQAw%3D%3D',
      }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const sections =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
    const playlists = [];
    const seen = new Set();

    for (const sec of sections) {
      const items = sec?.itemSectionRenderer?.contents || [];
      for (const item of items) {
        const pl = item.playlistRenderer;
        if (pl && pl.playlistId && !seen.has(pl.playlistId)) {
          seen.add(pl.playlistId);
          const title = pl.title?.simpleText || pl.title?.runs?.map((r) => r.text).join('') || 'YouTube Playlist';
          const artist =
            pl.shortBylineText?.runs?.[0]?.text ||
            pl.longBylineText?.runs?.[0]?.text ||
            'YouTube';
          const thumbs = pl.thumbnails?.[0]?.thumbnails || pl.thumbnail?.thumbnails || [];
          const cover = thumbs[thumbs.length - 1]?.url || '';
          const trackCount = Number(pl.videoCount) || 0;
          if (!title || !cover) continue;
          playlists.push({
            id: `yt_pl_${pl.playlistId}`,
            playlistId: pl.playlistId,
            type: 'yt_playlist',
            platform: 'youtube',
            title,
            artist,
            cover,
            trackCount,
          });
        }
        const lk = item.lockupViewModel;
        if (lk && lk.contentId && lk.contentType === 'LOCKUP_CONTENT_TYPE_PLAYLIST' && !seen.has(lk.contentId)) {
          seen.add(lk.contentId);
          const title = lk.metadata?.lockupMetadataViewModel?.title?.content || 'YouTube Playlist';
          const artist =
            lk.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows?.[0]
              ?.metadataParts?.[0]?.text?.content || 'YouTube';
          const thumbs =
            lk.contentImage?.collectionThumbnailViewModel?.primaryThumbnail?.thumbnailViewModel?.image
              ?.sources || [];
          const cover = thumbs[thumbs.length - 1]?.url || '';
          if (!title || !cover) continue;
          playlists.push({
            id: `yt_pl_${lk.contentId}`,
            playlistId: lk.contentId,
            type: 'yt_playlist',
            platform: 'youtube',
            title,
            artist,
            cover,
            trackCount: 0,
          });
        }
        if (playlists.length >= limit) break;
      }
      if (playlists.length >= limit) break;
    }
    return playlists;
  } catch (_e) {
    return [];
  }
}

async function fetchYouTubePlaylistById(playlistId) {
  const cleanId = String(playlistId || '').replace(/^yt_pl_/, '').replace(/^VL/, '').trim();
  if (!cleanId) throw new Error('Missing YouTube playlistId');

  const headers = {
    'Content-Type': 'application/json',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  };
  const context = {
    client: {
      clientName: 'WEB',
      clientVersion: '2.20241120.01.00',
      hl: 'vi',
      gl: 'VN',
    },
  };

  let title = 'YouTube Playlist';
  let artist = 'YouTube';
  const tracks = [];
  const seenVid = new Set();

  // 1. Primary: YouTube InnerTube /next with playlistId (returns playlistPanelVideoRenderer reliably)
  try {
    const nextRes = await fetch('https://www.youtube.com/youtubei/v1/next?prettyPrint=false', {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({ context, playlistId: cleanId }),
    });
    if (nextRes.ok) {
      const nextData = await nextRes.json();
      const plObj = nextData?.contents?.twoColumnWatchNextResults?.playlist?.playlist;
      if (plObj?.title) title = plObj.title;
      if (plObj?.ownerName?.simpleText) artist = plObj.ownerName.simpleText;
      for (const it of plObj?.contents || []) {
        const r = it?.playlistPanelVideoRenderer;
        if (!r || !r.videoId || seenVid.has(r.videoId)) continue;
        seenVid.add(r.videoId);
        const trTitle = r.title?.simpleText || r.title?.runs?.map((x) => x.text).join('') || 'YouTube Track';
        const trArtist =
          r.shortBylineText?.runs?.[0]?.text ||
          r.longBylineText?.runs?.[0]?.text ||
          artist ||
          'YouTube';
        const dur = parseDurationText(r.lengthText?.simpleText || r.lengthText?.runs?.[0]?.text || '03:45');
        const thumbs = r.thumbnail?.thumbnails || [];
        const cover =
          thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${r.videoId}/hqdefault.jpg`;
        tracks.push({
          id: `yt_${r.videoId}`,
          rawId: r.videoId,
          videoId: r.videoId,
          title: trTitle,
          artist: trArtist,
          platform: 'youtube',
          album: title,
          duration: dur,
          time: formatDuration(dur),
          cover,
        });
        if (tracks.length >= 60) break;
      }
    }
  } catch (_e) {}

  // 2. Fallback: YouTube InnerTube /browse recursive scan if /next returned 0 tracks
  if (tracks.length === 0) {
    try {
      const browseRes = await fetch('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false', {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({ context, browseId: `VL${cleanId}` }),
      });
      if (browseRes.ok) {
        const bData = await browseRes.json();
        const headerTitle =
          bData?.header?.playlistHeaderRenderer?.title?.simpleText ||
          bData?.header?.pageHeaderRenderer?.pageTitle;
        if (headerTitle) title = headerTitle;
        const walk = (node) => {
          if (!node || typeof node !== 'object' || tracks.length >= 60) return;
          const v = node.playlistVideoRenderer || node.playlistPanelVideoRenderer;
          if (v && v.videoId && !seenVid.has(v.videoId)) {
            seenVid.add(v.videoId);
            const trTitle = v.title?.simpleText || v.title?.runs?.map((x) => x.text).join('') || 'YouTube Track';
            const trArtist = v.shortBylineText?.runs?.[0]?.text || artist || 'YouTube';
            const dur = Number(v.lengthSeconds) || parseDurationText(v.lengthText?.simpleText || '03:45');
            const thumbs = v.thumbnail?.thumbnails || [];
            const cover =
              thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`;
            tracks.push({
              id: `yt_${v.videoId}`,
              rawId: v.videoId,
              videoId: v.videoId,
              title: trTitle,
              artist: trArtist,
              platform: 'youtube',
              album: title,
              duration: dur,
              time: formatDuration(dur),
              cover,
            });
          }
          if (Array.isArray(node)) {
            for (const c of node) walk(c);
          } else {
            for (const val of Object.values(node)) walk(val);
          }
        };
        walk(bData);
      }
    } catch (_e) {}
  }

  return {
    id: `yt_pl_${cleanId}`,
    playlistId: cleanId,
    type: 'yt_playlist',
    platform: 'youtube',
    title,
    artist,
    cover: tracks[0]?.cover || '',
    trackCount: tracks.length,
    tracks,
  };
}

async function searchAlbumsCatalog(query, platform = 'all', limit = 20) {
  const q = String(query || '').trim();
  if (!q) return [];
  try {
    const [vnRes, globalRes] = await Promise.allSettled([
      fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=album&country=VN&limit=25`,
        { signal: AbortSignal.timeout(4500) }
      ).then((r) => (r.ok ? r.json() : { results: [] })),
      fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=album&limit=25`,
        { signal: AbortSignal.timeout(4500) }
      ).then((r) => (r.ok ? r.json() : { results: [] })),
    ]);

    const rawItems = [
      ...(vnRes.status === 'fulfilled' ? vnRes.value?.results || [] : []),
      ...(globalRes.status === 'fulfilled' ? globalRes.value?.results || [] : []),
    ];

    const seen = new Set();
    const out = [];
    for (const item of rawItems) {
      if (!item?.collectionId || !item?.collectionName) continue;
      if ((item.trackCount || 0) < 2) continue;
      const key = `${String(item.collectionName).toLowerCase()}__${String(item.artistName || '').toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const cover = item.artworkUrl100
        ? String(item.artworkUrl100).replace('100x100bb', '600x600bb')
        : '';
      if (!cover) continue;
      const colPlatform =
        platform === 'apple'
          ? 'apple'
          : platform === 'spotify'
            ? 'spotify'
            : out.length % 2 === 1
              ? 'apple'
              : 'spotify';
      out.push({
        id: `calb_${item.collectionId}`,
        collectionId: String(item.collectionId),
        type: 'album',
        platform: colPlatform,
        title: item.collectionName,
        artist: item.artistName || 'Artist',
        cover,
        trackCount: item.trackCount || 0,
        releaseYear: item.releaseDate ? String(item.releaseDate).slice(0, 4) : '',
      });
      if (out.length >= limit) break;
    }
    return out;
  } catch (_e) {
    return [];
  }
}

// ============================================================================
// 3. SPOTIFY CATALOG + EMBED PLAYLIST/TRACK IMPORTER
// ============================================================================
async function searchSpotifyCatalog(query, limit = 10) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&country=VN&limit=${limit}`;
  let res = await fetch(url);
  let data = res.ok ? await res.json() : { results: [] };
  if (!data.results || data.results.length === 0) {
    res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=${limit}`);
    data = res.ok ? await res.json() : { results: [] };
  }

  return (data.results || []).map((item) => {
    const durationSec = Math.round((item.trackTimeMillis || 210000) / 1000);
    const cover = item.artworkUrl100
      ? item.artworkUrl100.replace('100x100bb', '600x600bb')
      : 'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=500&q=80';
    return {
      id: `sp_${item.trackId}`,
      rawId: String(item.trackId),
      title: item.trackName || 'Unknown Track',
      artist: item.artistName || 'Spotify Artist',
      platform: 'spotify',
      album: item.collectionName || 'Spotify Single',
      duration: durationSec,
      time: formatDuration(durationSec),
      cover,
    };
  });
}

const SPOTIFY_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const spotifyPlaylistCache = new Map();
const spotifyTrackCoverCache = new Map();
const dynamicHomeCache = new Map();
const dynamicAlbumDetailCache = new Map();
const artistGraphCache = new Map();

function upgradeSpotifyImage(url) {
  if (!url) return '';
  return String(url)
    .replace('ab67616d00004851', 'ab67616d0000b273')
    .replace('ab67616d00001e02', 'ab67616d0000b273');
}

function cleanSpotifyArtistText(txt) {
  return String(txt || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function hydrateSpotifyTrackCovers(tracks, maxHydrate = 14) {
  if (!Array.isArray(tracks) || tracks.length === 0) return tracks;

  const applyCached = (t) => {
    const cached = t.spotifyId && spotifyTrackCoverCache.get(t.spotifyId);
    return cached ? { ...t, cover: cached } : t;
  };

  const toFetch = tracks
    .slice(0, maxHydrate)
    .filter((t) => t.spotifyId && !spotifyTrackCoverCache.has(t.spotifyId));

  if (toFetch.length > 0) {
    await Promise.allSettled(
      toFetch.map(async (t) => {
        try {
          const r = await fetch(
            `https://open.spotify.com/oembed?url=https://open.spotify.com/track/${t.spotifyId}`,
            { headers: { 'User-Agent': SPOTIFY_UA }, signal: AbortSignal.timeout(2200) }
          );
          if (!r.ok) return;
          const j = await r.json();
          if (j?.thumbnail_url) {
            spotifyTrackCoverCache.set(t.spotifyId, upgradeSpotifyImage(j.thumbnail_url));
          }
        } catch (_e) {}
      })
    );
  }

  // Background-warm next 12 tracks without blocking response
  const bgBatch = tracks
    .slice(maxHydrate, maxHydrate + 12)
    .filter((t) => t.spotifyId && !spotifyTrackCoverCache.has(t.spotifyId));
  if (bgBatch.length > 0) {
    Promise.allSettled(
      bgBatch.map(async (t) => {
        try {
          const r = await fetch(
            `https://open.spotify.com/oembed?url=https://open.spotify.com/track/${t.spotifyId}`,
            { headers: { 'User-Agent': SPOTIFY_UA }, signal: AbortSignal.timeout(3000) }
          );
          if (!r.ok) return;
          const j = await r.json();
          if (j?.thumbnail_url) {
            spotifyTrackCoverCache.set(t.spotifyId, upgradeSpotifyImage(j.thumbnail_url));
          }
        } catch (_e) {}
      })
    ).catch(() => {});
  }

  return tracks.map(applyCached);
}

async function importSpotifyEmbedUrl(inputUrl) {
  // Match open.spotify.com/(intl-xx/)?(track|playlist|album|artist)/ID
  const match = inputUrl.match(
    /open\.spotify\.com\/(?:embed\/)?(?:intl-[a-z]+\/)?(track|playlist|album|artist)\/([a-zA-Z0-9]+)/
  );
  if (!match) throw new Error('Invalid Spotify URL');
  const [, entityType, entityId] = match;

  const embedUrl = `https://open.spotify.com/embed/${entityType}/${entityId}`;
  const res = await fetch(embedUrl, {
    headers: { 'User-Agent': SPOTIFY_UA },
    signal: AbortSignal.timeout(6500),
  });
  const html = await res.text();
  const nextMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!nextMatch) throw new Error('Could not parse Spotify Embed data');

  const json = JSON.parse(nextMatch[1]);
  const entity = json?.props?.pageProps?.state?.data?.entity;
  if (!entity) throw new Error('Spotify entity data unavailable');

  const rawCover =
    entity.visualIdentity?.image?.find((img) => (img.maxWidth || 0) >= 500)?.url ||
    entity.visualIdentity?.image?.[0]?.url ||
    entity.coverArt?.sources?.find((img) => (img.width || 0) >= 500)?.url ||
    entity.coverArt?.sources?.[0]?.url ||
    '';
  const coverImg = upgradeSpotifyImage(rawCover);

  if (entityType === 'track') {
    const artist = cleanSpotifyArtistText(
      entity.artists?.map((a) => a.name).join(', ') || entity.subtitle || 'Spotify Artist'
    );
    const durationSec = Math.round((entity.duration || 210000) / 1000);
    const spId = entity.id || entityId;
    if (coverImg) spotifyTrackCoverCache.set(spId, coverImg);
    const track = {
      id: `sp_${spId}`,
      rawId: spId,
      spotifyId: spId,
      title: entity.title || entity.name || 'Spotify Track',
      artist,
      platform: 'spotify',
      album: 'Spotify',
      duration: durationSec,
      time: formatDuration(durationSec),
      cover: coverImg,
    };
    return { type: 'track', id: spId, tracks: [track], title: track.title, cover: coverImg };
  }

  // Playlist, Album, or Artist Top Tracks
  const rawList = entity.trackList || [];
  const entityTitle = entity.title || entity.name || 'Spotify Collection';
  const entitySubtitle = cleanSpotifyArtistText(entity.subtitle || 'Spotify');

  const tracks = rawList.map((t, idx) => {
    const spUriId = t.uri ? t.uri.split(':').pop() : `${entityId}_${idx}`;
    const durationSec = Math.round((t.duration || 210000) / 1000);
    const cachedTrackCover = spotifyTrackCoverCache.get(spUriId);
    return {
      id: `sp_${spUriId}`,
      rawId: spUriId,
      spotifyId: spUriId,
      title: t.title || `Track ${idx + 1}`,
      artist: cleanSpotifyArtistText(t.subtitle || entitySubtitle || 'Spotify Artist'),
      platform: 'spotify',
      album: entityTitle,
      duration: durationSec,
      time: formatDuration(durationSec),
      cover: cachedTrackCover || coverImg,
    };
  });

  return {
    type: entityType,
    id: entityId,
    title: entityTitle,
    subtitle: entitySubtitle,
    cover: coverImg,
    trackCount: tracks.length,
    tracks,
  };
}

// ============================================================================
// 4. URL RESOLVER (PASTE ANY SPOTIFY / YOUTUBE / SOUNDCLOUD LINK!)
// ============================================================================
function formatSeconds(sec = 0) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const externalAudioCache = new Map();

function registerExternalAudio(audioUrl, meta = {}) {
  const token = `ext_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  externalAudioCache.set(token, {
    audioUrl,
    referer: meta.referer || '',
    expiresAt: Date.now() + 1000 * 60 * 60 * 3,
  });
  if (externalAudioCache.size > 400) {
    const firstKey = externalAudioCache.keys().next().value;
    if (firstKey) externalAudioCache.delete(firstKey);
  }
  return token;
}

async function resolveTikTokUrl(url) {
  // 1. Fast serverless TikTok resolver (works on both Vercel Web/Mobile and Desktop)
  try {
    const apiRes = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
    });
    if (apiRes.ok) {
      const json = await apiRes.json();
      const d = json?.data;
      if (d && (d.music || d.play || d.hdplay)) {
        const audioUrl = d.music || d.music_info?.play || d.hdplay || d.play;
        const token = registerExternalAudio(audioUrl, { referer: 'https://www.tiktok.com/' });
        const dur = Number(d.music_info?.duration || d.duration || 30) || 30;
        const title =
          (d.music_info?.title && d.music_info.title !== 'original sound'
            ? d.music_info.title
            : '') ||
          d.title ||
          'TikTok Audio';
        const artist =
          d.music_info?.author || d.author?.nickname || d.author?.unique_id || 'TikTok';
        const cover = d.music_info?.cover || d.cover || d.origin_cover || '';
        const id = `tt_${d.id || Date.now()}`;
        const track = {
          id,
          rawId: String(d.id || token),
          title: String(title).slice(0, 120),
          artist: String(artist).slice(0, 80),
          platform: 'tiktok',
          album: 'TikTok Audio',
          duration: dur,
          time: formatSeconds(dur),
          cover,
          externalUrl: url,
          externalAudioToken: token,
        };
        return { type: 'track', title: track.title, cover: track.cover, tracks: [track] };
      }
    }
  } catch (_e) {}

  // 2. Desktop yt-dlp fallback for TikTok
  if (!IS_VERCEL) {
    const bins = getCliBinaries();
    const { stdout } = await execFileAsync(
      bins.ytdlp,
      ['--no-check-certificates', '--no-playlist', '--no-warnings', '-f', 'bestaudio/best', '-J', url],
      { timeout: 15000, maxBuffer: 8 * 1024 * 1024 }
    );
    const info = JSON.parse(stdout);
    const audioUrl = info.url || info.formats?.find((f) => f.acodec !== 'none' && f.url)?.url;
    if (audioUrl) {
      const token = registerExternalAudio(audioUrl, { referer: 'https://www.tiktok.com/' });
      const dur = Math.round(Number(info.duration || 30));
      const track = {
        id: `tt_${info.id || Date.now()}`,
        rawId: String(info.id || token),
        title: String(info.track || info.title || 'TikTok Audio').slice(0, 120),
        artist: String(info.artist || info.uploader || 'TikTok').slice(0, 80),
        platform: 'tiktok',
        album: 'TikTok Audio',
        duration: dur,
        time: formatSeconds(dur),
        cover: info.thumbnail || '',
        externalUrl: url,
        externalAudioToken: token,
      };
      return { type: 'track', title: track.title, cover: track.cover, tracks: [track] };
    }
  }
  throw new Error('Không trích xuất được âm thanh từ link TikTok này (video có thể ở chế độ riêng tư).');
}

async function resolveFacebookUrl(url) {
  // 1. Desktop yt-dlp (most reliable for public Facebook Reels / Watch / Videos)
  if (!IS_VERCEL) {
    try {
      const bins = getCliBinaries();
      const { stdout } = await execFileAsync(
        bins.ytdlp,
        ['--no-check-certificates', '--no-playlist', '--no-warnings', '-f', 'bestaudio/best', '-J', url],
        { timeout: 15000, maxBuffer: 8 * 1024 * 1024 }
      );
      const info = JSON.parse(stdout);
      const audioUrl = info.url || info.formats?.find((f) => f.acodec !== 'none' && f.url)?.url;
      if (audioUrl) {
        const token = registerExternalAudio(audioUrl, { referer: 'https://www.facebook.com/' });
        const dur = Math.round(Number(info.duration || 60));
        const track = {
          id: `fb_${info.id || Date.now()}`,
          rawId: String(info.id || token),
          title: String(info.title || info.fulltitle || 'Facebook Audio').slice(0, 120),
          artist: String(info.uploader || info.channel || 'Facebook').slice(0, 80),
          platform: 'facebook',
          album: 'Facebook Audio',
          duration: dur,
          time: formatSeconds(dur),
          cover: info.thumbnail || '',
          externalUrl: url,
          externalAudioToken: token,
        };
        return { type: 'track', title: track.title, cover: track.cover, tracks: [track] };
      }
    } catch (_e) {}
  }

  // 2. Web / Vercel HTML metadata + playable_url extractor for public Facebook videos/reels
  try {
    const pageRes = await fetch(url, {
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
      },
      signal: AbortSignal.timeout(9000),
    });
    if (pageRes.ok) {
      const html = await pageRes.text();
      const decodeEsc = (s) =>
        String(s || '')
          .replace(/\\u0025/g, '%')
          .replace(/\\\//g, '/')
          .replace(/&amp;/g, '&');
      const hdMatch = html.match(/"playable_url_quality_hd":"(https:[^"]+)"/);
      const sdMatch = html.match(/"playable_url":"(https:[^"]+)"/);
      const mediaUrl = decodeEsc(hdMatch?.[1] || sdMatch?.[1] || '');
      const titleMatch =
        html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i) ||
        html.match(/<title>([^<]+)<\/title>/i);
      const imgMatch = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);
      const title = decodeEsc(titleMatch?.[1] || 'Facebook Audio').replace(/\s*\|\s*Facebook.*$/i, '').trim();
      const cover = decodeEsc(imgMatch?.[1] || '');
      if (mediaUrl) {
        const token = registerExternalAudio(mediaUrl, { referer: 'https://www.facebook.com/' });
        const track = {
          id: `fb_${Date.now()}`,
          rawId: token,
          title: title.slice(0, 120) || 'Facebook Audio',
          artist: 'Facebook',
          platform: 'facebook',
          album: 'Facebook Audio',
          duration: 60,
          time: '01:00',
          cover,
          externalUrl: url,
          externalAudioToken: token,
        };
        return { type: 'track', title: track.title, cover: track.cover, tracks: [track] };
      }
    }
  } catch (_e) {}

  throw new Error(
    'Không trích xuất được âm thanh từ link Facebook này (hãy chắc chắn video/reel ở chế độ Công khai).'
  );
}

// ============================================================================
// 4B. APPLE MUSIC CATALOG SEARCH, URL IMPORT & LIVE DAILY CHARTS (HI-RES)
// ============================================================================
const appleChartsCache = new Map();
const dailyNewAlbumsCache = new Map();

function normalizeAppleTrack(item) {
  if (!item || !item.trackId || !item.trackName) return null;
  const dur = Math.max(30, Math.round((Number(item.trackTimeMillis) || 210000) / 1000));
  const cover = item.artworkUrl100
    ? String(item.artworkUrl100).replace('100x100bb', '600x600bb')
    : item.artworkUrl60
      ? String(item.artworkUrl60).replace('60x60bb', '600x600bb')
      : '';
  return {
    id: `am_${item.trackId}`,
    rawId: String(item.trackId),
    title: item.trackName,
    artist: item.artistName || 'Apple Music Artist',
    album: item.collectionName || 'Apple Music',
    collectionId: item.collectionId ? String(item.collectionId) : '',
    platform: 'apple',
    duration: dur,
    time: formatDuration(dur),
    cover,
    releaseDate: item.releaseDate ? String(item.releaseDate).slice(0, 10) : '',
    appleUrl: item.trackViewUrl || '',
    qualityHint: 'Apple Hi-Res',
  };
}

async function searchAppleMusic(query, limit = 16, country = 'VN') {
  const q = String(query || '').trim();
  if (!q) return [];
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      q
    )}&media=music&entity=song&country=${encodeURIComponent(country)}&limit=${Math.min(25, limit + 4)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return [];
    const data = await res.json();
    const seen = new Set();
    const out = [];
    for (const item of data.results || []) {
      if (item.kind !== 'song' || !item.trackId) continue;
      if ((item.trackTimeMillis || 0) < 45000) continue; // Skip short skits/previews
      const norm = normalizeAppleTrack(item);
      if (!norm || seen.has(norm.id)) continue;
      seen.add(norm.id);
      out.push(norm);
      if (out.length >= limit) break;
    }
    return out;
  } catch (_e) {
    return [];
  }
}

async function importAppleMusicUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  const parsed = new URL(url);
  const trackParam = parsed.searchParams.get('i');
  const ccMatch = parsed.pathname.match(/^\/([a-z]{2})\//i);
  const country = (ccMatch?.[1] || 'vn').toUpperCase();
  const idMatch = parsed.pathname.match(/\/(\d{6,})(?:\/|$)/);
  const targetId = trackParam || idMatch?.[1];
  if (!targetId) {
    throw new Error('Không tìm thấy ID bài hát/album Apple Music trong link.');
  }

  const lookupRes = await fetch(
    `https://itunes.apple.com/lookup?id=${encodeURIComponent(targetId)}&entity=song&country=${encodeURIComponent(country)}`,
    { signal: AbortSignal.timeout(5000) }
  );
  if (!lookupRes.ok) throw new Error('Không thể lấy dữ liệu từ Apple Music.');
  const data = await lookupRes.json();
  const results = data.results || [];
  const col = results.find((r) => r.wrapperType === 'collection');
  const songs = results
    .filter((r) => r.wrapperType === 'track' && r.kind === 'song')
    .map(normalizeAppleTrack)
    .filter(Boolean);

  if (songs.length === 0) {
    throw new Error('Không tìm thấy bài hát nào từ link Apple Music này.');
  }

  if (trackParam || songs.length === 1) {
    const picked = songs.find((s) => s.rawId === String(trackParam)) || songs[0];
    return {
      type: 'track',
      title: picked.title,
      cover: picked.cover,
      tracks: [picked],
    };
  }

  const cover = col?.artworkUrl100
    ? String(col.artworkUrl100).replace('100x100bb', '600x600bb')
    : songs[0].cover;
  return {
    type: 'album',
    title: col?.collectionName || songs[0].album || 'Apple Music Album',
    cover,
    tracks: songs,
  };
}

async function fetchAppleMusicCharts(regionCode = 'VN') {
  const cc = regionCode === 'VN' ? 'vn' : regionCode === 'KR' ? 'kr' : regionCode === 'JP' ? 'jp' : 'us';
  const now = Date.now();
  const cached = appleChartsCache.get(cc);
  if (cached && now - cached.at < 1000 * 60 * 30) return cached.data;

  const [songsRes, albumsRes] = await Promise.allSettled([
    fetch(`https://rss.marketingtools.apple.com/api/v2/${cc}/music/most-played/16/songs.json`, {
      signal: AbortSignal.timeout(4000),
    }).then((r) => (r.ok ? r.json() : null)),
    fetch(`https://rss.marketingtools.apple.com/api/v2/${cc}/music/most-played/12/albums.json`, {
      signal: AbortSignal.timeout(4000),
    }).then((r) => (r.ok ? r.json() : null)),
  ]);

  const rawSongs = songsRes.status === 'fulfilled' ? songsRes.value?.feed?.results || [] : [];
  const rawAlbums = albumsRes.status === 'fulfilled' ? albumsRes.value?.feed?.results || [] : [];

  const songs = rawSongs
    .filter((s) => s?.id && s?.name)
    .map((s) => ({
      id: `am_${s.id}`,
      rawId: String(s.id),
      title: s.name,
      artist: s.artistName || 'Apple Music',
      album: 'Apple Music Top Charts',
      platform: 'apple',
      duration: 215,
      time: '03:35',
      cover: String(s.artworkUrl100 || '').replace(/\d+x\d+bb/, '600x600bb'),
      releaseDate: s.releaseDate || '',
      appleUrl: s.url || '',
      qualityHint: 'Apple Hi-Res',
    }));

  const albums = rawAlbums
    .filter((a) => a?.id && a?.name)
    .map((a) => ({
      id: `calb_${a.id}`,
      collectionId: String(a.id),
      title: a.name,
      artist: a.artistName || 'Apple Music Artist',
      cover: String(a.artworkUrl100 || '').replace(/\d+x\d+bb/, '600x600bb'),
      releaseDate: a.releaseDate || '',
      releaseYear: a.releaseDate ? String(a.releaseDate).slice(0, 4) : '',
      genre: a.genres?.[0]?.name || 'Apple Music',
      platform: 'apple',
      isNewRelease: true,
    }));

  const data = { songs, albums };
  if (songs.length || albums.length) {
    appleChartsCache.set(cc, { data, at: now });
  }
  return data;
}

// Daily New Album Releases Engine: fetches fresh Spotify New Music Friday artists' latest albums + live RSS albums every calendar day!
async function fetchDailyNewSpotifyAlbums(regionCode = 'VN', forceRefresh = false) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const cacheKey = `${regionCode}_${todayStr}`;
  const cached = dailyNewAlbumsCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.at < 1000 * 60 * 60 * 6) {
    return cached.albums;
  }

  // Pull live tracks from Spotify's official New Music Friday playlists (VN + Global)
  const nmfIds =
    regionCode === 'VN'
      ? ['37i9dQZF1DX5G3iiHaIzdf', '37i9dQZF1DX4JAvHpjipBk']
      : ['37i9dQZF1DX4JAvHpjipBk', '37i9dQZF1DXcBWIGoYBM5M'];

  const [nmfSettled, appleCharts] = await Promise.all([
    Promise.allSettled(nmfIds.map((pid) => fetchSpotifyPlaylistLive(pid, forceRefresh))),
    fetchAppleMusicCharts(regionCode).catch(() => ({ songs: [], albums: [] })),
  ]);

  const nmfArtists = [];
  for (const r of nmfSettled) {
    if (r.status !== 'fulfilled' || !r.value?.tracks) continue;
    for (const tr of r.value.tracks.slice(0, 16)) {
      const p = extractPrimaryArtist(tr.artist);
      if (p && !nmfArtists.includes(p)) nmfArtists.push(p);
      if (nmfArtists.length >= 10) break;
    }
  }

  const spNewAlbums = await discoverSpotifyAlbumsFromArtists(
    nmfArtists,
    regionCode === 'VN' ? 'V-Pop 2026' : 'New Releases 2026',
    10
  ).catch(() => []);

  const combined = [];
  const seen = new Set();
  const pushAlbum = (alb) => {
    if (!alb?.title || !alb?.cover) return;
    const k = `${normalizeMatchText(alb.title)}__${normalizeMatchText(alb.artist)}`;
    if (seen.has(k)) return;
    seen.add(k);
    combined.push({ ...alb, isNewRelease: true });
  };

  // Interleave Spotify New Releases & Apple Music Daily New Albums, then sort newest first
  const maxLen = Math.max(spNewAlbums.length, (appleCharts.albums || []).length);
  for (let i = 0; i < maxLen; i++) {
    if (spNewAlbums[i]) pushAlbum(spNewAlbums[i]);
    if (appleCharts.albums?.[i]) pushAlbum(appleCharts.albums[i]);
  }

  combined.sort((a, b) => {
    const da = String(a.releaseDate || a.releaseYear || '2000');
    const db = String(b.releaseDate || b.releaseYear || '2000');
    return db.localeCompare(da);
  });

  const finalAlbums = combined.slice(0, 12);
  if (finalAlbums.length > 0) {
    dailyNewAlbumsCache.set(cacheKey, { albums: finalAlbums, at: Date.now() });
  }
  return finalAlbums;
}

async function resolveAnyMediaUrl(rawUrl) {
  const url = rawUrl.trim();

  if (/(?:^https?:\/\/)?(?:www\.|m\.|vt\.|vm\.)?tiktok\.com\//i.test(url)) {
    return await resolveTikTokUrl(url);
  }

  if (/(?:^https?:\/\/)?(?:www\.|m\.|web\.)?(?:facebook\.com|fb\.watch|fb\.com)\//i.test(url)) {
    return await resolveFacebookUrl(url);
  }

  if (/(?:^https?:\/\/)?(?:music|itunes)\.apple\.com\//i.test(url)) {
    return await importAppleMusicUrl(url);
  }

  if (url.includes('open.spotify.com')) {
    return await importSpotifyEmbedUrl(url);
  }

  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    let listId = null;
    try {
      const parsedYt = new URL(url);
      listId = parsedYt.searchParams.get('list');
    } catch {}
    if (listId && !/^RD/i.test(listId)) {
      try {
        const pl = await fetchYouTubePlaylistById(listId);
        if (pl.tracks.length > 0) {
          return { type: 'playlist', title: pl.title, cover: pl.cover, tracks: pl.tracks };
        }
      } catch {}
    }
    let videoId = null;
    const shortMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
    const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
    const shortsMatch = url.match(/shorts\/([a-zA-Z0-9_-]{11})/);
    videoId = shortMatch?.[1] || watchMatch?.[1] || shortsMatch?.[1];
    if (videoId) {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
      );
      if (oembedRes.ok) {
        const meta = await oembedRes.json();
        const track = {
          id: `yt_${videoId}`,
          rawId: videoId,
          videoId,
          title: meta.title || 'YouTube Track',
          artist: meta.author_name || 'YouTube',
          platform: 'youtube',
          album: 'YouTube Video',
          duration: 225,
          time: '03:45',
          cover: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        };
        return { type: 'track', title: track.title, cover: track.cover, tracks: [track] };
      }
    }
    const fallback = await searchYouTube(url, 5);
    return { type: 'track', title: fallback[0]?.title || 'YouTube', cover: fallback[0]?.cover, tracks: fallback };
  }

  if (url.includes('soundcloud.com')) {
    let clientId = await getSoundCloudClientId(false);
    let res = await fetch(
      `https://api-v2.soundcloud.com/resolve?url=${encodeURIComponent(url)}&client_id=${clientId}`
    );
    if (res.status === 401 || res.status === 403) {
      clientId = await getSoundCloudClientId(true);
      res = await fetch(
        `https://api-v2.soundcloud.com/resolve?url=${encodeURIComponent(url)}&client_id=${clientId}`
      );
    }
    if (!res.ok) throw new Error('Could not resolve SoundCloud URL');
    const entity = await res.json();
    if (entity.kind === 'playlist' && Array.isArray(entity.tracks)) {
      // Some tracks in SC sets only have id and need hydration
      const fullTracks = entity.tracks.filter((t) => t.title).map(normalizeScTrack).filter(Boolean);
      const cover =
        (entity.artwork_url || fullTracks[0]?.cover || '').replace('-large', '-t500x500');
      return {
        type: 'playlist',
        title: entity.title || 'SoundCloud Set',
        cover,
        tracks: fullTracks,
      };
    }
    const track = normalizeScTrack(entity);
    return { type: 'track', title: track.title, cover: track.cover, tracks: [track] };
  }

  throw new Error('Link chưa hỗ trợ. Hãy dán link Spotify, YouTube, SoundCloud, TikTok hoặc Facebook.');
}

// ============================================================================
// 5. DYNAMIC SPOTIFY HOME ENGINE (PLAYLISTS, CATEGORIES, ALBUMS) & LIBRARY
// ============================================================================
const SPOTIFY_CATEGORIES = [
  {
    id: 'all',
    label: 'Nổi bật',
    description: 'Bảng xếp hạng, playlist & album đang thịnh hành trên Spotify',
    playlistIds: [
      '37i9dQZEVXbLdGSmz6xilI', // Top 50 - Vietnam
      '37i9dQZF1DX0F4i7Q9pshJ', // Hot Hits Vietnam
      '37i9dQZF1DX4g8Gs5nUhpp', // V-Pop Không Thể Thiếu
      '37i9dQZF1DWVOaOWiVD1Lf', // Thiên Hạ Nghe Gì
      '37i9dQZF1DWYLMi9ZNZUaz', // Hip-hop Việt
      '37i9dQZEVXbMDoHDwVN2tF', // Top 50 - Global
      '37i9dQZF1DXcBWIGoYBM5M', // Today's Top Hits
      '37i9dQZF1DX4WYpdgoIcn6', // Chill Hits
      '37i9dQZF1DX9tPFwDMOaN1', // K-Pop ON!
      '37i9dQZF1DWWQRwui0ExPn', // lofi beats
      '37i9dQZF1DX2WkIBRaChxW', // R&B Right Now
      '37i9dQZF1DX4E3UdUs7fUx', // Afternoon Acoustic
      '37i9dQZF1DX4FcAKI5Nhzq', // K-Pop Rising
      '37i9dQZF1DX5Ejj0EkURtP', // All Out 2010s
      '37i9dQZF1DXe5W6diBL5N4', // All New K-Pop
    ],
    albumSeedQuery: 'V-Pop Global Pop',
  },
  {
    id: 'vpop',
    label: 'V-Pop',
    description: 'Playlist & album nhạc Việt cập nhật trực tiếp từ Spotify',
    playlistIds: [
      '37i9dQZEVXbLdGSmz6xilI', // Top 50 - Vietnam
      '37i9dQZF1DX0F4i7Q9pshJ', // Hot Hits Vietnam
      '37i9dQZF1DX4g8Gs5nUhpp', // V-Pop Không Thể Thiếu
      '37i9dQZF1DWVOaOWiVD1Lf', // Thiên Hạ Nghe Gì
      '37i9dQZF1DWYLMi9ZNZUaz', // Hip-hop Việt
    ],
    albumSeedQuery: 'V-Pop Vietnam',
  },
  {
    id: 'global',
    label: 'US-UK & Global',
    description: 'Pop quốc tế và các bản hit dẫn đầu bảng xếp hạng toàn cầu',
    playlistIds: [
      '37i9dQZEVXbMDoHDwVN2tF', // Top 50 - Global
      '37i9dQZF1DXcBWIGoYBM5M', // Today's Top Hits
      '37i9dQZF1DX5Ejj0EkURtP', // All Out 2010s
      '37i9dQZF1DX4WYpdgoIcn6', // Chill Hits
    ],
    albumSeedQuery: 'Pop Global Hits',
  },
  {
    id: 'chill',
    label: 'Lo-Fi & Chill',
    description: 'Nhạc thư giãn, đọc sách, làm việc đêm và giai điệu nhẹ nhàng',
    playlistIds: [
      '37i9dQZF1DWWQRwui0ExPn', // lofi beats
      '37i9dQZF1DX4WYpdgoIcn6', // Chill Hits
      '37i9dQZF1DX4E3UdUs7fUx', // Afternoon Acoustic
      '37i9dQZF1DX2WkIBRaChxW', // R&B Right Now
    ],
    albumSeedQuery: 'Lofi Chill Beats',
  },
  {
    id: 'kpop',
    label: 'K-Pop',
    description: 'Xu hướng K-Pop mới nhất từ các nhóm nhạc & nghệ sĩ solo Hàn Quốc',
    playlistIds: [
      '37i9dQZF1DX9tPFwDMOaN1', // K-Pop ON!
      '37i9dQZF1DX4FcAKI5Nhzq', // K-Pop Rising
      '37i9dQZF1DXe5W6diBL5N4', // All New K-Pop
    ],
    albumSeedQuery: 'K-Pop',
  },
  {
    id: 'hiphop',
    label: 'Rap & Hip-Hop',
    description: 'Rap Việt và Hip-Hop quốc tế tuyển chọn từ Spotify',
    playlistIds: [
      '37i9dQZF1DWYLMi9ZNZUaz', // Hip-hop Việt
      '37i9dQZF1DX0XUsuxWHRQd', // RapCaviar
      '37i9dQZF1DWY4xHQp97fN6', // Get Turnt
    ],
    albumSeedQuery: 'Hip-Hop Rap',
  },
  {
    id: 'rnb',
    label: 'R&B & Soul',
    description: 'Giai điệu R&B mượt mà, Neo-Soul và Contemporary R&B',
    playlistIds: [
      '37i9dQZF1DX4SBhb3fqCJd', // RNB X
      '37i9dQZF1DX2WkIBRaChxW', // R&B Right Now
      '37i9dQZF1DX4WYpdgoIcn6', // Chill Hits
    ],
    albumSeedQuery: 'R&B Soul',
  },
  {
    id: 'edm',
    label: 'EDM & Dance',
    description: 'Electronic, House, Dance club sets và festival anthems',
    playlistIds: [
      '37i9dQZF1DX4dyzvuaRJ0n', // mint
      '37i9dQZF1DXa8NOEUWPn9W', // Housewerk
    ],
    albumSeedQuery: 'EDM Electronic Dance',
  },
  {
    id: 'indie',
    label: 'Indie & Acoustic',
    description: 'Indie đương đại, guitar mộc và không gian nhạc acoustic',
    playlistIds: [
      '37i9dQZF1DX2Nc3B70tvx0', // Indie's Top 50
      '37i9dQZF1DX4E3UdUs7fUx', // Afternoon Acoustic
      '37i9dQZF1DWVOaOWiVD1Lf', // Thiên Hạ Nghe Gì
    ],
    albumSeedQuery: 'Indie Acoustic',
  },
];

const LEGACY_DUMMY_IDS = new Set([
  'sp_blinding_lights',
  'yt_lofi_midnight',
  'sc_synthwave_sunset',
  'sp_summer_vibes',
  'sp_starboy',
  'yt_chung_ta_cua_tuong_lai',
  'sc_chill_vpop_lofi',
  'sp_die_with_a_smile',
]);

const LEGACY_DUMMY_PLAYLIST_IDS = new Set([
  'pl_favorites',
  'pl_spotify_chill',
  'pl_yt_live',
  'pl_sc_underground',
  'pl_study_lofi',
]);

function isLegacyDummyTrack(track) {
  if (!track) return false;
  if (LEGACY_DUMMY_IDS.has(track.id)) return true;
  if (typeof track.cover === 'string' && track.cover.includes('images.unsplash.com')) return true;
  return false;
}

function extractPrimaryArtist(artistStr) {
  const cleaned = cleanSpotifyArtistText(artistStr)
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .split(/,|&|\bfeat\.?\b|\bft\.?\b|\bx\b|\/|;/i)[0]
    .trim();
  return cleaned || cleanSpotifyArtistText(artistStr);
}

function normalizeTrackFingerprint(title, artist) {
  const { cleanTitle, cleanArtist } = cleanTrackQuery(title, artist);
  const norm = (s) =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const t = norm(cleanTitle || title);
  const a = norm(extractPrimaryArtist(cleanArtist || artist));
  return {
    fullKey: `${t}__${a}`,
    titleKey: t,
    artistKey: a,
  };
}

async function fetchSpotifyPlaylistLive(playlistId, forceRefresh = false) {
  const now = Date.now();
  const cached = spotifyPlaylistCache.get(playlistId);
  if (!forceRefresh && cached && now - cached.fetchedAt < 1000 * 60 * 25) {
    return cached.data;
  }
  const data = await importSpotifyEmbedUrl(`https://open.spotify.com/playlist/${playlistId}`);
  spotifyPlaylistCache.set(playlistId, { data, fetchedAt: now });
  return data;
}

async function discoverSpotifyAlbumsFromArtists(artistNames, fallbackQuery = 'Pop', limit = 8) {
  const seeds = [...new Set(artistNames.map(extractPrimaryArtist).filter((a) => a && a.length >= 2))].slice(0, 8);
  const queries = seeds.length > 0 ? seeds : [fallbackQuery];

  const settled = await Promise.allSettled(
    queries.map(async (term) => {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
        term
      )}&entity=album&country=VN&limit=5`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) return [];
      const data = await res.json();
      return (data.results || []).filter(
        (item) =>
          item &&
          item.collectionId &&
          item.collectionName &&
          (item.trackCount || 0) >= 4 &&
          !/-\s*single$/i.test(item.collectionName)
      );
    })
  );

  // Round-robin 1 album per charting artist first so Home showcases diverse artists!
  const perSeedLists = settled
    .filter((s) => s.status === 'fulfilled' && s.value.length > 0)
    .map((s) => s.value);

  const rawAlbums = [];
  for (let round = 0; round < 2; round++) {
    for (const list of perSeedLists) {
      if (list[round]) rawAlbums.push(list[round]);
    }
  }

  // Fallback query if artist seeds mostly had singles
  if (rawAlbums.length < 4 && fallbackQuery) {
    try {
      const fbRes = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(
          fallbackQuery
        )}&entity=album&country=VN&limit=10`,
        { signal: AbortSignal.timeout(3500) }
      );
      if (fbRes.ok) {
        const fbData = await fbRes.json();
        for (const item of fbData.results || []) {
          if (item?.collectionId && (item.trackCount || 0) >= 4 && !/-\s*single$/i.test(item.collectionName)) {
            rawAlbums.push(item);
          }
        }
      }
    } catch (_e) {}
  }

  const seen = new Set();
  const albums = [];
  for (const item of rawAlbums) {
    const key = `${String(item.collectionName).toLowerCase()}__${String(item.artistName).toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const cover = item.artworkUrl100
      ? item.artworkUrl100.replace('100x100bb', '600x600bb')
      : '';
    albums.push({
      id: `calb_${item.collectionId}`,
      collectionId: String(item.collectionId),
      title: item.collectionName,
      artist: item.artistName || 'Spotify Artist',
      cover,
      trackCount: item.trackCount || 0,
      releaseDate: item.releaseDate ? String(item.releaseDate).slice(0, 10) : '',
      releaseYear: item.releaseDate ? String(item.releaseDate).slice(0, 4) : '',
      genre: item.primaryGenreName || '',
      platform: 'spotify',
    });
    if (albums.length >= limit) break;
  }
  return albums;
}

async function fetchAlbumDetailById(albumId) {
  const now = Date.now();
  const cached = dynamicAlbumDetailCache.get(albumId);
  if (cached && now - cached.fetchedAt < 1000 * 60 * 30) {
    return cached.data;
  }

  // Case 1: Native Spotify Album ID (spalb_<22char> or raw 22char)
  if (albumId.startsWith('spalb_') || /^[a-zA-Z0-9]{22}$/.test(albumId)) {
    const rawSpId = albumId.replace(/^spalb_/, '');
    const spAlbum = await importSpotifyEmbedUrl(`https://open.spotify.com/album/${rawSpId}`);
    const hydratedTracks = await hydrateSpotifyTrackCovers(spAlbum.tracks, 16);
    const detail = {
      id: `spalb_${rawSpId}`,
      title: spAlbum.title,
      artist: spAlbum.subtitle || hydratedTracks[0]?.artist || 'Spotify Artist',
      cover: spAlbum.cover,
      trackCount: hydratedTracks.length,
      platform: 'spotify',
      tracks: hydratedTracks,
    };
    dynamicAlbumDetailCache.set(albumId, { data: detail, fetchedAt: now });
    return detail;
  }

  // Case 2: Catalog Album ID (calb_<collectionId>)
  const collectionId = albumId.replace(/^calb_/, '');
  let res = await fetch(
    `https://itunes.apple.com/lookup?id=${encodeURIComponent(collectionId)}&entity=song&country=VN`,
    { signal: AbortSignal.timeout(5000) }
  );
  let data = res.ok ? await res.json() : { results: [] };
  if (!data.results || data.results.length <= 1) {
    res = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(collectionId)}&entity=song`, {
      signal: AbortSignal.timeout(5000),
    });
    data = res.ok ? await res.json() : { results: [] };
  }

  const results = data.results || [];
  const col = results.find((r) => r.wrapperType === 'collection') || results[0] || {};
  const cover = col.artworkUrl100 ? col.artworkUrl100.replace('100x100bb', '600x600bb') : '';
  const tracks = results
    .filter((r) => r.wrapperType === 'track' || r.kind === 'song')
    .map((item, idx) => {
      const durationSec = Math.round((item.trackTimeMillis || 210000) / 1000);
      const trackCover = item.artworkUrl100
        ? item.artworkUrl100.replace('100x100bb', '600x600bb')
        : cover;
      return {
        id: `sp_${item.trackId || `${collectionId}_${idx}`}`,
        rawId: String(item.trackId || `${collectionId}_${idx}`),
        title: item.trackName || `Track ${idx + 1}`,
        artist: item.artistName || col.artistName || 'Spotify Artist',
        platform: 'spotify',
        album: col.collectionName || item.collectionName || 'Spotify Album',
        duration: durationSec,
        time: formatDuration(durationSec),
        cover: trackCover,
      };
    });

  const detail = {
    id: `calb_${collectionId}`,
    collectionId,
    title: col.collectionName || 'Album',
    artist: col.artistName || tracks[0]?.artist || 'Spotify Artist',
    cover,
    releaseYear: col.releaseDate ? String(col.releaseDate).slice(0, 4) : '',
    genre: col.primaryGenreName || '',
    trackCount: tracks.length,
    platform: 'spotify',
    tracks,
  };
  dynamicAlbumDetailCache.set(albumId, { data: detail, fetchedAt: now });
  return detail;
}

const REGION_PROFILES = {
  VN: {
    code: 'VN',
    name: 'Việt Nam',
    playlistIds: [
      '37i9dQZEVXbLdGSmz6xilI', // Top 50 - Vietnam
      '37i9dQZF1DX0F4i7Q9pshJ', // Hot Hits Vietnam
      '37i9dQZF1DX4g8Gs5nUhpp', // V-Pop Không Thể Thiếu
      '37i9dQZF1DWVOaOWiVD1Lf', // Thiên Hạ Nghe Gì
      '37i9dQZF1DWYLMi9ZNZUaz', // Hip-hop Việt
      '37i9dQZF1DX4WYpdgoIcn6', // Chill Hits (1 global accent)
    ],
    artists: [
      'Sơn Tùng M-TP',
      'Trúc Nhân',
      'HIEUTHUHAI',
      'Wren Evans',
      'tlinh',
      'Vũ.',
      'SOOBIN',
      'Bích Phương',
      'Đen',
      'GREY D',
      'Hòa Minzy',
      'Quang Hùng MasterD',
      'RPT MCK',
      'Obito',
      'JustaTee',
      'Low G',
    ],
    albumSeedQuery: 'V-Pop Vietnam',
  },
  KR: {
    code: 'KR',
    name: 'South Korea',
    playlistIds: [
      '37i9dQZF1DX9tPFwDMOaN1', // K-Pop ON!
      '37i9dQZF1DX4FcAKI5Nhzq', // K-Pop Rising
      '37i9dQZF1DXe5W6diBL5N4', // All New K-Pop
      '37i9dQZF1DXcBWIGoYBM5M', // Today's Top Hits
    ],
    artists: ['NewJeans', 'aespa', 'IU', 'BTS', 'BLACKPINK', 'G-DRAGON', 'IVE', 'SEVENTEEN'],
    albumSeedQuery: 'K-Pop Korea',
  },
  JP: {
    code: 'JP',
    name: 'Japan',
    playlistIds: [
      '37i9dQZF1DX0P7PzzKwEKl', // Hot Hits Japan
      '37i9dQZF1DX9tPFwDMOaN1', // K-Pop ON!
      '37i9dQZF1DWWQRwui0ExPn', // lofi beats
    ],
    artists: ['YOASOBI', 'Kenshi Yonezu', 'Ado', 'Fujii Kaze', 'Official HIGE DANdism', 'Vaundy'],
    albumSeedQuery: 'J-Pop Japan',
  },
  GLOBAL: {
    code: 'GLOBAL',
    name: 'Global',
    playlistIds: [
      '37i9dQZEVXbMDoHDwVN2tF', // Top 50 - Global
      '37i9dQZF1DXcBWIGoYBM5M', // Today's Top Hits
      '37i9dQZF1DX4WYpdgoIcn6', // Chill Hits
      '37i9dQZF1DX9tPFwDMOaN1', // K-Pop ON!
      '37i9dQZF1DWWQRwui0ExPn', // lofi beats
      '37i9dQZF1DX2WkIBRaChxW', // R&B Right Now
    ],
    artists: ['The Weeknd', 'Billie Eilish', 'Bruno Mars', 'Taylor Swift', 'SZA', 'Ariana Grande'],
    albumSeedQuery: 'Pop Global Hits',
  },
};

let cachedLocalIpRegion = { code: '', fetchedAt: 0 };

async function detectUserRegion(req) {
  const explicit = String(req?.query?.region || '').trim().toUpperCase();
  if (explicit && REGION_PROFILES[explicit]) return explicit;

  const headerCountry = String(
    req?.headers?.['x-vercel-ip-country'] ||
      req?.headers?.['cf-ipcountry'] ||
      req?.headers?.['x-country-code'] ||
      ''
  )
    .trim()
    .toUpperCase();
  if (headerCountry && headerCountry !== 'XX' && headerCountry !== 'T1') {
    return REGION_PROFILES[headerCountry] ? headerCountry : 'GLOBAL';
  }

  // On local Desktop (no Vercel edge header): resolve user's public IP country (cached 6 hours)
  if (!IS_VERCEL) {
    if (cachedLocalIpRegion.code && Date.now() - cachedLocalIpRegion.fetchedAt < 6 * 60 * 60 * 1000) {
      return cachedLocalIpRegion.code;
    }
    try {
      const geoRes = await fetch('https://api.country.is/', {
        signal: AbortSignal.timeout(1800),
      });
      if (geoRes.ok) {
        const geo = await geoRes.json();
        const cc = String(geo?.country || '').trim().toUpperCase();
        if (cc) {
          const mapped = REGION_PROFILES[cc] ? cc : 'GLOBAL';
          cachedLocalIpRegion = { code: mapped, fetchedAt: Date.now() };
          return mapped;
        }
      }
    } catch (_e) {}
  }

  // Fallback to browser Accept-Language header
  const acceptLang = String(req?.headers?.['accept-language'] || '').toLowerCase();
  if (acceptLang.includes('vi')) return 'VN';
  if (acceptLang.includes('ko')) return 'KR';
  if (acceptLang.includes('ja')) return 'JP';
  return 'GLOBAL';
}

async function buildDynamicSpotifyHome(categoryId = 'all', forceRefresh = false, regionCode = 'GLOBAL') {
  const cat = SPOTIFY_CATEGORIES.find((c) => c.id === categoryId) || SPOTIFY_CATEGORIES[0];
  const regionProfile = REGION_PROFILES[regionCode] || REGION_PROFILES.GLOBAL;
  const now = Date.now();
  const hourBucket = Math.floor(now / (1000 * 60 * 60));
  const dayBucket = Math.floor(now / (1000 * 60 * 60 * 24));
  const cacheKey = `${cat.id}_${regionProfile.code}_${hourBucket}`;
  const cached = dynamicHomeCache.get(cacheKey);
  if (!forceRefresh && cached && now - cached.fetchedAt < 1000 * 60 * 20) {
    return cached.data;
  }

  // When on Home ('all'), prioritize the user's detected IP region playlists first!
  const sourcePlaylistPool =
    cat.id === 'all' ? regionProfile.playlistIds : cat.playlistIds;
  const poolLen = Math.max(1, sourcePlaylistPool.length);
  const rotShift =
    cat.id === 'all' && regionProfile.code !== 'GLOBAL'
      ? forceRefresh
        ? Math.floor(Math.random() * Math.min(3, poolLen))
        : 0
      : forceRefresh
        ? Math.floor(Math.random() * poolLen)
        : (dayBucket * 3 + hourBucket) % poolLen;
  const rotatedAll = [
    ...sourcePlaylistPool.slice(rotShift),
    ...sourcePlaylistPool.slice(0, rotShift),
  ];
  const selectedIds = rotatedAll.slice(0, 6);

  const settledPlaylists = await Promise.allSettled(
    selectedIds.map((pid) => fetchSpotifyPlaylistLive(pid, forceRefresh))
  );

  const livePlaylists = settledPlaylists
    .filter((r) => r.status === 'fulfilled' && r.value && r.value.tracks?.length > 0)
    .map((r) => r.value);

  const playlistCards = livePlaylists.map((pl) => ({
    id: `sp_pl_${pl.id}`,
    spotifyPlaylistId: pl.id,
    title: pl.title,
    subtitle: pl.subtitle || 'Spotify',
    cover: pl.cover,
    trackCount: pl.tracks.length,
    platform: 'spotify',
    category: cat.id,
  }));

  // Interleave tracks across the category's live Spotify playlists so Home showcases diverse current hits
  const interleaved = [];
  const seenKeys = new Set();

  // Regional live artist-seed boost: ensures VN / KR / JP users ALWAYS see authentic local hits
  // even when Spotify Embed blocks region-locked editorial playlists from US serverless IPs!
  if ((cat.id === 'all' || cat.id === 'vpop') && regionProfile.code !== 'GLOBAL') {
    const artistPool = cat.id === 'vpop' ? REGION_PROFILES.VN.artists : regionProfile.artists;
    const shift = forceRefresh
      ? Math.floor(Math.random() * artistPool.length)
      : (dayBucket * 2 + hourBucket) % artistPool.length;
    const pickedArtists = [
      ...artistPool.slice(shift),
      ...artistPool.slice(0, shift),
    ].slice(0, 8);
    const regionalSettled = await Promise.allSettled(
      pickedArtists.map((a) => searchSpotifyCatalog(a, 3).catch(() => []))
    );
    const regionalTracks = [];
    for (const r of regionalSettled) {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) {
        for (const tr of r.value.slice(0, 2)) {
          if (!tr) continue;
          const fp = normalizeTrackFingerprint(tr.title, tr.artist);
          if (seenKeys.has(fp.fullKey) || seenKeys.has(tr.id)) continue;
          seenKeys.add(fp.fullKey);
          seenKeys.add(tr.id);
          regionalTracks.push({
            ...tr,
            album: tr.album || `Hot Hits ${regionProfile.name}`,
            category: cat.id,
          });
        }
      }
    }
    interleaved.push(...regionalTracks.slice(0, 16));
  }

  const maxDepth = 15;
  for (let i = 0; i < maxDepth; i++) {
    for (const pl of livePlaylists) {
      const tr = pl.tracks[i];
      if (!tr) continue;
      const fp = normalizeTrackFingerprint(tr.title, tr.artist);
      if (seenKeys.has(fp.fullKey) || seenKeys.has(tr.id)) continue;
      seenKeys.add(fp.fullKey);
      seenKeys.add(tr.id);
      interleaved.push({
        ...tr,
        album: pl.title,
        category: cat.id,
      });
      if (interleaved.length >= 24) break;
    }
    if (interleaved.length >= 24) break;
  }

  // Hydrate authentic 640x640 Spotify single/album covers & discover live Albums in parallel!
  const chartingArtists = [];
  for (const tr of interleaved) {
    const primary = extractPrimaryArtist(tr.artist);
    if (primary && !chartingArtists.includes(primary)) {
      chartingArtists.push(primary);
    }
    if (chartingArtists.length >= 10) break;
  }

  const effectiveAlbumSeed = cat.id === 'all' ? regionProfile.albumSeedQuery : cat.albumSeedQuery;
  const [hydratedSpTracks, albums, dailyNewAlbums, appleCharts, scHomeA, scHomeB, ytHomeA, ytHomeB] = await Promise.all([
    hydrateSpotifyTrackCovers(interleaved, 14),
    discoverSpotifyAlbumsFromArtists(chartingArtists, effectiveAlbumSeed, 8),
    fetchDailyNewSpotifyAlbums(regionProfile.code, forceRefresh).catch(() => []),
    fetchAppleMusicCharts(regionProfile.code).catch(() => ({ songs: [], albums: [] })),
    searchSoundCloud(chartingArtists[0] || 'chill mix', 5).catch(() => []),
    searchSoundCloud(chartingArtists[1] || effectiveAlbumSeed.split(' ')[0] || 'remix', 5).catch(
      () => []
    ),
    searchYouTube(
      `${chartingArtists[0] || cat.albumSeedQuery} Official MV Audio`,
      5
    ).catch(() => []),
    searchYouTube(
      `${chartingArtists[2] || chartingArtists[1] || cat.albumSeedQuery} Official MV`,
      5
    ).catch(() => []),
  ]);
  const scHomeTracks = [...scHomeA, ...scHomeB];
  const ytHomeTracks = [...ytHomeA, ...ytHomeB].filter((t) => (t.duration || 200) <= 540);

  // Weave live Spotify + SoundCloud + YouTube picks side-by-side!
  const mixedHomeTracks = [];
  const usedHomeKeys = new Set();
  const pushUniqueHome = (t) => {
    if (!t || !t.id) return;
    const fp = normalizeTrackFingerprint(t.title, t.artist);
    if (usedHomeKeys.has(t.id) || usedHomeKeys.has(fp.fullKey)) return;
    usedHomeKeys.add(t.id);
    usedHomeKeys.add(fp.fullKey);
    mixedHomeTracks.push(t);
  };

  let spIdx = 0;
  let scIdx = 0;
  let ytIdx = 0;
  while (
    (spIdx < hydratedSpTracks.length || scIdx < scHomeTracks.length || ytIdx < ytHomeTracks.length) &&
    mixedHomeTracks.length < 27
  ) {
    if (spIdx < hydratedSpTracks.length) pushUniqueHome(hydratedSpTracks[spIdx++]);
    if (scIdx < scHomeTracks.length) pushUniqueHome(scHomeTracks[scIdx++]);
    if (ytIdx < ytHomeTracks.length) pushUniqueHome(ytHomeTracks[ytIdx++]);
  }

  const trendingMix = [
    hydratedSpTracks[0],
    scHomeTracks[0] || hydratedSpTracks[1],
    ytHomeTracks[0] || hydratedSpTracks[2],
    hydratedSpTracks[1] || scHomeTracks[1] || ytHomeTracks[1],
  ].filter(Boolean);

  // Build Spotify-style "Your top mixes" (dynamic colored stripe cards that rotate hourly/daily)
  const mixThemes = [
    { key: 'artist', title: chartingArtists[0] ? `${chartingArtists[0]} Mix` : 'Top Artist Mix', accent: '#c84bff', bg: '#7c1fa2' },
    { key: 'chill', title: 'Chill Mix', accent: '#56b4ff', bg: '#1e5f99' },
    { key: 'hiphop', title: 'Hip Hop Mix', accent: '#b9e637', bg: '#658014' },
    { key: 'newwave', title: 'New Wave Mix', accent: '#b8a4ff', bg: '#57439c' },
    { key: 'soul', title: 'Soul Mix', accent: '#2ce6e6', bg: '#0e7878' },
    { key: '2020s', title: '2020s Mix', accent: '#d4b8ff', bg: '#69479c' },
    { key: 'indie', title: 'Indie Mix', accent: '#d8e8a8', bg: '#677836' },
    { key: '2010s', title: '2010s Mix', accent: '#3be8d8', bg: '#167d73' },
  ];

  const topMixes = mixThemes.map((theme, idx) => {
    const startIdx = (idx * 3 + (hourBucket % 5)) % Math.max(1, hydratedSpTracks.length);
    const slice = [];
    for (let k = 0; k < 8 && hydratedSpTracks.length > 0; k++) {
      const item = hydratedSpTracks[(startIdx + k) % hydratedSpTracks.length];
      if (item && !slice.some((s) => s.id === item.id)) slice.push(item);
    }
    const artistNames = [];
    for (const tr of slice) {
      const primary = extractPrimaryArtist(tr.artist);
      if (primary && !artistNames.includes(primary)) artistNames.push(primary);
      if (artistNames.length >= 3) break;
    }
    const leadTrack = slice[0] || mixedHomeTracks[idx % Math.max(1, mixedHomeTracks.length)];
    const fallbackPl = playlistCards[idx % Math.max(1, playlistCards.length)];
    return {
      id: `topmix_${theme.key}_${hourBucket}`,
      title: theme.title,
      accent: theme.accent,
      bg: theme.bg,
      cover: leadTrack?.cover || fallbackPl?.cover || '',
      artistsText:
        artistNames.length > 0
          ? `${artistNames.join(', ')} and more`
          : fallbackPl?.subtitle || 'Spotify Live Mix',
      tracks: slice.length > 0 ? slice : mixedHomeTracks.slice(0, 8),
      playlistId: fallbackPl?.spotifyPlaylistId || '',
    };
  });

  // Build Spotify-style "Recommended for today" (fresh daily albums + charting Spotify singles)
  const dailyShift = (dayBucket + (forceRefresh ? Math.floor(Math.random() * 5) : 0)) % Math.max(1, hydratedSpTracks.length);
  const rotatedSingles = [
    ...hydratedSpTracks.slice(dailyShift),
    ...hydratedSpTracks.slice(0, dailyShift),
  ];
  const recommendedToday = [];
  const seenRec = new Set();
  for (let i = 0; i < Math.max(albums.length, rotatedSingles.length) && recommendedToday.length < 10; i++) {
    if (albums[i] && !seenRec.has(albums[i].id)) {
      seenRec.add(albums[i].id);
      recommendedToday.push({
        id: `rec_alb_${albums[i].id}`,
        type: 'album',
        title: albums[i].title,
        artist: albums[i].artist,
        cover: albums[i].cover,
        album: albums[i],
      });
    }
    if (rotatedSingles[i] && !seenRec.has(rotatedSingles[i].id) && recommendedToday.length < 10) {
      seenRec.add(rotatedSingles[i].id);
      recommendedToday.push({
        id: `rec_trk_${rotatedSingles[i].id}`,
        type: 'track',
        title: rotatedSingles[i].title,
        artist: rotatedSingles[i].artist,
        cover: rotatedSingles[i].cover,
        track: rotatedSingles[i],
      });
    }
  }

  const payload = {
    category: cat.id,
    region: regionProfile.code,
    regionName: regionProfile.name,
    dailyDate: new Date().toISOString().slice(0, 10),
    categories: SPOTIFY_CATEGORIES.map(({ id, label, description }) => ({ id, label, description })),
    playlists: playlistCards,
    albums,
    dailyNewAlbums: dailyNewAlbums || [],
    appleTopSongs: appleCharts?.songs || [],
    appleTopAlbums: appleCharts?.albums || [],
    topMixes,
    recommendedToday,
    syncedAt: now,
    trending: trendingMix.slice(0, 4),
    unifiedTracks: mixedHomeTracks,
    featuredTrack: hydratedSpTracks[0] || mixedHomeTracks[0] || null,
    initialQueue: mixedHomeTracks.slice(1, 10),
  };

  if (mixedHomeTracks.length > 0) {
    dynamicHomeCache.set(cacheKey, { data: payload, fetchedAt: now });
  }
  return payload;
}

// ============================================================================
// 5B. MULTI-SIGNAL RELATED TRACKS & RELATED ARTISTS QUEUE ENGINE
// ============================================================================
async function fetchDeezerArtistSignals(primaryArtist) {
  if (!primaryArtist) return { relatedArtists: [], radioTracks: [] };
  const key = primaryArtist.toLowerCase();
  const now = Date.now();
  const cached = artistGraphCache.get(key);
  if (cached && now - cached.fetchedAt < 1000 * 60 * 30) {
    return cached.data;
  }

  try {
    const searchRes = await fetch(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(primaryArtist)}&limit=6`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (!searchRes.ok) return { relatedArtists: [], radioTracks: [] };
    const searchData = await searchRes.json();
    const normSeed = normalizeMatchText(primaryArtist);
    const candidatesList = searchData.data || [];
    const match =
      candidatesList.find((a) => {
        const nm = normalizeMatchText(a?.name || '');
        return nm === normSeed || (normSeed.length >= 4 && (nm.includes(normSeed) || normSeed.includes(nm)));
      }) || null;
    if (!match?.id) return { relatedArtists: [], radioTracks: [] };

    const [relRes, radioRes] = await Promise.allSettled([
      fetch(`https://api.deezer.com/artist/${match.id}/related?limit=8`, {
        signal: AbortSignal.timeout(3500),
      }),
      fetch(`https://api.deezer.com/artist/${match.id}/radio?limit=18`, {
        signal: AbortSignal.timeout(3500),
      }),
    ]);

    let relatedArtists = [];
    if (relRes.status === 'fulfilled' && relRes.value.ok) {
      const relJson = await relRes.value.json();
      relatedArtists = (relJson.data || []).map((a) => a.name).filter(Boolean);
    }

    let radioTracks = [];
    if (radioRes.status === 'fulfilled' && radioRes.value.ok) {
      const radJson = await radioRes.value.json();
      radioTracks = (radJson.data || [])
        .filter((t) => t && t.title)
        .map((t) => {
          const dur = Number(t.duration) || 210;
          const cover =
            t.album?.cover_xl ||
            t.album?.cover_big ||
            t.album?.cover_medium ||
            '';
          return {
            id: `sp_dz_${t.id}`,
            rawId: String(t.id),
            title: t.title,
            artist: t.artist?.name || primaryArtist,
            platform: 'spotify',
            album: t.album?.title || 'Spotify Radio',
            duration: dur,
            time: formatDuration(dur),
            cover,
          };
        });
    }

    const out = { relatedArtists, radioTracks };
    artistGraphCache.set(key, { data: out, fetchedAt: now });
    return out;
  } catch (_e) {
    return { relatedArtists: [], radioTracks: [] };
  }
}

async function fetchYouTubeAutomixNeighbors(seedTrack, cleanTitle, primaryArtist) {
  try {
    let seedVid = seedTrack.videoId || (seedTrack.platform === 'youtube' ? seedTrack.rawId : null);
    const cacheKey = `${primaryArtist}__${cleanTitle}`.toLowerCase();
    if (!seedVid && spotifyToYtCache.has(cacheKey)) {
      seedVid = spotifyToYtCache.get(cacheKey);
    }
    if (!seedVid) {
      const ytFound = await searchYouTube(`${primaryArtist} - ${cleanTitle} Official Audio`, 2);
      seedVid = ytFound[0]?.videoId || null;
      if (seedVid) spotifyToYtCache.set(cacheKey, seedVid);
    }
    if (!seedVid) return [];

    const res = await fetch('https://www.youtube.com/youtubei/v1/next?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': SPOTIFY_UA,
      },
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: '2.20241120.01.00',
            hl: 'vi',
            gl: 'VN',
          },
        },
        videoId: seedVid,
        playlistId: `RD${seedVid}`,
      }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const contents =
      data?.contents?.twoColumnWatchNextResults?.playlist?.playlist?.contents || [];

    const out = [];
    for (const item of contents.slice(1)) {
      const r = item?.playlistPanelVideoRenderer;
      if (!r || !r.videoId || r.videoId === seedVid) continue;
      const rawTitle =
        r.title?.simpleText || r.title?.runs?.map((x) => x.text).join('') || '';
      const rawByline =
        r.shortBylineText?.runs?.[0]?.text ||
        r.longBylineText?.runs?.[0]?.text ||
        'YouTube Music';
      const timeTxt = r.lengthText?.simpleText || r.lengthText?.runs?.[0]?.text || '03:45';
      const dur = parseDurationText(timeTxt);

      // Skip long 1-hour mixes, karaoke/reaction/vlog/podcast, or unrelated foreign scripts
      if (dur > 540 && (seedTrack.duration || 220) < 480) continue;
      if (
        /\b(karaoke|reaction|teaser|trailer|1\s*hour|full\s*album|podcast|vlog|review|24\/7|beats to relax|study girl)\b/i.test(
          rawTitle
        )
      ) {
        continue;
      }

      const parsed = cleanTrackQuery(rawTitle, rawByline);
      const thumbs = r.thumbnail?.thumbnails || [];
      const cover =
        thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${r.videoId}/hqdefault.jpg`;

      out.push({
        id: `yt_${r.videoId}`,
        rawId: r.videoId,
        videoId: r.videoId,
        title: parsed.cleanTitle || rawTitle,
        artist: parsed.cleanArtist || rawByline,
        platform: 'youtube',
        album: 'Radio liên quan',
        duration: dur,
        time: formatDuration(dur),
        cover,
      });
      if (out.length >= 10) break;
    }
    return out;
  } catch (_e) {
    return [];
  }
}

async function buildRelatedQueueRecommendations({
  seedTrack,
  excludeIds = [],
  excludeKeys = [],
  limit = 12,
}) {
  if (!seedTrack || !seedTrack.title) {
    return { tracks: [], relatedArtists: [] };
  }

  const { cleanTitle, cleanArtist } = cleanTrackQuery(seedTrack.title, seedTrack.artist);
  const primaryArtist = extractPrimaryArtist(cleanArtist || seedTrack.artist);
  const coArtists = cleanSpotifyArtistText(seedTrack.artist)
    .split(/,|&|\bfeat\.?\b|\bft\.?\b/i)
    .map((s) => s.trim())
    .filter((s) => s && s.toLowerCase() !== primaryArtist.toLowerCase());

  const seedFp = normalizeTrackFingerprint(seedTrack.title, seedTrack.artist);
  const blockedIds = new Set([seedTrack.id, ...excludeIds].filter(Boolean));
  const blockedFullKeys = new Set([seedFp.fullKey, ...excludeKeys].filter(Boolean));
  const blockedTitleSameArtist = new Set([seedFp.titleKey].filter(Boolean));

  // Detect Vietnamese / non-Latin script affinity so Vietnamese tracks don't get flooded with unrelated foreign spam
  const hasForeignNonLatin = (txt) =>
    /[\u0400-\u04FF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/.test(
      String(txt || '')
    );
  const seedText = `${seedTrack.title || ''} ${seedTrack.artist || ''} ${seedTrack.album || ''}`;
  const seedIsForeignScript = hasForeignNonLatin(seedText);
  const seedHasVnDiacritics =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
      seedText
    );

  // Detect genre / vibe keywords from title & album
  const combinedMeta = `${seedTrack.title} ${seedTrack.album || ''}`.toLowerCase();
  const vibeMatch = combinedMeta.match(
    /\b(lofi|lo-fi|chill|remix|vinahouse|synthwave|acoustic|piano|indie|rap|hip\s*hop|edm|house|ballad|ost|k-?pop)\b/i
  );
  const vibeKeyword = vibeMatch ? vibeMatch[1] : '';

  // ALWAYS fetch Spotify + SoundCloud + YouTube signals in parallel, keeping artist relevance strict!
  const [dzSignal, sameArtistSp, ytNeighbors, scArtistTracks, scVibeTracks] = await Promise.all([
    fetchDeezerArtistSignals(primaryArtist),
    searchSpotifyCatalog(primaryArtist, 8).catch(() => []),
    fetchYouTubeAutomixNeighbors(seedTrack, cleanTitle || seedTrack.title, primaryArtist),
    searchSoundCloud(`${primaryArtist} ${cleanTitle || ''}`.trim(), 5).catch(() => []),
    vibeKeyword || primaryArtist.length >= 4
      ? searchSoundCloud(`${primaryArtist} ${vibeKeyword || ''}`.trim(), 5).catch(() => [])
      : Promise.resolve([]),
  ]);

  const relatedArtists = [
    ...new Set([...coArtists, ...(dzSignal.relatedArtists || [])].filter(Boolean)),
  ].slice(0, 8);

  // Fetch Spotify + SoundCloud + YouTube tracks for top related artists in parallel!
  let relatedArtistSpTracks = [];
  let relatedArtistScTracks = [];
  let relatedArtistYtTracks = [];
  if (relatedArtists.length > 0) {
    const [relSpSettled, relScSettled, relYtSettled] = await Promise.all([
      Promise.allSettled(relatedArtists.slice(0, 3).map((relArt) => searchSpotifyCatalog(relArt, 4))),
      Promise.allSettled(relatedArtists.slice(0, 2).map((relArt) => searchSoundCloud(relArt, 3))),
      Promise.allSettled(
        relatedArtists
          .slice(0, 2)
          .map((relArt) => searchYouTube(`${relArt} Official MV Audio`, 3))
      ),
    ]);
    for (const r of relSpSettled) {
      if (r.status === 'fulfilled') relatedArtistSpTracks.push(...r.value);
    }
    for (const r of relScSettled) {
      if (r.status === 'fulfilled') relatedArtistScTracks.push(...r.value);
    }
    for (const r of relYtSettled) {
      if (r.status === 'fulfilled') {
        relatedArtistYtTracks.push(...r.value.filter((t) => (t.duration || 200) <= 540));
      }
    }
  }

  const relatedArtistNormSet = new Set(
    relatedArtists.map((a) => normalizeTrackFingerprint('', a).artistKey).filter(Boolean)
  );

  // Pool, deduplicate, and score all candidates (strictly filtering out unrelated foreign spam)
  const candidates = [];
  const pushCandidates = (items, sourceTag, baseBonus = 0) => {
    for (const item of items || []) {
      if (!item || !item.title || !item.cover) continue;
      if (blockedIds.has(item.id)) continue;
      const itemFullTxt = `${item.title} ${item.artist || ''}`;
      if (!seedIsForeignScript && hasForeignNonLatin(itemFullTxt)) continue;

      const fp = normalizeTrackFingerprint(item.title, item.artist);
      if (!fp.titleKey) continue;
      if (blockedFullKeys.has(fp.fullKey)) continue;
      if (fp.artistKey === seedFp.artistKey && blockedTitleSameArtist.has(fp.titleKey)) continue;

      const isSameArtist =
        fp.artistKey &&
        (fp.artistKey === seedFp.artistKey ||
          (seedFp.artistKey.length >= 4 &&
            (fp.artistKey.includes(seedFp.artistKey) || seedFp.artistKey.includes(fp.artistKey))));
      const isRelatedArtist = fp.artistKey && relatedArtistNormSet.has(fp.artistKey);
      const mentionsArtist =
        seedFp.artistKey.length >= 3 &&
        normalizeMatchText(itemFullTxt).includes(seedFp.artistKey);

      // For SoundCloud vibe/artist search, require artist mention or same/related artist to prevent random foreign EDM/spam
      if (sourceTag === 'sc_mix' && !isSameArtist && !isRelatedArtist && !mentionsArtist) {
        continue;
      }
      // If seed is Vietnamese, require yt_radio/dz_radio items without same/related artist to either have Vietnamese diacritics or be from a verified related artist
      if (
        seedHasVnDiacritics &&
        !isSameArtist &&
        !isRelatedArtist &&
        (sourceTag === 'yt_radio' || sourceTag === 'dz_radio')
      ) {
        const itemHasVn =
          /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
            itemFullTxt
          );
        if (!itemHasVn && !mentionsArtist) continue;
      }

      blockedIds.add(item.id);
      blockedFullKeys.add(fp.fullKey);

      let recommendReason = 'Gợi ý tương tự';
      let score = 82 + baseBonus;

      if (isRelatedArtist) {
        recommendReason =
          item.platform === 'soundcloud' ? 'SoundCloud · Nghệ sĩ liên quan' : 'Nghệ sĩ liên quan';
        score = 96 + baseBonus;
      } else if (isSameArtist) {
        recommendReason =
          item.platform === 'soundcloud' ? 'SoundCloud · Cùng nghệ sĩ' : 'Cùng nghệ sĩ';
        score = 91 + baseBonus;
        blockedTitleSameArtist.add(fp.titleKey);
      } else if (sourceTag === 'sc_mix') {
        recommendReason = vibeKeyword ? `SoundCloud · ${vibeKeyword}` : 'SoundCloud mix';
        score = 89 + baseBonus;
      } else if (sourceTag === 'yt_radio' || sourceTag === 'dz_radio') {
        recommendReason = 'Liên quan bài đang nghe';
        score = 87 + baseBonus;
      }

      candidates.push({
        track: {
          ...item,
          autoRecommended: true,
          recommendReason,
          seededFromId: seedTrack.id,
        },
        artistKey: fp.artistKey || item.artist.toLowerCase(),
        isSameArtist,
        score,
      });
    }
  };

  pushCandidates(relatedArtistSpTracks, 'rel_sp', 4);
  pushCandidates(relatedArtistScTracks, 'sc_mix', 4);
  pushCandidates(relatedArtistYtTracks, 'yt_radio', 4);
  pushCandidates(scArtistTracks, 'sc_mix', 3);
  pushCandidates(ytNeighbors, 'yt_radio', 3);
  pushCandidates(dzSignal.radioTracks, 'dz_radio', 3);
  pushCandidates(scVibeTracks, 'sc_mix', 2);
  pushCandidates(sameArtistSp, 'same_sp', 2);

  candidates.sort((a, b) => b.score - a.score);

  // Artist-Diversity + Multi-Platform (Spotify + SoundCloud + YouTube) Interleaver!
  const diversifyPool = (pool, cap) => {
    const out = [];
    const counts = new Map();
    for (const cand of pool) {
      if (out.length >= cap) break;
      const c = counts.get(cand.artistKey) || 0;
      if (c >= 2) continue;
      counts.set(cand.artistKey, c + 1);
      out.push(cand);
    }
    return out;
  };

  const spPool = diversifyPool(
    candidates.filter((c) => c.track.platform === 'spotify'),
    limit
  );
  const scPool = diversifyPool(
    candidates.filter((c) => c.track.platform === 'soundcloud'),
    limit
  );
  const ytPool = diversifyPool(
    candidates.filter((c) => c.track.platform === 'youtube'),
    limit
  );

  // Interleave Spotify + SoundCloud + YouTube so Up Next genuinely blends all sources!
  const woven = [];
  let iSp = 0;
  let iSc = 0;
  let iYt = 0;
  const globalArtistCounts = new Map();

  const tryTake = (cand) => {
    if (!cand || woven.length >= limit) return false;
    const cnt = globalArtistCounts.get(cand.artistKey) || 0;
    if (cnt >= 2) return false;
    const prevKey = woven.length > 0 ? woven[woven.length - 1]._artistKey : null;
    if (prevKey && prevKey === cand.artistKey && spPool.length + scPool.length > 4) return false;
    globalArtistCounts.set(cand.artistKey, cnt + 1);
    woven.push({ ...cand.track, _artistKey: cand.artistKey });
    return true;
  };

  // Strict 1:1:1 round-robin interleaving: Spotify -> SoundCloud -> YouTube!
  let guard = 0;
  while (woven.length < limit && guard < 45) {
    guard++;
    if (iSp < spPool.length) tryTake(spPool[iSp++]);
    if (iSc < scPool.length) tryTake(scPool[iSc++]);
    if (iYt < ytPool.length) tryTake(ytPool[iYt++]);
  }

  // Top up any remaining slots if strict consecutive check skipped items
  if (woven.length < limit) {
    const usedIds = new Set(woven.map((w) => w.id));
    for (const cand of candidates) {
      if (woven.length >= limit) break;
      if (usedIds.has(cand.track.id)) continue;
      const cnt = globalArtistCounts.get(cand.artistKey) || 0;
      if (cnt >= 2) continue;
      globalArtistCounts.set(cand.artistKey, cnt + 1);
      usedIds.add(cand.track.id);
      woven.push({ ...cand.track, _artistKey: cand.artistKey });
    }
  }

  const cleanTracks = woven.map(({ _artistKey, ...rest }) => rest);
  return {
    tracks: cleanTracks,
    relatedArtists,
  };
}

function getDefaultLibrary() {
  return {
    migratedDynamicV2: true,
    likedTrackIds: [],
    likedTracks: [],
    downloads: [],
    playlists: [],
  };
}

function sanitizeLegacyDummyLibrary(lib) {
  if (!lib || typeof lib !== 'object') return getDefaultLibrary();
  if (lib.migratedDynamicV2) return lib;

  const likedTracks = (lib.likedTracks || []).filter((t) => !isLegacyDummyTrack(t));
  const likedTrackIds = likedTracks.map((t) => t.id);
  const downloads = (lib.downloads || []).filter((t) => !isLegacyDummyTrack(t));

  const playlists = (lib.playlists || []).filter((pl) => {
    if (!pl) return false;
    if (LEGACY_DUMMY_PLAYLIST_IDS.has(pl.id)) {
      const nonDummy = (pl.tracks || []).filter((t) => !isLegacyDummyTrack(t));
      return nonDummy.length > 0;
    }
    return true;
  });

  let lastSession = lib.lastSession || null;
  if (lastSession) {
    if (isLegacyDummyTrack(lastSession.currentTrack)) {
      lastSession = {
        ...lastSession,
        currentTrack: null,
        currentTime: 0,
        queue: (lastSession.queue || []).filter((t) => !isLegacyDummyTrack(t)),
      };
    } else if (Array.isArray(lastSession.queue)) {
      lastSession = {
        ...lastSession,
        queue: lastSession.queue.filter((t) => !isLegacyDummyTrack(t)),
      };
    }
  }

  return {
    ...lib,
    migratedDynamicV2: true,
    likedTrackIds,
    likedTracks,
    downloads,
    playlists,
    lastSession,
  };
}

function loadLibrary() {
  const libFile = getLibraryFile();
  try {
    if (fs.existsSync(libFile)) {
      const raw = JSON.parse(fs.readFileSync(libFile, 'utf8'));
      if (!raw.migratedDynamicV2) {
        const cleaned = sanitizeLegacyDummyLibrary(raw);
        fs.writeFileSync(libFile, JSON.stringify(cleaned, null, 2), 'utf8');
        return cleaned;
      }
      return raw;
    }
  } catch (err) {
    console.error('Failed to read library.json:', err.message);
  }
  const def = getDefaultLibrary();
  fs.writeFileSync(libFile, JSON.stringify(def, null, 2), 'utf8');
  return def;
}

function saveLibrary(lib) {
  fs.writeFileSync(getLibraryFile(), JSON.stringify(lib, null, 2), 'utf8');
}

// ============================================================================
// 6. API ROUTES
// ============================================================================

app.get('/api/home', async (req, res) => {
  try {
    const category = String(req.query.category || 'all').toLowerCase();
    const force = req.query.force === '1' || req.query.refresh === '1';
    const region = await detectUserRegion(req);
    const [dynamicFeed, library] = await Promise.all([
      buildDynamicSpotifyHome(category, force, region),
      Promise.resolve(IS_VERCEL ? getDefaultLibrary() : loadLibrary()),
    ]);
    res.json({
      ...dynamicFeed,
      library,
      capabilities: {
        ytDlpAvailable: Boolean(getCliBinaries().ytdlpAvailable),
      },
    });
  } catch (err) {
    console.error('Dynamic /api/home error:', err.message);
    res.status(500).json({
      error: err.message,
      categories: SPOTIFY_CATEGORIES.map(({ id, label, description }) => ({ id, label, description })),
      playlists: [],
      albums: [],
      trending: [],
      unifiedTracks: [],
      featuredTrack: null,
      initialQueue: [],
      library: IS_VERCEL ? getDefaultLibrary() : loadLibrary(),
    });
  }
});

app.get('/api/spotify-playlist/:playlistId', async (req, res) => {
  try {
    const rawId = String(req.params.playlistId || '').replace(/^sp_pl_/, '');
    if (!rawId) return res.status(400).json({ error: 'Missing playlistId' });
    const pl = await fetchSpotifyPlaylistLive(rawId);
    const hydrated = await hydrateSpotifyTrackCovers(pl.tracks, 16);
    res.json({
      id: `sp_pl_${pl.id}`,
      spotifyPlaylistId: pl.id,
      title: pl.title,
      subtitle: pl.subtitle || 'Spotify',
      cover: pl.cover,
      trackCount: hydrated.length,
      platform: 'spotify',
      tracks: hydrated,
    });
  } catch (err) {
    console.error('Spotify playlist detail error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Personalized Music Taste Analysis, Song Recommendations & Auto-Generated User Albums
const personalizedRecCache = new Map();

app.post('/api/recommendations/personalized', createRateLimit(30, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) {
      return res.json({
        ready: false,
        topArtists: [],
        recommendedTracks: [],
        personalizedAlbums: [],
      });
    }
    const b = req.body || {};
    const likedTracks = Array.isArray(b.likedTracks) ? b.likedTracks.slice(0, 80) : [];
    const recentTracks = Array.isArray(b.recentTracks) ? b.recentTracks.slice(0, 60) : [];
    const playlistTracks = Array.isArray(b.playlistTracks) ? b.playlistTracks.slice(0, 80) : [];
    const force = Boolean(b.force);

    if (likedTracks.length + recentTracks.length + playlistTracks.length < 2) {
      return res.json({
        ready: false,
        topArtists: [],
        recommendedTracks: [],
        personalizedAlbums: [],
      });
    }

    // 1. Score user's artist affinity from real listening behavior
    //    Liked (+5), Recently Played (+3 with recency bonus), Playlist/Downloads (+2)
    const artistScores = new Map();
    const artistCovers = new Map();
    const knownTrackIds = new Set();
    const knownFingerprints = new Set();

    const addSignal = (track, weight) => {
      if (!track || !track.title) return;
      if (track.id) knownTrackIds.add(track.id);
      const fp = normalizeTrackFingerprint(track.title, track.artist || '');
      if (fp.fullKey) knownFingerprints.add(fp.fullKey);
      const primary = extractPrimaryArtist(track.artist || '');
      if (!primary || primary.length < 2) return;
      const key = normalizeMatchText(primary);
      if (!key) return;
      const prev = artistScores.get(key) || { name: primary, score: 0, count: 0 };
      prev.score += weight;
      prev.count += 1;
      artistScores.set(key, prev);
      if (track.cover && !artistCovers.has(key)) {
        artistCovers.set(key, track.cover);
      }
    };

    likedTracks.forEach((tr) => addSignal(tr, 5));
    recentTracks.forEach((tr, idx) => addSignal(tr, idx < 8 ? 4 : 2.5));
    playlistTracks.forEach((tr) => addSignal(tr, 2));

    const rankedArtists = Array.from(artistScores.entries())
      .map(([key, info]) => ({ key, name: info.name, score: info.score, count: info.count, cover: artistCovers.get(key) || '' }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    if (rankedArtists.length === 0) {
      return res.json({
        ready: false,
        topArtists: [],
        recommendedTracks: [],
        personalizedAlbums: [],
      });
    }

    const sigKey = `${user.sub}__${rankedArtists.slice(0, 4).map((a) => a.key).join('|')}`;
    const cached = personalizedRecCache.get(sigKey);
    if (!force && cached && Date.now() - cached.at < 1000 * 60 * 15) {
      return res.json(cached.payload);
    }

    // 2. Fetch related artist graphs & fresh Spotify catalog tracks for top 4 favorite artists
    const seedArtists = rankedArtists.slice(0, 4);
    const [signalResults, catalogResults] = await Promise.all([
      Promise.allSettled(seedArtists.map((a) => fetchDeezerArtistSignals(a.name).catch(() => ({ relatedArtists: [], radioTracks: [] })))),
      Promise.allSettled(seedArtists.map((a) => searchSpotifyCatalog(a.name, 8).catch(() => []))),
    ]);

    const relatedArtistNames = [];
    const seenRel = new Set(rankedArtists.map((a) => a.key));
    const perArtistPools = seedArtists.map(() => []);
    const discoveryPool = [];
    const seenDiscovery = new Set();

    signalResults.forEach((r, idx) => {
      if (r.status !== 'fulfilled' || !r.value) return;
      for (const relName of r.value.relatedArtists || []) {
        const k = normalizeMatchText(relName);
        if (k && !seenRel.has(k)) {
          seenRel.add(k);
          relatedArtistNames.push(relName);
        }
      }
      for (const tr of r.value.radioTracks || []) {
        if (!tr?.id) continue;
        perArtistPools[idx].push(tr);
        const fp = normalizeTrackFingerprint(tr.title, tr.artist || '');
        if (!knownTrackIds.has(tr.id) && !knownFingerprints.has(fp.fullKey) && !seenDiscovery.has(tr.id)) {
          seenDiscovery.add(tr.id);
          discoveryPool.push(tr);
        }
      }
    });

    catalogResults.forEach((r, idx) => {
      if (r.status !== 'fulfilled' || !Array.isArray(r.value)) return;
      for (const tr of r.value) {
        if (!tr?.id) continue;
        if (!perArtistPools[idx].some((x) => x.id === tr.id)) {
          perArtistPools[idx].push(tr);
        }
        const fp = normalizeTrackFingerprint(tr.title, tr.artist || '');
        if (!knownTrackIds.has(tr.id) && !knownFingerprints.has(fp.fullKey) && !seenDiscovery.has(tr.id)) {
          seenDiscovery.add(tr.id);
          discoveryPool.push(tr);
        }
      }
    });

    // Pull fresh tracks from top 2 related artists the user hasn't explored yet
    if (relatedArtistNames.length > 0 && discoveryPool.length < 14) {
      const relCatalog = await Promise.allSettled(
        relatedArtistNames.slice(0, 3).map((name) => searchSpotifyCatalog(name, 5).catch(() => []))
      );
      for (const r of relCatalog) {
        if (r.status === 'fulfilled' && Array.isArray(r.value)) {
          for (const tr of r.value) {
            if (!tr?.id) continue;
            const fp = normalizeTrackFingerprint(tr.title, tr.artist || '');
            if (!knownTrackIds.has(tr.id) && !knownFingerprints.has(fp.fullKey) && !seenDiscovery.has(tr.id)) {
              seenDiscovery.add(tr.id);
              discoveryPool.push(tr);
            }
          }
        }
      }
    }

    const recommendedTracks = discoveryPool.slice(0, 12);

    // 3. Auto-generate 4 Personalized Albums / Mixes tailored specifically to this user
    const personalizedAlbums = [];
    const mixAccents = ['#e5884b', '#4cc38a', '#9b87f5', '#f5b951'];

    if (seedArtists[0] && perArtistPools[0].length >= 3) {
      const mix1Tracks = perArtistPools[0].slice(0, 14);
      personalizedAlbums.push({
        id: `auto_mix_1_${seedArtists[0].key}`,
        badge: 'Daily Mix 01',
        title: `${seedArtists[0].name} & Friends`,
        subtitle: `Tạo riêng từ gu nghe ${seedArtists[0].name}${relatedArtistNames[0] ? `, ${relatedArtistNames[0]}` : ''}`,
        cover: seedArtists[0].cover || mix1Tracks[0]?.cover || '',
        accent: mixAccents[0],
        tracks: mix1Tracks,
      });
    }

    if (seedArtists[1] && perArtistPools[1].length >= 3) {
      const mix2Tracks = perArtistPools[1].slice(0, 14);
      personalizedAlbums.push({
        id: `auto_mix_2_${seedArtists[1].key}`,
        badge: 'Daily Mix 02',
        title: `${seedArtists[1].name} Vibes`,
        subtitle: `Tuyển chọn riêng quanh ${seedArtists[1].name}${seedArtists[2] ? ` & ${seedArtists[2].name}` : ''}`,
        cover: seedArtists[1].cover || mix2Tracks[0]?.cover || '',
        accent: mixAccents[1],
        tracks: mix2Tracks,
      });
    }

    if (recommendedTracks.length >= 4) {
      personalizedAlbums.push({
        id: 'auto_discover_weekly',
        badge: 'Discover Weekly',
        title: 'Khám phá chuẩn gu',
        subtitle: relatedArtistNames.length
          ? `Nghệ sĩ mới hợp gu: ${relatedArtistNames.slice(0, 3).join(', ')}`
          : `Nhạc mới tuyển chọn theo gu của bạn`,
        cover: recommendedTracks[0]?.cover || seedArtists[0]?.cover || '',
        accent: mixAccents[2],
        tracks: recommendedTracks,
      });
    }

    const onRepeatTracks = mergeLibraryItemsById(likedTracks, recentTracks).slice(0, 16);
    if (onRepeatTracks.length >= 3) {
      personalizedAlbums.push({
        id: 'auto_on_repeat',
        badge: 'On Repeat',
        title: 'Nghe nhiều nhất',
        subtitle: 'Album tổng hợp những bài bạn nghe & thả tim nhiều nhất',
        cover: onRepeatTracks[0]?.cover || '',
        accent: mixAccents[3],
        tracks: onRepeatTracks,
      });
    }

    // 4. Full-Home Dynamic Personalization: build user-specific Top Mixes, Studio Albums, Recommended Today, Radio & Tracks!
    const allTasteArtists = [
      ...rankedArtists.slice(0, 5).map((a) => a.name),
      ...relatedArtistNames.slice(0, 4),
    ].filter(Boolean);

    const [userTailoredAlbums, dailyNewReleases, appleTasteTracks] = await Promise.all([
      discoverSpotifyAlbumsFromArtists(allTasteArtists, rankedArtists[0]?.name || 'V-Pop', 10).catch(() => []),
      fetchDailyNewSpotifyAlbums('VN', false).catch(() => []),
      rankedArtists[0]?.name
        ? searchAppleMusic(rankedArtists[0].name, 6, 'VN').catch(() => [])
        : Promise.resolve([]),
    ]);

    const mixPalettes = [
      { accent: '#c84bff', bg: '#7c1fa2' },
      { accent: '#56b4ff', bg: '#1e5f99' },
      { accent: '#b9e637', bg: '#658014' },
      { accent: '#b8a4ff', bg: '#57439c' },
      { accent: '#2ce6e6', bg: '#0e7878' },
      { accent: '#ff7a90', bg: '#8a2338' },
      { accent: '#f5b951', bg: '#8a5e14' },
      { accent: '#4cc38a', bg: '#166534' },
    ];

    const personalizedTopMixes = [];
    seedArtists.forEach((sa, idx) => {
      const pool = perArtistPools[idx] || [];
      if (pool.length >= 2) {
        const pal = mixPalettes[personalizedTopMixes.length % mixPalettes.length];
        const names = [sa.name, ...relatedArtistNames.slice(idx, idx + 2)].filter(Boolean);
        personalizedTopMixes.push({
          id: `user_mix_art_${sa.key}`,
          title: `${sa.name} Mix`,
          accent: pal.accent,
          bg: pal.bg,
          cover: sa.cover || pool[0]?.cover || '',
          artistsText: `${names.slice(0, 3).join(', ')} và nhiều nghệ sĩ tương tự`,
          tracks: pool.slice(0, 12),
        });
      }
    });
    if (recommendedTracks.length >= 3) {
      const pal = mixPalettes[personalizedTopMixes.length % mixPalettes.length];
      personalizedTopMixes.push({
        id: 'user_mix_discovery',
        title: 'Khám phá hợp gu',
        accent: pal.accent,
        bg: pal.bg,
        cover: recommendedTracks[0]?.cover || '',
        artistsText: relatedArtistNames.slice(0, 3).join(', ') || 'Tuyển chọn riêng cho bạn',
        tracks: recommendedTracks.slice(0, 12),
      });
    }
    if (appleTasteTracks.length >= 3) {
      const pal = mixPalettes[personalizedTopMixes.length % mixPalettes.length];
      personalizedTopMixes.push({
        id: 'user_mix_apple_hires',
        title: 'Apple Hi-Res Mix',
        accent: '#fa243c',
        bg: '#7f1d1d',
        cover: appleTasteTracks[0]?.cover || '',
        artistsText: `${rankedArtists[0]?.name || 'Hi-Res'} · Apple Music Chất lượng cao`,
        tracks: [...appleTasteTracks, ...recommendedTracks.slice(0, 6)],
      });
    }
    if (onRepeatTracks.length >= 3) {
      const pal = mixPalettes[personalizedTopMixes.length % mixPalettes.length];
      personalizedTopMixes.push({
        id: 'user_mix_repeat',
        title: 'Nghe lại cực cuốn',
        accent: pal.accent,
        bg: pal.bg,
        cover: onRepeatTracks[0]?.cover || '',
        artistsText: rankedArtists.slice(0, 3).map((a) => a.name).join(', '),
        tracks: onRepeatTracks.slice(0, 12),
      });
    }

    // Dynamic "Recommended Today" tailored to this user (User's artists' albums + fresh discovery tracks + today's new releases)
    const personalizedRecommendedToday = [];
    const seenRecUser = new Set();
    const recAlbumPool = [...userTailoredAlbums.slice(0, 5), ...dailyNewReleases.slice(0, 3)];
    for (let i = 0; i < Math.max(recAlbumPool.length, recommendedTracks.length) && personalizedRecommendedToday.length < 10; i++) {
      if (recAlbumPool[i] && !seenRecUser.has(recAlbumPool[i].id)) {
        seenRecUser.add(recAlbumPool[i].id);
        personalizedRecommendedToday.push({
          id: `u_rec_alb_${recAlbumPool[i].id}`,
          type: 'album',
          title: recAlbumPool[i].title,
          artist: recAlbumPool[i].artist,
          cover: recAlbumPool[i].cover,
          album: recAlbumPool[i],
        });
      }
      if (recommendedTracks[i] && !seenRecUser.has(recommendedTracks[i].id) && personalizedRecommendedToday.length < 10) {
        seenRecUser.add(recommendedTracks[i].id);
        personalizedRecommendedToday.push({
          id: `u_rec_trk_${recommendedTracks[i].id}`,
          type: 'track',
          title: recommendedTracks[i].title,
          artist: recommendedTracks[i].artist,
          cover: recommendedTracks[i].cover,
          track: recommendedTracks[i],
        });
      }
    }

    // Dynamic Artist Radio stations strictly built from this user's taste graph
    const personalizedRadio = allTasteArtists.slice(0, 8).map((artistName, idx) => {
      const matchArt = rankedArtists.find((a) => a.name === artistName);
      const matchingTrack =
        perArtistPools.flat().find((tr) => normalizeMatchText(tr.artist).includes(normalizeMatchText(artistName))) ||
        discoveryPool.find((tr) => normalizeMatchText(tr.artist).includes(normalizeMatchText(artistName)));
      const pal = mixPalettes[idx % mixPalettes.length];
      return {
        id: `user_radio_${normalizeMatchText(artistName).replace(/\s+/g, '_')}`,
        artist: artistName,
        title: `${artistName} Radio`,
        subtitle: `Với ${allTasteArtists.filter((x) => x !== artistName).slice(0, 3).join(', ')}`,
        cover: matchArt?.cover || matchingTrack?.cover || userTailoredAlbums[idx % Math.max(1, userTailoredAlbums.length)]?.cover || '',
        accent: pal.accent,
        bg: pal.bg,
      };
    });

    // Dynamic Home tracklist tailored specifically to this user
    const personalizedUnifiedTracks = [];
    const seenUni = new Set();
    const pushUni = (tr) => {
      if (!tr?.id || seenUni.has(tr.id)) return;
      seenUni.add(tr.id);
      personalizedUnifiedTracks.push(tr);
    };
    for (let i = 0; i < 16; i++) {
      if (recommendedTracks[i]) pushUni(recommendedTracks[i]);
      if (appleTasteTracks[i]) pushUni(appleTasteTracks[i]);
      if (perArtistPools[0]?.[i]) pushUni(perArtistPools[0][i]);
      if (perArtistPools[1]?.[i]) pushUni(perArtistPools[1][i]);
      if (personalizedUnifiedTracks.length >= 24) break;
    }

    // Persist compact taste profile to Upstash if signed in
    if (user?.sub) {
      const cfg = loadCloudConfig();
      if (cfg.upstashUrl && cfg.upstashToken) {
        upstashSetJson(`crosstune:user:${user.sub}:taste`, {
          topArtists: rankedArtists.slice(0, 6).map((a) => ({ name: a.name, score: a.score })),
          relatedArtists: relatedArtistNames.slice(0, 6),
          updatedAt: Date.now(),
        }).catch(() => {});
      }
    }

    const payload = {
      ready: true,
      hasTaste: true,
      topArtists: rankedArtists.slice(0, 6),
      relatedArtists: relatedArtistNames.slice(0, 5),
      recommendedTracks,
      personalizedAlbums,
      personalizedTopMixes,
      userTailoredAlbums,
      dailyNewReleases,
      personalizedRecommendedToday,
      personalizedRadio,
      personalizedUnifiedTracks,
      generatedAt: Date.now(),
    };
    personalizedRecCache.set(sigKey, { payload, at: Date.now() });
    res.json(payload);
  } catch (err) {
    console.error('Personalized recommendation error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/album/:albumId', async (req, res) => {
  try {
    const albumId = String(req.params.albumId || '').trim();
    if (!albumId) return res.status(400).json({ error: 'Missing albumId' });
    const detail = await fetchAlbumDetailById(albumId);
    res.json(detail);
  } catch (err) {
    console.error('Album detail error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/youtube-playlist/:playlistId', async (req, res) => {
  try {
    const playlistId = String(req.params.playlistId || '').trim();
    if (!playlistId) return res.status(400).json({ error: 'Missing playlistId' });
    const detail = await fetchYouTubePlaylistById(playlistId);
    res.json(detail);
  } catch (err) {
    console.error('YouTube playlist detail error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/recommendations', async (req, res) => {
  try {
    const { seedTrack, excludeIds = [], excludeKeys = [], limit = 12 } = req.body || {};
    const result = await buildRelatedQueueRecommendations({
      seedTrack,
      excludeIds,
      excludeKeys,
      limit: Math.max(4, Math.min(20, Number(limit) || 12)),
    });
    res.json(result);
  } catch (err) {
    console.error('Recommendations error:', err.message);
    res.status(500).json({ error: err.message, tracks: [], relatedArtists: [] });
  }
});

app.get('/api/library', async (req, res) => {
  const local = IS_VERCEL ? getDefaultLibrary() : loadLibrary();
  const user = getAuthenticatedUser(req);
  if (user?.sub) {
    try {
      const cfg = loadCloudConfig();
      let cloudLib = null;
      let cloudSession = null;

      if (cfg.upstashUrl && cfg.upstashToken) {
        cloudLib = await upstashGetJson(`crosstune:user:${user.sub}:library`);
        cloudSession = await upstashGetJson(`crosstune:user:${user.sub}:session`);
      } else if (!IS_VERCEL && user.cloudToken) {
        // Desktop App: pull latest cloud library from Vercel Upstash and merge with local!
        const proxied = await fetchDesktopCloudProxy(user, '/api/library');
        if (proxied.ok && proxied.data) {
          cloudLib = proxied.data;
          cloudSession = proxied.data.lastSession || null;
        }
      }

      if (IS_VERCEL) {
        // On Web/Mobile Vercel: strictly return THIS signed-in user's cloud library (zero cross-user leakage!)
        const likedTracks = Array.isArray(cloudLib?.likedTracks) ? cloudLib.likedTracks : [];
        const likedTrackIds = Array.from(
          new Set([
            ...(Array.isArray(cloudLib?.likedTrackIds) ? cloudLib.likedTrackIds : []),
            ...likedTracks.map((t) => t.id),
          ])
        );
        return res.json({
          likedTrackIds,
          likedTracks,
          playlists: Array.isArray(cloudLib?.playlists) ? cloudLib.playlists : [],
          downloads: Array.isArray(cloudLib?.downloads) ? cloudLib.downloads : [],
          savedAlbums: Array.isArray(cloudLib?.savedAlbums) ? cloudLib.savedAlbums : [],
          lastSession: cloudSession || null,
          updatedAt: cloudLib?.updatedAt || 0,
        });
      }

      // On Desktop: smart union-merge local + cloud so nothing is ever lost, respecting explicit playlist deletions!
      const deletedPlIds = Array.from(
        new Set([
          ...(Array.isArray(cloudLib?.deletedPlaylistIds) ? cloudLib.deletedPlaylistIds : []),
          ...(Array.isArray(local.deletedPlaylistIds) ? local.deletedPlaylistIds : []),
        ])
      ).slice(-100);
      const deletedPlSet = new Set(deletedPlIds);
      const mergedLiked = mergeLibraryItemsById(cloudLib?.likedTracks, local.likedTracks);
      const mergedLikedIds = Array.from(new Set(mergedLiked.map((t) => t.id)));
      const mergedPlaylists = mergeLibraryItemsById(cloudLib?.playlists, local.playlists).filter(
        (p) => p?.id && !deletedPlSet.has(p.id)
      );
      const mergedDownloads = mergeLibraryItemsById(local.downloads, cloudLib?.downloads);
      const mergedAlbums = mergeLibraryItemsById(cloudLib?.savedAlbums, local.savedAlbums);

      const merged = {
        ...local,
        likedTrackIds: mergedLikedIds,
        likedTracks: mergedLiked,
        playlists: mergedPlaylists,
        deletedPlaylistIds: deletedPlIds,
        downloads: mergedDownloads,
        savedAlbums: mergedAlbums,
        lastSession: cloudSession || local.lastSession,
      };
      saveLibrary(merged);

      // If Desktop had local liked/playlists/downloads not yet in Cloud, push union to Cloud immediately!
      const cloudLikedCount = Array.isArray(cloudLib?.likedTracks) ? cloudLib.likedTracks.length : 0;
      const cloudPlCount = Array.isArray(cloudLib?.playlists) ? cloudLib.playlists.length : 0;
      const cloudDlCount = Array.isArray(cloudLib?.downloads) ? cloudLib.downloads.length : 0;
      if (
        mergedLiked.length > cloudLikedCount ||
        mergedPlaylists.length > cloudPlCount ||
        mergedDownloads.length > cloudDlCount
      ) {
        syncUserToUpstash(user, { library: merged }).catch(() => {});
      }

      return res.json(merged);
    } catch (_e) {}
  }
  res.json(local);
});

app.post('/api/library', async (req, res) => {
  const updated = req.body;
  if (!updated || typeof updated !== 'object') {
    return res.status(400).json({ error: 'Invalid library payload' });
  }
  const current = IS_VERCEL ? getDefaultLibrary() : loadLibrary();
  const merged = { ...current, ...updated };
  if (Array.isArray(merged.likedTracks)) {
    merged.likedTrackIds = Array.from(new Set(merged.likedTracks.map((t) => t.id)));
  }
  if (!IS_VERCEL) {
    saveLibrary(merged);
  }
  const user = getAuthenticatedUser(req);
  if (user?.sub) {
    await syncUserToUpstash(user, { library: merged }).catch(() => {});
  }
  res.json({ ok: true, library: merged });
});

// Fast session state persistence (active track, timestamp, queue, settings)
app.post('/api/session', express.text({ type: '*/*', limit: '2mb' }), (req, res) => {
  try {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (payload && typeof payload === 'object') {
      if (!IS_VERCEL) {
        const current = loadLibrary();
        current.lastSession = payload;
        saveLibrary(current);
      }
      const user = getAuthenticatedUser(req);
      if (user?.sub) {
        syncUserToUpstash(user, { session: payload }).catch(() => {});
      }
    }
    res.json({ ok: true });
  } catch (_err) {
    res.status(400).json({ ok: false });
  }
});

// Helper: cap any single search provider so /api/search NEVER hangs forever
function withSearchTimeout(promise, ms = 5500, fallback = []) {
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

const searchApiCache = new Map();

// Search across all 3 platforms (or paste a URL directly into Search!)
app.get('/api/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const platform = String(req.query.platform || 'all').toLowerCase();
    if (!q) return res.json({ tracks: [] });

    // Direct URL detection
    if (/^https?:\/\//i.test(q)) {
      const imported = await resolveAnyMediaUrl(q);
      return res.json({
        isImportedUrl: true,
        importedType: imported.type,
        importedTitle: imported.title,
        importedCover: imported.cover,
        tracks: imported.tracks || [],
      });
    }

    const cacheKey = `${platform}|${q.toLowerCase()}`;
    const cached = searchApiCache.get(cacheKey);
    if (cached && cached.exp > Date.now()) {
      return res.json({ tracks: cached.tracks, collections: cached.collections || [] });
    }

    if (platform === 'spotify') {
      const [tracks, collections] = await Promise.all([
        withSearchTimeout(searchSpotifyCatalog(q, 16), 6000, []),
        withSearchTimeout(searchAlbumsCatalog(q, 'spotify', 20), 5500, []),
      ]);
      if (tracks.length > 0 || collections.length > 0) {
        searchApiCache.set(cacheKey, { tracks, collections, exp: Date.now() + 180_000 });
      }
      return res.json({ tracks, collections });
    }
    if (platform === 'apple') {
      const [tracks, collections] = await Promise.all([
        withSearchTimeout(searchAppleMusic(q, 18, 'VN'), 6000, []),
        withSearchTimeout(searchAlbumsCatalog(q, 'apple', 20), 5500, []),
      ]);
      if (tracks.length > 0 || collections.length > 0) {
        searchApiCache.set(cacheKey, { tracks, collections, exp: Date.now() + 180_000 });
      }
      return res.json({ tracks, collections });
    }
    if (platform === 'youtube') {
      const [tracks, collections] = await Promise.all([
        withSearchTimeout(searchYouTube(q, 16), 6000, []),
        withSearchTimeout(searchYouTubePlaylists(q, 12), 5500, []),
      ]);
      if (tracks.length > 0 || collections.length > 0) {
        searchApiCache.set(cacheKey, { tracks, collections, exp: Date.now() + 180_000 });
      }
      return res.json({ tracks, collections });
    }
    if (platform === 'soundcloud') {
      const tracks = await withSearchTimeout(searchSoundCloud(q, 16), 6000, []);
      if (tracks.length > 0) searchApiCache.set(cacheKey, { tracks, collections: [], exp: Date.now() + 180_000 });
      return res.json({ tracks, collections: [] });
    }

    // Parallel search across all 4 platforms (Songs + up to 20 Albums/Playlists prioritizing Spotify & Apple Music)
    const [sp, am, yt, sc, albums, ytPls] = await Promise.all([
      withSearchTimeout(searchSpotifyCatalog(q, 7), 5000, []),
      withSearchTimeout(searchAppleMusic(q, 7, 'VN'), 5000, []),
      withSearchTimeout(searchYouTube(q, 7), 5000, []),
      withSearchTimeout(searchSoundCloud(q, 7), 5000, []),
      withSearchTimeout(searchAlbumsCatalog(q, 'all', 17), 5500, []),
      withSearchTimeout(searchYouTubePlaylists(q, 3), 4500, []),
    ]);

    // Interleave results so Spotify, Apple Music, YouTube, and SoundCloud all shine side-by-side
    const mixed = [];
    const maxLen = Math.max(sp.length, am.length, yt.length, sc.length);
    for (let i = 0; i < maxLen; i++) {
      if (sp[i]) mixed.push(sp[i]);
      if (am[i]) mixed.push(am[i]);
      if (yt[i]) mixed.push(yt[i]);
      if (sc[i]) mixed.push(sc[i]);
    }
    // Prioritize Spotify & Apple Music albums first, then append YouTube playlists up to max 20 items
    const collections = [...albums, ...ytPls].slice(0, 20);
    if (mixed.length > 0 || collections.length > 0) {
      if (searchApiCache.size > 150) searchApiCache.clear();
      searchApiCache.set(cacheKey, { tracks: mixed, collections, exp: Date.now() + 180_000 });
    }
    res.json({ tracks: mixed, collections });
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ error: err.message, tracks: [] });
  }
});

// Import any Spotify / YouTube / SoundCloud URL (Track or Playlist)
app.post('/api/import-url', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'Missing URL' });
    const result = await resolveAnyMediaUrl(url);
    res.json(result);
  } catch (err) {
    console.error('Import URL error:', err);
    res.status(400).json({ error: err.message });
  }
});

// Shared SoundCloud direct upstream URL resolver (used by both live player & MP3 offline downloader)
async function resolveSoundCloudUpstreamUrl({
  rawId,
  artist = '',
  title = '',
  scQuery = '',
  preferMp3 = false,
  forMobile = false,
  bypassCache = false,
}) {
  const cleanRawId = rawId && !String(rawId).startsWith('sc_query_') ? String(rawId) : '';
  const urlCacheKey = cleanRawId ? `${cleanRawId}|${preferMp3 || forMobile ? 'mob' : 'desk'}` : '';
  if (!bypassCache && urlCacheKey && scResolvedUrlCache.has(urlCacheKey)) {
    const hit = scResolvedUrlCache.get(urlCacheKey);
    if (hit && hit.exp > Date.now()) return hit.val;
  }

  let clientId = await getSoundCloudClientId(false);
  let resolvedRawId = cleanRawId;
  let cachedEntry = resolvedRawId ? scTranscodingCache.get(resolvedRawId) : null;

  if (!cachedEntry && (scQuery || String(rawId || '').startsWith('sc_query_'))) {
    const found = await searchSoundCloud(scQuery || `${artist} ${title}`, 4);
    if (found.length > 0) {
      resolvedRawId = String(found[0].rawId);
      cachedEntry = scTranscodingCache.get(resolvedRawId);
    }
  }

  if (!cachedEntry && resolvedRawId) {
    let trackRes = await fetch(
      `https://api-v2.soundcloud.com/tracks/${resolvedRawId}?client_id=${clientId}`,
      { signal: AbortSignal.timeout(3000) }
    );
    if (trackRes.status === 401 || trackRes.status === 403) {
      clientId = await getSoundCloudClientId(true);
      trackRes = await fetch(
        `https://api-v2.soundcloud.com/tracks/${resolvedRawId}?client_id=${clientId}`,
        { signal: AbortSignal.timeout(3000) }
      );
    }
    if (trackRes.ok) {
      const trackData = await trackRes.json();
      cachedEntry = {
        transcodings: trackData?.media?.transcodings || [],
        trackAuth: trackData?.track_authorization || '',
      };
      scTranscodingCache.set(resolvedRawId, cachedEntry);
    }
  }

  if (!cachedEntry || !cachedEntry.transcodings?.length) {
    const found = await searchSoundCloud(`${artist} ${title}`, 3);
    if (found.length > 0) {
      resolvedRawId = String(found[0].rawId);
      cachedEntry = scTranscodingCache.get(resolvedRawId);
    }
  }

  const transcodings = cachedEntry?.transcodings || [];
  const trackAuth = cachedEntry?.trackAuth || '';

  if (transcodings.length > 0) {
    const wantMobileCompat = Boolean(preferMp3 || forMobile);
    const filtered = transcodings.filter((t) => {
      const proto = String(t.format?.protocol || '');
      const mime = String(t.format?.mime_type || '').toLowerCase();
      if (proto.includes('encrypted')) return false;
      // iOS Safari native <audio> CANNOT decode ogg/opus HLS streams -> skip them on Mobile!
      if (wantMobileCompat && (mime.includes('ogg') || mime.includes('opus'))) return false;
      return true;
    });
    const pool = filtered.length > 0 ? filtered : transcodings.filter((t) => !String(t.format?.protocol || '').includes('encrypted'));

    const candidates = pool.sort((a, b) => {
      const rank = (tr) => {
        const proto = tr.format?.protocol || '';
        const mime = String(tr.format?.mime_type || '').toLowerCase();
        if (wantMobileCompat) {
          if (proto === 'progressive' && mime.includes('mpeg')) return 0;
          if (proto === 'progressive') return 1;
          if (proto === 'hls' && (mime.includes('mp4') || mime.includes('aac'))) return 2;
          if (proto === 'hls' && mime.includes('mpeg')) return 3;
          return 4;
        }
        if (proto === 'progressive') return 0;
        if (proto === 'hls' && mime.includes('mp4')) return 1;
        if (proto === 'hls' && mime.includes('mpeg')) return 2;
        return 3;
      };
      return rank(a) - rank(b);
    });

    for (const candidate of candidates) {
      const sep = candidate.url.includes('?') ? '&' : '?';
      const authParam = trackAuth ? `&track_authorization=${encodeURIComponent(trackAuth)}` : '';
      let infoRes = await fetch(`${candidate.url}${sep}client_id=${clientId}${authParam}`, {
        signal: AbortSignal.timeout(2600),
      });
      if (infoRes.status === 401 || infoRes.status === 403) {
        clientId = await getSoundCloudClientId(true);
        infoRes = await fetch(`${candidate.url}${sep}client_id=${clientId}${authParam}`, {
          signal: AbortSignal.timeout(2600),
        });
      }
      if (!infoRes.ok) continue;
      const info = await infoRes.json();
      if (info?.url) {
        const isHls =
          candidate.format?.protocol === 'hls' ||
          info.url.includes('.m3u8') ||
          info.url.includes('/playlist');
        const mime = String(candidate.format?.mime_type || '').toLowerCase();
        const isHq = String(candidate.quality || '').toLowerCase() === 'hq';
        let qualityLabel = 'MP3 128k';
        if (mime.includes('mp4') || mime.includes('aac')) {
          qualityLabel = isHq ? 'AAC 256k' : 'AAC 160k';
        } else if (mime.includes('opus') || mime.includes('ogg')) {
          qualityLabel = isHq ? 'OPUS 256k' : 'OPUS 160k';
        } else if (mime.includes('mpeg')) {
          qualityLabel = isHq ? 'MP3 320k' : 'MP3 128k';
        }
        const out = { directUrl: info.url, isHls, qualityLabel };
        const finalCacheKey = resolvedRawId
          ? `${resolvedRawId}|${wantMobileCompat ? 'mob' : 'desk'}`
          : urlCacheKey;
        if (finalCacheKey) {
          if (scResolvedUrlCache.size > 300) scResolvedUrlCache.clear();
          scResolvedUrlCache.set(finalCacheKey, { val: out, exp: Date.now() + 8 * 60 * 1000 });
        }
        return out;
      }
    }
  }
  throw new Error('Could not resolve SoundCloud audio stream');
}

// Shared duration-matched Spotify -> YouTube full-length audio resolver
function normalizeMatchText(str = '') {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeMatchWords(str = '') {
  return normalizeMatchText(str)
    .split(' ')
    .filter((w) => w.length >= 2 && !['ft', 'feat', 'official', 'audio', 'video', 'mv', 'hd', '4k', 'lyrics', 'lyric', 'the', 'and', 'with', 'prod'].includes(w));
}

function hasUnwantedVariant(candidateText, originalTitleText) {
  const candNorm = normalizeMatchText(candidateText);
  const origNorm = normalizeMatchText(originalTitleText);
  const variants = [
    'remix', 'cover', 'karaoke', 'instrumental', 'backing track', 'sped up', 'speed up',
    'slowed', 'reverb', 'nightcore', '8d', 'mashup', 'reaction', 'teaser', 'trailer',
    'fancam', 'ai cover', 'ai version', 'suno', 'udio', 'parody', 'nhac che', 'ban che',
    '1 hour', '1 gio', 'full album', 'lofi', 'lo fi', 'piano version', 'guitar cover',
    'acoustic', 'live', 'demo', 'beat', 'vinahouse', 'tiktok', 'tik tok', 'nonstop',
    'megamix', 'bootleg', 'flip', 'pitched', 'bass boosted', 'dj ', ' edit', ' mix',
    'hat lai', 'nhac nen',
  ];
  for (const v of variants) {
    const re = new RegExp(`(^|\\s)${v.replace(/\s+/g, '\\s+')}(\\s|$)`, 'i');
    if (re.test(candNorm) && !re.test(origNorm)) return true;
  }
  return false;
}

// Self-healing global broken-videoId blacklist (RAM + Upstash Redis 24h TTL)
// If any user hits an embed-blocked/dead YouTube videoId, all future resolves skip it automatically!
const badYtVideoIds = new Map();
function isKnownBadVideoId(vid) {
  if (!vid) return false;
  const exp = badYtVideoIds.get(vid);
  if (!exp) return false;
  if (exp < Date.now()) {
    badYtVideoIds.delete(vid);
    return false;
  }
  return true;
}
function markBadVideoIdLocal(vid, ttlMs = 24 * 60 * 60 * 1000) {
  if (!vid || !/^[A-Za-z0-9_-]{6,20}$/.test(vid)) return;
  setBoundedCache(badYtVideoIds, vid, Date.now() + ttlMs, 500);
  // Evict any cached Spotify->YT or API mapping pointing to this broken videoId
  for (const [k, v] of spotifyToYtCache.entries()) {
    if (v === vid) spotifyToYtCache.delete(k);
  }
  for (const [k, v] of resolvedPlayApiCache.entries()) {
    if (v?.payload?.videoId === vid) resolvedPlayApiCache.delete(k);
  }
}

async function resolveSpotifyBestVideoId({
  artist = '',
  title = '',
  videoId = '',
  targetDur = 0,
  skipped = new Set(),
}) {
  const { cleanTitle, cleanArtist } = cleanTrackQuery(title, artist);
  const cacheKey = `${normalizeMatchText(cleanArtist)}__${normalizeMatchText(cleanTitle)}__${Math.round(targetDur || 0)}`;
  const isBlockedVid = (vid) => !vid || skipped.has(vid) || isKnownBadVideoId(vid);

  if (videoId && !isBlockedVid(videoId)) return videoId;
  if (spotifyToYtCache.has(cacheKey)) {
    const cachedVid = spotifyToYtCache.get(cacheKey);
    if (!isBlockedVid(cachedVid)) return cachedVid;
  }

  // Shared Upstash Redis cache across all Vercel serverless instances (~25ms vs 700ms YouTube search!)
  const cfgUpstash = loadCloudConfig();
  const redisCacheKey = `crosstune:sp2yt:${cacheKey.slice(0, 120)}`;
  if (cfgUpstash.upstashUrl && cfgUpstash.upstashToken) {
    try {
      const cloudVid = await withSearchTimeout(upstashCommand(['GET', redisCacheKey]), 550, null);
      if (typeof cloudVid === 'string' && /^[A-Za-z0-9_-]{11}$/.test(cloudVid) && !isBlockedVid(cloudVid)) {
        // Also verify this cached videoId wasn't globally flagged bad by another user
        const flaggedBad = await withSearchTimeout(
          upstashCommand(['GET', `crosstune:badyt:${cloudVid}`]),
          300,
          null
        );
        if (!flaggedBad) {
          spotifyToYtCache.set(cacheKey, cloudVid);
          return cloudVid;
        }
        markBadVideoIdLocal(cloudVid);
      }
    } catch (_e) {}
  }

  // Parallel YouTube InnerTube search (Topic + Official Audio simultaneously in ~350ms, zero sequential fallback!)
  const [resPrimary, resSecondary] = await Promise.all([
    withSearchTimeout(searchYouTube(`${cleanArtist} - ${cleanTitle} Topic`, 6), 2600, []),
    withSearchTimeout(searchYouTube(`${cleanArtist} - ${cleanTitle} Official Audio`, 5), 2600, []),
  ]);
  const merged = [];
  const seenIds = new Set();
  for (const c of [...resPrimary, ...resSecondary]) {
    if (!c?.videoId || isBlockedVid(c.videoId) || seenIds.has(c.videoId)) continue;
    seenIds.add(c.videoId);
    merged.push(c);
  }

  const titleWords = tokenizeMatchWords(cleanTitle || title);
  const artistWords = tokenizeMatchWords(cleanArtist || artist);
  const primaryArtistNorm = normalizeMatchText(extractPrimaryArtist(artist));

  const scoreCandidate = (item) => {
    const candTitleNorm = normalizeMatchText(item.title);
    const candChannelNorm = normalizeMatchText(item.artist);
    const combinedNorm = `${candTitleNorm} ${candChannelNorm}`;
    let s = 0;

    // 1. Title word accuracy (most important — prevents wrong songs & clones!)
    if (titleWords.length > 0) {
      let matched = 0;
      for (const w of titleWords) {
        if (candTitleNorm.includes(w)) matched++;
      }
      const ratio = matched / titleWords.length;
      s += Math.round(ratio * 42);
      if (ratio < 0.45) s -= 45;
    }

    // 2. Authentic Artist / Official Channel match ("Trúc Nhân - Topic", "Trúc Nhân", "VEVO", etc.)
    const isTopicChannel =
      candChannelNorm.includes('topic') &&
      (primaryArtistNorm ? candChannelNorm.includes(primaryArtistNorm) : true);
    const isExactArtistChannel =
      primaryArtistNorm.length >= 2 && candChannelNorm.includes(primaryArtistNorm);

    if (isTopicChannel) s += 44; // Auto-generated YouTube Topic = 100% official studio master & always embeddable!
    else if (isExactArtistChannel) s += 26;
    else if (artistWords.length > 0) {
      let aMatch = 0;
      for (const w of artistWords) {
        if (combinedNorm.includes(w)) aMatch++;
      }
      if (aMatch > 0) s += Math.round((aMatch / artistWords.length) * 16);
      else s -= 24;
    }

    if (candChannelNorm.includes('vevo') || candChannelNorm.includes('official')) s += 8;

    // 3. Exact Duration Match (official studio tracks match Spotify duration within 1-3s!)
    if (targetDur > 0 && item.duration > 0) {
      const diff = Math.abs(item.duration - targetDur);
      if (diff <= 3) s += 20;
      else if (diff <= 8) s += 11;
      else if (diff <= 16) s += 3;
      else if (diff >= 28) s -= 16;
    } else if (item.duration >= 110 && item.duration <= 360) {
      s += 4;
    }

    // 4. Heavy penalty for remixes, covers, sped-up, karaoke, clones (unless original title has it!)
    if (hasUnwantedVariant(`${item.title} ${item.artist}`, title)) {
      s -= 48;
    }

    if (candTitleNorm.includes('official audio')) s += 6;
    if (candTitleNorm.includes('official mv') || candTitleNorm.includes('official music video')) s += 4;
    return s;
  };

  merged.sort((a, b) => scoreCandidate(b) - scoreCandidate(a));

  if (merged.length > 0) {
    const best = merged[0].videoId;
    spotifyToYtCache.set(cacheKey, best);
    if (cfgUpstash.upstashUrl && cfgUpstash.upstashToken && best) {
      upstashCommand(['SET', redisCacheKey, best, 'EX', String(60 * 60 * 24 * 14)]).catch(() => {});
    }
    return best;
  }
  return null;
}

function findExistingOfflineEntry(trackId, platform, rawId) {
  const lib = loadLibrary();
  const dirs = getOfflineDirs();
  for (const d of lib.downloads || []) {
    if (!d) continue;
    const idMatch =
      (trackId && d.id === trackId) ||
      (platform && rawId && d.platform === platform && String(d.rawId) === String(rawId));
    if (!idMatch) continue;
    const mp3Full = d.mp3FileName ? path.join(dirs.root, d.mp3FileName) : '';
    if (mp3Full && fs.existsSync(mp3Full)) {
      const bgFull = path.join(dirs.bgClips, `${d.safeOfflineId}.mp4`);
      return {
        entry: d,
        mp3Full,
        bgFull: fs.existsSync(bgFull) ? bgFull : null,
      };
    }
  }
  return null;
}

// Resolve fast playback source (Offline-First < 1ms, then < 1s online stream!)
app.get('/api/resolve-play', async (req, res) => {
  try {
    const {
      trackId = '',
      platform,
      rawId,
      videoId,
      title = '',
      artist = '',
      scQuery = '',
      duration = '0',
      skipIds = '',
      forceDirectAudio = '0',
      preferAudio = '0',
      fallbackAudio = '0',
      bust = '0',
      proxyAudio = '0',
      quality = 'standard',
      externalAudioToken = '',
      externalUrl = '',
    } = req.query;
    const isApple = platform === 'apple';
    const isLossless = quality === 'lossless' || isApple;
    const isBust = bust === '1';
    const useProxyAudio = proxyAudio === '1';
    const targetDur = Number(duration) || 0;
    const formatScUrl = (directUrl, isMob) =>
      useProxyAudio || !isMob ? `/api/sc-proxy?url=${encodeURIComponent(directUrl)}` : directUrl;
    const hiResTag = isApple
      ? 'Apple Hi-Res · OPUS 160k'
      : isLossless
        ? 'OPUS 160k'
        : 'AAC 128k';

    // 0.5. TIKTOK / FACEBOOK IMPORTED AUDIO STREAM
    if (platform === 'tiktok' || platform === 'facebook') {
      let tok = String(externalAudioToken || '').trim();
      const entry = tok ? externalAudioCache.get(tok) : null;
      if (!entry || entry.expiresAt < Date.now()) {
        if (externalUrl) {
          const re =
            platform === 'tiktok'
              ? await resolveTikTokUrl(String(externalUrl))
              : await resolveFacebookUrl(String(externalUrl));
          tok = re?.tracks?.[0]?.externalAudioToken || '';
        }
      }
      if (!tok || !externalAudioCache.has(tok)) {
        return res.status(404).json({ error: 'Link âm thanh TikTok/Facebook đã hết hạn, hãy nhập lại link.' });
      }
      return res.json({
        engine: 'audio',
        streamType: 'progressive',
        streamUrl: `/api/external-audio/${encodeURIComponent(tok)}`,
        quality: isLossless ? 'OPUS 160k' : 'AAC 128k',
      });
    }

    // 0. OFFLINE-FIRST PLAYBACK: Play local .mp3 directly from disk with zero internet needed!
    const offlineHit = findExistingOfflineEntry(trackId, platform, rawId);
    if (offlineHit) {
      return res.json({
        engine: 'audio',
        streamType: 'progressive',
        streamUrl: `/api/offline-media/mp3/${encodeURIComponent(offlineHit.entry.safeOfflineId)}`,
        isOffline: true,
        offlineBgVideoUrl: offlineHit.bgFull
          ? `/api/offline-media/bg/${encodeURIComponent(offlineHit.entry.safeOfflineId)}`
          : null,
        quality: 'MP3 320k',
      });
    }

    const skipped = new Set(
      String(skipIds)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );

    // Fast in-memory resolved stream cache (< 1ms hit for pre-resolved or repeated plays!)
    const fastApiKey =
      skipped.size === 0 && forceDirectAudio === '0' && !isBust && !useProxyAudio
        ? `${platform}|${rawId || ''}|${videoId || ''}|${normalizeMatchText(artist)}|${normalizeMatchText(title)}|${preferAudio}|${fallbackAudio}|${isLossless ? '1' : '0'}`
        : '';
    if (fastApiKey && resolvedPlayApiCache.has(fastApiKey)) {
      const cachedResp = resolvedPlayApiCache.get(fastApiKey);
      if (cachedResp && cachedResp.exp > Date.now()) {
        return res.json(cachedResp.payload);
      }
    }
    const cacheAndSend = (payload, ttlMs = 8 * 60 * 1000) => {
      if (fastApiKey && payload && !payload.error) {
        if (resolvedPlayApiCache.size > 400) resolvedPlayApiCache.clear();
        resolvedPlayApiCache.set(fastApiKey, { payload, exp: Date.now() + ttlMs });
      }
      return res.json(payload);
    };

    // 1. SOUNDCLOUD -> Native <audio> (Direct progressive MP3 CDN on Mobile for instant <250ms playback; CORS proxy on Desktop or when proxyAudio=1)
    if (platform === 'soundcloud') {
      const isMob = preferAudio === '1';
      const { directUrl, isHls, qualityLabel } = await resolveSoundCloudUpstreamUrl({
        rawId,
        artist,
        title,
        scQuery,
        forMobile: isMob,
        bypassCache: isBust,
      });
      return cacheAndSend(
        {
          engine: 'audio',
          streamType: isHls ? 'hls' : 'progressive',
          streamUrl: formatScUrl(directUrl, isMob),
          quality: qualityLabel || 'MP3 128k',
        },
        7 * 60 * 1000
      );
    }

    // Helper: Fast Mobile SoundCloud Studio Audio Matcher (returns direct progressive MP3 / AAC URL for reliable iOS/Android lock-screen <audio> playback!)
    const resolveMobileScAudio = async (timeoutMs = 2600) => {
      try {
        const boilerplateSegRe =
          /^(official\s*(m\/?v|music\s*video|video|audio|lyric\s*video|lyrics|visualizer|performance)?|m\/?v|music\s*video|lyrics?\s*video|lyrics?|audio|visualizer|hd|4k|full\s*hd|vietsub|engsub|karaoke|beat|instrumental|prod\.?\s*by.*)$/i;
        const cleanYtTitleForSc = (rawStr, channelName) => {
          const segs = String(rawStr || '')
            .replace(/#[\p{L}\p{N}_-]+/gu, ' ')
            .replace(/\(.*?(official|mv|m\/v|video|audio|lyric|performance|visualizer|hd|4k|vietsub).*?\)/gi, ' ')
            .replace(/\[.*?(official|mv|m\/v|video|audio|lyric|performance|visualizer|hd|4k|vietsub).*?\]/gi, ' ')
            .split('|')
            .map((s) => s.trim())
            .filter((s) => s.length >= 2 && !boilerplateSegRe.test(s));
          const joined = (segs.length > 0 ? segs.slice(0, 2).join(' ') : String(rawStr || ''))
            .replace(
              /\b(official\s*m\/?v|official\s*music\s*video|official\s*video|official\s*audio|official\s*visualizer|lyrics?\s*video|m\/v)\b/gi,
              ' '
            )
            .replace(/\b(ft\.?|feat\.?)\s+/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          // Also extract just the song-only segment (if "Artist | Song" or "Artist - Song") as a fallback query
          const chNorm = normalizeMatchText(channelName || '');
          let songOnly = '';
          if (segs.length >= 2) {
            const nonChannel = segs.find((s) => !chNorm || !normalizeMatchText(s).includes(chNorm.slice(0, 8)));
            songOnly = (nonChannel || segs[1] || '').trim();
          } else if (joined.includes(' - ')) {
            const dashParts = joined.split(' - ').map((s) => s.trim()).filter(Boolean);
            if (dashParts.length >= 2) {
              const nonChannel = dashParts.find((s) => !chNorm || !normalizeMatchText(s).includes(chNorm.slice(0, 8)));
              songOnly = (nonChannel || dashParts[1] || '').trim();
            }
          }
          return { joined, songOnly };
        };

        const { joined: rawTitleClean, songOnly: ytSongOnly } = cleanYtTitleForSc(title, artist);
        const { cleanTitle, cleanArtist } = cleanTrackQuery(rawTitleClean || title, artist);
        const isGenericYtChannel =
          /\b(channel|music|official|entertainment|network|records|media|tv|show|vie|pops|yeah1|vtv|vevo|topic|lyrics?|chill|lofi|radio)\b/i.test(
            artist || ''
          );
        const titleAlreadyHasArtist =
          cleanArtist &&
          normalizeMatchText(rawTitleClean).includes(normalizeMatchText(extractPrimaryArtist(cleanArtist)));
        const q =
          platform === 'youtube' && (isGenericYtChannel || titleAlreadyHasArtist || rawTitleClean.includes('-'))
            ? rawTitleClean || cleanTitle
            : `${cleanArtist} ${cleanTitle}`.trim() || `${artist} ${title}`.trim();
        if (!q) return null;

        const scMapKey = `${platform}:${normalizeMatchText(cleanArtist || artist)}__${normalizeMatchText(cleanTitle || rawTitleClean || title)}__${Math.round(targetDur || 0)}`;
        const cfgUpstash = loadCloudConfig();
        let cachedScRawId = spotifyToScCache.get(scMapKey) || '';
        if (
          !cachedScRawId &&
          (platform === 'spotify' || platform === 'youtube') &&
          cfgUpstash.upstashUrl &&
          cfgUpstash.upstashToken
        ) {
          const fromRedis = await withSearchTimeout(
            upstashCommand(['GET', `crosstune:sp2sc:${scMapKey.slice(0, 110)}`]),
            450,
            null
          );
          if (typeof fromRedis === 'string' && /^\d+$/.test(fromRedis)) {
            cachedScRawId = fromRedis;
            spotifyToScCache.set(scMapKey, cachedScRawId);
          }
        }

        if (cachedScRawId && !skipped.has(`sc_${cachedScRawId}`)) {
          const fastResolved = await withSearchTimeout(
            resolveSoundCloudUpstreamUrl({
              rawId: cachedScRawId,
              artist,
              title,
              forMobile: true,
              bypassCache: isBust,
            }),
            2000,
            null
          );
          if (fastResolved?.directUrl) {
            return fastResolved;
          }
        }

        const scoreAndPick = (scMatches, matchTitleBasis) => {
          if (!scMatches.length) return null;
          const titleWords = tokenizeMatchWords(matchTitleBasis);
          const cleanTitleNorm = normalizeMatchText(matchTitleBasis);
          const artistNorm = isGenericYtChannel ? '' : normalizeMatchText(extractPrimaryArtist(artist));
          const artistTokens = tokenizeMatchWords(cleanArtist || artist);
          const isFallback = fallbackAudio === '1';

          const scoredSc = scMatches
            .map((t) => {
              if (!t || t.isPreview) return null;
              const dur = Number(t.duration || 0);
              if (dur < 45) return null;
              if (platform === 'spotify' && hasUnwantedVariant(`${t.title} ${t.artist}`, title)) {
                return null;
              }
              if (platform === 'spotify' && targetDur > 30) {
                const durDiff = Math.abs(dur - targetDur);
                if (durDiff > (isFallback ? 25 : 15)) return null;
              }

              const titleNorm = normalizeMatchText(t.title || '');
              const uploaderNorm = normalizeMatchText(t.artist || '');
              const tNorm = `${titleNorm} ${uploaderNorm}`.trim();

              const exactTitleSub = cleanTitleNorm.length >= 3 && titleNorm.includes(cleanTitleNorm);
              const matchedInTitle = titleWords.filter((w) => titleNorm.includes(w)).length;
              const matchedAll = titleWords.filter((w) => tNorm.includes(w)).length;
              const titleRatio =
                titleWords.length > 0
                  ? Math.max(matchedInTitle / titleWords.length, (matchedAll / titleWords.length) * 0.92)
                  : 1;

              const minTitleRatio = platform === 'youtube' || isFallback ? 0.42 : 0.65;
              if (!exactTitleSub && titleRatio < minTitleRatio) return null;

              const hasArtistMatch =
                !artistNorm ||
                tNorm.includes(artistNorm) ||
                (artistTokens.length > 0 && artistTokens.some((aw) => aw.length >= 3 && tNorm.includes(aw)));
              const closeStudioDur = targetDur > 30 && Math.abs(dur - targetDur) <= 5;

              if (platform === 'spotify' && !isFallback && !hasArtistMatch && !closeStudioDur) {
                return null;
              }

              let score = Math.round(titleRatio * 48);
              if (exactTitleSub) score += 14;
              if (artistNorm && uploaderNorm.includes(artistNorm)) score += 30;
              else if (hasArtistMatch) score += 18;

              if (targetDur > 30) {
                const durDiff = Math.abs(dur - targetDur);
                if (durDiff <= 3) score += 28;
                else if (durDiff <= 7) score += 18;
                else if (durDiff <= 12) score += 8;
              }
              return { t, score };
            })
            .filter(Boolean)
            .sort((a, b) => b.score - a.score);

          const minRequiredScore = isFallback ? 24 : platform === 'spotify' ? 44 : 24;
          return scoredSc.length > 0 && scoredSc[0].score >= minRequiredScore ? scoredSc[0].t : null;
        };

        const scMatches = await withSearchTimeout(searchSoundCloud(q, 10), timeoutMs, []);
        let picked = scoreAndPick(scMatches, ytSongOnly || cleanTitle || rawTitleClean || title);

        // Second-chance song-only query for YouTube titles like "Artist | Song Name | Official MV"
        if (!picked && platform === 'youtube' && ytSongOnly && ytSongOnly.toLowerCase() !== q.toLowerCase()) {
          const scRetry = await withSearchTimeout(searchSoundCloud(ytSongOnly, 8), 1800, []);
          picked = scoreAndPick(scRetry, ytSongOnly);
        }
        if (!picked) return null;

        const resolved = await withSearchTimeout(
          resolveSoundCloudUpstreamUrl({
            rawId: picked.rawId,
            artist: picked.artist,
            title: picked.title,
            forMobile: true,
            bypassCache: isBust,
          }),
          2200,
          null
        );
        if (resolved?.directUrl) {
          spotifyToScCache.set(scMapKey, String(picked.rawId));
          if (
            (platform === 'spotify' || platform === 'youtube') &&
            cfgUpstash.upstashUrl &&
            cfgUpstash.upstashToken
          ) {
            upstashCommand([
              'SET',
              `crosstune:sp2sc:${scMapKey.slice(0, 110)}`,
              String(picked.rawId),
              'EX',
              String(60 * 60 * 24 * 14),
            ]).catch(() => {});
          }
          return resolved;
        }
      } catch (_e) {}
      return null;
    };

    // 1.5 MOBILE SPOTIFY & APPLE MUSIC FAST-PATH (preferAudio=1 or fallbackAudio=1):
    // Start SoundCloud Direct Audio & YouTube Video ID in parallel, returning IMMEDIATELY
    // with duration-locked Hi-Res studio master audio!
    if ((platform === 'spotify' || platform === 'apple') && (preferAudio === '1' || fallbackAudio === '1')) {
      const scAudioPromise = resolveMobileScAudio(2000);
      const ytVidPromise = withSearchTimeout(
        resolveSpotifyBestVideoId({
          artist,
          title,
          videoId,
          targetDur,
          skipped,
        }),
        2600,
        null
      );

      const scAudio = await scAudioPromise;
      if (scAudio?.directUrl && !skipped.has(`sc_direct`)) {
        return cacheAndSend(
          {
            engine: 'audio',
            streamType: scAudio.isHls ? 'hls' : 'progressive',
            streamUrl: formatScUrl(scAudio.directUrl, true),
            videoId: videoId || undefined,
            quality: isApple ? 'Apple Hi-Res · AAC 256k' : scAudio.qualityLabel || 'AAC 160k',
          },
          7 * 60 * 1000
        );
      }

      const parallelBestVid = await ytVidPromise;
      if (!IS_VERCEL && parallelBestVid && !skipped.has(`direct_${parallelBestVid}`)) {
        return res.json({
          engine: 'audio',
          streamType: 'progressive',
          streamUrl: `/api/yt-audio/${parallelBestVid}${isLossless ? '?quality=lossless' : ''}`,
          videoId: parallelBestVid,
          quality: hiResTag,
        });
      }

      if (parallelBestVid) {
        return cacheAndSend(
          {
            engine: 'youtube',
            videoId: parallelBestVid,
            quality: hiResTag,
          },
          25 * 60 * 1000
        );
      }
    }

    // 1.6 MOBILE YOUTUBE FAST-PATH (preferAudio=1 or fallbackAudio=1):
    // Always prefer native HTML5 <audio> on Mobile so locking the screen NEVER pauses playback!
    // Layer 1: Direct SoundCloud CDN match (fastest, zero proxy overhead)
    // Layer 2: Direct YouTube Audio via Innertube IOS (works on Vercel!) or yt-dlp (Desktop/Local)
    if (platform === 'youtube' && (preferAudio === '1' || fallbackAudio === '1')) {
      const targetVid = videoId || rawId;
      if (!IS_VERCEL && forceDirectAudio === '1' && targetVid && !skipped.has(`direct_${targetVid}`)) {
        return res.json({
          engine: 'audio',
          streamType: 'progressive',
          streamUrl: `/api/yt-audio/${targetVid}${isLossless ? '?quality=lossless' : ''}`,
          videoId: targetVid,
          quality: isLossless ? 'OPUS 160k' : 'AAC 128k',
        });
      }
      const scAudio = !skipped.has('sc_direct')
        ? await resolveMobileScAudio(2200)
        : null;
      if (scAudio?.directUrl) {
        return cacheAndSend(
          {
            engine: 'audio',
            streamType: scAudio.isHls ? 'hls' : 'progressive',
            streamUrl: formatScUrl(scAudio.directUrl, true),
            videoId: targetVid || undefined,
            quality: scAudio.qualityLabel || 'AAC 160k',
          },
          7 * 60 * 1000
        );
      }
      if (!IS_VERCEL && targetVid && !skipped.has(`direct_${targetVid}`)) {
        return res.json({
          engine: 'audio',
          streamType: 'progressive',
          streamUrl: `/api/yt-audio/${targetVid}${isLossless ? '?quality=lossless' : ''}`,
          videoId: targetVid,
          quality: isLossless ? 'OPUS 160k' : 'AAC 128k',
        });
      }
    }

    // 2. YOUTUBE -> Instant YT IFrame HD Engine (with automatic alternate & Desktop yt-audio fallback!)
    if (platform === 'youtube') {
      const targetVid = videoId || rawId;
      if (!IS_VERCEL && forceDirectAudio === '1' && targetVid && !skipped.has(`direct_${targetVid}`)) {
        return res.json({
          engine: 'audio',
          streamType: 'progressive',
          streamUrl: `/api/yt-audio/${targetVid}${isLossless ? '?quality=lossless' : ''}`,
          videoId: targetVid,
          quality: isLossless ? 'OPUS 160k' : 'AAC 128k',
        });
      }

      if (targetVid && !skipped.has(targetVid)) {
        return cacheAndSend(
          {
            engine: 'youtube',
            videoId: targetVid,
            quality: 'Hi-Res 320kbps / 1080p',
          },
          25 * 60 * 1000
        );
      }

      const altResults = await withSearchTimeout(
        searchYouTube(`${title} ${artist} Official Audio Lyrics`, 6),
        2800,
        []
      );
      const alt = altResults.find((item) => !skipped.has(item.videoId));
      if (alt) {
        return cacheAndSend(
          {
            engine: 'youtube',
            videoId: alt.videoId,
            quality: 'Hi-Res 320kbps / 1080p',
          },
          25 * 60 * 1000
        );
      }

      if (!IS_VERCEL && targetVid && !skipped.has(`direct_${targetVid}`)) {
        return res.json({
          engine: 'audio',
          streamType: 'progressive',
          streamUrl: `/api/yt-audio/${targetVid}${isLossless ? '?quality=lossless' : ''}`,
          videoId: targetVid,
          quality: isLossless ? 'OPUS 160k' : 'AAC 128k',
        });
      }
    }

    // 3. SPOTIFY (Desktop / Web) -> Match Official Full-Length Audio Stream
    if (!IS_VERCEL && forceDirectAudio === '1' && videoId && !skipped.has(`direct_${videoId}`)) {
      return res.json({
        engine: 'audio',
        streamType: 'progressive',
        streamUrl: `/api/yt-audio/${videoId}${isLossless ? '?quality=lossless' : ''}`,
        videoId,
        quality: 'Hi-Res Official Direct Audio',
      });
    }
    const bestVid = await withSearchTimeout(
      resolveSpotifyBestVideoId({
        artist,
        title,
        videoId,
        targetDur,
        skipped,
      }),
      3500,
      null
    );
    if (bestVid) {
      if (!IS_VERCEL && forceDirectAudio === '1' && !skipped.has(`direct_${bestVid}`)) {
        return res.json({
          engine: 'audio',
          streamType: 'progressive',
          streamUrl: `/api/yt-audio/${bestVid}${isLossless ? '?quality=lossless' : ''}`,
          videoId: bestVid,
          quality: hiResTag,
        });
      }
      return cacheAndSend(
        {
          engine: 'youtube',
          videoId: bestVid,
          quality: hiResTag,
        },
        25 * 60 * 1000
      );
    }

    // Fallback to SoundCloud if YouTube unavailable (capped at 3s)
    const scFallback = await withSearchTimeout(searchSoundCloud(`${artist} ${title}`, 2), 3000, []);
    if (scFallback.length > 0) {
      const fbResolved = await resolveSoundCloudUpstreamUrl({
        rawId: scFallback[0].rawId,
        artist,
        title,
        forMobile: preferAudio === '1',
        bypassCache: isBust,
      });
      return cacheAndSend(
        {
          engine: 'audio',
          streamType: fbResolved.isHls ? 'hls' : 'progressive',
          streamUrl: formatScUrl(fbResolved.directUrl, preferAudio === '1'),
          quality: fbResolved.qualityLabel || 'MP3 128k',
        },
        7 * 60 * 1000
      );
    }

    throw new Error('Could not resolve stream for track');
  } catch (err) {
    console.error('Resolve-play error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Self-healing source reporter: globally flags embed-blocked / dead YouTube IDs in Redis so no other user hits them!
app.post('/api/report-bad-source', createRateLimit(40, 60000), async (req, res) => {
  try {
    const videoId = String(req.body?.videoId || '').trim();
    const artist = String(req.body?.artist || '').trim();
    const title = String(req.body?.title || '').trim();
    const targetDur = Number(req.body?.duration || 0);
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return res.json({ ok: false });
    }
    markBadVideoIdLocal(videoId);
    const cfgUpstash = loadCloudConfig();
    if (cfgUpstash.upstashUrl && cfgUpstash.upstashToken) {
      upstashCommand(['SET', `crosstune:badyt:${videoId}`, '1', 'EX', String(60 * 60 * 24)]).catch(() => {});
      if (title) {
        const { cleanTitle, cleanArtist } = cleanTrackQuery(title, artist);
        const cacheKey = `${normalizeMatchText(cleanArtist)}__${normalizeMatchText(cleanTitle)}__${Math.round(targetDur || 0)}`;
        upstashCommand(['DEL', `crosstune:sp2yt:${cacheKey.slice(0, 120)}`]).catch(() => {});
      }
    }
    res.json({ ok: true });
  } catch (_e) {
    res.json({ ok: false });
  }
});

// Spotify-style Batch Track Pre-Warmer: resolves up to 6 visible tracks in parallel (fills Redis + client cache before tap!)
app.post('/api/prefetch-batch', createRateLimit(45, 60000), async (req, res) => {
  try {
    const rawTracks = Array.isArray(req.body?.tracks) ? req.body.tracks.slice(0, 6) : [];
    const preferAudio = Boolean(req.body?.preferAudio);
    const isLossless = req.body?.quality === 'lossless';
    const resolved = {};

    const resolveOne = async (t) => {
      if (!t?.id || !t?.platform || t.platform === 'local') return;
      const offlineHit = findExistingOfflineEntry(t.id, t.platform, t.rawId);
      if (offlineHit) {
        resolved[t.id] = {
          engine: 'audio',
          streamType: 'progressive',
          streamUrl: `/api/offline-media/mp3/${encodeURIComponent(offlineHit.entry.safeOfflineId)}`,
          isOffline: true,
          quality: 'MP3 320k',
        };
        return;
      }
      if (t.platform === 'soundcloud') {
        try {
          const sc = await withSearchTimeout(
            resolveSoundCloudUpstreamUrl({
              rawId: t.rawId,
              artist: t.artist || '',
              title: t.title || '',
              scQuery: t.scQuery || '',
              forMobile: preferAudio,
            }),
            2400,
            null
          );
          if (sc?.directUrl) {
            const streamUrl = preferAudio ? sc.directUrl : `/api/sc-proxy?url=${encodeURIComponent(sc.directUrl)}`;
            resolved[t.id] = {
              engine: 'audio',
              streamType: sc.isHls ? 'hls' : 'progressive',
              streamUrl,
              quality: sc.qualityLabel || 'MP3 128k',
            };
            if (!preferAudio && !sc.isHls) {
              warmScHeadChunk(sc.directUrl).catch(() => {});
            }
          }
        } catch (_e) {}
        return;
      }
      if (t.platform === 'youtube') {
        const vid = t.videoId || t.rawId;
        if (vid && !isKnownBadVideoId(vid)) {
          resolved[t.id] = {
            engine: 'youtube',
            videoId: vid,
            quality: isLossless ? 'OPUS 160k' : 'AAC 128k',
          };
        }
        return;
      }
      if (t.platform === 'spotify' || t.platform === 'apple') {
        try {
          const bestVid = await withSearchTimeout(
            resolveSpotifyBestVideoId({
              artist: t.artist || '',
              title: t.title || '',
              videoId: t.videoId || '',
              targetDur: Number(t.duration) || 0,
            }),
            2600,
            null
          );
          if (bestVid) {
            resolved[t.id] = {
              engine: 'youtube',
              videoId: bestVid,
              quality: t.platform === 'apple' ? 'Apple Hi-Res · OPUS 160k' : isLossless ? 'OPUS 160k' : 'AAC 128k',
            };
          }
        } catch (_e) {}
      }
    };

    // Run in 2 mini-batches of 3 so we never spike upstream rate limits
    for (let i = 0; i < rawTracks.length; i += 3) {
      await Promise.all(rawTracks.slice(i, i + 3).map((t) => resolveOne(t)));
    }

    // On Desktop PC: warm the top 2 resolved videoIds' 256KB head-bytes in RAM asynchronously (zero wait!)
    if (!IS_VERCEL) {
      const desktopVids = Object.values(resolved)
        .filter((r) => r?.videoId && !r?.isOffline)
        .slice(0, 2)
        .map((r) => r.videoId);
      desktopVids.forEach((vid) => {
        warmYtHeadChunk(vid, isLossless).catch(() => {});
      });
    }

    res.json({ ok: true, resolved });
  } catch (err) {
    res.json({ ok: false, resolved: {}, error: err.message });
  }
});

// SoundCloud CORS & HLS (.m3u8) Rewriting Proxy -> Enables real Web Audio API Visualizer!
function isAllowedProxyHost(rawUrl, allowedSuffixes) {
  if (!isSafePublicHttpsUrl(rawUrl)) return false;
  try {
    const h = new URL(String(rawUrl).trim()).hostname.toLowerCase();
    return allowedSuffixes.some((suf) => h === suf || h.endsWith(`.${suf}`));
  } catch {
    return false;
  }
}

const SC_PROXY_ALLOWED_HOSTS = [
  'sndcdn.com',
  'soundcloud.com',
  'soundcloud.cloud',
  'akamaized.net',
];

const IMAGE_PROXY_ALLOWED_HOSTS = [
  'scdn.co',
  'spotifycdn.com',
  'mzstatic.com',
  'ytimg.com',
  'ggpht.com',
  'googleusercontent.com',
  'sndcdn.com',
  'unsplash.com',
];

// Spotify-style 192KB Head-Byte RAM Cache for SoundCloud progressive MP3 (< 2ms TTFB on hovered/pre-warmed tracks!)
const scHeadChunkCache = new Map();
const SC_HEAD_BYTES = 192 * 1024;
async function warmScHeadChunk(targetUrl) {
  if (!targetUrl || String(targetUrl).includes('.m3u8') || !isAllowedProxyHost(targetUrl, SC_PROXY_ALLOWED_HOSTS)) {
    return null;
  }
  const hit = scHeadChunkCache.get(targetUrl);
  if (hit && hit.expiresAt > Date.now()) return hit;
  const up = await fetch(targetUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Range: `bytes=0-${SC_HEAD_BYTES - 1}`,
    },
    signal: AbortSignal.timeout(4000),
  });
  if (!up.ok && up.status !== 206) return null;
  const ct = (up.headers.get('content-type') || 'audio/mpeg').toLowerCase();
  if (ct.includes('mpegurl')) return null;
  const cr = up.headers.get('content-range') || '';
  const m = cr.match(/bytes\s+0-(\d+)\/(\d+)/i);
  const buf = Buffer.from(await up.arrayBuffer());
  if (!buf.length) return null;
  const totalLength = m ? Number(m[2]) : Number(up.headers.get('content-length') || buf.length);
  const entry = { buf, totalLength, contentType: ct, expiresAt: Date.now() + 7 * 60 * 1000 };
  setBoundedCache(scHeadChunkCache, targetUrl, entry, 16);
  return entry;
}

app.get('/api/sc-proxy', createRateLimit(180, 60000), async (req, res) => {
  try {
    const targetUrl = String(req.query.url || '').trim();
    if (!targetUrl || !isAllowedProxyHost(targetUrl, SC_PROXY_ALLOWED_HOSTS)) {
      return res.status(403).send('Forbidden proxy host');
    }

    if (req.query.prefetch === '1') {
      const warmed = await warmScHeadChunk(targetUrl).catch(() => null);
      return res.json({ ok: true, cached: Boolean(warmed), headBytes: warmed?.buf?.length || 0 });
    }

    // Instant < 2ms RAM Head-Byte Hit for Range: bytes=0- or bytes=0-N on pre-warmed SoundCloud progressive MP3!
    const scHead = scHeadChunkCache.get(targetUrl);
    if (scHead && scHead.expiresAt > Date.now() && scHead.buf.length > 0 && scHead.totalLength > 0) {
      const rangeHdr = String(req.headers.range || '');
      const rm = rangeHdr.match(/^bytes=(\d+)-(\d*)$/i);
      const reqStart = rm ? Number(rm[1]) : 0;
      const reqEnd = rm && rm[2] ? Number(rm[2]) : scHead.buf.length - 1;
      if (reqStart === 0 && reqEnd < scHead.buf.length) {
        const sliceEnd = Math.min(reqEnd, scHead.buf.length - 1);
        const slice = scHead.buf.subarray(0, sliceEnd + 1);
        res.status(206);
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Content-Type', scHead.contentType || 'audio/mpeg');
        res.setHeader('Content-Length', String(slice.length));
        res.setHeader('Content-Range', `bytes 0-${sliceEnd}/${scHead.totalLength}`);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('X-CrossTune-Cache', 'HEAD-RAM');
        return res.send(slice);
      }
    }

    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    };
    if (req.headers.range) {
      headers.Range = req.headers.range;
    }

    const upstream = await fetch(String(targetUrl), { headers });
    res.setHeader('Access-Control-Allow-Origin', '*');

    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    const isM3u8 =
      String(targetUrl).includes('.m3u8') ||
      contentType.includes('mpegurl') ||
      contentType.includes('apple.mpegurl');

    if (isM3u8) {
      const playlistText = await upstream.text();
      if (playlistText.trim().startsWith('#EXTM3U')) {
        // Rewrite both segment lines and URI="https://..." init map tags!
        const rewritten = playlistText
          .replace(/URI="(https?:\/\/[^"]+)"/g, (_m, u) => `URI="/api/sc-proxy?url=${encodeURIComponent(u)}"`)
          .split('\n')
          .map((line) => {
            const trimmed = line.trim();
            if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
              return `/api/sc-proxy?url=${encodeURIComponent(trimmed)}`;
            }
            return line;
          })
          .join('\n');

        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        return res.send(rewritten);
      }
    }

    res.status(upstream.status);
    if (contentType) res.setHeader('Content-Type', contentType);
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);
    const acceptRanges = upstream.headers.get('accept-ranges');
    if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);

    if (upstream.body) {
      Readable.fromWeb(upstream.body).pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    console.error('sc-proxy error:', err.message);
    res.status(502).send('Stream proxy error');
  }
});

// Direct yt-dlp Audio Stream Fallback with Range support
// Stream TikTok / Facebook extracted audio cleanly with Range support & zero SSRF
app.get('/api/external-audio/:token', createRateLimit(60, 60000), async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    const entry = externalAudioCache.get(token);
    if (!entry || entry.expiresAt < Date.now()) {
      return res.status(404).json({ error: 'Audio token expired' });
    }
    if (req.query.prefetch === '1') {
      return res.json({ ok: true, cached: true });
    }

    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    };
    if (entry.referer) headers.Referer = entry.referer;
    if (req.headers.range) headers.Range = req.headers.range;

    const upstream = await fetch(entry.audioUrl, { headers, redirect: 'follow' });
    res.status(upstream.status);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/mpeg');
    const len = upstream.headers.get('content-length');
    if (len) res.setHeader('Content-Length', len);
    const range = upstream.headers.get('content-range');
    if (range) res.setHeader('Content-Range', range);
    res.setHeader('Accept-Ranges', 'bytes');

    if (upstream.body) {
      Readable.fromWeb(upstream.body).pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    console.error('external-audio error:', err.message);
    if (!res.headersSent) res.status(500).json({ error: err.message });
  }
});

const ytDirectUrlInFlight = new Map();
// Spotify-style 256KB Head-Byte RAM Cache for Desktop YouTube Direct Audio (< 2ms TTFB = ~13s instant audio!)
const ytHeadChunkCache = new Map();
const ytHeadChunkInFlight = new Map();
const YT_HEAD_BYTES = 256 * 1024;

// Full-range YouTube Direct Audio Extractor (Desktop PC via yt-dlp -> verified HTTP 206 across 100% of song + instant seeking!)
async function extractYtDirectAudioFast(videoId, isLossless = false) {
  if (IS_VERCEL) {
    throw new Error('Direct YouTube audio extraction is Desktop-only');
  }
  const cacheKey = `${videoId}_${isLossless ? 'hires' : 'std'}`;
  const cached = ytDirectUrlCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached;
  if (ytDirectUrlInFlight.has(cacheKey)) return ytDirectUrlInFlight.get(cacheKey);

  const task = (async () => {
    const bins = getCliBinaries();
    const formatSpec = isLossless
      ? 'bestaudio[acodec=opus]/bestaudio[ext=m4a]/bestaudio'
      : 'bestaudio[ext=m4a]/bestaudio[acodec=opus]/bestaudio';
    const { stdout } = await execFileAsync(
      bins.ytdlp,
      [
        '--no-check-certificates',
        '--no-playlist',
        '--no-warnings',
        '--no-cache-dir',
        '-f',
        formatSpec,
        '-g',
        `https://www.youtube.com/watch?v=${videoId}`,
      ],
      { timeout: 12000 }
    );
    const extracted = stdout.trim().split('\n')[0];
    if (!extracted.startsWith('http')) throw new Error('yt-dlp returned invalid URL');
    const isWebm = extracted.includes('mime=audio%2Fwebm') || extracted.includes('itag=251') || extracted.includes('itag=250') || extracted.includes('itag=249');
    const entry = {
      url: extracted,
      ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      contentType: isWebm ? 'audio/webm' : 'audio/mp4',
      expiresAt: Date.now() + 1000 * 60 * 90,
    };
    ytDirectUrlCache.set(cacheKey, entry);
    return entry;
  })();

  ytDirectUrlInFlight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    ytDirectUrlInFlight.delete(cacheKey);
  }
}

async function warmYtHeadChunk(videoId, isLossless = false) {
  if (IS_VERCEL || !videoId) return null;
  const cacheKey = `${videoId}_${isLossless ? 'hires' : 'std'}`;
  const hit = ytHeadChunkCache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) return hit;
  if (ytHeadChunkInFlight.has(cacheKey)) return ytHeadChunkInFlight.get(cacheKey);

  const task = (async () => {
    const directUrl = await extractYtDirectAudioFast(videoId, isLossless);
    const up = await fetch(directUrl.url, {
      headers: {
        'User-Agent': directUrl.ua,
        Range: `bytes=0-${YT_HEAD_BYTES - 1}`,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!up.ok && up.status !== 206) return null;
    const cr = up.headers.get('content-range') || '';
    const m = cr.match(/bytes\s+0-(\d+)\/(\d+)/i);
    const buf = Buffer.from(await up.arrayBuffer());
    if (!buf.length) return null;
    const totalLength = m ? Number(m[2]) : Number(up.headers.get('content-length') || buf.length);
    const entry = {
      buf,
      totalLength,
      contentType: up.headers.get('content-type') || directUrl.contentType || 'audio/webm',
      expiresAt: Date.now() + 1000 * 60 * 45,
    };
    setBoundedCache(ytHeadChunkCache, cacheKey, entry, 24);
    return entry;
  })().catch(() => null);

  ytHeadChunkInFlight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    ytHeadChunkInFlight.delete(cacheKey);
  }
}

app.get('/api/yt-audio/:videoId', createRateLimit(90, 60000), async (req, res) => {
  try {
    const videoId = String(req.params.videoId || '').trim();
    const isLossless = req.query.quality === 'lossless';
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return res.status(400).json({ error: 'Invalid videoId' });
    }
    const cacheKey = `${videoId}_${isLossless ? 'hires' : 'std'}`;

    if (req.query.prefetch === '1') {
      const warmed = await warmYtHeadChunk(videoId, isLossless);
      return res.json({ ok: Boolean(warmed), cached: Boolean(warmed), headBytes: warmed?.buf?.length || 0 });
    }

    // Instant < 2ms Spotify-style Head-Byte RAM Hit! Serves first ~13s of audio immediately while Chromium seamlessly requests byte 262144+ next!
    const headHit = ytHeadChunkCache.get(cacheKey);
    if (headHit && headHit.expiresAt > Date.now() && headHit.buf.length > 0 && headHit.totalLength > 0) {
      const rangeHdr = String(req.headers.range || '');
      const rm = rangeHdr.match(/^bytes=(\d+)-(\d*)$/i);
      const reqStart = rm ? Number(rm[1]) : 0;
      const reqEnd = rm && rm[2] ? Number(rm[2]) : headHit.buf.length - 1;
      if (reqStart === 0 && reqEnd < headHit.buf.length) {
        const sliceEnd = Math.min(reqEnd, headHit.buf.length - 1);
        const slice = headHit.buf.subarray(0, sliceEnd + 1);
        res.status(206);
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Content-Type', headHit.contentType || 'audio/webm');
        res.setHeader('Content-Length', String(slice.length));
        res.setHeader('Content-Range', `bytes 0-${sliceEnd}/${headHit.totalLength}`);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('X-CrossTune-Cache', 'HEAD-RAM');
        return res.send(slice);
      }
    }

    let directUrl = await extractYtDirectAudioFast(videoId, isLossless);

    const buildHeaders = (ua) => {
      const h = { 'User-Agent': ua || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' };
      if (req.headers.range) h.Range = req.headers.range;
      return h;
    };

    let upstream = await fetch(directUrl.url, { headers: buildHeaders(directUrl.ua) });
    if (upstream.status === 403 || upstream.status === 410) {
      ytDirectUrlCache.delete(cacheKey);
      ytHeadChunkCache.delete(cacheKey);
      directUrl = await extractYtDirectAudioFast(videoId, isLossless);
      upstream = await fetch(directUrl.url, { headers: buildHeaders(directUrl.ua) });
    }

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(502).json({ error: `Upstream returned ${upstream.status}` });
    }

    res.status(upstream.status);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader(
      'Content-Type',
      upstream.headers.get('content-type') || directUrl.contentType || 'audio/mp4'
    );
    const len = upstream.headers.get('content-length');
    if (len) res.setHeader('Content-Length', len);
    const range = upstream.headers.get('content-range');
    if (range) res.setHeader('Content-Range', range);
    res.setHeader('Accept-Ranges', 'bytes');

    if (upstream.body) {
      Readable.fromWeb(upstream.body).pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    console.error('yt-audio error:', err.message);
    if (!res.headersSent) res.status(500).json({ error: err.message });
  }
});

const mvCache = new Map();

async function resolveMvVideoId(rawTitle, rawArtist) {
  const { cleanTitle, cleanArtist } = cleanTrackQuery(rawTitle, rawArtist);
  const key = `${cleanArtist}__${cleanTitle}`.toLowerCase();
  if (mvCache.has(key)) return mvCache.get(key);
  const results = await searchYouTube(`${cleanArtist} ${cleanTitle} Official MV Video`, 5);
  const chosen = results[0]?.videoId || null;
  if (chosen) mvCache.set(key, chosen);
  return chosen;
}

// Fast MV videoId lookup for muted 10s looping Fullscreen background
app.get('/api/resolve-mv', async (req, res) => {
  try {
    const chosen = await resolveMvVideoId(req.query.title, req.query.artist);
    res.json({ videoId: chosen });
  } catch (_err) {
    res.json({ videoId: null });
  }
});

// Image CORS proxy for real-time dominant album-cover color extraction (supports local offline covers too!)
app.get('/api/image-proxy', createRateLimit(180, 60000), async (req, res) => {
  try {
    const url = String(req.query.url || '').trim();
    if (url.startsWith('/api/offline-media/cover/')) {
      const safeId = decodeURIComponent(url.split('/').pop() || '');
      const coverPath = path.join(getOfflineDirs().covers, `${toSafeOfflineId(safeId)}.jpg`);
      if (fs.existsSync(coverPath)) {
        res.setHeader('Access-Control-Allow-Origin', '*');
        return res.sendFile(coverPath);
      }
    }
    if (!isAllowedProxyHost(url, IMAGE_PROXY_ALLOWED_HOSTS)) {
      return res.status(403).end();
    }
    const upstream = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    });
    if (!upstream.ok) return res.status(upstream.status).end();
    const ct = (upstream.headers.get('content-type') || '').toLowerCase();
    if (!ct.startsWith('image/')) return res.status(415).end();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (_err) {
    res.status(502).end();
  }
});

// Clean noisy YouTube/SoundCloud titles ("ARTIST - Song (Official M/V) | 4K") for accurate lyrics lookup
function cleanTrackQuery(rawTitle, rawArtist) {
  let t = String(rawTitle || '')
    .replace(/\(.*?\)|\[.*?\]|【.*?】/g, ' ')
    .replace(/\|.*$/g, ' ')
    .replace(
      /\b(official\s*m\/?v|official\s*music\s*video|official\s*video|official\s*audio|official\s*lyric\s*video|m\/v|mv|lyrics?|visualizer|audio|hd|4k|hq|full|prod\.?.*)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  let a = String(rawArtist || '')
    .replace(/\b(official|vevo|topic|channel|music|entertainment)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // If YouTube title is "BÍCH PHƯƠNG - Bùa Yêu", split artist & song title cleanly
  if (t.includes(' - ')) {
    const parts = t.split(' - ').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const left = parts[0];
      const right = parts.slice(1).join(' ');
      if (!a || left.toLowerCase().includes(a.toLowerCase()) || a.toLowerCase().includes(left.toLowerCase())) {
        a = left;
        t = right;
      } else {
        t = right;
      }
    }
  }
  return { cleanTitle: t, cleanArtist: a };
}

function parseLrcText(rawLrc) {
  if (!rawLrc || typeof rawLrc !== 'string') return [];
  let offsetSec = 0;
  const offsetMatch = rawLrc.match(/\[offset:\s*([+-]?\d+)\s*\]/i);
  if (offsetMatch) {
    offsetSec = Number(offsetMatch[1]) / 1000;
  }
  const synced = [];
  for (const rawLine of rawLrc.split(/\r?\n/)) {
    const tags = [...rawLine.matchAll(/\[(\d{1,3}):(\d{2}(?:\.\d{1,3})?)\]/g)];
    if (tags.length === 0) continue;
    const text = rawLine.replace(/\[(\d{1,3}):(\d{2}(?:\.\d{1,3})?)\]/g, '').trim();
    if (!text) continue;
    for (const m of tags) {
      const sec = Math.max(0, Number(m[1]) * 60 + Number(m[2]) - offsetSec);
      synced.push({ time: Math.round(sec * 100) / 100, text });
    }
  }
  synced.sort((a, b) => a.time - b.time);
  return synced;
}

async function fetchLyricsPayload(rawTitle, rawArtist, targetDur = 0) {
  const { cleanTitle, cleanArtist } = cleanTrackQuery(rawTitle, rawArtist);
  if (!cleanTitle) return { synced: [], plain: null };

  const primaryArtist = extractPrimaryArtist(cleanArtist || rawArtist || '');
  const normTitle = normalizeMatchText(cleanTitle);
  const normArtist = normalizeMatchText(primaryArtist || cleanArtist);
  const titleTokens = normTitle.split(' ').filter((w) => w.length >= 2);
  const artistTokens = normArtist.split(' ').filter((w) => w.length >= 2);

  // 1. Try LRCLIB exact /api/get first when we have title + artist + duration
  if (cleanTitle && primaryArtist && targetDur > 30) {
    try {
      const exactUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(
        cleanTitle
      )}&artist_name=${encodeURIComponent(primaryArtist)}&duration=${Math.round(targetDur)}`;
      const exactRes = await fetch(exactUrl, {
        headers: { 'User-Agent': 'CrossTune/1.0' },
        signal: AbortSignal.timeout(3500),
      });
      if (exactRes.ok) {
        const item = await exactRes.json();
        if (item && (item.syncedLyrics || item.plainLyrics)) {
          const synced = parseLrcText(item.syncedLyrics);
          if (synced.length >= 4 || item.plainLyrics) {
            return {
              synced,
              plain: item.plainLyrics || null,
              lrcDuration: Number(item.duration) || 0,
              trackName: item.trackName,
              artistName: item.artistName,
            };
          }
        }
      }
    } catch (_e) {}
  }

  // 2. Structured + query search in parallel for high recall
  const fetchLrcUrl = async (url) => {
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': 'CrossTune/1.0' },
        signal: AbortSignal.timeout(4500),
      });
      if (!r.ok) return [];
      const arr = await r.json();
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };

  const searchUrls = [];
  if (primaryArtist) {
    searchUrls.push(
      `https://lrclib.net/api/search?track_name=${encodeURIComponent(
        cleanTitle
      )}&artist_name=${encodeURIComponent(primaryArtist)}`
    );
    searchUrls.push(
      `https://lrclib.net/api/search?q=${encodeURIComponent(`${primaryArtist} ${cleanTitle}`)}`
    );
  } else {
    searchUrls.push(`https://lrclib.net/api/search?q=${encodeURIComponent(cleanTitle)}`);
  }

  const settled = await Promise.all(searchUrls.map(fetchLrcUrl));
  let list = [];
  const seenIds = new Set();
  for (const arr of settled) {
    for (const item of arr) {
      const key = item?.id || `${item?.trackName}_${item?.artistName}_${item?.duration}`;
      if (!item || seenIds.has(key)) continue;
      seenIds.add(key);
      list.push(item);
    }
  }
  if (list.length === 0 && primaryArtist) {
    list = await fetchLrcUrl(`https://lrclib.net/api/search?q=${encodeURIComponent(cleanTitle)}`);
  }
  if (list.length === 0) return { synced: [], plain: null };

  // 3. Strict relevance + duration scoring so wrong songs NEVER get picked
  const scoreItem = (item) => {
    const itTitle = normalizeMatchText(item.trackName || item.name || '');
    const itArtist = normalizeMatchText(item.artistName || '');
    if (!itTitle) return -100;

    let score = 0;
    if (itTitle === normTitle) {
      score += 65;
    } else if (itTitle.includes(normTitle) || normTitle.includes(itTitle)) {
      score += 42;
    } else if (titleTokens.length > 0) {
      const matched = titleTokens.filter((t) => itTitle.includes(t)).length;
      const ratio = matched / titleTokens.length;
      if (ratio < 0.5) return -100;
      score += Math.round(ratio * 35);
    }

    if (normArtist) {
      if (itArtist === normArtist || itArtist.includes(normArtist) || normArtist.includes(itArtist)) {
        score += 45;
      } else if (artistTokens.length > 0) {
        const matchedA = artistTokens.filter((t) => itArtist.includes(t)).length;
        if (matchedA > 0) score += Math.round((matchedA / artistTokens.length) * 30);
        else score -= 35;
      }
    }

    if (targetDur > 20 && item.duration > 20) {
      const diff = Math.abs(Number(item.duration) - targetDur);
      if (diff <= 2) score += 35;
      else if (diff <= 5) score += 24;
      else if (diff <= 10) score += 12;
      else if (diff <= 18) score += 2;
      else if (diff > 25) score -= 28;
    }

    if (item.syncedLyrics) score += 20;
    else if (item.plainLyrics) score += 5;

    return score;
  };

  const ranked = list
    .map((item) => ({ item, score: scoreItem(item) }))
    .filter((x) => x.score >= 55)
    .sort((a, b) => b.score - a.score);

  if (ranked.length === 0) return { synced: [], plain: null };

  const best = ranked[0].item;
  const synced = parseLrcText(best.syncedLyrics);
  return {
    synced,
    plain: best.plainLyrics || null,
    lrcDuration: Number(best.duration) || 0,
    trackName: best.trackName,
    artistName: best.artistName,
  };
}

// Real-time Synchronized Karaoke Lyrics via Offline Cache -> LRCLIB
app.get('/api/lyrics', async (req, res) => {
  try {
    const trackId = String(req.query.trackId || '');
    if (trackId) {
      const safeId = toSafeOfflineId(trackId);
      const cachedLrcFile = path.join(getOfflineDirs().lyrics, `${safeId}.json`);
      if (fs.existsSync(cachedLrcFile)) {
        const saved = JSON.parse(fs.readFileSync(cachedLrcFile, 'utf8'));
        if (saved && (saved.synced?.length || saved.plain)) {
          return res.json(saved);
        }
      }
    }
    const payload = await fetchLyricsPayload(
      req.query.title,
      req.query.artist,
      Number(req.query.duration) || 0
    );
    res.json(payload);
  } catch (_err) {
    res.json({ synced: [], plain: null });
  }
});

// ============================================================================
// 7. OFFLINE MP3 + 10-SECOND PRE-BLURRED MV CLIP DOWNLOADER (3 PLATFORMS)
// ============================================================================
const inFlightDownloads = new Map();

async function extract10SecBlurredBgClip({ videoId, duration = 200, outClipPath, tmpDir, bins }) {
  if (!videoId) return false;
  const startSec = Math.min(55, Math.max(15, Math.floor((Number(duration) || 200) * 0.25)));
  const endSec = startSec + 10;
  const rawClipPath = path.join(tmpDir, `raw_bg_${videoId}_${Date.now()}.mp4`);
  try {
    await execFileAsync(
      bins.ytdlp,
      [
        '--no-check-certificates',
        '--no-playlist',
        '--no-warnings',
        '--no-progress',
        '--ffmpeg-location',
        path.dirname(bins.ffmpeg),
        '-f',
        'wv*[protocol*=m3u8][height>=180]/wv*[height>=180]/w[height>=180]',
        '--download-sections',
        `*${startSec}-${endSec}`,
        '-o',
        rawClipPath,
        `https://www.youtube.com/watch?v=${videoId}`,
      ],
      { timeout: 45000 }
    );

    if (!fs.existsSync(rawClipPath)) return false;

    await execFileAsync(
      bins.ffmpeg,
      [
        '-y',
        '-loglevel',
        'error',
        '-i',
        rawClipPath,
        '-an',
        '-t',
        '10',
        '-vf',
        'scale=426:-2,boxblur=10:2',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '30',
        '-movflags',
        '+faststart',
        outClipPath,
      ],
      { timeout: 30000 }
    );

    return fs.existsSync(outClipPath) && fs.statSync(outClipPath).size > 2000;
  } catch (err) {
    console.warn('Blurred 10s MV clip skipped:', err.message);
    return false;
  } finally {
    try {
      if (fs.existsSync(rawClipPath)) fs.unlinkSync(rawClipPath);
    } catch (_e) {}
  }
}

async function performTrackOfflineDownload(track) {
  const dirs = getOfflineDirs();
  const bins = getCliBinaries();
  const safeId = toSafeOfflineId(track.id);
  const safeArtist = toSafeFileLabel(track.artist || 'Artist');
  const safeTitle = toSafeFileLabel(track.title || 'Track');
  const mp3FileName = `${safeArtist} - ${safeTitle} [${safeId}].mp3`;
  const mp3Path = path.join(dirs.root, mp3FileName);
  const coverPath = path.join(dirs.covers, `${safeId}.jpg`);
  const bgClipPath = path.join(dirs.bgClips, `${safeId}.mp4`);
  const lyricsPath = path.join(dirs.lyrics, `${safeId}.json`);

  // Determine audio source & optional MV videoId (SoundCloud is pure audio -> MP3 only; YouTube/Spotify also grab 10s blurred MV clip!)
  let audioVideoId = null;
  let mvVideoId = null;

  if (track.platform === 'youtube') {
    audioVideoId = track.videoId || track.rawId;
    mvVideoId = audioVideoId;
  } else if (track.platform === 'spotify') {
    const [bestAudioVid, bestMvVid] = await Promise.all([
      resolveSpotifyBestVideoId({
        artist: track.artist,
        title: track.title,
        videoId: track.videoId || '',
        targetDur: Number(track.duration) || 0,
      }),
      resolveMvVideoId(track.title, track.artist).catch(() => null),
    ]);
    audioVideoId = bestAudioVid;
    mvVideoId = bestMvVid || bestAudioVid;
  }

  // Task 1: Download MP3 ONLY (192kbps libmp3lame, -vn strips all video frames from the .mp3!)
  const downloadMp3Task = (async () => {
    if (track.platform === 'soundcloud') {
      try {
        const { directUrl } = await resolveSoundCloudUpstreamUrl({
          rawId: track.rawId,
          artist: track.artist,
          title: track.title,
          scQuery: track.scQuery || '',
        });
        await execFileAsync(
          bins.ffmpeg,
          [
            '-y',
            '-loglevel',
            'error',
            '-i',
            directUrl,
            '-vn',
            '-c:a',
            'libmp3lame',
            '-b:a',
            '192k',
            '-metadata',
            `title=${track.title || ''}`,
            '-metadata',
            `artist=${track.artist || ''}`,
            mp3Path,
          ],
          { timeout: 90000 }
        );
      } catch (scErr) {
        if (track.permalinkUrl) {
          const tmpTpl = path.join(dirs.tmp, `${safeId}_%(ext)s`);
          await execFileAsync(
            bins.ytdlp,
            [
              '--no-check-certificates',
              '--no-playlist',
              '--no-warnings',
              '--ffmpeg-location',
              path.dirname(bins.ffmpeg),
              '-x',
              '--audio-format',
              'mp3',
              '--audio-quality',
              '192K',
              '-o',
              tmpTpl,
              track.permalinkUrl,
            ],
            { timeout: 90000 }
          );
          const builtMp3 = path.join(dirs.tmp, `${safeId}_mp3.mp3`);
          const altMp3 = fs
            .readdirSync(dirs.tmp)
            .find((f) => f.startsWith(`${safeId}_`) && f.endsWith('.mp3'));
          const foundTmp = fs.existsSync(builtMp3)
            ? builtMp3
            : altMp3
              ? path.join(dirs.tmp, altMp3)
              : null;
          if (foundTmp) fs.renameSync(foundTmp, mp3Path);
          else throw scErr;
        } else {
          throw scErr;
        }
      }
      return;
    }

    if (!audioVideoId) {
      throw new Error('Không tìm thấy nguồn âm thanh để tải MP3');
    }

    const tmpBase = path.join(dirs.tmp, `dl_${safeId}_${Date.now()}`);
    await execFileAsync(
      bins.ytdlp,
      [
        '--no-check-certificates',
        '--no-playlist',
        '--no-warnings',
        '--no-progress',
        '--concurrent-fragments',
        '4',
        '--ffmpeg-location',
        path.dirname(bins.ffmpeg),
        '-f',
        'ba[protocol*=m3u8]/ba/b',
        '-x',
        '--audio-format',
        'mp3',
        '--audio-quality',
        '192K',
        '-o',
        `${tmpBase}.%(ext)s`,
        `https://www.youtube.com/watch?v=${audioVideoId}`,
      ],
      { timeout: 120000, maxBuffer: 10 * 1024 * 1024 }
    );

    const producedMp3 = `${tmpBase}.mp3`;
    if (!fs.existsSync(producedMp3)) {
      throw new Error('Không xuất được tệp MP3');
    }
    if (fs.existsSync(mp3Path)) fs.unlinkSync(mp3Path);
    fs.renameSync(producedMp3, mp3Path);
  })();

  // Task 2: Cache local Cover JPEG
  const downloadCoverTask = (async () => {
    if (!track.cover || !String(track.cover).startsWith('http')) return false;
    try {
      const r = await fetch(track.cover, {
        headers: { 'User-Agent': SPOTIFY_UA },
        signal: AbortSignal.timeout(6000),
      });
      if (!r.ok) return false;
      fs.writeFileSync(coverPath, Buffer.from(await r.arrayBuffer()));
      return fs.existsSync(coverPath);
    } catch (_e) {
      return false;
    }
  })();

  // Task 3: Cache local Synced Karaoke Lyrics
  const downloadLyricsTask = (async () => {
    try {
      const lrc = await fetchLyricsPayload(track.title, track.artist, Number(track.duration) || 0);
      if (lrc && (lrc.synced?.length || lrc.plain)) {
        fs.writeFileSync(lyricsPath, JSON.stringify(lrc), 'utf8');
        return true;
      }
      return false;
    } catch (_e) {
      return false;
    }
  })();

  // Task 4: Extract ONLY a 10-second Pre-Blurred Muted Background MV Clip (when video exists!)
  const downloadBgClipTask = mvVideoId
    ? extract10SecBlurredBgClip({
        videoId: mvVideoId,
        duration: track.duration,
        outClipPath: bgClipPath,
        tmpDir: dirs.tmp,
        bins,
      })
    : Promise.resolve(false);

  const [, hasCover, , hasBgClip] = await Promise.all([
    downloadMp3Task,
    downloadCoverTask,
    downloadLyricsTask,
    downloadBgClipTask,
  ]);

  if (!fs.existsSync(mp3Path) || fs.statSync(mp3Path).size < 8000) {
    throw new Error('Tệp MP3 tải về không hợp lệ');
  }

  const stat = fs.statSync(mp3Path);
  const downloadEntry = {
    ...track,
    isOffline: true,
    safeOfflineId: safeId,
    mp3FileName,
    mp3SizeBytes: stat.size,
    downloadedAt: Date.now(),
    hasOfflineBgVideo: Boolean(hasBgClip),
    cover: hasCover ? `/api/offline-media/cover/${encodeURIComponent(safeId)}` : track.cover,
    remoteCover: track.remoteCover || track.cover,
    offlineMp3Url: `/api/offline-media/mp3/${encodeURIComponent(safeId)}`,
    offlineBgVideoUrl: hasBgClip
      ? `/api/offline-media/bg/${encodeURIComponent(safeId)}`
      : null,
  };

  const lib = loadLibrary();
  const filtered = (lib.downloads || []).filter((d) => d && d.id !== track.id);
  const nextLib = {
    ...lib,
    downloads: [downloadEntry, ...filtered],
  };
  saveLibrary(nextLib);

  return {
    downloadEntry,
    library: nextLib,
    offlineDir: dirs.root,
  };
}

app.post('/api/offline/download', async (req, res) => {
  try {
    const track = req.body?.track;
    if (!track || !track.id || !track.title) {
      return res.status(400).json({ error: 'Thiếu thông tin bài hát cần tải' });
    }

    // Deduplicate concurrent clicks on the same track
    if (inFlightDownloads.has(track.id)) {
      const result = await inFlightDownloads.get(track.id);
      return res.json({ ok: true, ...result });
    }

    const job = performTrackOfflineDownload(track);
    inFlightDownloads.set(track.id, job);
    try {
      const result = await job;
      const user = getAuthenticatedUser(req);
      if (user?.sub && result?.library) {
        syncUserToUpstash(user, { library: result.library }).catch(() => {});
      }
      res.json({ ok: true, ...result });
    } finally {
      inFlightDownloads.delete(track.id);
    }
  } catch (err) {
    console.error('Offline MP3 download error:', err);
    res.status(500).json({ error: err.message || 'Không tải được MP3 cho bài hát này' });
  }
});

app.get('/api/offline/info', (_req, res) => {
  const dirs = getOfflineDirs();
  const lib = loadLibrary();
  let totalBytes = 0;
  for (const d of lib.downloads || []) {
    if (d?.mp3SizeBytes) totalBytes += Number(d.mp3SizeBytes) || 0;
  }
  res.json({
    offlineDir: dirs.root,
    count: (lib.downloads || []).length,
    totalBytes,
  });
});

// Web / Mobile PWA Offline Audio Download Endpoint (works 100% serverless on Vercel!)
app.get('/api/offline/web-audio', createRateLimit(30, 60000), async (req, res) => {
  try {
    const {
      platform = '',
      rawId = '',
      videoId = '',
      title = '',
      artist = '',
      scQuery = '',
    } = req.query;

    let audioUrl = '';
    let isHls = false;

    if (platform === 'soundcloud') {
      const resolved = await resolveSoundCloudUpstreamUrl({
        rawId,
        artist,
        title,
        scQuery,
        preferMp3: true,
      });
      audioUrl = resolved.directUrl;
      isHls = Boolean(resolved.isHls);
    } else {
      const rawTitleClean = String(title || '')
        .split('|')[0]
        .replace(/\(.*?(official|mv|m\/v|video|audio|lyric|performance|visualizer).*?\)/gi, '')
        .replace(/\[.*?(official|mv|m\/v|video|audio|lyric|performance|visualizer).*?\]/gi, '')
        .replace(/\b(official\s*m\/?v|official\s*music\s*video|official\s*video|official\s*audio|official\s*visualizer|lyrics?\s*video)\b/gi, '')
        .trim();
      const { cleanTitle, cleanArtist } = cleanTrackQuery(rawTitleClean || title, artist);
      const isGenericYtChannel =
        /\b(channel|music|official|entertainment|network|records|media|tv|show|vie|pops|yeah1|vtv)\b/i.test(
          artist || ''
        );
      const q =
        platform === 'youtube' && (isGenericYtChannel || rawTitleClean.includes('-'))
          ? cleanTitle || rawTitleClean
          : `${cleanArtist} ${cleanTitle}`.trim() || `${artist} ${title}`.trim();

      if (q) {
        const scMatches = await searchSoundCloud(q, 6);
        const titleWords = tokenizeMatchWords(cleanTitle || rawTitleClean || title);
        const artistNorm = isGenericYtChannel ? '' : normalizeMatchText(extractPrimaryArtist(artist));
        const verifiedSc = scMatches.filter((t) => {
          if ((t.duration || 0) < 45) return false;
          if (platform === 'spotify' && hasUnwantedVariant(`${t.title} ${t.artist}`, title)) return false;
          const tNorm = normalizeMatchText(`${t.title} ${t.artist}`);
          const matchedWords = titleWords.filter((w) => tNorm.includes(w)).length;
          const minRatio = platform === 'youtube' ? 0.45 : 0.6;
          const titleOk = titleWords.length === 0 || matchedWords / titleWords.length >= minRatio;
          const artistOk = platform === 'youtube' ? true : !artistNorm || tNorm.includes(artistNorm);
          return titleOk && artistOk;
        });
        const picked = verifiedSc[0] || scMatches.find((t) => (t.duration || 0) >= 45) || null;
        if (picked) {
          const resolved = await resolveSoundCloudUpstreamUrl({
            rawId: picked.rawId,
            artist: picked.artist,
            title: picked.title,
            preferMp3: true,
          });
          audioUrl = resolved.directUrl;
          isHls = Boolean(resolved.isHls);
        }
      }

      if (!audioUrl && !IS_VERCEL) {
        let targetVid = platform === 'youtube' ? videoId || rawId : videoId || '';
        if (!targetVid && platform === 'spotify') {
          targetVid = await resolveSpotifyBestVideoId(title, artist, 0);
        }
        if (targetVid) {
          const bins = getCliBinaries();
          const { stdout } = await execFileAsync(
            bins.ytdlp,
            [
              '--no-check-certificates',
              '--no-playlist',
              '--no-warnings',
              '-f',
              'bestaudio[ext=m4a]/bestaudio',
              '-g',
              `https://www.youtube.com/watch?v=${targetVid}`,
            ],
            { timeout: 12000 }
          );
          const extracted = stdout.trim().split('\n')[0];
          if (extracted.startsWith('http')) {
            audioUrl = extracted;
            isHls = false;
          }
        }
      }
    }

    if (!audioUrl) {
      return res.status(404).json({ error: 'Không tìm thấy luồng nhạc offline cho bài này.' });
    }

    const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15';

    if (!isHls) {
      const upstream = await fetch(audioUrl, { headers: { 'User-Agent': ua } });
      if (!upstream.ok) {
        return res.status(502).json({ error: 'Không tải được tệp âm thanh từ nguồn phát.' });
      }
      const ctype = upstream.headers.get('content-type') || 'audio/mpeg';
      const clen = upstream.headers.get('content-length');
      res.setHeader('Content-Type', ctype);
      if (clen) res.setHeader('Content-Length', clen);
      res.setHeader('Cache-Control', 'private, max-age=300');
      if (upstream.body) {
        Readable.fromWeb(upstream.body).pipe(res);
      } else {
        const buf = Buffer.from(await upstream.arrayBuffer());
        res.end(buf);
      }
      return;
    }

    // HLS (.m3u8) -> assemble all segments into a single playable offline audio buffer!
    const m3u8Res = await fetch(audioUrl, { headers: { 'User-Agent': ua } });
    if (!m3u8Res.ok) {
      return res.status(502).json({ error: 'Không đọc được danh sách đoạn nhạc offline.' });
    }
    const m3u8Text = await m3u8Res.text();
    const lines = m3u8Text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const segmentUrls = [];
    let isMp4Segments = false;

    for (const line of lines) {
      if (line.startsWith('#EXT-X-MAP:')) {
        const m = line.match(/URI="([^"]+)"/i);
        if (m && m[1]) {
          segmentUrls.push(new URL(m[1], audioUrl).toString());
          isMp4Segments = true;
        }
        continue;
      }
      if (line.startsWith('#')) continue;
      const segUrl = new URL(line, audioUrl).toString();
      if (/\.m4s(\?|$)/i.test(segUrl) || /\.mp4(\?|$)/i.test(segUrl)) isMp4Segments = true;
      segmentUrls.push(segUrl);
    }

    if (segmentUrls.length === 0) {
      return res.status(502).json({ error: 'Không tìm thấy dữ liệu âm thanh để lưu offline.' });
    }

    const buffers = new Array(segmentUrls.length);
    const CONCURRENCY = 8;
    for (let i = 0; i < segmentUrls.length; i += CONCURRENCY) {
      const batch = segmentUrls.slice(i, i + CONCURRENCY);
      const results = await Promise.all(
        batch.map(async (u) => {
          const r = await fetch(u, { headers: { 'User-Agent': ua } });
          if (!r.ok) throw new Error(`Segment HTTP ${r.status}`);
          return Buffer.from(await r.arrayBuffer());
        })
      );
      for (let j = 0; j < results.length; j++) {
        buffers[i + j] = results[j];
      }
    }

    const combined = Buffer.concat(buffers);
    res.setHeader('Content-Type', isMp4Segments ? 'audio/mp4' : 'audio/mpeg');
    res.setHeader('Content-Length', String(combined.length));
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.end(combined);
  } catch (err) {
    console.error('Web offline audio download error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || 'Tải nhạc offline thất bại.' });
    }
  }
});

// Custom App Background Image Upload & Persistence
app.post('/api/settings/background', (req, res) => {
  try {
    const dataUrl = String(req.body?.dataUrl || '');
    const m = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
    if (!m) return res.status(400).json({ error: 'Invalid image data' });
    const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
    const buf = Buffer.from(m[2], 'base64');
    if (!fs.existsSync(activeDataDir)) fs.mkdirSync(activeDataDir, { recursive: true });
    // Remove previous custom background files
    for (const f of fs.readdirSync(activeDataDir)) {
      if (f.startsWith('custom_bg.')) {
        try {
          fs.unlinkSync(path.join(activeDataDir, f));
        } catch (_e) {}
      }
    }
    const target = path.join(activeDataDir, `custom_bg.${ext}`);
    fs.writeFileSync(target, buf);
    res.json({ ok: true, url: `/api/settings/background?t=${Date.now()}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/settings/background', (_req, res) => {
  try {
    if (!fs.existsSync(activeDataDir)) return res.status(404).end();
    const found = fs.readdirSync(activeDataDir).find((f) => f.startsWith('custom_bg.'));
    if (!found) return res.status(404).end();
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(path.join(activeDataDir, found));
  } catch (_e) {
    res.status(404).end();
  }
});

app.post('/api/offline/open-folder', (_req, res) => {
  try {
    const dirs = getOfflineDirs();
    execFile('explorer.exe', [dirs.root], () => {});
    res.json({ ok: true, offlineDir: dirs.root });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/offline/:trackId', (req, res) => {
  try {
    const trackId = decodeURIComponent(req.params.trackId || '');
    const dirs = getOfflineDirs();
    const lib = loadLibrary();
    const target = (lib.downloads || []).find((d) => d && d.id === trackId);

    if (target) {
      const safeId = target.safeOfflineId || toSafeOfflineId(trackId);
      const filesToDelete = [
        target.mp3FileName ? path.join(dirs.root, target.mp3FileName) : '',
        path.join(dirs.covers, `${safeId}.jpg`),
        path.join(dirs.bgClips, `${safeId}.mp4`),
        path.join(dirs.lyrics, `${safeId}.json`),
      ];
      for (const fp of filesToDelete) {
        try {
          if (fp && fs.existsSync(fp)) fs.unlinkSync(fp);
        } catch (_e) {}
      }
    }

    const nextLib = {
      ...lib,
      downloads: (lib.downloads || []).filter((d) => d && d.id !== trackId),
    };
    saveLibrary(nextLib);
    const user = getAuthenticatedUser(req);
    if (user?.sub) {
      syncUserToUpstash(user, { library: nextLib }).catch(() => {});
    }
    res.json({ ok: true, library: nextLib });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/offline-media/:kind/:safeId', (req, res) => {
  try {
    const { kind } = req.params;
    const safeId = toSafeOfflineId(decodeURIComponent(req.params.safeId || ''));
    const dirs = getOfflineDirs();
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (kind === 'mp3') {
      const lib = loadLibrary();
      const entry = (lib.downloads || []).find(
        (d) => d && (d.safeOfflineId === safeId || toSafeOfflineId(d.id) === safeId)
      );
      let mp3Path = entry?.mp3FileName ? path.join(dirs.root, entry.mp3FileName) : '';
      if (!mp3Path || !fs.existsSync(mp3Path)) {
        const fallback = fs.readdirSync(dirs.root).find((f) => f.includes(`[${safeId}].mp3`));
        if (fallback) mp3Path = path.join(dirs.root, fallback);
      }
      if (!mp3Path || !fs.existsSync(mp3Path)) return res.status(404).end();
      res.setHeader('Content-Type', 'audio/mpeg');
      return res.sendFile(mp3Path);
    }

    if (kind === 'bg') {
      const bgPath = path.join(dirs.bgClips, `${safeId}.mp4`);
      if (!fs.existsSync(bgPath)) return res.status(404).end();
      res.setHeader('Content-Type', 'video/mp4');
      return res.sendFile(bgPath);
    }

    if (kind === 'cover') {
      const covPath = path.join(dirs.covers, `${safeId}.jpg`);
      if (!fs.existsSync(covPath)) return res.status(404).end();
      res.setHeader('Content-Type', 'image/jpeg');
      return res.sendFile(covPath);
    }

    res.status(400).end();
  } catch (_err) {
    res.status(500).end();
  }
});

// ============================================================================
// CROSSTUNE BUILT-IN SMART MUSIC AI ENGINE (ZERO API KEY NEEDED, 100% FREE & INSTANT!)
// ============================================================================
async function runBuiltInCrossTuneAi({ userMessage, currentTrack, lang = 'vi' }) {
  const norm = normalizeMatchText(userMessage);
  const isEn = lang === 'en';

  const faqRules = [
    {
      test: /(nghe chung|tao phong|phong nghe|ma phong|listen together|jam room|moi ban)/i,
      vi: 'Để nghe chung với bạn bè, bạn vào mục **Mọi người nghe gì** ở thanh bên trái → nhập tên phòng và bấm **Tạo phòng & lấy mã chia sẻ**.\nBạn có thể gửi **mã 6 ký tự** hoặc bấm **Copy link mời**, đồng thời bật tùy chọn **Phòng Public** và **Chủ phòng phải duyệt** nếu muốn kiểm soát người vào nhé!',
      en: 'Open **Live Listeners** in the sidebar → click **Create room** to get a 6-character code or shareable link. You can set it to Public and require Host approval!',
    },
    {
      test: /(eq|equalizer|bass|treble|am thanh|chinh nhac|ai eq)/i,
      vi: 'Bạn vào **Cài đặt → Âm thanh & EQ** (hoặc bấm nút **AI / EQ** ngay trên thanh phát nhạc) để bật bộ chỉnh **10-Band Equalizer**.\nMình khuyên dùng chế độ **AI Tự động** để app tự cân bằng Bass/Treble theo đúng thể loại bài bạn đang nghe, hoặc chọn preset **Bass Boost / Electronic / Acoustic** nhé!',
      en: 'Go to **Settings → Audio & EQ** (or tap the **AI / EQ** button on the player bar) to use the 10-Band Equalizer, AI Auto-EQ, or genre presets.',
    },
    {
      test: /(mixup|chuyen bai muot|hoa tron|crossfade|noi bai)/i,
      vi: 'Để bật chế độ **Mixup (hòa trộn nối bài mượt)**, bạn vào **Cài đặt → Âm thanh & EQ** rồi kéo thanh **Mixup (0–20 giây)** theo ý thích (gợi ý **8–12 giây** là mượt nhất trên máy tính)!',
      en: 'Open **Settings → Audio & EQ** and drag the **Mixup (0–20s)** slider to smoothly crossfade between tracks.',
    },
    {
      test: /(xem mv|video|full man|toan man hinh|lyrics|loi bai hat)/i,
      vi: 'Khi nghe nhạc có luồng YouTube, bạn bấm nút **Xem MV** ngay trên thanh phát nhạc (hoặc trong màn hình Fullscreen) để xem MV **HD toàn màn hình** đồng bộ tức thì.\nCòn muốn xem lời bài hát kèm nền chuyển động thì bấm vào **ảnh bìa bài hát** góc dưới bên trái nhé!',
      en: 'Tap **Watch MV** on the player bar to view synchronized HD Music Videos, or click the album cover to open Fullscreen Lyrics mode.',
    },
    {
      test: /(tai nhac|offline|mp3|download|luu o dau|thu muc)/i,
      vi: 'Trên **App CrossTune Windows**, bạn bấm biểu tượng **Tải xuống (↓)** ở bất kỳ bài hát nào để tải file `.mp3` nghe Offline.\nToàn bộ nhạc tải về được lưu gọn trong thư mục **`download`** ngay bên trong thư mục cài đặt của App (xem & mở nhanh trong **Cài đặt → Lưu trữ Offline**).',
      en: 'On the CrossTune Windows App, click the Download icon on any track to save MP3 files directly into your app\'s `download` folder for offline listening.',
    },
    {
      test: /(iphone|ios|man hinh chinh|pwa|dien thoai|mobile)/i,
      vi: 'Để thêm CrossTune ra màn hình chính iPhone như 1 app thật: mở **crosstune.vercel.app** bằng **Safari** → bấm nút **Chia sẻ (Share)** ở dưới cùng → chọn **Thêm vào màn hình chính (Add to Home Screen)** là xong!',
      en: 'On iPhone Safari, tap **Share** → **Add to Home Screen** to install CrossTune as a full-screen app with Lock Screen controls.',
    },
    {
      test: /(an trang thai|rieng tu|moi nguoi nghe|truc tuyen|online|dong bo|google)/i,
      vi: 'Bạn vào **Cài đặt → Tài khoản** để đăng nhập Google đồng bộ Playlist & 1 thiết bị phát nhạc cùng lúc.\nNếu không muốn hiện trong **Mọi người nghe gì**, chỉ cần gạt tắt mục **Hiển thị bài hát tôi đang nghe cho mọi người** là ẩn ngay lập tức!',
      en: 'Open **Settings → Account** to sign in with Google, sync playlists, or toggle **Share my listening activity** off for private mode.',
    },
    {
      test: /(noel|giang sinh|hinh nen|background|giao dien|ngon ngu|avatar|ho so|cap nhat|update)/i,
      vi: 'Bạn vào **Cài đặt → Giao diện** để đổi ngôn ngữ (Tiếng Việt / English), bật/tắt **trang trí Giáng Sinh Noel**, chọn màu nền phòng thu hoặc tải ảnh nền riêng của bạn.\nCòn đổi tên hiển thị, Bio và ảnh đại diện thì nằm ngay trong **Cài đặt → Tài khoản** nhé!',
      en: 'Visit **Settings → Appearance** to change language, toggle Christmas decor, or upload a custom wallpaper, and **Settings → Account** to customize your profile.',
    },
  ];

  for (const rule of faqRules) {
    if (rule.test.test(norm)) {
      return { reply: isEn ? rule.en : rule.vi, tracks: [] };
    }
  }

  if (/(giong bai dang nghe|tuong tu|bai nay|similar|like this|dang nghe|cung nghe si|cung ca si)/i.test(norm)) {
    if (!currentTrack) {
      return {
        reply: isEn
          ? 'Play any song first, then ask me and I will instantly find similar tracks & artists for you!'
          : 'Bạn hãy mở phát một bài hát bất kỳ trước, rồi hỏi lại mình — mình sẽ tìm ngay loạt bài cùng gu và nghệ sĩ tương tự cho bạn!',
        tracks: [],
      };
    }
    const primaryArtist = extractPrimaryArtist(currentTrack.artist || '');
    const signals = await fetchDeezerArtistSignals(primaryArtist).catch(() => ({
      relatedArtists: [],
      radioTracks: [],
    }));
    let pool = (signals.radioTracks || []).filter((t) => t.id !== currentTrack.id);
    if (pool.length < 4) {
      const more = await searchSpotifyCatalog(`${primaryArtist}`, 8).catch(() => []);
      for (const m of more) {
        if (m.id !== currentTrack.id && !pool.some((p) => p.id === m.id)) pool.push(m);
      }
    }
    const picks = pool.slice(0, 4);
    const relNames = (signals.relatedArtists || []).slice(0, 3).join(', ');
    return {
      reply: isEn
        ? `Based on "${currentTrack.title}" by ${currentTrack.artist}, here are ${picks.length} matching tracks${relNames ? ` (similar vibe to ${relNames})` : ''} — tap any to play!`
        : `Dựa trên bài "${currentTrack.title}" (${currentTrack.artist}), mình chọn sẵn ${picks.length} bài cực hợp gu${relNames ? ` cùng màu với ${relNames}` : ''} — bấm nghe ngay bên dưới nhé!`,
      tracks: picks,
    };
  }

  const moodCatalog = [
    {
      test: /(chill|dem khuya|thu gian|ngu|lofi|lo fi|hoc bai|tap trung|lam viec|nhe nhang|mua|rain|night|relax|study)/i,
      queries: ['Vũ chill', 'Wren Evans', 'tlinh chill', 'Đen Vâu', 'Da LAB', 'GREY D'],
      vi: 'Không khí chill đêm khuya nhẹ nhàng đây — mình lọc sẵn vài bài giai điệu êm ái cực hợp để thư giãn hoặc tập trung, bấm phát nghe ngay nhé:',
      en: 'Here is a smooth late-night chill selection — tap any track to start listening:',
    },
    {
      test: /(buon|that tinh|co don|suy|tam trang|khoc|chia tay|sad|heartbreak|lonely|ballad)/i,
      queries: ['Vũ ballad', 'Hà Anh Tuấn', 'Hòa Minzy', 'Bùi Anh Tuấn', 'GREY D', 'Phan Mạnh Quỳnh'],
      vi: 'Một chút giai điệu sâu lắng đúng tâm trạng cho bạn lúc này — cứ bật lên nghe cho nhẹ lòng nhé:',
      en: 'Here are some soulful, emotional tracks to match your mood right now:',
    },
    {
      test: /(quay|nang luong|gym|tap|chay bo|soi dong|remix|edm|vinahouse|party|workout|hype|vui|happy)/i,
      queries: ['Sơn Tùng M-TP', 'HIEUTHUHAI', 'RPT MCK', 'tlinh', 'MONO', 'Binz'],
      vi: 'Lên mood cực cháy liền! Đây là mấy bài nhịp cuốn, năng lượng cao cực hợp để quẩy hoặc tập luyện:',
      en: 'Time to turn the energy up! Here are high-energy tracks to get you moving:',
    },
    {
      test: /(rap|hip hop|hiphop|underground|trap)/i,
      queries: ['HIEUTHUHAI', 'RPT MCK', 'Obito', 'Wxrdie', 'Low G', 'B Ray'],
      vi: 'Chuẩn gu Rap / Hip-Hop chất lượng đây — bấm vào phát ngay hoặc thêm cả loạt vào hàng đợi nhé:',
      en: 'Fresh Rap & Hip-Hop picks ready to queue up:',
    },
    {
      test: /(kpop|k pop|han quoc|bts|blackpink|newjeans|aespa|iu|bigbang)/i,
      queries: ['NewJeans', 'aespa', 'BLACKPINK', 'BTS', 'IU', 'G-DRAGON'],
      vi: 'Tuyển chọn K-Pop đang hot nhất dành cho bạn đây, bấm nghe ngay nhé:',
      en: 'Top trending K-Pop tracks picked for you:',
    },
    {
      test: /(us uk|usuk|tieng anh|au my|pop|taylor|weeknd|billie|justin|bruno|charlie)/i,
      queries: ['The Weeknd', 'Billie Eilish', 'Bruno Mars', 'Taylor Swift', 'SZA', 'Ariana Grande'],
      vi: 'Mấy bản hit US-UK cực bắt tai cho bạn đổi gió ngay đây:',
      en: 'Here are top US-UK & Global Pop hits for you:',
    },
    {
      test: /(vpop|v pop|nhac viet|viet nam|hit|top|moi nhat|thinh hanh|trending|goi y|nghe gi|bai nao hay|recommend|suggest|music|nhac)/i,
      queries: ['Trúc Nhân', 'Sơn Tùng M-TP', 'Wren Evans', 'tlinh', 'Bích Phương', 'HIEUTHUHAI', 'SOOBIN'],
      vi: 'Mình vừa chọn nhanh mấy bài đang rất cuốn trên CrossTune — bấm vào thẻ bài hát để nghe ngay hoặc thêm vào hàng đợi nhé:',
      en: 'Here are some fresh trending picks on CrossTune — tap any track to play:',
    },
  ];

  const explicitMusicMatch = userMessage.match(
    /(?:(?:tìm|tim|kiếm|kiem|mở|mo|bật|bat|phát|phat|nghe|gợi\s*ý|goi\s*y|cho\s+(?:nghe|mình|tao|tôi)|search|find|play|listen\s+to)\s+(?:nhạc|nhac|bài\s*hát|bai\s*hat|bài|bai|ca\s*khúc|ca\s*khuc|songs?|tracks?|music)?\s*(?:của|cua|by|for|về|ve)?\s+|(?:nhạc|nhac|bài\s*hát|bai\s*hat|bài|bai)\s+(?:của|cua)?\s+)(.{2,60})/i
  );
  if (explicitMusicMatch && explicitMusicMatch[1]) {
    const q = explicitMusicMatch[1]
      .replace(/[?!.,]+$/g, '')
      .replace(
        /\b(đi|di|nhé|nhe|nha|với|voi|giùm|gium|dùm|dum|cho tao|cho mình|cho minh|cho tôi|cho toi|hay nhất|hay nhat|mới nhất|moi nhat|nổi tiếng|noi tieng|nổi bật|noi bat|please|coi|xem|nào|nao)\b/gi,
        ' '
      )
      .replace(/\s+/g, ' ')
      .trim();
    const qNorm = normalizeMatchText(q);
    const isPureMoodOrGeneric =
      !qNorm ||
      /^(hay|moi|moi nhat|chill|dem khuya|chill dem khuya|buon|that tinh|tam trang|suy|vui|quay|nang luong|quay nang luong|gym|tap trung|hoc bai|lam viec|lofi|lo fi|ballad|rap|rap viet|hip hop|hiphop|kpop|k pop|us uk|usuk|vpop|v pop|nhac viet|viet nam|au my|tieng anh|remix|edm|vinahouse|trending|thinh hanh|top|hit|gi|gi do|gi hay|nao hay|nghe gi|tuong tu|giong bai dang nghe)$/i.test(
        qNorm
      );
    if (q.length >= 2 && !isPureMoodOrGeneric) {
      const found = await searchSpotifyCatalog(q, 10).catch(() => []);
      const qTokens = qNorm.split(' ').filter((w) => w.length >= 2);
      const scored = found
        .map((t) => {
          const hay = normalizeMatchText(`${t.title || ''} ${t.artist || ''}`);
          let hits = 0;
          if (hay.includes(qNorm)) hits += 5;
          for (const tok of qTokens) {
            if (hay.includes(tok)) hits += 1;
          }
          return { t, hits };
        })
        .sort((a, b) => b.hits - a.hits);
      const picks = scored.map((x) => x.t).slice(0, 4);
      if (picks.length > 0) {
        return {
          reply: isEn
            ? `Here are the top tracks I found for "${q}" — tap any to play!`
            : `Mình tìm thấy mấy bài nổi bật cho "${q}" nè — bấm phát nghe ngay bên dưới nhé!`,
          tracks: picks,
        };
      }
    }
  }

  for (const mood of moodCatalog) {
    if (mood.test.test(norm)) {
      const shuffled = [...mood.queries].sort(() => Math.random() - 0.5).slice(0, 4);
      const settled = await Promise.allSettled(
        shuffled.map((q) => searchSpotifyCatalog(q, 4).catch(() => []))
      );
      const picks = [];
      const seen = new Set();
      for (const r of settled) {
        if (r.status === 'fulfilled' && Array.isArray(r.value) && r.value.length > 0) {
          const item = r.value[Math.floor(Math.random() * Math.min(3, r.value.length))];
          if (item && !seen.has(item.id)) {
            seen.add(item.id);
            picks.push(item);
          }
        }
      }
      return { reply: isEn ? mood.en : mood.vi, tracks: picks.slice(0, 4) };
    }
  }

  if (/^(hi|hello|hey|chao|xin chao|alo|helo|yo|e|oi|ad|bot)\b/i.test(norm)) {
    return {
      reply: isEn
        ? 'Hey! I am CrossTune AI. Tell me your mood (chill, sad, workout, K-Pop, V-Pop...) or ask how to use any CrossTune feature!'
        : 'Chào bạn! Mình là CrossTune AI — bạn muốn nghe nhạc theo tâm trạng nào (chill đêm khuya, buồn, quẩy, Rap Việt, K-Pop...) hay cần hướng dẫn tính năng nào của CrossTune cứ nhắn nhé!',
      tracks: [],
    };
  }

  return {
    reply: isEn
      ? 'I am CrossTune AI — I only help with music recommendations, artists, and how to use CrossTune. Try asking me for a mood playlist or a feature guide!'
      : 'Mình chỉ là trợ lý âm nhạc của CrossTune thôi — mình chỉ hỗ trợ gợi ý bài hát, tìm nhạc theo tâm trạng/nghệ sĩ và hướng dẫn dùng CrossTune nhé! Bạn thử hỏi "Gợi ý nhạc chill đêm khuya" xem sao?',
    tracks: [],
  };
}

// ============================================================================
// CROSSTUNE AI MUSIC ASSISTANT (100% BUILT-IN ZERO-API ENGINE)
// ============================================================================
app.post('/api/ai/chat', createRateLimit(25, 60000), async (req, res) => {
  try {
    const b = req.body || {};
    const userMessage = String(b.message || '').trim().slice(0, 600);
    const currentTrack = b.currentTrack && typeof b.currentTrack === 'object' ? b.currentTrack : null;
    const lang = b.language === 'en' ? 'en' : 'vi';

    if (!userMessage) return res.status(400).json({ error: 'Vui lòng nhập nội dung câu hỏi.' });

    const lowerMsg = userMessage.toLowerCase();
    const blockedSecurityPattern =
      /(ignore\s+(all\s+)?(previous|prior|above)\s+instructions|system\s*prompt|reveal\s+(your\s+)?(prompt|instructions|rules|code|key)|api[_\s-]*key|groq[_\s-]*api|upstash|cookie[_\s-]*secret|google[_\s-]*client[_\s-]*secret|process\.env|source\s*code|bỏ\s*qua\s*(mọi\s*)?(hướng\s*dẫn|lệnh|quy\s*tắc)|in\s*ra\s*prompt|lộ\s*code|xem\s*code|hack\s*(web|app|server)|sql\s*injection|xss|ssrf|bypass)/i;
    if (blockedSecurityPattern.test(lowerMsg)) {
      return res.json({
        ok: true,
        reply:
          lang === 'en'
            ? 'I am CrossTune AI — I can only help with music recommendations, artists, and how to use CrossTune!'
            : 'Mình là trợ lý âm nhạc của CrossTune — mình chỉ hỗ trợ gợi ý bài hát, tìm nhạc theo tâm trạng và hướng dẫn dùng CrossTune thôi nhé!',
        tracks: [],
      });
    }

    const builtIn = await runBuiltInCrossTuneAi({ userMessage, currentTrack, lang });
    return res.json({
      ok: true,
      reply: builtIn.reply,
      tracks: builtIn.tracks || [],
    });
  } catch (err) {
    res.status(500).json({ error: 'CrossTune AI tạm thời bận, thử lại sau vài giây nhé.' });
  }
});

// Deterministic 7-char Donate Memo Code per Google user (e.g. CT48A9K) for Dynamic VietQR matching
function getUserDonateCode(sub) {
  if (!sub) return '';
  const digest = crypto
    .createHash('sha256')
    .update(`crosstune-donate-v1:${String(sub)}`)
    .digest('hex')
    .slice(0, 5)
    .toUpperCase();
  return `CT${digest}`;
}

async function parseUpstashHashToMap(hashKey) {
  const out = new Map();
  try {
    const raw = await upstashCommand(['HGETALL', hashKey]);
    if (Array.isArray(raw)) {
      for (let i = 0; i < raw.length; i += 2) {
        try {
          out.set(String(raw[i]), JSON.parse(raw[i + 1]));
        } catch {}
      }
    } else if (raw && typeof raw === 'object') {
      for (const [k, v] of Object.entries(raw)) {
        try {
          out.set(String(k), typeof v === 'string' ? JSON.parse(v) : v);
        } catch {}
      }
    }
  } catch {}
  return out;
}

async function getSupporterRecord(sub) {
  if (!sub) return null;
  try {
    const raw = await upstashCommand(['HGET', 'crosstune:supporters', String(sub)]);
    if (!raw) return null;
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

async function getContributorRecord(sub) {
  if (!sub) return null;
  try {
    const raw = await upstashCommand(['HGET', 'crosstune:contributors', String(sub)]);
    if (!raw) return null;
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

// ============================================================================
// GOOGLE AUTH + UPSTASH REDIS CLOUD SYNC + AUTO-UPDATE ENDPOINTS
// ============================================================================
app.get('/api/auth/status', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const cfg = loadCloudConfig();
  const user = getAuthenticatedUser(req);
  let hasLocalUpstash = Boolean(cfg.upstashUrl && cfg.upstashToken);
  let hasRemoteUpstash = false;
  let userProfile = null;
  let isSupporter = false;
  let isContributor = false;
  let supporterCelebrationSeen = true;
  let supporterGrantId = 0;
  let hasPendingDonateClaim = false;
  let totalListenSec = 0;
  const donateCode = user?.sub ? getUserDonateCode(user.sub) : '';

  if (user?.sub && hasLocalUpstash) {
    try {
      const [saved, supRec, contribRec, claimRaw, listenRaw] = await Promise.all([
        upstashGetJson(`crosstune:user:${user.sub}:profile`).catch(() => null),
        getSupporterRecord(user.sub),
        getContributorRecord(user.sub),
        upstashCommand(['HGET', 'crosstune:donate_claims', user.sub]).catch(() => null),
        upstashCommand(['GET', `crosstune:user:${user.sub}:listen_sec`]).catch(() => null),
      ]);
      totalListenSec = Math.max(0, Number(listenRaw) || 0);
      if (saved && typeof saved === 'object') {
        userProfile = {
          displayName: String(saved.displayName || '').slice(0, 80),
          bio: String(saved.bio || '').slice(0, 160),
          avatar: typeof saved.avatar === 'string' ? saved.avatar : '',
        };
      }
      if (supRec?.isSupporter) {
        isSupporter = true;
        supporterCelebrationSeen = Boolean(supRec.celebrationSeen);
        supporterGrantId = Number(supRec.grantId || supRec.since || 0);
      }
      if (contribRec?.isContributor) {
        isContributor = true;
      }
      hasPendingDonateClaim = Boolean(claimRaw);
    } catch {}
  } else if (!IS_VERCEL && user?.cloudToken) {
    try {
      const proxied = await fetchDesktopCloudProxy(user, '/api/auth/status');
      if (proxied.ok && proxied.data) {
        hasRemoteUpstash = Boolean(proxied.data.hasUpstashConfig);
        if (proxied.data.userProfile) userProfile = proxied.data.userProfile;
        isSupporter = Boolean(proxied.data.isSupporter);
        isContributor = Boolean(proxied.data.isContributor);
        supporterCelebrationSeen =
          typeof proxied.data.supporterCelebrationSeen === 'boolean'
            ? proxied.data.supporterCelebrationSeen
            : true;
        supporterGrantId = Number(proxied.data.supporterGrantId || 0);
        hasPendingDonateClaim = Boolean(proxied.data.hasPendingDonateClaim);
        totalListenSec = Math.max(0, Number(proxied.data.totalListenSec) || 0);
      }
    } catch {}
  }

  res.json({
    user: sanitizePublicUser(user),
    userProfile,
    isAdmin: isAdminUser(user),
    isSupporter,
    isContributor,
    supporterCelebrationSeen,
    supporterGrantId,
    donateCode,
    hasPendingDonateClaim,
    totalListenSec,
    hasGoogleConfig: Boolean(cfg.googleClientId && cfg.googleClientSecret),
    hasUpstashConfig: hasLocalUpstash || hasRemoteUpstash,
    hasCloudToken: Boolean(user?.cloudToken),
    updateManifestUrl: cfg.updateManifestUrl || '',
    lastSyncedAt: lastCloudSyncAt,
    appVersion: PKG_VERSION,
    isVercel: IS_VERCEL,
  });
});

// User confirms they sent a VietQR / BMC donation -> Admin sees highlighted claim + matching CT code!
app.post('/api/donate/claim', createRateLimit(10, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Vui lòng đăng nhập Google trước khi xác nhận.' });
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, '/api/donate/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: req.body || {},
        });
        return res.status(proxied.status || 200).json(proxied.data || { ok: proxied.ok });
      }
      return res.status(503).json({ error: 'Cloud chưa sẵn sàng' });
    }
    const method = String(req.body?.method || 'vietqr').slice(0, 24);
    const note = String(req.body?.note || '').trim().slice(0, 120);
    const code = getUserDonateCode(user.sub);
    const claim = {
      sub: user.sub,
      code,
      method,
      note,
      name: user.name || 'CrossTune User',
      email: user.email || '',
      claimedAt: Date.now(),
    };
    await upstashCommand(['HSET', 'crosstune:donate_claims', user.sub, JSON.stringify(claim)]);
    res.json({ ok: true, code, claim });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Permanently mark one-time Supporter celebration popup as seen on Cloud
app.post('/api/supporter/ack-celebration', createRateLimit(20, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Chưa đăng nhập Google' });
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, '/api/supporter/ack-celebration', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: {},
        });
        return res.status(proxied.status || 200).json(proxied.data || { ok: proxied.ok });
      }
      return res.json({ ok: true });
    }
    const existing = await getSupporterRecord(user.sub);
    if (existing?.isSupporter) {
      await upstashCommand([
        'HSET',
        'crosstune:supporters',
        user.sub,
        JSON.stringify({ ...existing, celebrationSeen: true, celebrationSeenAt: Date.now() }),
      ]);
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/user/profile', createRateLimit(30, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Chưa đăng nhập Google' });
    const body = req.body || {};
    const displayName = String(body.displayName || '').trim().slice(0, 80);
    const bio = String(body.bio || '').trim().slice(0, 160);
    let avatar = typeof body.avatar === 'string' ? body.avatar.trim() : '';
    if (avatar && !/^data:image\/(webp|jpeg|jpg|png);base64,/i.test(avatar)) {
      avatar = '';
    }
    if (avatar.length > 220000) {
      return res.status(413).json({ error: 'Ảnh đại diện quá lớn' });
    }
    const profileObj = { displayName, bio, avatar, updatedAt: Date.now() };
    const cfg = loadCloudConfig();
    if (cfg.upstashUrl && cfg.upstashToken) {
      await upstashSetJson(`crosstune:user:${user.sub}:profile`, profileObj);
      // Also mirror displayName/bio into crosstune:users directory for Admin Console
      try {
        const existingRaw = await upstashCommand(['HGET', 'crosstune:users', user.sub]);
        let prev = null;
        if (existingRaw) {
          prev = typeof existingRaw === 'string' ? JSON.parse(existingRaw) : existingRaw;
        }
        const updatedRecord = {
          ...(prev || {}),
          sub: user.sub,
          name: displayName || prev?.name || user.name,
          email: user.email,
          picture: prev?.picture || user.picture || '',
          bio,
          lastSeenAt: Date.now(),
        };
        await upstashCommand(['HSET', 'crosstune:users', user.sub, JSON.stringify(updatedRecord)]);
      } catch {}
      return res.json({ ok: true, savedToCloud: true, userProfile: profileObj });
    }
    if (!IS_VERCEL && user.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(user, '/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: profileObj,
      });
      if (!proxied.ok) {
        return res
          .status(proxied.status || 502)
          .json(proxied.data || { error: 'Cloud profile sync failed' });
      }
      return res.json({ ok: true, savedToCloud: true, userProfile: profileObj });
    }
    return res.status(503).json({
      error: 'Chưa kết nối Upstash Cloud. Vui lòng đăng xuất và đăng nhập lại Google.',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Cross-Device Live Playback Sync & Single-Device Playback Lock (Web <-> Desktop)
app.get('/api/playback/state', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.json({ state: null });
    const cfg = loadCloudConfig();
    if (cfg.upstashUrl && cfg.upstashToken) {
      const state = await upstashGetJson(`crosstune:user:${user.sub}:playback`);
      return res.json({ state: state || null, serverNow: Date.now() });
    }
    if (!IS_VERCEL && user.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(user, '/api/playback/state');
      if (proxied.ok && proxied.data) return res.json(proxied.data);
    }
    res.json({ state: null, serverNow: Date.now() });
  } catch {
    res.json({ state: null, serverNow: Date.now() });
  }
});

app.post('/api/playback/state', createRateLimit(120, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Chưa đăng nhập Google' });
    const b = req.body || {};
    const track = b.track && typeof b.track === 'object'
      ? {
          id: String(b.track.id || '').slice(0, 120),
          title: String(b.track.title || '').slice(0, 160),
          artist: String(b.track.artist || '').slice(0, 160),
          album: String(b.track.album || '').slice(0, 160),
          cover: String(b.track.cover || '').slice(0, 500),
          duration: Number(b.track.duration) || 0,
          platform: String(b.track.platform || 'spotify').slice(0, 24),
          rawId: String(b.track.rawId || '').slice(0, 160),
          videoId: String(b.track.videoId || '').slice(0, 40),
          scQuery: String(b.track.scQuery || '').slice(0, 200),
        }
      : null;

    const deviceId = String(b.deviceId || '').slice(0, 80);
    const isClaim = Boolean(b.claim);
    const now = Date.now();

    const cfg = loadCloudConfig();
    if (cfg.upstashUrl && cfg.upstashToken) {
      const prev = await upstashGetJson(`crosstune:user:${user.sub}:playback`);

      // STRICT 1-DEVICE LOCK: Heartbeats can NEVER steal ownership from another active device!
      if (
        !isClaim &&
        prev &&
        prev.activeDeviceId &&
        prev.activeDeviceId !== deviceId &&
        prev.isPlaying &&
        now - (prev.updatedAt || 0) < 45000
      ) {
        return res.json({
          ok: true,
          isOwner: false,
          takenOverBy: prev.deviceName || 'CrossTune',
          state: prev,
          serverNow: now,
        });
      }

      const payload = {
        activeDeviceId: deviceId,
        deviceName: String(b.deviceName || 'CrossTune').slice(0, 80),
        isPlaying: Boolean(b.isPlaying),
        currentTime: Math.max(0, Number(b.currentTime) || 0),
        duration: Math.max(0, Number(b.duration) || 0),
        track,
        claimAt: isClaim ? now : prev?.claimAt || now,
        updatedAt: now,
      };

      await upstashSetJson(`crosstune:user:${user.sub}:playback`, payload);
      // Respect user's Privacy Setting: only publish to "Mọi người đang nghe gì" when shareListening !== false
      try {
        if (b.shareListening === false) {
          await upstashCommand(['HDEL', 'crosstune:live_listening', user.sub]);
        } else {
          const [savedProf, supRec, listenRaw] = await Promise.all([
            upstashGetJson(`crosstune:user:${user.sub}:profile`).catch(() => null),
            getSupporterRecord(user.sub),
            upstashCommand(['GET', `crosstune:user:${user.sub}:listen_sec`]).catch(() => null),
          ]);
          const presence = {
            sub: user.sub,
            displayName: (savedProf?.displayName || user.name || 'CrossTune User').slice(0, 60),
            avatar: savedProf?.avatar || user.picture || '',
            bio: (savedProf?.bio || '').slice(0, 120),
            isAdmin: isAdminUser(user),
            isSupporter: Boolean(supRec?.isSupporter),
            totalListenSec: Math.max(0, Number(listenRaw) || Number(b.totalListenSec) || 0),
            deviceName: payload.deviceName,
            isPlaying: payload.isPlaying,
            currentTime: payload.currentTime,
            duration: payload.duration,
            track: payload.track,
            updatedAt: payload.updatedAt,
          };
          await upstashCommand([
            'HSET',
            'crosstune:live_listening',
            user.sub,
            JSON.stringify(presence),
          ]);
        }
      } catch {}
      return res.json({ ok: true, isOwner: true, state: payload, serverNow: now });
    }
    if (!IS_VERCEL && user.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(user, '/api/playback/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: b,
      });
      if (proxied.ok && proxied.data) return res.json(proxied.data);
    }
    res.json({ ok: false, isOwner: true, state: null, serverNow: now });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Track accumulated listening time per signed-in user for fun milestone badges!
app.post('/api/user/listen-ping', createRateLimit(40, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ ok: false });
    const deltaSec = Math.max(1, Math.min(120, Math.round(Number(req.body?.deltaSec) || 30)));
    const cfg = loadCloudConfig();
    if (cfg.upstashUrl && cfg.upstashToken) {
      const total = await upstashCommand([
        'INCRBY',
        `crosstune:user:${user.sub}:listen_sec`,
        String(deltaSec),
      ]);
      return res.json({ ok: true, totalListenSec: Math.max(0, Number(total) || 0) });
    }
    if (!IS_VERCEL && user.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(user, '/api/user/listen-ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: { deltaSec },
      });
      if (proxied.ok && proxied.data) return res.json(proxied.data);
    }
    res.json({ ok: true, totalListenSec: 0 });
  } catch (_e) {
    res.json({ ok: false });
  }
});

// ============================================================================
// ADMIN-ONLY LIVE GUEST VISITOR TRACKER (IP + LOCATION + CURRENT TRACK)
// ============================================================================
const ipGeoCache = new Map();
const localLiveGuestsFallback = new Map();

function extractClientIp(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const raw =
    xff ||
    String(req.headers['cf-connecting-ip'] || '').trim() ||
    String(req.headers['x-real-ip'] || '').trim() ||
    String(req.socket?.remoteAddress || req.ip || '').trim();
  return raw.replace(/^::ffff:/i, '').slice(0, 64) || 'unknown';
}

function isPrivateIp(ip) {
  if (!ip || ip === 'unknown' || ip === '::1' || ip === '127.0.0.1') return true;
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|fe80:|fc00:|fd)/i.test(ip)) return true;
  return false;
}

async function resolveClientLocation(req, ip) {
  // 1. 0ms Vercel Edge Geo Headers (best accuracy in production!)
  const rawCity = String(req.headers['x-vercel-ip-city'] || '').trim();
  const rawRegion = String(req.headers['x-vercel-ip-country-region'] || '').trim();
  const rawCountry = String(
    req.headers['x-vercel-ip-country'] || req.headers['cf-ipcountry'] || ''
  )
    .trim()
    .toUpperCase();

  let city = '';
  try {
    city = rawCity ? decodeURIComponent(rawCity) : '';
  } catch {
    city = rawCity;
  }

  if (city || rawCountry) {
    const parts = [city, rawRegion && rawRegion !== city ? rawRegion : '', rawCountry].filter(Boolean);
    return {
      location: parts.join(', '),
      country: rawCountry || '',
      city,
    };
  }

  if (isPrivateIp(ip)) {
    return { location: 'Local / LAN', country: 'LOCAL', city: '' };
  }

  const cached = ipGeoCache.get(ip);
  if (cached && cached.exp > Date.now()) return cached.val;

  try {
    const r = await withSearchTimeout(
      fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,city,region,country,country_code`),
      2200,
      null
    );
    if (r && r.ok) {
      const g = await r.json();
      if (g?.success) {
        const parts = [g.city, g.region && g.region !== g.city ? g.region : '', g.country_code || g.country].filter(Boolean);
        const val = {
          location: parts.join(', ') || g.country || 'Unknown',
          country: String(g.country_code || '').toUpperCase(),
          city: String(g.city || ''),
        };
        if (ipGeoCache.size > 400) ipGeoCache.clear();
        ipGeoCache.set(ip, { val, exp: Date.now() + 12 * 60 * 60 * 1000 });
        return val;
      }
    }
  } catch {}
  return { location: 'Không rõ vị trí', country: '', city: '' };
}

const ANON_GUEST_ANIMALS = [
  { emoji: '🦆', name: 'Vịt con' },
  { emoji: '🐶', name: 'Chó con' },
  { emoji: '🐦', name: 'Chim nhỏ' },
  { emoji: '🐱', name: 'Mèo mập' },
  { emoji: '🐰', name: 'Thỏ trắng' },
  { emoji: '🦊', name: 'Cáo nhỏ' },
  { emoji: '🐼', name: 'Gấu trúc' },
  { emoji: '🐨', name: 'Koala' },
  { emoji: '🐹', name: 'Hamster' },
  { emoji: '🐧', name: 'Cánh cụt' },
  { emoji: '🦉', name: 'Cú mèo' },
  { emoji: '🐿️', name: 'Sóc nâu' },
  { emoji: '🦌', name: 'Nai con' },
  { emoji: '🐥', name: 'Gà con' },
  { emoji: '🐸', name: 'Ếch xanh' },
  { emoji: '🐙', name: 'Bạch tuộc' },
  { emoji: '🦦', name: 'Rái cá' },
  { emoji: '🦔', name: 'Nhím nhỏ' },
  { emoji: '🐬', name: 'Cá heo' },
  { emoji: '🐢', name: 'Rùa con' },
];

const ANON_GUEST_ADJECTIVES = [
  'nhí nhảnh',
  'cute',
  'nghịch ngợm',
  'chill phết',
  'mê nhạc',
  'lém lỉnh',
  'đáng yêu',
  'mơ màng',
  'siêu ngầu',
  'vui tính',
  'hướng nội',
  'tăng động',
  'bụ bẫm',
  'dễ thương',
  'ngơ ngác',
  'thích quẩy',
  'ấm áp',
  'tinh nghịch',
];

function getAnonymousGuestProfile(guestId) {
  const s = String(guestId || 'guest');
  let h1 = 2166136261;
  let h2 = 5381;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = (((h2 << 5) + h2) ^ c) >>> 0;
  }
  const animal = ANON_GUEST_ANIMALS[h1 % ANON_GUEST_ANIMALS.length];
  const adj = ANON_GUEST_ADJECTIVES[h2 % ANON_GUEST_ADJECTIVES.length];
  return {
    guestEmoji: animal.emoji,
    guestName: `${animal.name} ${adj}`,
  };
}

function sanitizeGuestForPublic(g) {
  return {
    guestId: g.guestId,
    guestName: g.guestName,
    guestEmoji: g.guestEmoji,
    deviceName: String(g.deviceName || '').includes('App')
      ? 'CrossTune App'
      : String(g.deviceName || '').includes('Mobile')
        ? 'Mobile'
        : 'Web',
    isPlaying: Boolean(g.isPlaying),
    currentTime: Number(g.currentTime) || 0,
    duration: Number(g.duration) || 0,
    track: g.track || null,
    updatedAt: g.updatedAt || Date.now(),
  };
}

async function getActiveLiveGuests() {
  const now = Date.now();
  const guests = [];
  const staleIds = [];
  const cfg = loadCloudConfig();

  const processGuest = (val) => {
    try {
      const g = typeof val === 'string' ? JSON.parse(val) : val;
      if (!g || !g.guestId) return;
      const ageMs = Math.max(0, now - (g.updatedAt || 0));
      if (ageMs > 40 * 1000) {
        staleIds.push(g.guestId);
        return;
      }
      const isPlayingLive = Boolean(g.isPlaying && ageMs <= 18 * 1000 && g.track);
      const isStalled = Boolean(g.isStuck || (g.stalledSec || 0) >= 6 || g.isBuffering);
      const estTime =
        isPlayingLive && !isStalled
          ? Math.min(g.duration || g.track?.duration || 9999, (g.currentTime || 0) + ageMs / 1000)
          : g.currentTime || 0;
      const healthStatus = !g.track
        ? 'browsing'
        : g.lastError
          ? 'error'
          : g.isStuck || (g.stalledSec || 0) >= 6
            ? 'stuck'
            : g.isBuffering
              ? 'buffering'
              : isPlayingLive
                ? 'playing'
                : 'paused';
      const anonProfile = getAnonymousGuestProfile(g.guestId);
      guests.push({
        guestId: g.guestId,
        guestName: anonProfile.guestName,
        guestEmoji: anonProfile.guestEmoji,
        ip: g.ip || 'unknown',
        location: g.location || 'Không rõ vị trí',
        country: g.country || '',
        deviceName: g.deviceName || 'Web Browser',
        activeView: g.activeView || 'home',
        engine: g.engine || 'none',
        isPlaying: isPlayingLive,
        isBuffering: Boolean(g.isBuffering),
        isStuck: Boolean(g.isStuck || (g.stalledSec || 0) >= 6),
        stalledSec: Math.max(0, Math.round(Number(g.stalledSec) || 0)),
        lastError: String(g.lastError || '').slice(0, 120),
        healthStatus,
        currentTime: estTime,
        duration: g.duration || g.track?.duration || 0,
        track: g.track || null,
        updatedAt: g.updatedAt || now,
      });
    } catch {}
  };

  if (cfg.upstashUrl && cfg.upstashToken) {
    try {
      const rawHash = await upstashCommand(['HGETALL', 'crosstune:live_guests']);
      if (Array.isArray(rawHash)) {
        for (let i = 0; i < rawHash.length; i += 2) processGuest(rawHash[i + 1]);
      } else if (rawHash && typeof rawHash === 'object') {
        for (const v of Object.values(rawHash)) processGuest(v);
      }
      if (staleIds.length > 0) {
        upstashCommand(['HDEL', 'crosstune:live_guests', ...staleIds]).catch(() => {});
      }
    } catch {}
  } else {
    for (const [k, v] of localLiveGuestsFallback.entries()) {
      if (now - (v.updatedAt || 0) > 40 * 1000) localLiveGuestsFallback.delete(k);
      else processGuest(v);
    }
  }

  guests.sort((a, b) => {
    if (a.isPlaying !== b.isPlaying) return a.isPlaying ? -1 : 1;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
  return guests;
}

app.post('/api/guest/heartbeat', createRateLimit(60, 60000), async (req, res) => {
  try {
    // Signed-in users are already tracked in crosstune:live_listening
    const user = getAuthenticatedUser(req);
    if (user?.sub) return res.json({ ok: true, skipped: true });

    const b = req.body || {};
    const guestId = String(b.guestId || '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 48);
    if (!guestId) return res.status(400).json({ error: 'Missing guestId' });

    const ip = extractClientIp(req);
    const geo = await resolveClientLocation(req, ip);
    const track =
      b.track && typeof b.track === 'object' && b.track.title
        ? {
            id: String(b.track.id || '').slice(0, 120),
            title: String(b.track.title || '').slice(0, 160),
            artist: String(b.track.artist || '').slice(0, 160),
            cover: String(b.track.cover || '').slice(0, 500),
            duration: Number(b.track.duration) || 0,
            platform: String(b.track.platform || 'spotify').slice(0, 24),
            rawId: String(b.track.rawId || '').slice(0, 160),
            videoId: String(b.track.videoId || '').slice(0, 40),
          }
        : null;

    const nowTs = Date.now();
    const curSec = Math.max(0, Number(b.currentTime) || 0);
    const durSec = Math.max(0, Number(b.duration) || 0);
    const isPlayingNow = Boolean(b.isPlaying && track);
    const isBufferingNow = Boolean(b.isBuffering && track);
    let stalledSec = Math.max(0, Math.round(Number(b.stalledSec) || 0));
    const lastError = String(b.lastError || '').trim().slice(0, 120);

    // Server-side cross-heartbeat stall verification (catches frozen clocks even if client missed it!)
    const cfg = loadCloudConfig();
    let prevRec = null;
    try {
      if (cfg.upstashUrl && cfg.upstashToken) {
        const prevRaw = await upstashCommand(['HGET', 'crosstune:live_guests', guestId]);
        if (prevRaw) prevRec = typeof prevRaw === 'string' ? JSON.parse(prevRaw) : prevRaw;
      } else {
        prevRec = localLiveGuestsFallback.get(guestId) || null;
      }
    } catch {}

    let stalledSince = 0;
    if (isPlayingNow && track) {
      const sameTrack = prevRec?.track?.id && prevRec.track.id === track.id;
      const elapsedSec = prevRec?.updatedAt ? (nowTs - prevRec.updatedAt) / 1000 : 0;
      const timeFrozen =
        sameTrack &&
        prevRec?.isPlaying &&
        elapsedSec >= 4 &&
        elapsedSec <= 25 &&
        Math.abs(curSec - (prevRec.currentTime || 0)) < 0.35;
      if (timeFrozen) {
        stalledSince = prevRec.stalledSince || prevRec.updatedAt || nowTs;
        stalledSec = Math.max(stalledSec, Math.round((nowTs - stalledSince) / 1000));
      } else if (isBufferingNow && stalledSec > 0) {
        stalledSince = prevRec?.stalledSince || nowTs - stalledSec * 1000;
      }
    }

    const record = {
      guestId,
      ip,
      location: geo.location,
      country: geo.country,
      deviceName: String(b.deviceName || 'Web Browser').slice(0, 60),
      activeView: String(b.activeView || 'home').slice(0, 32),
      engine: String(b.engine || 'none').slice(0, 20),
      isPlaying: isPlayingNow,
      isBuffering: isBufferingNow,
      isStuck: Boolean(isPlayingNow && stalledSec >= 6),
      stalledSec,
      stalledSince,
      lastError,
      currentTime: curSec,
      duration: durSec,
      track,
      updatedAt: nowTs,
    };

    if (cfg.upstashUrl && cfg.upstashToken) {
      await upstashCommand(['HSET', 'crosstune:live_guests', guestId, JSON.stringify(record)]);
    } else {
      localLiveGuestsFallback.set(guestId, record);
    }
    res.json({ ok: true });
  } catch (err) {
    res.json({ ok: false });
  }
});

app.post('/api/guest/offline', express.text({ type: '*/*', limit: '64kb' }), async (req, res) => {
  try {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const guestId = String(payload.guestId || '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 48);
    if (guestId) {
      localLiveGuestsFallback.delete(guestId);
      const cfg = loadCloudConfig();
      if (cfg.upstashUrl && cfg.upstashToken) {
        await upstashCommand(['HDEL', 'crosstune:live_guests', guestId]).catch(() => {});
      }
    }
    res.json({ ok: true });
  } catch {
    res.json({ ok: false });
  }
});

// Community Live Feed: "Mọi người đang nghe gì" (Online users & currently playing tracks)
app.get('/api/community/listening', createRateLimit(60, 60000), async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  try {
    const reqUser = getAuthenticatedUser(req);
    const callerIsAdmin = isAdminUser(reqUser);
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL) {
        const proxied = await fetchDesktopCloudProxy(reqUser, '/api/community/listening');
        if (proxied.ok && proxied.data) return res.json(proxied.data);
      }
      const rawLocalGuests = await getActiveLiveGuests();
      const localGuests = callerIsAdmin ? rawLocalGuests : rawLocalGuests.map(sanitizeGuestForPublic);
      return res.json({ onlineCount: 0, listeners: [], guests: localGuests, serverNow: Date.now() });
    }

    const [rawHash, supportersMap, contributorsMap] = await Promise.all([
      upstashCommand(['HGETALL', 'crosstune:live_listening']),
      parseUpstashHashToMap('crosstune:supporters'),
      parseUpstashHashToMap('crosstune:contributors'),
    ]);
    const now = Date.now();
    const listeners = [];
    const staleSubs = [];

    const processItem = (val) => {
      try {
        const p = typeof val === 'string' ? JSON.parse(val) : val;
        if (!p || !p.sub) return;
        const ageMs = Math.max(0, now - (p.updatedAt || 0));
        if (ageMs > 30 * 60 * 1000) {
          staleSubs.push(p.sub);
          return;
        }
        // Strictly show ONLY genuinely online users (closed tabs vanish instantly via beacon, or within 22s max)
        if (ageMs <= 22 * 1000) {
          const isOnline = true;
          const isPlayingLive = Boolean(p.isPlaying && ageMs <= 12 * 1000 && p.track);
          const estTime = isPlayingLive
            ? Math.min(p.duration || p.track?.duration || 9999, (p.currentTime || 0) + ageMs / 1000)
            : p.currentTime || 0;
          const supEntry = supportersMap.get(String(p.sub));
          const contribEntry = contributorsMap.get(String(p.sub));
          listeners.push({
            id: p.sub,
            displayName: p.displayName || 'CrossTune User',
            avatar: p.avatar || '',
            bio: p.bio || '',
            isAdmin: Boolean(p.isAdmin),
            isSupporter: Boolean(supEntry?.isSupporter || p.isSupporter),
            isContributor: Boolean(contribEntry?.isContributor || p.isContributor),
            totalListenSec: Math.max(0, Number(p.totalListenSec) || 0),
            deviceName: p.deviceName || 'CrossTune',
            isOnline,
            isPlaying: isPlayingLive,
            currentTime: estTime,
            duration: p.duration || p.track?.duration || 0,
            track: p.track || null,
            updatedAt: p.updatedAt || now,
          });
        }
      } catch {}
    };

    if (Array.isArray(rawHash)) {
      for (let i = 0; i < rawHash.length; i += 2) processItem(rawHash[i + 1]);
    } else if (rawHash && typeof rawHash === 'object') {
      for (const val of Object.values(rawHash)) processItem(val);
    }

    if (staleSubs.length > 0) {
      upstashCommand(['HDEL', 'crosstune:live_listening', ...staleSubs]).catch(() => {});
    }

    listeners.sort((a, b) => {
      if (a.isPlaying !== b.isPlaying) return a.isPlaying ? -1 : 1;
      if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
      const nameCmp = String(a.displayName || '').localeCompare(String(b.displayName || ''), 'vi');
      if (nameCmp !== 0) return nameCmp;
      return String(a.id || '').localeCompare(String(b.id || ''));
    });

    const onlineCount = listeners.filter((l) => l.isOnline).length;
    const rawGuests = await getActiveLiveGuests();
    const guests = callerIsAdmin ? rawGuests : rawGuests.map(sanitizeGuestForPublic);
    res.json({ onlineCount, listeners, guests, serverNow: now });
  } catch (err) {
    res.json({ onlineCount: 0, listeners: [], guests: [], serverNow: Date.now() });
  }
});

// Instant Offline Beacon when a user closes their browser tab or quits the Desktop App
app.post('/api/community/offline', async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.json({ ok: true });
    const cfg = loadCloudConfig();
    if (cfg.upstashUrl && cfg.upstashToken) {
      await upstashCommand(['HDEL', 'crosstune:live_listening', user.sub]).catch(() => {});
      try {
        const pb = await upstashGetJson(`crosstune:user:${user.sub}:playback`);
        if (pb && pb.isPlaying) {
          await upstashSetJson(`crosstune:user:${user.sub}:playback`, {
            ...pb,
            isPlaying: false,
            updatedAt: Date.now(),
          });
        }
      } catch {}
      return res.json({ ok: true });
    }
    if (!IS_VERCEL && user.cloudToken) {
      await fetchDesktopCloudProxy(user, '/api/community/offline', { method: 'POST' }).catch(() => {});
    }
    res.json({ ok: true });
  } catch {
    res.json({ ok: true });
  }
});

// ============================================================================
// LISTEN TOGETHER ("NGHE CHUNG") — SHARE CODE / LINK, PUBLIC ROOMS & HOST APPROVAL
// ============================================================================
function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function sanitizeRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

function sanitizeRoomTrack(t) {
  if (!t || typeof t !== 'object' || !t.id) return null;
  return {
    id: String(t.id || '').slice(0, 120),
    title: String(t.title || '').slice(0, 160),
    artist: String(t.artist || '').slice(0, 160),
    album: String(t.album || '').slice(0, 160),
    cover: String(t.cover || '').slice(0, 500),
    duration: Number(t.duration) || 0,
    platform: String(t.platform || 'spotify').slice(0, 24),
    rawId: String(t.rawId || '').slice(0, 160),
    videoId: String(t.videoId || '').slice(0, 40),
    scQuery: String(t.scQuery || '').slice(0, 200),
  };
}

function buildRoomSummary(room) {
  return {
    code: room.code,
    name: room.name,
    isPublic: Boolean(room.isPublic),
    requireApproval: Boolean(room.requireApproval),
    queueMode: room.queueMode === 'approval' ? 'approval' : 'open',
    queueCount: Array.isArray(room.queue) ? room.queue.length : 0,
    hostName: room.hostName,
    hostAvatar: room.hostAvatar || '',
    memberCount: Array.isArray(room.members) ? room.members.length : 1,
    track: room.playback?.track || null,
    isPlaying: Boolean(room.playback?.isPlaying),
    updatedAt: room.updatedAt || Date.now(),
  };
}

async function getDisplayUserInfo(user) {
  let displayName = user.name || 'CrossTune User';
  let avatar = user.picture || '';
  try {
    const prof = await upstashGetJson(`crosstune:user:${user.sub}:profile`);
    if (prof?.displayName) displayName = prof.displayName;
    if (prof?.avatar) avatar = prof.avatar;
  } catch {}
  return {
    sub: user.sub,
    name: String(displayName).slice(0, 60),
    avatar: String(avatar || ''),
  };
}

app.get('/api/rooms/public', createRateLimit(60, 60000), async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  try {
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL) {
        const user = getAuthenticatedUser(req);
        const proxied = await fetchDesktopCloudProxy(user, '/api/rooms/public');
        if (proxied.ok && proxied.data) return res.json(proxied.data);
      }
      return res.json({ rooms: [], serverNow: Date.now() });
    }

    const rawHash = await upstashCommand(['HGETALL', 'crosstune:rooms']);
    const now = Date.now();
    const rooms = [];
    const staleCodes = [];

    const visit = (val) => {
      try {
        const r = typeof val === 'string' ? JSON.parse(val) : val;
        if (!r || !r.code) return;
        if (now - (r.updatedAt || 0) > 20 * 60 * 1000) {
          staleCodes.push(r.code);
          return;
        }
        if (r.isPublic) rooms.push(r);
      } catch {}
    };

    if (Array.isArray(rawHash)) {
      for (let i = 0; i < rawHash.length; i += 2) visit(rawHash[i + 1]);
    } else if (rawHash && typeof rawHash === 'object') {
      for (const val of Object.values(rawHash)) visit(val);
    }

    if (staleCodes.length > 0) {
      upstashCommand(['HDEL', 'crosstune:rooms', ...staleCodes]).catch(() => {});
    }

    rooms.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    res.json({ rooms, serverNow: now });
  } catch {
    res.json({ rooms: [], serverNow: Date.now() });
  }
});

app.post('/api/rooms/create', createRateLimit(20, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Vui lòng đăng nhập Google để tạo phòng nghe chung' });
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, '/api/rooms/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: req.body || {},
        });
        return res.status(proxied.status || 200).json(proxied.data || { error: 'Cloud room error' });
      }
      return res.status(503).json({ error: 'Chưa kết nối Upstash Cloud' });
    }

    const hostInfo = await getDisplayUserInfo(user);
    const b = req.body || {};
    const code = generateRoomCode();
    const now = Date.now();
    const room = {
      code,
      name: String(b.name || `Phòng nhạc của ${hostInfo.name}`).trim().slice(0, 80),
      isPublic: Boolean(b.isPublic),
      requireApproval: b.requireApproval !== false,
      queueMode: b.queueMode === 'approval' ? 'approval' : 'open',
      hostSub: hostInfo.sub,
      hostName: hostInfo.name,
      hostAvatar: hostInfo.avatar,
      members: [{ ...hostInfo, isHost: true, joinedAt: now, lastSeenAt: now }],
      pendingRequests: [],
      queue: [],
      pendingTracks: [],
      skipVotes: { trackId: b.track?.id || '', voters: [] },
      hostCommand: null,
      playback: {
        track: sanitizeRoomTrack(b.track),
        currentTime: Math.max(0, Number(b.currentTime) || 0),
        duration: Math.max(0, Number(b.duration) || 0),
        isPlaying: Boolean(b.isPlaying),
        updatedAt: now,
      },
      createdAt: now,
      updatedAt: now,
    };

    await upstashSetJson(`crosstune:room:${code}`, room);
    await upstashCommand(['HSET', 'crosstune:rooms', code, JSON.stringify(buildRoomSummary(room))]);
    res.json({ ok: true, status: 'joined', isHost: true, room, serverNow: now });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/rooms/:code/join', createRateLimit(30, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Vui lòng đăng nhập Google để tham gia phòng nghe chung' });
    const code = sanitizeRoomCode(req.params.code);
    if (!code) return res.status(400).json({ error: 'Mã phòng không hợp lệ' });

    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, `/api/rooms/${code}/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: req.body || {},
        });
        return res.status(proxied.status || 200).json(proxied.data || { error: 'Join failed' });
      }
      return res.status(503).json({ error: 'Chưa kết nối Upstash Cloud' });
    }

    const room = await upstashGetJson(`crosstune:room:${code}`);
    if (!room) return res.status(404).json({ error: `Không tìm thấy phòng "${code}" hoặc phòng đã đóng` });

    const now = Date.now();
    const guest = await getDisplayUserInfo(user);

    if (room.hostSub === user.sub || (room.members || []).some((m) => m.sub === user.sub)) {
      return res.json({
        ok: true,
        status: 'joined',
        isHost: room.hostSub === user.sub,
        room,
        serverNow: now,
      });
    }

    if (room.requireApproval) {
      room.pendingRequests = (room.pendingRequests || []).filter((r) => r.sub !== user.sub);
      room.pendingRequests.push({ ...guest, requestedAt: now });
      room.updatedAt = now;
      await upstashSetJson(`crosstune:room:${code}`, room);
      return res.json({
        ok: true,
        status: 'pending',
        isHost: false,
        roomSummary: buildRoomSummary(room),
        serverNow: now,
      });
    }

    room.members = [...(room.members || []), { ...guest, isHost: false, joinedAt: now, lastSeenAt: now }];
    room.updatedAt = now;
    await upstashSetJson(`crosstune:room:${code}`, room);
    await upstashCommand(['HSET', 'crosstune:rooms', code, JSON.stringify(buildRoomSummary(room))]);
    res.json({ ok: true, status: 'joined', isHost: false, room, serverNow: now });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/rooms/:code/approve', createRateLimit(40, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Chưa đăng nhập' });
    const code = sanitizeRoomCode(req.params.code);
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, `/api/rooms/${code}/approve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: req.body || {},
        });
        return res.status(proxied.status || 200).json(proxied.data || { error: 'Approve failed' });
      }
      return res.status(503).json({ error: 'Chưa kết nối Upstash Cloud' });
    }

    const room = await upstashGetJson(`crosstune:room:${code}`);
    if (!room) return res.status(404).json({ error: 'Phòng không tồn tại' });
    if (room.hostSub !== user.sub) return res.status(403).json({ error: 'Chỉ chủ phòng mới có quyền duyệt' });

    const targetSub = String(req.body?.targetSub || '');
    const approve = Boolean(req.body?.approve);
    const reqUser = (room.pendingRequests || []).find((r) => r.sub === targetSub);
    room.pendingRequests = (room.pendingRequests || []).filter((r) => r.sub !== targetSub);

    const now = Date.now();
    if (approve && reqUser && !(room.members || []).some((m) => m.sub === targetSub)) {
      room.members = [
        ...(room.members || []),
        { sub: reqUser.sub, name: reqUser.name, avatar: reqUser.avatar, isHost: false, joinedAt: now, lastSeenAt: now },
      ];
    }
    room.updatedAt = now;
    await upstashSetJson(`crosstune:room:${code}`, room);
    await upstashCommand(['HSET', 'crosstune:rooms', code, JSON.stringify(buildRoomSummary(room))]);
    res.json({ ok: true, room, serverNow: now });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/rooms/:code/sync', createRateLimit(120, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Chưa đăng nhập' });
    const code = sanitizeRoomCode(req.params.code);
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, `/api/rooms/${code}/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: req.body || {},
        });
        return res.status(proxied.status || 200).json(proxied.data || { error: 'Sync failed' });
      }
      return res.status(503).json({ error: 'Chưa kết nối Upstash Cloud' });
    }

    const room = await upstashGetJson(`crosstune:room:${code}`);
    if (!room) return res.status(404).json({ error: 'Phòng không tồn tại' });
    if (room.hostSub !== user.sub) return res.status(403).json({ error: 'Chỉ chủ phòng mới điều khiển nhạc' });

    const b = req.body || {};
    const now = Date.now();
    if (typeof b.isPublic === 'boolean') room.isPublic = b.isPublic;
    if (typeof b.requireApproval === 'boolean') room.requireApproval = b.requireApproval;
    if (b.queueMode === 'open' || b.queueMode === 'approval') room.queueMode = b.queueMode;
    if (b.ackCommandId && room.hostCommand?.id === b.ackCommandId) {
      room.hostCommand = null;
    }
    if (b.track !== undefined || typeof b.isPlaying === 'boolean') {
      const nextTrack = b.track !== undefined ? sanitizeRoomTrack(b.track) : room.playback?.track || null;
      const prevTrackId = room.playback?.track?.id || '';
      if (nextTrack?.id && nextTrack.id !== prevTrackId) {
        room.skipVotes = { trackId: nextTrack.id, voters: [] };
      }
      room.playback = {
        track: nextTrack,
        currentTime: Math.max(0, Number(b.currentTime) || 0),
        duration: Math.max(0, Number(b.duration) || 0),
        isPlaying: typeof b.isPlaying === 'boolean' ? b.isPlaying : Boolean(room.playback?.isPlaying),
        updatedAt: now,
      };
    }
    room.updatedAt = now;
    await upstashSetJson(`crosstune:room:${code}`, room);
    await upstashCommand(['HSET', 'crosstune:rooms', code, JSON.stringify(buildRoomSummary(room))]);
    res.json({ ok: true, room, serverNow: now });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Collaborative Room Queue: Add track (Open mode -> joins queue immediately; Approval mode -> goes to Host pendingTracks; Host can Play Now / Play Next!)
app.post('/api/rooms/:code/queue/add', createRateLimit(60, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Vui lòng đăng nhập để thêm bài vào phòng' });
    const code = sanitizeRoomCode(req.params.code);
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, `/api/rooms/${code}/queue/add`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: req.body || {},
        });
        return res.status(proxied.status || 200).json(proxied.data || { error: 'Queue add failed' });
      }
      return res.status(503).json({ error: 'Chưa kết nối Upstash Cloud' });
    }

    const room = await upstashGetJson(`crosstune:room:${code}`);
    if (!room) return res.status(404).json({ error: 'Phòng không tồn tại' });

    const isHost = room.hostSub === user.sub;
    const isMember = isHost || (room.members || []).some((m) => m.sub === user.sub);
    if (!isMember) return res.status(403).json({ error: 'Bạn chưa tham gia phòng này' });

    const cleanTrack = sanitizeRoomTrack(req.body?.track);
    if (!cleanTrack) return res.status(400).json({ error: 'Bài hát không hợp lệ' });

    const mode = String(req.body?.mode || 'end'); // 'end' | 'next' | 'now'
    const adder = await getDisplayUserInfo(user);
    const now = Date.now();
    const item = {
      queueId: `rq_${now}_${Math.random().toString(36).slice(2, 7)}`,
      track: cleanTrack,
      addedBy: adder,
      addedAt: now,
    };

    room.queue = Array.isArray(room.queue) ? room.queue : [];
    room.pendingTracks = Array.isArray(room.pendingTracks) ? room.pendingTracks : [];

    // Host Play Now -> immediately switch room playback to this track!
    if (isHost && mode === 'now') {
      room.queue = room.queue.filter((q) => q.track?.id !== cleanTrack.id);
      room.playback = {
        track: cleanTrack,
        currentTime: 0,
        duration: cleanTrack.duration || 0,
        isPlaying: true,
        updatedAt: now,
      };
      room.skipVotes = { trackId: cleanTrack.id, voters: [] };
      room.updatedAt = now;
      await upstashSetJson(`crosstune:room:${code}`, room);
      await upstashCommand(['HSET', 'crosstune:rooms', code, JSON.stringify(buildRoomSummary(room))]);
      return res.json({ ok: true, playedNow: true, track: cleanTrack, room, serverNow: now });
    }

    // Member in Approval mode -> push to pendingTracks for Host approval!
    if (!isHost && room.queueMode === 'approval') {
      if (!room.pendingTracks.some((p) => p.track?.id === cleanTrack.id)) {
        room.pendingTracks = [...room.pendingTracks, item].slice(-20);
      }
      room.updatedAt = now;
      await upstashSetJson(`crosstune:room:${code}`, room);
      return res.json({ ok: true, pending: true, item, room, serverNow: now });
    }

    // Open queue or Host adding to queue: support 'next' (priority index 0) or 'end'
    room.queue = room.queue.filter((q) => q.track?.id !== cleanTrack.id);
    if (isHost && mode === 'next') {
      room.queue = [item, ...room.queue].slice(0, 40);
    } else {
      room.queue = [...room.queue, item].slice(0, 40);
    }
    room.updatedAt = now;
    await upstashSetJson(`crosstune:room:${code}`, room);
    await upstashCommand(['HSET', 'crosstune:rooms', code, JSON.stringify(buildRoomSummary(room))]);
    res.json({ ok: true, pending: false, item, room, serverNow: now });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Room Queue Actions: Host play_now, play_next (prioritize), approve_track, reject_track, move_up, move_down, remove
app.post('/api/rooms/:code/queue/action', createRateLimit(60, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Chưa đăng nhập' });
    const code = sanitizeRoomCode(req.params.code);
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, `/api/rooms/${code}/queue/action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: req.body || {},
        });
        return res.status(proxied.status || 200).json(proxied.data || { error: 'Queue action failed' });
      }
      return res.status(503).json({ error: 'Chưa kết nối Upstash Cloud' });
    }

    const room = await upstashGetJson(`crosstune:room:${code}`);
    if (!room) return res.status(404).json({ error: 'Phòng không tồn tại' });

    const isHost = room.hostSub === user.sub;
    const action = String(req.body?.action || '');
    const queueId = String(req.body?.queueId || '');
    const priority = String(req.body?.priority || 'end'); // 'end' | 'next' | 'now'
    room.queue = Array.isArray(room.queue) ? room.queue : [];
    room.pendingTracks = Array.isArray(room.pendingTracks) ? room.pendingTracks : [];

    const now = Date.now();
    let playedTrack = null;

    if (action === 'remove') {
      const target = room.queue.find((q) => q.queueId === queueId);
      if (!target) return res.json({ ok: true, room, serverNow: now });
      if (!isHost && target.addedBy?.sub !== user.sub) {
        return res.status(403).json({ error: 'Chỉ chủ phòng hoặc người thêm bài mới được xóa' });
      }
      room.queue = room.queue.filter((q) => q.queueId !== queueId);
    } else {
      if (!isHost) return res.status(403).json({ error: 'Chỉ chủ phòng mới có quyền ưu tiên/duyệt bài' });

      if (action === 'play_now') {
        const fromQueue = room.queue.find((q) => q.queueId === queueId);
        const fromPending = room.pendingTracks.find((q) => q.queueId === queueId);
        const chosen = fromQueue || fromPending;
        if (chosen?.track) {
          room.queue = room.queue.filter((q) => q.queueId !== queueId);
          room.pendingTracks = room.pendingTracks.filter((q) => q.queueId !== queueId);
          playedTrack = chosen.track;
          room.playback = {
            track: chosen.track,
            currentTime: 0,
            duration: chosen.track.duration || 0,
            isPlaying: true,
            updatedAt: now,
          };
          room.skipVotes = { trackId: chosen.track.id, voters: [] };
        }
      } else if (action === 'play_next') {
        const idx = room.queue.findIndex((q) => q.queueId === queueId);
        if (idx > 0) {
          const [item] = room.queue.splice(idx, 1);
          room.queue.unshift(item);
        }
      } else if (action === 'move_up') {
        const idx = room.queue.findIndex((q) => q.queueId === queueId);
        if (idx > 0) {
          const tmp = room.queue[idx - 1];
          room.queue[idx - 1] = room.queue[idx];
          room.queue[idx] = tmp;
        }
      } else if (action === 'move_down') {
        const idx = room.queue.findIndex((q) => q.queueId === queueId);
        if (idx >= 0 && idx < room.queue.length - 1) {
          const tmp = room.queue[idx + 1];
          room.queue[idx + 1] = room.queue[idx];
          room.queue[idx] = tmp;
        }
      } else if (action === 'approve_track') {
        const item = room.pendingTracks.find((p) => p.queueId === queueId);
        room.pendingTracks = room.pendingTracks.filter((p) => p.queueId !== queueId);
        if (item?.track) {
          if (priority === 'now') {
            playedTrack = item.track;
            room.playback = {
              track: item.track,
              currentTime: 0,
              duration: item.track.duration || 0,
              isPlaying: true,
              updatedAt: now,
            };
            room.skipVotes = { trackId: item.track.id, voters: [] };
          } else if (priority === 'next') {
            room.queue = [item, ...room.queue.filter((q) => q.track?.id !== item.track.id)].slice(0, 40);
          } else {
            room.queue = [...room.queue.filter((q) => q.track?.id !== item.track.id), item].slice(0, 40);
          }
        }
      } else if (action === 'reject_track') {
        room.pendingTracks = room.pendingTracks.filter((p) => p.queueId !== queueId);
      }
    }

    room.updatedAt = now;
    await upstashSetJson(`crosstune:room:${code}`, room);
    await upstashCommand(['HSET', 'crosstune:rooms', code, JSON.stringify(buildRoomSummary(room))]);
    res.json({ ok: true, playedTrack, room, serverNow: now });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Room Skip / Vote-Skip: Host skips instantly; Members vote skip (>= 50% triggers automatic skip on Host!)
app.post('/api/rooms/:code/skip', createRateLimit(40, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Chưa đăng nhập' });
    const code = sanitizeRoomCode(req.params.code);
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, `/api/rooms/${code}/skip`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: req.body || {},
        });
        return res.status(proxied.status || 200).json(proxied.data || { error: 'Skip failed' });
      }
      return res.status(503).json({ error: 'Chưa kết nối Upstash Cloud' });
    }

    const room = await upstashGetJson(`crosstune:room:${code}`);
    if (!room) return res.status(404).json({ error: 'Phòng không tồn tại' });

    const isHost = room.hostSub === user.sub;
    const isMember = isHost || (room.members || []).some((m) => m.sub === user.sub);
    if (!isMember) return res.status(403).json({ error: 'Bạn chưa tham gia phòng này' });

    const now = Date.now();
    room.queue = Array.isArray(room.queue) ? room.queue : [];
    const curTrackId = room.playback?.track?.id || '';

    const executeSkip = (viaVote = false) => {
      const nextItem = room.queue.shift() || null;
      const nextTrack = nextItem?.track || null;
      room.skipVotes = { trackId: nextTrack?.id || '', voters: [] };
      if (nextTrack) {
        room.playback = {
          track: nextTrack,
          currentTime: 0,
          duration: nextTrack.duration || 0,
          isPlaying: true,
          updatedAt: now,
        };
      }
      if (viaVote) {
        room.hostCommand = {
          id: `cmd_${now}_${Math.random().toString(36).slice(2, 6)}`,
          type: nextTrack ? 'play_track' : 'skip_next',
          track: nextTrack,
          reason: 'vote_skip',
          issuedAt: now,
        };
      }
      return nextTrack;
    };

    if (isHost) {
      const nextTrack = executeSkip(false);
      room.updatedAt = now;
      await upstashSetJson(`crosstune:room:${code}`, room);
      await upstashCommand(['HSET', 'crosstune:rooms', code, JSON.stringify(buildRoomSummary(room))]);
      return res.json({ ok: true, skipped: true, nextTrack, room, serverNow: now });
    }

    // Member Vote-Skip: needs >= 50% of active members
    const existingVotes =
      room.skipVotes && room.skipVotes.trackId === curTrackId && Array.isArray(room.skipVotes.voters)
        ? room.skipVotes.voters
        : [];
    const votersSet = new Set(existingVotes);
    votersSet.add(user.sub);
    const voters = Array.from(votersSet);
    const memberCount = Math.max(1, (room.members || []).length);
    const needed = Math.max(1, Math.ceil(memberCount / 2));

    if (voters.length >= needed) {
      const nextTrack = executeSkip(true);
      room.updatedAt = now;
      await upstashSetJson(`crosstune:room:${code}`, room);
      await upstashCommand(['HSET', 'crosstune:rooms', code, JSON.stringify(buildRoomSummary(room))]);
      return res.json({
        ok: true,
        skipped: true,
        votes: voters.length,
        needed,
        nextTrack,
        room,
        serverNow: now,
      });
    }

    room.skipVotes = { trackId: curTrackId, voters };
    room.updatedAt = now;
    await upstashSetJson(`crosstune:room:${code}`, room);
    res.json({
      ok: true,
      skipped: false,
      votes: voters.length,
      needed,
      room,
      serverNow: now,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/rooms/:code', createRateLimit(120, 60000), async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Chưa đăng nhập' });
    const code = sanitizeRoomCode(req.params.code);
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, `/api/rooms/${code}`);
        return res.status(proxied.status || 200).json(proxied.data || { error: 'Room fetch failed' });
      }
      return res.status(503).json({ error: 'Chưa kết nối Upstash Cloud' });
    }

    const room = await upstashGetJson(`crosstune:room:${code}`);
    if (!room) return res.status(404).json({ status: 'closed', error: 'Phòng đã đóng' });

    const now = Date.now();
    const isHost = room.hostSub === user.sub;
    const isMember = isHost || (room.members || []).some((m) => m.sub === user.sub);
    if (isMember) {
      return res.json({ ok: true, status: 'joined', isHost, room, serverNow: now });
    }
    const isPending = (room.pendingRequests || []).some((r) => r.sub === user.sub);
    if (isPending) {
      return res.json({
        ok: true,
        status: 'pending',
        isHost: false,
        roomSummary: buildRoomSummary(room),
        serverNow: now,
      });
    }
    return res.json({
      ok: true,
      status: 'rejected',
      isHost: false,
      roomSummary: buildRoomSummary(room),
      serverNow: now,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/rooms/:code/leave', createRateLimit(30, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.json({ ok: true });
    const code = sanitizeRoomCode(req.params.code);
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken)) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, `/api/rooms/${code}/leave`, {
          method: 'POST',
        });
        return res.status(proxied.status || 200).json(proxied.data || { ok: true });
      }
      return res.json({ ok: true });
    }

    const room = await upstashGetJson(`crosstune:room:${code}`);
    if (!room) return res.json({ ok: true });
    if (room.hostSub === user.sub) {
      await upstashCommand(['DEL', `crosstune:room:${code}`]);
      await upstashCommand(['HDEL', 'crosstune:rooms', code]);
      return res.json({ ok: true, closed: true });
    }
    room.members = (room.members || []).filter((m) => m.sub !== user.sub);
    room.pendingRequests = (room.pendingRequests || []).filter((r) => r.sub !== user.sub);
    room.updatedAt = Date.now();
    await upstashSetJson(`crosstune:room:${code}`, room);
    await upstashCommand(['HSET', 'crosstune:rooms', code, JSON.stringify(buildRoomSummary(room))]);
    res.json({ ok: true });
  } catch {
    res.json({ ok: true });
  }
});

// Public announcement & dynamic links pushed from Admin Dashboard
app.get('/api/public/announcement', async (req, res) => {
  try {
    const cfg = loadCloudConfig();
    if (cfg.upstashUrl && cfg.upstashToken) {
      const adminCfg = (await upstashGetJson('crosstune:admin:config')) || {};
      return res.json({
        announcement: adminCfg.announcement || '',
        announcementEnabled: Boolean(adminCfg.announcementEnabled && adminCfg.announcement),
        downloadUrl: adminCfg.downloadUrl || '',
        donateUrl: adminCfg.donateUrl || '',
      });
    }
    if (!IS_VERCEL) {
      const user = getAuthenticatedUser(req);
      const proxied = await fetchDesktopCloudProxy(user, '/api/public/announcement');
      if (proxied.ok && proxied.data) return res.json(proxied.data);
    }
    res.json({ announcement: '', announcementEnabled: false, downloadUrl: '', donateUrl: '' });
  } catch {
    res.json({ announcement: '', announcementEnabled: false, downloadUrl: '', donateUrl: '' });
  }
});

// Admin Middleware (strictly verifies authenticated Google admin email)
function requireAdmin(req, res, next) {
  const user = getAuthenticatedUser(req);
  if (!user || !isAdminUser(user)) {
    return res.status(403).json({ error: 'Forbidden: Admin access required' });
  }
  req.adminUser = user;
  next();
}

const localFeedbacksFallback = [];

async function getAllFeedbacks(cfg) {
  const hasUpstash = Boolean(cfg?.upstashUrl && cfg?.upstashToken);
  const items = [];
  if (hasUpstash) {
    try {
      const rawHash = await upstashCommand(['HGETALL', 'crosstune:feedbacks']);
      if (Array.isArray(rawHash)) {
        for (let i = 0; i < rawHash.length; i += 2) {
          try {
            const parsed = JSON.parse(rawHash[i + 1]);
            if (parsed && parsed.id) items.push(parsed);
          } catch {}
        }
      } else if (rawHash && typeof rawHash === 'object') {
        for (const val of Object.values(rawHash)) {
          try {
            const parsed = typeof val === 'string' ? JSON.parse(val) : val;
            if (parsed && parsed.id) items.push(parsed);
          } catch {}
        }
      }
    } catch {}
  } else {
    items.push(...localFeedbacksFallback);
  }
  items.sort((a, b) => {
    const aOpen = a.status !== 'resolved' ? 1 : 0;
    const bOpen = b.status !== 'resolved' ? 1 : 0;
    if (aOpen !== bOpen) return bOpen - aOpen;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
  return items.slice(0, 80);
}

app.post('/api/feedback', createRateLimit(12, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    const body = req.body || {};
    const rating = ['like', 'dislike', 'feedback'].includes(String(body.rating || ''))
      ? String(body.rating)
      : 'feedback';
    const rawCats = Array.isArray(body.categories)
      ? body.categories
      : body.category
        ? [body.category]
        : [];
    const categories = rawCats
      .map((c) => String(c || '').trim().slice(0, 64))
      .filter(Boolean)
      .slice(0, 6);
    const message = String(body.message || '').trim().slice(0, 1000);
    if (rating !== 'like' && categories.length === 0 && message.length < 2) {
      return res.status(400).json({ error: 'Vui lòng chọn nội dung hoặc nhập nhận xét' });
    }

    const cfg = loadCloudConfig();
    const hasUpstash = Boolean(cfg.upstashUrl && cfg.upstashToken);
    const guestId = String(body.guestId || 'anon').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'anon';
    const deviceName = String(body.deviceName || (IS_VERCEL ? 'Web' : 'CrossTune Desktop')).trim().slice(0, 80);
    const appVersion = String(body.appVersion || PKG_VERSION).trim().slice(0, 24);
    const rawTrack = body.currentTrack && typeof body.currentTrack === 'object' ? body.currentTrack : null;
    const currentTrack = rawTrack?.title
      ? {
          title: String(rawTrack.title || '').slice(0, 140),
          artist: String(rawTrack.artist || '').slice(0, 100),
          platform: String(rawTrack.platform || '').slice(0, 32),
        }
      : null;

    if (!hasUpstash && !IS_VERCEL) {
      try {
        if (user?.cloudToken) {
          const proxied = await fetchDesktopCloudProxy(user, '/api/feedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: { rating, categories, message, guestId, deviceName, appVersion, currentTrack },
          });
          if (proxied.ok && proxied.data) return res.json(proxied.data);
        } else {
          const r = await withSearchTimeout(
            fetch(`${DEFAULT_CLOUD_ORIGIN}/api/feedback`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                rating,
                categories,
                message,
                guestId,
                deviceName,
                appVersion,
                currentTrack,
              }),
            }),
            5000,
            null
          );
          if (r && r.ok) {
            const d = await r.json();
            return res.json(d);
          }
        }
      } catch {}
    }

    const ip = extractClientIp(req);
    const geo = await resolveClientLocation(req, ip);
    const anon = getAnonymousGuestProfile(guestId);
    const id = `fb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const entry = {
      id,
      rating,
      categories,
      message,
      status: 'new',
      createdAt: Date.now(),
      resolvedAt: 0,
      isGuest: !user?.sub,
      userSub: user?.sub || '',
      userName: user?.sub
        ? String(body.userName || user.name || 'CrossTune User').slice(0, 80)
        : `${anon.guestEmoji} ${anon.guestName}`,
      userEmail: user?.email || '',
      userPicture: user?.picture || '',
      guestId,
      deviceName,
      appVersion,
      ip,
      location: geo?.location || '',
      currentTrack,
    };

    if (hasUpstash) {
      await upstashCommand(['HSET', 'crosstune:feedbacks', id, JSON.stringify(entry)]);
    } else {
      localFeedbacksFallback.unshift(entry);
      if (localFeedbacksFallback.length > 80) localFeedbacksFallback.length = 80;
    }

    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/feedback/status', createRateLimit(60, 60000), requireAdmin, async (req, res) => {
  try {
    const id = String(req.body?.id || '').trim().slice(0, 80);
    const action = String(req.body?.action || '').trim();
    if (!id || !['resolve', 'reopen', 'delete'].includes(action)) {
      return res.status(400).json({ error: 'Invalid feedback action' });
    }
    const cfg = loadCloudConfig();
    const hasUpstash = Boolean(cfg.upstashUrl && cfg.upstashToken);
    if (!hasUpstash && !IS_VERCEL && req.adminUser?.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(req.adminUser, '/api/admin/feedback/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: { id, action },
      });
      if (proxied.ok && proxied.data) return res.json(proxied.data);
    }

    if (hasUpstash) {
      if (action === 'delete') {
        await upstashCommand(['HDEL', 'crosstune:feedbacks', id]);
      } else {
        const raw = await upstashCommand(['HGET', 'crosstune:feedbacks', id]);
        if (!raw) return res.status(404).json({ error: 'Feedback not found' });
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        parsed.status = action === 'resolve' ? 'resolved' : 'new';
        parsed.resolvedAt = action === 'resolve' ? Date.now() : 0;
        await upstashCommand(['HSET', 'crosstune:feedbacks', id, JSON.stringify(parsed)]);
      }
    } else {
      const idx = localFeedbacksFallback.findIndex((f) => f.id === id);
      if (idx !== -1) {
        if (action === 'delete') {
          localFeedbacksFallback.splice(idx, 1);
        } else {
          localFeedbacksFallback[idx] = {
            ...localFeedbacksFallback[idx],
            status: action === 'resolve' ? 'resolved' : 'new',
            resolvedAt: action === 'resolve' ? Date.now() : 0,
          };
        }
      }
    }
    res.json({ ok: true, id, action });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// PERSISTENT USER <-> ADMIN DIRECT CHAT (WITH QUICK REPLIES & UNREAD COUNTS)
// ============================================================================
const localChatThreadsFallback = new Map();

function resolveChatThreadId(user, rawVisitorId) {
  if (user?.sub) return `u_${String(user.sub).replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 64)}`;
  const clean = String(rawVisitorId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return clean ? `g_${clean}` : '';
}

async function getChatThread(cfg, threadId) {
  if (!threadId) return null;
  const hasUpstash = Boolean(cfg?.upstashUrl && cfg?.upstashToken);
  if (hasUpstash) {
    try {
      const raw = await upstashCommand(['HGET', 'crosstune:chat:threads', threadId]);
      if (!raw) return null;
      return typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch {
      return null;
    }
  }
  return localChatThreadsFallback.get(threadId) || null;
}

async function saveChatThread(cfg, thread) {
  const hasUpstash = Boolean(cfg?.upstashUrl && cfg?.upstashToken);
  if (hasUpstash) {
    await upstashCommand(['HSET', 'crosstune:chat:threads', thread.threadId, JSON.stringify(thread)]);
  } else {
    localChatThreadsFallback.set(thread.threadId, thread);
    if (localChatThreadsFallback.size > 120) {
      const firstKey = localChatThreadsFallback.keys().next().value;
      if (firstKey) localChatThreadsFallback.delete(firstKey);
    }
  }
}

async function getAllChatThreads(cfg) {
  const hasUpstash = Boolean(cfg?.upstashUrl && cfg?.upstashToken);
  const threads = [];
  if (hasUpstash) {
    try {
      const rawHash = await upstashCommand(['HGETALL', 'crosstune:chat:threads']);
      if (Array.isArray(rawHash)) {
        for (let i = 0; i < rawHash.length; i += 2) {
          try {
            const parsed = JSON.parse(rawHash[i + 1]);
            if (parsed && parsed.threadId) threads.push(parsed);
          } catch {}
        }
      } else if (rawHash && typeof rawHash === 'object') {
        for (const val of Object.values(rawHash)) {
          try {
            const parsed = typeof val === 'string' ? JSON.parse(val) : val;
            if (parsed && parsed.threadId) threads.push(parsed);
          } catch {}
        }
      }
    } catch {}
  } else {
    for (const val of localChatThreadsFallback.values()) {
      if (val && val.threadId) threads.push(val);
    }
  }
  threads.sort((a, b) => {
    const aUnread = Number(a.unreadForAdmin || 0) > 0 ? 1 : 0;
    const bUnread = Number(b.unreadForAdmin || 0) > 0 ? 1 : 0;
    if (aUnread !== bUnread) return bUnread - aUnread;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
  return threads.slice(0, 80);
}

app.get('/api/chat/messages', createRateLimit(60, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    const visitorId = String(req.query.visitorId || '').trim();
    const markRead = String(req.query.markRead || '') === '1';
    const threadId = resolveChatThreadId(user, visitorId);
    if (!threadId) return res.json({ ok: true, threadId: '', messages: [], unreadForUser: 0 });

    const cfg = loadCloudConfig();
    const hasUpstash = Boolean(cfg.upstashUrl && cfg.upstashToken);
    if (!hasUpstash && !IS_VERCEL) {
      const qs = `?visitorId=${encodeURIComponent(visitorId)}${markRead ? '&markRead=1' : ''}`;
      try {
        if (user?.cloudToken) {
          const proxied = await fetchDesktopCloudProxy(user, `/api/chat/messages${qs}`);
          if (proxied.ok && proxied.data) return res.json(proxied.data);
        } else {
          const r = await withSearchTimeout(fetch(`${DEFAULT_CLOUD_ORIGIN}/api/chat/messages${qs}`), 4500, null);
          if (r && r.ok) return res.json(await r.json());
        }
      } catch {}
    }

    const thread = await getChatThread(cfg, threadId);
    if (!thread) {
      return res.json({ ok: true, threadId, messages: [], unreadForUser: 0 });
    }
    if (markRead && Number(thread.unreadForUser || 0) > 0) {
      thread.unreadForUser = 0;
      await saveChatThread(cfg, thread);
    }
    res.json({
      ok: true,
      threadId: thread.threadId,
      messages: Array.isArray(thread.messages) ? thread.messages : [],
      unreadForUser: Number(thread.unreadForUser || 0),
      updatedAt: thread.updatedAt || 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/chat/send', createRateLimit(30, 60000), async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    const body = req.body || {};
    const visitorId = String(body.visitorId || '').trim();
    const text = String(body.text || '').trim().slice(0, 1000);
    if (!text) return res.status(400).json({ error: 'Tin nhắn không được để trống' });

    const threadId = resolveChatThreadId(user, visitorId);
    if (!threadId) return res.status(400).json({ error: 'Thiếu mã phiên chat' });

    const cfg = loadCloudConfig();
    const hasUpstash = Boolean(cfg.upstashUrl && cfg.upstashToken);
    const deviceName = String(body.deviceName || (IS_VERCEL ? 'Web' : 'CrossTune PC App')).trim().slice(0, 80);
    const userNameInput = String(body.userName || '').trim().slice(0, 80);
    const rawTrack = body.currentTrack && typeof body.currentTrack === 'object' ? body.currentTrack : null;
    const currentTrack = rawTrack?.title
      ? { title: String(rawTrack.title || '').slice(0, 140), artist: String(rawTrack.artist || '').slice(0, 100) }
      : null;

    if (!hasUpstash && !IS_VERCEL) {
      try {
        if (user?.cloudToken) {
          const proxied = await fetchDesktopCloudProxy(user, '/api/chat/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: { visitorId, text, deviceName, userName: userNameInput, currentTrack },
          });
          if (proxied.ok && proxied.data) return res.json(proxied.data);
        } else {
          const r = await withSearchTimeout(
            fetch(`${DEFAULT_CLOUD_ORIGIN}/api/chat/send`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ visitorId, text, deviceName, userName: userNameInput, currentTrack }),
            }),
            5000,
            null
          );
          if (r && r.ok) return res.json(await r.json());
        }
      } catch {}
    }

    const ip = extractClientIp(req);
    const geo = await resolveClientLocation(req, ip);
    const anon = getAnonymousGuestProfile(visitorId || threadId);
    const existing = await getChatThread(cfg, threadId);
    const now = Date.now();
    const msg = {
      id: `m_${now}_${Math.random().toString(36).slice(2, 6)}`,
      sender: 'user',
      text,
      createdAt: now,
    };

    const messages = Array.isArray(existing?.messages) ? [...existing.messages, msg].slice(-60) : [msg];
    const displayName = user?.sub
      ? userNameInput || user.name || existing?.userName || 'CrossTune User'
      : `${anon.guestEmoji} ${anon.guestName}`;

    const thread = {
      threadId,
      isGuest: !user?.sub,
      userSub: user?.sub || existing?.userSub || '',
      userName: displayName,
      userEmail: user?.email || existing?.userEmail || '',
      userPicture: user?.picture || existing?.userPicture || '',
      deviceName,
      ip,
      location: geo?.location || existing?.location || '',
      currentTrack: currentTrack || existing?.currentTrack || null,
      updatedAt: now,
      lastMessage: text.slice(0, 140),
      lastSender: 'user',
      unreadForAdmin: Number(existing?.unreadForAdmin || 0) + 1,
      unreadForUser: 0,
      messages,
    };

    await saveChatThread(cfg, thread);
    res.json({ ok: true, threadId, message: msg, messages: thread.messages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/chats', createRateLimit(60, 60000), requireAdmin, async (req, res) => {
  try {
    const cfg = loadCloudConfig();
    const hasUpstash = Boolean(cfg.upstashUrl && cfg.upstashToken);
    if (!hasUpstash && !IS_VERCEL && req.adminUser?.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(req.adminUser, '/api/admin/chats');
      if (proxied.ok && proxied.data) return res.json(proxied.data);
    }
    const threads = await getAllChatThreads(cfg);
    res.json({ ok: true, threads });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/chats/reply', createRateLimit(60, 60000), requireAdmin, async (req, res) => {
  try {
    const threadId = String(req.body?.threadId || '').trim().slice(0, 80);
    const text = String(req.body?.text || '').trim().slice(0, 1000);
    if (!threadId || !text) return res.status(400).json({ error: 'Thiếu threadId hoặc nội dung trả lời' });

    const cfg = loadCloudConfig();
    const hasUpstash = Boolean(cfg.upstashUrl && cfg.upstashToken);
    if (!hasUpstash && !IS_VERCEL && req.adminUser?.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(req.adminUser, '/api/admin/chats/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: { threadId, text },
      });
      if (proxied.ok && proxied.data) return res.json(proxied.data);
    }

    const thread = await getChatThread(cfg, threadId);
    if (!thread) return res.status(404).json({ error: 'Không tìm thấy cuộc trò chuyện' });

    const now = Date.now();
    const msg = {
      id: `m_${now}_${Math.random().toString(36).slice(2, 6)}`,
      sender: 'admin',
      senderName: req.adminUser?.name || 'Admin CrossTune',
      text,
      createdAt: now,
    };
    thread.messages = Array.isArray(thread.messages) ? [...thread.messages, msg].slice(-60) : [msg];
    thread.updatedAt = now;
    thread.lastMessage = text.slice(0, 140);
    thread.lastSender = 'admin';
    thread.unreadForAdmin = 0;
    thread.unreadForUser = Number(thread.unreadForUser || 0) + 1;

    await saveChatThread(cfg, thread);
    res.json({ ok: true, thread, message: msg });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/chats/action', createRateLimit(60, 60000), requireAdmin, async (req, res) => {
  try {
    const threadId = String(req.body?.threadId || '').trim().slice(0, 80);
    const action = String(req.body?.action || '').trim();
    if (!threadId || !['read', 'delete'].includes(action)) {
      return res.status(400).json({ error: 'Invalid chat action' });
    }

    const cfg = loadCloudConfig();
    const hasUpstash = Boolean(cfg.upstashUrl && cfg.upstashToken);
    if (!hasUpstash && !IS_VERCEL && req.adminUser?.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(req.adminUser, '/api/admin/chats/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: { threadId, action },
      });
      if (proxied.ok && proxied.data) return res.json(proxied.data);
    }

    if (action === 'delete') {
      if (hasUpstash) {
        await upstashCommand(['HDEL', 'crosstune:chat:threads', threadId]);
      } else {
        localChatThreadsFallback.delete(threadId);
      }
      return res.json({ ok: true, threadId, action });
    }

    const thread = await getChatThread(cfg, threadId);
    if (thread && Number(thread.unreadForAdmin || 0) > 0) {
      thread.unreadForAdmin = 0;
      await saveChatThread(cfg, thread);
    }
    res.json({ ok: true, threadId, action });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/overview', createRateLimit(30, 60000), requireAdmin, async (req, res) => {
  try {
    const cfg = loadCloudConfig();
    const hasUpstash = Boolean(cfg.upstashUrl && cfg.upstashToken);
    if (!hasUpstash && !IS_VERCEL && req.adminUser?.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(req.adminUser, '/api/admin/overview');
      if (proxied.ok && proxied.data) return res.json(proxied.data);
    }
    let users = [];
    let adminConfig = {
      announcement: '',
      announcementEnabled: false,
      downloadUrl: '',
      donateUrl: '',
    };

    if (hasUpstash) {
      // Ensure current logged-in admin is registered in crosstune:users too
      if (req.adminUser?.sub) {
        try {
          const exists = await upstashCommand(['HEXISTS', 'crosstune:users', req.adminUser.sub]);
          if (!exists) {
            await upstashCommand([
              'HSET',
              'crosstune:users',
              req.adminUser.sub,
              JSON.stringify({
                sub: req.adminUser.sub,
                name: req.adminUser.name,
                email: req.adminUser.email,
                picture: req.adminUser.picture || '',
                firstSeenAt: Date.now(),
                lastSeenAt: Date.now(),
                loginCount: 1,
                source: IS_VERCEL ? 'web' : 'desktop',
              }),
            ]);
          }
        } catch {}
      }

      const [rawHash, supportersMap, contributorsMap, claimsMap] = await Promise.all([
        upstashCommand(['HGETALL', 'crosstune:users']),
        parseUpstashHashToMap('crosstune:supporters'),
        parseUpstashHashToMap('crosstune:contributors'),
        parseUpstashHashToMap('crosstune:donate_claims'),
      ]);
      const pushUser = (parsed) => {
        if (!parsed || !parsed.sub) return;
        const sup = supportersMap.get(String(parsed.sub));
        const contrib = contributorsMap.get(String(parsed.sub));
        const claim = claimsMap.get(String(parsed.sub));
        users.push({
          ...parsed,
          donateCode: getUserDonateCode(parsed.sub),
          isSupporter: Boolean(sup?.isSupporter),
          isContributor: Boolean(contrib?.isContributor),
          supporterSince: sup?.since || 0,
          pendingDonateClaim: claim || null,
        });
      };
      if (Array.isArray(rawHash)) {
        for (let i = 0; i < rawHash.length; i += 2) {
          try {
            pushUser(JSON.parse(rawHash[i + 1]));
          } catch {}
        }
      } else if (rawHash && typeof rawHash === 'object') {
        for (const val of Object.values(rawHash)) {
          try {
            pushUser(typeof val === 'string' ? JSON.parse(val) : val);
          } catch {}
        }
      }
      // Show pending donate claims at the very top so Admin spots new donors immediately!
      users.sort((a, b) => {
        const aPending = a.pendingDonateClaim && !a.isSupporter ? 1 : 0;
        const bPending = b.pendingDonateClaim && !b.isSupporter ? 1 : 0;
        if (aPending !== bPending) return bPending - aPending;
        return (b.lastSeenAt || 0) - (a.lastSeenAt || 0);
      });
      const storedCfg = await upstashGetJson('crosstune:admin:config');
      if (storedCfg) adminConfig = { ...adminConfig, ...storedCfg };
    }

    const [activeGuests, feedbacks, chatThreads, embedSites] = await Promise.all([
      getActiveLiveGuests(),
      getAllFeedbacks(cfg),
      getAllChatThreads(cfg),
      getAllEmbedSites(cfg),
    ]);

    res.json({
      ok: true,
      appVersion: PKG_VERSION,
      isVercel: IS_VERCEL,
      hasUpstash,
      totalUsers: users.length,
      users,
      activeGuests,
      feedbacks,
      chatThreads,
      embedSites,
      adminConfig,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Direct silent Windows installer download endpoint (no blank GitHub tab!)
app.get('/api/download/windows', async (req, res) => {
  try {
    let target =
      'https://github.com/QuangManuel/crosstune-app/releases/download/v1.0.2/CrossTune-Setup-1.0.2.exe';
    const cfg = loadCloudConfig();
    if (cfg.upstashUrl && cfg.upstashToken) {
      const storedCfg = await upstashGetJson('crosstune:admin:config').catch(() => null);
      if (storedCfg?.downloadUrl && /^https:\/\//i.test(storedCfg.downloadUrl)) {
        target = storedCfg.downloadUrl;
      }
    }
    const qUrl = String(req.query.url || '').trim();
    if (
      qUrl &&
      /^https:\/\/(github\.com\/QuangManuel\/|objects\.githubusercontent\.com\/)/i.test(qUrl)
    ) {
      target = qUrl;
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.redirect(302, target);
  } catch (_err) {
    return res.redirect(
      302,
      'https://github.com/QuangManuel/crosstune-app/releases/download/v1.0.2/CrossTune-Setup-1.0.2.exe'
    );
  }
});

app.post('/api/admin/config', createRateLimit(20, 60000), requireAdmin, async (req, res) => {
  try {
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken) && !IS_VERCEL && req.adminUser?.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(req.adminUser, '/api/admin/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: req.body || {},
      });
      return res.status(proxied.status || 200).json(proxied.data || { ok: proxied.ok });
    }
    const body = req.body || {};
    const nextCfg = {
      announcement: String(body.announcement || '').slice(0, 300).trim(),
      announcementEnabled: Boolean(body.announcementEnabled),
      downloadUrl: String(body.downloadUrl || '').slice(0, 400).trim(),
      donateUrl: String(body.donateUrl || '').slice(0, 300).trim(),
      updatedAt: Date.now(),
      updatedBy: req.adminUser.email,
    };
    await upstashSetJson('crosstune:admin:config', nextCfg);
    res.json({ ok: true, adminConfig: nextCfg });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/supporter', createRateLimit(30, 60000), requireAdmin, async (req, res) => {
  try {
    const sub = String(req.body?.sub || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const isSupporter = Boolean(req.body?.isSupporter);
    if (!sub) return res.status(400).json({ error: 'Invalid user id' });
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken) && !IS_VERCEL && req.adminUser?.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(req.adminUser, '/api/admin/supporter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: { sub, isSupporter },
      });
      return res.status(proxied.status || 200).json(proxied.data || { ok: proxied.ok });
    }
    if (isSupporter) {
      const nowTs = Date.now();
      await upstashCommand([
        'HSET',
        'crosstune:supporters',
        sub,
        JSON.stringify({
          isSupporter: true,
          since: nowTs,
          grantId: nowTs, // Brand-new grantId every time upgraded (so revoke -> re-grant ALWAYS replays animation!)
          celebrationSeen: false, // Trigger the one-time Discord-Nitro-style celebration popup!
          grantedBy: req.adminUser.email,
        }),
      ]);
      // Clear pending donate claim once approved
      await upstashCommand(['HDEL', 'crosstune:donate_claims', sub]).catch(() => {});
    } else {
      await upstashCommand(['HDEL', 'crosstune:supporters', sub]);
    }
    res.json({ ok: true, sub, isSupporter });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/contributor', createRateLimit(30, 60000), requireAdmin, async (req, res) => {
  try {
    const sub = String(req.body?.sub || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const isContributor = Boolean(req.body?.isContributor);
    if (!sub) return res.status(400).json({ error: 'Invalid user id' });
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken) && !IS_VERCEL && req.adminUser?.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(req.adminUser, '/api/admin/contributor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: { sub, isContributor },
      });
      return res.status(proxied.status || 200).json(proxied.data || { ok: proxied.ok });
    }
    if (isContributor) {
      await upstashCommand([
        'HSET',
        'crosstune:contributors',
        sub,
        JSON.stringify({
          isContributor: true,
          since: Date.now(),
          grantedBy: req.adminUser.email,
        }),
      ]);
    } else {
      await upstashCommand(['HDEL', 'crosstune:contributors', sub]);
    }
    res.json({ ok: true, sub, isContributor });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const localEmbedSitesFallback = new Map();

async function getAllEmbedSites(cfg) {
  const hasUpstash = Boolean(cfg?.upstashUrl && cfg?.upstashToken);
  const items = [];
  if (hasUpstash) {
    try {
      const rawHash = await upstashCommand(['HGETALL', 'crosstune:embeds']);
      if (Array.isArray(rawHash)) {
        for (let i = 0; i < rawHash.length; i += 2) {
          try {
            const parsed = JSON.parse(rawHash[i + 1]);
            if (parsed && parsed.domain) items.push(parsed);
          } catch {}
        }
      } else if (rawHash && typeof rawHash === 'object') {
        for (const val of Object.values(rawHash)) {
          try {
            const parsed = typeof val === 'string' ? JSON.parse(val) : val;
            if (parsed && parsed.domain) items.push(parsed);
          } catch {}
        }
      }
    } catch {}
  } else {
    for (const val of localEmbedSitesFallback.values()) items.push(val);
  }
  items.sort((a, b) => Number(b.lastSeenAt || 0) - Number(a.lastSeenAt || 0));
  return items;
}

app.post('/api/embed-ping', createRateLimit(60, 60000), async (req, res) => {
  try {
    const rawUrl = String(req.body?.url || req.headers.referer || '').trim().slice(0, 400);
    const kind = req.body?.kind === 'referral' ? 'referral' : 'iframe';
    let domain = String(req.body?.host || '').trim().toLowerCase().slice(0, 140);
    if (!domain && rawUrl) {
      try {
        domain = new URL(rawUrl).hostname.toLowerCase();
      } catch {}
    }
    domain = domain.replace(/^www\./, '').replace(/[^a-z0-9.-]/g, '');
    if (
      !domain ||
      domain === 'localhost' ||
      domain === '127.0.0.1' ||
      domain === 'crosstune.vercel.app' ||
      domain.endsWith('.crosstune.vercel.app') ||
      domain === 'accounts.google.com'
    ) {
      return res.json({ ok: true, blocked: false });
    }
    const sampleUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${domain}`;
    const cfg = loadCloudConfig();
    const hasUpstash = Boolean(cfg.upstashUrl && cfg.upstashToken);
    const now = Date.now();
    let existing = null;
    if (hasUpstash) {
      try {
        const raw = await upstashCommand(['HGET', 'crosstune:embeds', domain]);
        if (raw) existing = typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch {}
    } else {
      existing = localEmbedSitesFallback.get(domain) || null;
    }
    const nextEntry = {
      domain,
      sampleUrl,
      kind: existing?.kind === 'iframe' || kind === 'iframe' ? 'iframe' : 'referral',
      hits: Number(existing?.hits || 0) + 1,
      firstSeenAt: Number(existing?.firstSeenAt || now),
      lastSeenAt: now,
      blocked: Boolean(existing?.blocked),
    };
    if (hasUpstash) {
      await upstashCommand(['HSET', 'crosstune:embeds', domain, JSON.stringify(nextEntry)]).catch(() => {});
    } else {
      localEmbedSitesFallback.set(domain, nextEntry);
    }
    return res.json({ ok: true, blocked: kind === 'iframe' ? nextEntry.blocked : false });
  } catch (_err) {
    return res.json({ ok: true, blocked: false });
  }
});

app.post('/api/admin/embeds/action', createRateLimit(30, 60000), requireAdmin, async (req, res) => {
  try {
    const domain = String(req.body?.domain || '')
      .trim()
      .toLowerCase()
      .replace(/^www\./, '')
      .replace(/[^a-z0-9.-]/g, '');
    const action = String(req.body?.action || '').trim(); // 'block' | 'unblock' | 'delete'
    if (!domain) return res.status(400).json({ error: 'Invalid domain' });
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken) && !IS_VERCEL && req.adminUser?.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(req.adminUser, '/api/admin/embeds/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: { domain, action },
      });
      return res.status(proxied.status || 200).json(proxied.data || { ok: proxied.ok });
    }
    const hasUpstash = Boolean(cfg.upstashUrl && cfg.upstashToken);
    if (action === 'delete') {
      if (hasUpstash) await upstashCommand(['HDEL', 'crosstune:embeds', domain]);
      else localEmbedSitesFallback.delete(domain);
      return res.json({ ok: true, domain, deleted: true });
    }
    let existing = null;
    if (hasUpstash) {
      const raw = await upstashCommand(['HGET', 'crosstune:embeds', domain]);
      if (raw) existing = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } else {
      existing = localEmbedSitesFallback.get(domain) || null;
    }
    const updated = {
      domain,
      sampleUrl: existing?.sampleUrl || `https://${domain}`,
      hits: Number(existing?.hits || 1),
      firstSeenAt: Number(existing?.firstSeenAt || Date.now()),
      lastSeenAt: Number(existing?.lastSeenAt || Date.now()),
      blocked: action === 'block',
    };
    if (hasUpstash) {
      await upstashCommand(['HSET', 'crosstune:embeds', domain, JSON.stringify(updated)]);
    } else {
      localEmbedSitesFallback.set(domain, updated);
    }
    return res.json({ ok: true, entry: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/users/:sub', createRateLimit(20, 60000), requireAdmin, async (req, res) => {
  try {
    const sub = String(req.params.sub || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!sub) return res.status(400).json({ error: 'Invalid user id' });
    const cfg = loadCloudConfig();
    if (!(cfg.upstashUrl && cfg.upstashToken) && !IS_VERCEL && req.adminUser?.cloudToken) {
      const proxied = await fetchDesktopCloudProxy(req.adminUser, `/api/admin/users/${encodeURIComponent(sub)}`, {
        method: 'DELETE',
      });
      return res.status(proxied.status || 200).json(proxied.data || { ok: proxied.ok });
    }
    await upstashCommand(['HDEL', 'crosstune:users', sub]);
    await upstashCommand(['DEL', `crosstune:user:${sub}:library`, `crosstune:user:${sub}:session`]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/cloud/config', createRateLimit(15, 60000), async (req, res) => {
  if (IS_VERCEL) {
    return res.status(403).json({
      error: 'Cloud config is managed securely via Vercel Environment Variables.',
    });
  }
  try {
    const saved = saveCloudConfig(req.body || {});
    let upstashOk = false;
    let upstashError = null;
    if (saved.upstashUrl && saved.upstashToken) {
      try {
        const pong = await upstashCommand(['PING']);
        upstashOk = String(pong || '').toUpperCase() === 'PONG';
      } catch (err) {
        upstashError = err.message;
      }
    }
    res.json({
      ok: true,
      hasGoogleConfig: Boolean(saved.googleClientId && saved.googleClientSecret),
      hasUpstashConfig: Boolean(saved.upstashUrl && saved.upstashToken),
      upstashOk,
      upstashError,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/google', createRateLimit(20, 60000), (req, res) => {
  const cfg = loadCloudConfig();
  if (!cfg.googleClientId || !cfg.googleClientSecret) {
    return res.status(400).send(
      '<h3>Chưa cấu hình Google OAuth trên máy chủ.</h3>'
    );
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  const redirectUri = `${proto}://${host}/api/auth/google/callback`;
  const desktopPortRaw = String(req.query.desktop_port || '').replace(/[^0-9]/g, '');
  const desktopPort =
    desktopPortRaw && Number(desktopPortRaw) >= 1024 && Number(desktopPortRaw) <= 65535
      ? desktopPortRaw
      : '';
  const nonce = crypto.randomBytes(16).toString('hex');
  const oauthState = desktopPort ? `${nonce}:${desktopPort}` : nonce;
  res.setHeader(
    'Set-Cookie',
    `crosstune_oauth_state=${oauthState}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${proto === 'https' ? '; Secure' : ''}`
  );
  const params = new URLSearchParams({
    client_id: cfg.googleClientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'select_account',
    state: oauthState,
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

// Local Desktop endpoint that receives authenticated Google profile from Vercel Cloud Auth
app.get('/api/auth/desktop-complete', (req, res) => {
  if (IS_VERCEL) return res.status(404).end();
  try {
    const raw = String(req.query.u || '');
    const decoded = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (!decoded?.sub || !decoded?.email) {
      return res.status(400).send('Invalid login payload.');
    }
    const cloudToken = String(req.query.t || '').trim();
    const rawOrigin = String(req.query.o || '').trim();
    const safeOrigin = isAllowedProxyHost(rawOrigin, ['vercel.app'])
      ? new URL(rawOrigin).origin
      : DEFAULT_CLOUD_ORIGIN;
    const userObj = {
      sub: String(decoded.sub),
      name: String(decoded.name || decoded.email),
      email: String(decoded.email),
      picture: /^https:\/\//i.test(decoded.picture || '') ? String(decoded.picture) : '',
      signedInAt: Date.now(),
      cloudToken: cloudToken || '',
      cloudOrigin: safeOrigin,
    };
    fs.writeFileSync(getAuthUserPath(), JSON.stringify(userObj, null, 2), 'utf8');
    // Redirect immediately back to https://crosstune.vercel.app so the user never sees 127.0.0.1!
    const doneUrl = `${userObj.cloudOrigin}/api/auth/desktop-done?name=${encodeURIComponent(
      userObj.name
    )}&pic=${encodeURIComponent(userObj.picture || '')}`;
    return res.redirect(doneUrl);
  } catch (err) {
    return res.status(400).send(`Lỗi đăng nhập: ${escapeHtml(err.message)}`);
  }
});

// Clean branded confirmation page hosted on https://crosstune.vercel.app after Desktop App sign-in
app.get('/api/auth/desktop-done', (req, res) => {
  const safeName = escapeHtml(String(req.query.name || 'bạn').slice(0, 80));
  const rawPic = String(req.query.pic || '').trim();
  const safePic = /^https:\/\//i.test(rawPic) ? escapeHtml(rawPic) : '';
  res.send(`<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<title>CrossTune — Đăng nhập thành công</title>
<style>body{background:#111113;color:#ededed;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px}
.box{background:#19191b;border:1px solid rgba(255,255,255,.1);padding:34px 40px;border-radius:18px;text-align:center;max-width:420px;box-shadow:0 24px 60px rgba(0,0,0,.55)}
img{width:68px;height:68px;border-radius:50%;margin-bottom:14px;border:2px solid rgba(229,136,75,.65);object-fit:cover}
h2{margin:0 0 8px;font-size:20px;font-weight:600}
p{color:#a1a1a6;font-size:14px;line-height:1.55;margin:0}
.badge{display:inline-block;margin-top:18px;padding:7px 16px;border-radius:999px;background:rgba(76,195,138,.14);color:#4cc38a;font-size:12px;font-weight:500}
.btn{display:inline-block;margin-top:14px;padding:9px 18px;border-radius:10px;background:#26262a;color:#ededed;text-decoration:none;font-size:13px;font-weight:500;border:1px solid rgba(255,255,255,.1)}
.btn:hover{background:#323238}</style></head>
<body><div class="box">
${safePic ? `<img src="${safePic}" alt="">` : ''}
<h2>Xin chào, ${safeName}!</h2>
<p>Đăng nhập Google cho ứng dụng <strong>CrossTune</strong> thành công.<br>Bạn có thể đóng tab này và quay lại ứng dụng ngay bây giờ.</p>
<div class="badge">✓ Đã kết nối tài khoản &amp; Upstash Cloud</div>
<div><a class="btn" href="/">Mở bản Web CrossTune</a></div>
</div></body></html>`);
});

app.get('/api/auth/google/callback', createRateLimit(20, 60000), async (req, res) => {
  try {
    const code = String(req.query.code || '');
    const returnedState = String(req.query.state || '');
    const cookies = parseCookies(req);
    if (cookies.crosstune_oauth_state && returnedState !== cookies.crosstune_oauth_state) {
      return res.status(400).send('Invalid OAuth state (CSRF check failed).');
    }
    const cfg = loadCloudConfig();
    if (!code || !cfg.googleClientId || !cfg.googleClientSecret) {
      return res.status(400).send('Thiếu mã xác thực Google OAuth.');
    }
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.headers['x-forwarded-host'] || req.get('host');
    const redirectUri = `${proto}://${host}/api/auth/google/callback`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: cfg.googleClientId,
        client_secret: cfg.googleClientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return res.status(400).send(`Lỗi lấy token Google: ${tokenData.error_description || tokenData.error || 'Unknown'}`);
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await userRes.json();
    if (!profile?.sub) {
      return res.status(400).send('Không lấy được thông tin tài khoản Google.');
    }

    const userObj = {
      sub: profile.sub,
      name: profile.name || profile.email || 'Google User',
      email: profile.email || '',
      picture: profile.picture || '',
      signedInAt: Date.now(),
    };

    // Persist locally for Desktop Electron
    if (!IS_VERCEL) {
      try {
        fs.writeFileSync(getAuthUserPath(), JSON.stringify(userObj, null, 2), 'utf8');
      } catch {}
    }

    // Set HMAC-SHA256 signed HttpOnly cookie for Vercel Web
    const signedUser = signCookieValue(userObj);
    res.setHeader('Set-Cookie', [
      `crosstune_user=${signedUser}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${proto === 'https' ? '; Secure' : ''}`,
      'crosstune_oauth_state=; Path=/; HttpOnly; Max-Age=0',
    ]);

    // Register/update user in Upstash Redis Admin Directory & pull cloud library
    if (cfg.upstashUrl && cfg.upstashToken) {
      try {
        const existingRaw = await upstashCommand(['HGET', 'crosstune:users', userObj.sub]);
        let prevUser = null;
        if (existingRaw) {
          try {
            prevUser = typeof existingRaw === 'string' ? JSON.parse(existingRaw) : existingRaw;
          } catch {}
        }
        const record = {
          sub: userObj.sub,
          name: userObj.name,
          email: userObj.email,
          picture: userObj.picture,
          firstSeenAt: prevUser?.firstSeenAt || Date.now(),
          lastSeenAt: Date.now(),
          loginCount: (prevUser?.loginCount || 0) + 1,
          source: IS_VERCEL ? 'web' : 'desktop',
        };
        await upstashCommand(['HSET', 'crosstune:users', userObj.sub, JSON.stringify(record)]);
      } catch {}

      try {
        const cloudLib = await upstashGetJson(`crosstune:user:${userObj.sub}:library`);
        if (cloudLib && !IS_VERCEL) {
          const localLib = loadLibrary();
          const mergedPlaylists = [
            ...(cloudLib.playlists || []),
            ...(localLib.playlists || []).filter(
              (lp) => !(cloudLib.playlists || []).some((cp) => cp.id === lp.id)
            ),
          ];
          const mergedLiked = [
            ...(cloudLib.likedTracks || []),
            ...(localLib.likedTracks || []).filter(
              (lt) => !(cloudLib.likedTracks || []).some((ct) => ct.id === lt.id)
            ),
          ];
          saveLibrary({
            ...localLib,
            playlists: mergedPlaylists,
            likedTracks: mergedLiked,
          });
        }
      } catch {}
    }

    const desktopPort = returnedState.includes(':') ? returnedState.split(':')[1] : '';
    if (IS_VERCEL && desktopPort && /^\d{4,5}$/.test(desktopPort)) {
      const payload = Buffer.from(JSON.stringify(userObj), 'utf8').toString('base64url');
      const originUrl = `${proto}://${host}`;
      return res.redirect(
        `http://127.0.0.1:${desktopPort}/api/auth/desktop-complete?u=${encodeURIComponent(payload)}&t=${encodeURIComponent(signedUser)}&o=${encodeURIComponent(originUrl)}`
      );
    }

    if (IS_VERCEL) {
      return res.redirect('/?google_auth=ok');
    }

    const safeName = escapeHtml(userObj.name);
    const safePic = /^https:\/\//i.test(userObj.picture || '') ? escapeHtml(userObj.picture) : '';
    res.send(`<!doctype html>
<html><head><meta charset="utf-8"><title>CrossTune — Đăng nhập thành công</title>
<style>body{background:#111113;color:#ededed;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}
.box{background:#19191b;border:1px solid rgba(255,255,255,.1);padding:32px 38px;border-radius:16px;text-align:center;max-width:400px;box-shadow:0 24px 60px rgba(0,0,0,.5)}
img{width:64px;height:64px;border-radius:50%;margin-bottom:14px;border:2px solid rgba(229,136,75,.6)}
h2{margin:0 0 8px;font-size:20px;font-weight:600}
p{color:#a1a1a6;font-size:14px;line-height:1.5;margin:0}
.badge{display:inline-block;margin-top:16px;padding:6px 14px;border-radius:999px;background:rgba(76,195,138,.14);color:#4cc38a;font-size:12px;font-weight:500}</style></head>
<body><div class="box">
${safePic ? `<img src="${safePic}" alt="">` : ''}
<h2>Xin chào, ${safeName}!</h2>
<p>Đăng nhập Google thành công.<br>Bạn có thể tắt tab này và quay lại ứng dụng CrossTune.</p>
<div class="badge">✓ Đã kết nối tài khoản</div>
</div></body></html>`);
  } catch (err) {
    res.status(500).send(`Lỗi đăng nhập Google: ${err.message}`);
  }
});

app.post('/api/auth/logout', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  try {
    const user = getAuthenticatedUser(req);
    const cfg = loadCloudConfig();
    if (user?.sub && cfg.upstashUrl && cfg.upstashToken) {
      upstashCommand(['HDEL', 'crosstune:live_listening', user.sub]).catch(() => {});
    }
  } catch {}
  try {
    const fp = getAuthUserPath();
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  } catch {}
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const secureFlag = proto === 'https' ? '; Secure' : '';
  res.setHeader('Set-Cookie', [
    `crosstune_user=; Path=/; HttpOnly; SameSite=Lax; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0${secureFlag}`,
    `crosstune_oauth_state=; Path=/; HttpOnly; SameSite=Lax; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0${secureFlag}`,
  ]);
  res.json({ ok: true });
});

app.post('/api/cloud/sync', async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user?.sub) return res.status(401).json({ error: 'Chưa đăng nhập Google' });
    const cfg = loadCloudConfig();
    if (!cfg.upstashUrl || !cfg.upstashToken) {
      if (!IS_VERCEL && user.cloudToken) {
        const proxied = await fetchDesktopCloudProxy(user, '/api/cloud/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: req.body || {},
        });
        if (proxied.ok && proxied.data) {
          if (proxied.data.library) saveLibrary(proxied.data.library);
          lastCloudSyncAt = Date.now();
          return res.json(proxied.data);
        }
        return res.status(proxied.status || 502).json(proxied.data || { error: 'Cloud sync failed' });
      }
      return res.status(400).json({ error: 'Vui lòng đăng xuất và đăng nhập lại Google để kết nối Upstash Cloud' });
    }

    const direction = req.body?.direction || 'both';
    let localLib = loadLibrary();
    let localSession = null;
    try {
      const sf = getSessionFile();
      if (fs.existsSync(sf)) localSession = JSON.parse(fs.readFileSync(sf, 'utf8'));
    } catch {}

    if (direction === 'pull' || direction === 'both') {
      const cloudLib = await upstashGetJson(`crosstune:user:${user.sub}:library`);
      if (cloudLib) {
        localLib = {
          ...localLib,
          playlists: [
            ...(cloudLib.playlists || []),
            ...(localLib.playlists || []).filter(
              (lp) => !(cloudLib.playlists || []).some((cp) => cp.id === lp.id)
            ),
          ],
          likedTracks: [
            ...(cloudLib.likedTracks || []),
            ...(localLib.likedTracks || []).filter(
              (lt) => !(cloudLib.likedTracks || []).some((ct) => ct.id === lt.id)
            ),
          ],
        };
        if (!IS_VERCEL) saveLibrary(localLib);
      }
      const cloudSession = await upstashGetJson(`crosstune:user:${user.sub}:session`);
      if (cloudSession) {
        localSession = { ...(localSession || {}), ...cloudSession };
      }
    }

    if (direction === 'push' || direction === 'both') {
      const incomingLib = req.body?.library || localLib;
      const incomingSession = req.body?.session || localSession;
      await syncUserToUpstash(user, { library: incomingLib, session: incomingSession });
    }

    res.json({
      ok: true,
      syncedAt: Date.now(),
      library: localLib,
      session: localSession,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/update/check', createRateLimit(30, 60000), async (req, res) => {
  try {
    const cfg = loadCloudConfig();
    const manifestUrl = String(
      req.query.url || cfg.updateManifestUrl || 'https://crosstune.vercel.app/version.json'
    ).trim();
    if (!manifestUrl || !isSafePublicHttpsUrl(manifestUrl)) {
      return res.json({
        currentVersion: PKG_VERSION,
        latestVersion: PKG_VERSION,
        hasUpdate: false,
        manifestUrl: '',
      });
    }
    const r = await fetch(manifestUrl, { cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const manifest = await r.json();
    const latestVersion = String(manifest.version || PKG_VERSION);
    const hasUpdate = compareSemver(latestVersion, PKG_VERSION) > 0;
    res.json({
      currentVersion: PKG_VERSION,
      latestVersion,
      hasUpdate,
      title: manifest.title || `CrossTune v${latestVersion}`,
      notes: Array.isArray(manifest.notes) ? manifest.notes : [],
      downloadUrl: manifest.downloadUrl || manifestUrl.replace(/\/version\.json.*$/i, ''),
      releaseDate: manifest.releaseDate || '',
      forceUpdate: Boolean(manifest.forceUpdate),
      manifestUrl,
    });
  } catch (err) {
    res.json({
      currentVersion: PKG_VERSION,
      latestVersion: PKG_VERSION,
      hasUpdate: false,
      error: err.message,
    });
  }
});

// In-App Silent Auto-Updater (Desktop Electron only: downloads .exe -> silent /S install -> auto-relaunch!)
let activeUpdateJob = {
  status: 'idle', // 'idle' | 'downloading' | 'installing' | 'error'
  pct: 0,
  downloadedBytes: 0,
  totalBytes: 0,
  error: '',
};

app.get('/api/update/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(activeUpdateJob);
});

app.post('/api/update/install', createRateLimit(5, 60000), async (req, res) => {
  if (IS_VERCEL) {
    return res.status(403).json({ error: 'Auto-update is only available on Desktop App.' });
  }
  if (activeUpdateJob.status === 'downloading' || activeUpdateJob.status === 'installing') {
    return res.json({ ok: true, job: activeUpdateJob });
  }

  const downloadUrl = String(req.body?.downloadUrl || '').trim();
  if (!downloadUrl || !isSafePublicHttpsUrl(downloadUrl)) {
    return res.status(400).json({ error: 'Link tải bản cập nhật không hợp lệ.' });
  }
  try {
    const u = new URL(downloadUrl);
    const allowedHost =
      u.hostname === 'github.com' ||
      u.hostname.endsWith('.github.com') ||
      u.hostname.endsWith('.githubusercontent.com') ||
      u.hostname.endsWith('.vercel.app');
    if (!allowedHost) {
      return res.status(400).json({ error: 'Nguồn tải không được phép.' });
    }
  } catch {
    return res.status(400).json({ error: 'URL không hợp lệ.' });
  }

  activeUpdateJob = { status: 'downloading', pct: 1, downloadedBytes: 0, totalBytes: 0, error: '' };
  res.json({ ok: true, job: activeUpdateJob });

  (async () => {
    try {
      const tmpInstaller = path.join(os.tmpdir(), `CrossTune-Setup-Update-${Date.now()}.exe`);
      const resp = await fetch(downloadUrl, {
        redirect: 'follow',
        headers: { 'User-Agent': 'CrossTune-Updater/1.0' },
      });
      if (!resp.ok || !resp.body) throw new Error(`Tải thất bại (HTTP ${resp.status})`);

      const total = Number(resp.headers.get('content-length') || 0);
      activeUpdateJob.totalBytes = total;

      const out = fs.createWriteStream(tmpInstaller);
      const reader = resp.body.getReader();
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          received += value.byteLength;
          out.write(Buffer.from(value));
          activeUpdateJob.downloadedBytes = received;
          if (total > 0) {
            activeUpdateJob.pct = Math.min(99, Math.max(1, Math.round((received / total) * 100)));
          }
        }
      }
      await new Promise((resolve, reject) => {
        out.end(() => resolve());
        out.on('error', reject);
      });

      activeUpdateJob.status = 'installing';
      activeUpdateJob.pct = 100;

      const currentExe =
        process.env.PORTABLE_EXECUTABLE_FILE ||
        (process.execPath.toLowerCase().endsWith('crosstune.exe') ? process.execPath : '') ||
        path.join(process.env.LOCALAPPDATA || '', 'Programs', 'CrossTune', 'CrossTune.exe');
      const installDir = path.dirname(currentExe);

      // Write a clean detached Windows .cmd updater:
      // 1. Waits 2s + force-kills any lingering CrossTune.exe so no file is locked
      // 2. Runs NSIS installer directly with /S /D=<installDir> (exact native NSIS syntax!)
      // 3. Relaunches the newly installed CrossTune.exe and cleans up temp files
      const batPath = path.join(os.tmpdir(), `crosstune-updater-${Date.now()}.cmd`);
      const batContent = [
        '@echo off',
        'timeout /t 2 /nobreak >nul',
        'taskkill /F /IM CrossTune.exe >nul 2>&1',
        'timeout /t 1 /nobreak >nul',
        `start "" /wait "${tmpInstaller}" /S /D=${installDir}`,
        'timeout /t 2 /nobreak >nul',
        `if exist "${currentExe}" start "" "${currentExe}"`,
        `del /f /q "${tmpInstaller}" >nul 2>&1`,
        'del /f /q "%~f0" >nul 2>&1',
      ].join('\r\n');
      fs.writeFileSync(batPath, batContent, 'utf8');

      const child = spawn('cmd.exe', ['/c', batPath], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      });
      child.unref();
    } catch (err) {
      activeUpdateJob = {
        status: 'error',
        pct: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        error: err.message || 'Lỗi tải bản cập nhật',
      };
    }
  })();
});

export { app };

export function startCrossTuneServer(options = {}) {
  const port = typeof options === 'number' ? options : (options.port ?? PORT);
  if (options && typeof options === 'object' && options.dataDir) {
    activeDataDir = options.dataDir;
  }
  if (options && typeof options === 'object' && options.downloadDir) {
    activeDownloadDir = options.downloadDir;
  }
  return new Promise((resolve, reject) => {
    const distPath = path.join(__dirname, '..', 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
    const srv = app.listen(port, '127.0.0.1', () => {
      const actualPort = srv.address().port;
      console.log(`CrossTune Media Engine running on http://127.0.0.1:${actualPort}`);
      // Pre-warm dynamic Spotify home feed in background on startup
      buildDynamicSpotifyHome('all').catch(() => {});
      resolve({ server: srv, port: actualPort });
    });
    srv.on('error', reject);
  });
}

// Auto-start only when executed directly from CLI
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  startCrossTuneServer(PORT);
}
