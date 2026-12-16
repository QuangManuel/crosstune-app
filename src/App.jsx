import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import Hls from 'hls.js';
import {
  Home,
  Compass,
  Search,
  Library,
  Heart,
  Download,
  ListMusic,
  ListPlus,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Minus,
  Square,
  MessageSquareQuote,
  Plus,
  Link2,
  X,
  Check,
  Loader2,
  PanelLeft,
  Waves,
  Trash2,
  RefreshCw,
  Disc,
  FolderOpen,
  Settings,
  Globe,
  Palette,
  Image as ImageIcon,
  Upload,
  Copy,
  SlidersHorizontal,
  Sparkles,
  Snowflake,
  RotateCcw,
  Cloud,
  LogIn,
  LogOut,
  ArrowUpCircle,
  Monitor,
  MonitorDown,
  Coffee,
  Shield,
  Users,
  Megaphone,
  Share,
  PlusSquare,
  Smartphone,
  Camera,
  Film,
  MessageCircle,
  Send,
  Mic,
} from 'lucide-react';
import {
  CrossTuneLogo,
  SpotifyGlyph,
  AppleMusicGlyph,
  YouTubeGlyph,
  SoundCloudGlyph,
  PlatformSquareBadge,
  EqualizerMini,
} from './components/PlatformIcons.jsx';
import {
  SantaHatVector,
  SnowflakeVector,
  NoelGarlandVector,
  SantaSleighReindeerVector,
} from './components/NoelDecor.jsx';
import { DownloadAppModal } from './components/DownloadAppModal.jsx';
import {
  SupporterCelebrationModal,
  SupporterStarIcon,
} from './components/SupporterCelebrationModal.jsx';
import LyricCardModal from './components/LyricCardModal.jsx';
import WrappedView from './components/WrappedView.jsx';

function formatTime(sec) {
  if (!sec || Number.isNaN(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Fun Listening-Time Milestone Badges ("Cấp độ Mê Nhạc")
const LISTENING_TIERS = [
  { id: 'newbie', minSec: 0, emoji: '🎧', label: 'Mới nhập môn', cls: 'bg-white/[0.06] border-white/[0.12] text-[#a1a1a6]' },
  { id: 'warm', minSec: 30 * 60, emoji: '🎵', label: 'Tai nghe nóng máy', cls: 'bg-[#3b82f6]/14 border-[#60a5fa]/35 text-[#93c5fd]' },
  { id: 'hooked', minSec: 2 * 3600, emoji: '🔥', label: 'Nghiện nhẹ', cls: 'bg-[#e5884b]/16 border-[#f3a668]/40 text-[#fbbf8a]' },
  { id: 'nightowl', minSec: 10 * 3600, emoji: '💿', label: 'Cày nhạc xuyên đêm', cls: 'bg-[#a855f7]/16 border-[#c084fc]/40 text-[#d8b4fe]' },
  { id: 'dj', minSec: 30 * 3600, emoji: '🎛️', label: 'DJ Phòng Trọ', cls: 'bg-[#10b981]/16 border-[#4cc38a]/40 text-[#86efac]' },
  { id: 'audiophile', minSec: 100 * 3600, emoji: '⚡', label: 'Quạt cứng hệ âm thanh', cls: 'bg-[#f59e0b]/18 border-[#fbbf24]/45 text-[#fde68a]' },
  { id: 'legend', minSec: 300 * 3600, emoji: '👑', label: 'Thánh Nghe Nhạc', cls: 'bg-[#ec4899]/18 border-[#f472b6]/45 text-[#fbcfe8]' },
];

function getListeningTier(totalSec = 0) {
  const sec = Math.max(0, Number(totalSec) || 0);
  let idx = 0;
  for (let i = LISTENING_TIERS.length - 1; i >= 0; i--) {
    if (sec >= LISTENING_TIERS[i].minSec) {
      idx = i;
      break;
    }
  }
  const current = LISTENING_TIERS[idx];
  const next = LISTENING_TIERS[idx + 1] || null;
  const mins = Math.floor(sec / 60);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  const timeText = hrs > 0 ? `${hrs}g ${remMins}p` : `${mins} phút`;
  return { ...current, next, timeText, sec };
}

const LEGACY_DUMMY_TRACK_IDS = new Set([
  'sp_blinding_lights',
  'yt_lofi_midnight',
  'sc_synthwave_sunset',
  'sp_summer_vibes',
  'sp_starboy',
  'yt_chung_ta_cua_tuong_lai',
  'sc_chill_vpop_lofi',
  'sp_die_with_a_smile',
]);

function isLegacyDummyClientTrack(track) {
  if (!track) return false;
  if (LEGACY_DUMMY_TRACK_IDS.has(track.id)) return true;
  if (typeof track.cover === 'string' && track.cover.includes('images.unsplash.com')) return true;
  return false;
}

const I18N = {
  vi: {
    loading: 'Đang tải...',
    navLabel: 'Điều hướng',
    sourcesLabel: 'Nguồn nhạc',
    playlistsLabel: 'Danh sách phát',
    home: 'Trang chủ',
    discover: 'Khám phá',
    search: 'Tìm kiếm',
    library: 'Thư viện',
    liked: 'Đã thích',
    downloads: 'Tải về Offline',
    settings: 'Cài đặt',
    importLink: 'Nhập link',
    importBtn: 'Nhập',
    searchPlaceholder: 'Tìm nhạc hoặc dán link...',
    all: 'Tất cả',
    allSources: 'Tất cả',
    playRadio: 'Phát Radio',
    pastePlaylistLink: 'Nhập link',
    heroTitle: 'Âm nhạc đa nền tảng',
    heroDesc: 'Spotify · YouTube · SoundCloud — không quảng cáo.',
    categoriesTitle: 'Thể loại',
    spotifyPlaylistsTitle: 'Playlist nổi bật',
    spotifyAlbumsTitle: 'Album nổi bật',
    viewAll: 'Tất cả',
    trendingTitle: 'Thịnh hành',
    trendingHint: '',
    picksTitle: 'Khám phá thêm',
    upNext: 'Tiếp theo',
    relatedArtists: 'Nghệ sĩ liên quan',
    downloadsTitle: 'Nhạc Offline',
    openMp3Folder: 'Mở thư mục MP3',
    playOffline: 'Phát Offline',
    settingsTitle: 'Cài đặt',
    settingsSubtitle: '',
    langSection: 'Ngôn ngữ',
    langDesc: '',
    bgSection: 'Hình nền',
    bgDesc: '',
    bgUploadBtn: 'Tải ảnh lên',
    bgUrlPlaceholder: 'Dán URL ảnh (https://...)',
    bgApplyUrl: 'Áp dụng',
    bgBlurLabel: 'Độ mờ nền',
    bgDimLabel: 'Độ tối phủ nền',
    storageSection: 'Thư mục Offline MP3',
    storageDesc: '',
    copyPath: 'Sao chép đường dẫn',
    playbackSection: 'Phát nhạc',
    autoRadioLabel: 'Tự động phát nhạc liên quan',
    autoRadioDesc: '',
    mixupLabel: 'Chuyển bài mượt (Mixup)',
    mixupDesc: '',
    madeForYou: 'Dành cho bạn',
    basedOnRecent: 'Gần đây',
    popularRadio: 'Radio',
    recommendedStations: 'Đài phát',
    nonStopSubtitle: '',
    showAll: 'Tất cả',
    noelTitle: 'Chế độ Giáng Sinh',
    noelDesc: '',
    eqSection: 'Equalizer 10-Band',
    eqDesc: '',
    eqModeAi: 'AI Tự động',
    eqModePreset: 'Theo thể loại',
    eqModeCustom: 'Tùy chỉnh',
    eqAiActivePrefix: 'AI đang tối ưu:',
    eqReset: 'Đặt lại 0dB',
  },
  en: {
    loading: 'Loading...',
    navLabel: 'Navigation',
    sourcesLabel: 'Sources',
    playlistsLabel: 'Playlists',
    home: 'Home',
    discover: 'Discover',
    search: 'Search',
    library: 'Library',
    liked: 'Liked songs',
    downloads: 'Downloads',
    settings: 'Settings',
    importLink: 'Import link',
    importBtn: 'Import',
    searchPlaceholder: 'Search tracks, artists or paste link...',
    all: 'All',
    allSources: 'All sources',
    playRadio: 'Play radio',
    pastePlaylistLink: 'Paste playlist link',
    heroTitle: 'One queue across Spotify, YouTube and SoundCloud',
    heroDesc:
      'Live playlists, categories, and albums. Play any song to automatically weave related tracks and artists across all three platforms.',
    categoriesTitle: 'Music categories',
    spotifyPlaylistsTitle: 'Spotify playlists',
    spotifyAlbumsTitle: 'Featured Spotify albums',
    viewAll: 'View all',
    trendingTitle: 'Trending tracks',
    trendingHint: 'Click any song to seed related radio',
    picksTitle: 'Mixed selections',
    upNext: 'Up next',
    relatedArtists: 'Related artists',
    downloadsTitle: 'Offline Music Downloads',
    openMp3Folder: 'Open MP3 folder',
    playOffline: 'Play offline',
    settingsTitle: 'Settings',
    settingsSubtitle: 'Language, background customization, playback behavior, and offline storage',
    langSection: 'Language',
    langDesc: 'Choose display language across CrossTune',
    bgSection: 'Background customization',
    bgDesc: 'Pick a studio preset, live album-art ambient glow, or upload your own wallpaper image',
    bgUploadBtn: 'Upload image',
    bgUrlPlaceholder: 'Or paste image URL (https://...)',
    bgApplyUrl: 'Apply',
    bgBlurLabel: 'Background blur',
    bgDimLabel: 'Darkness veil (readability)',
    storageSection: 'Offline MP3 download location',
    storageDesc:
      'Downloaded songs are stored as standard .mp3 files for offline listening.',
    copyPath: 'Copy path',
    playbackSection: 'Playback & Recommendations',
    autoRadioLabel: 'Auto Radio (related tracks & artists)',
    autoRadioDesc: 'Automatically blend related Spotify, SoundCloud, and YouTube tracks into Up next',
    mixupLabel: 'Mixup Crossfade',
    mixupDesc: 'Smoothly blend the last seconds of the current track into the next track (0–20s)',
    madeForYou: 'Made for you',
    basedOnRecent: 'Based on your recent listening',
    popularRadio: 'Popular radio',
    recommendedStations: 'Recommended Stations',
    nonStopSubtitle: 'Non-stop music based on your favorite songs and artists.',
    showAll: 'Show all',
    noelTitle: 'Christmas (Noel) Decorations',
    noelDesc: 'Enable gentle snowfall, warm fairy lights, Santa hat, and winter glow',
    eqSection: '10-Band Audio Equalizer (EQ)',
    eqDesc: 'Real-time Web Audio EQ: choose a genre preset, dial custom bands, or let AI auto-tune per track',
    eqModeAi: 'AI Auto-EQ',
    eqModePreset: 'Genre Presets',
    eqModeCustom: 'Custom',
    eqAiActivePrefix: 'AI tuned for:',
    eqReset: 'Reset 0dB',
  },
};

const BG_PRESETS = [
  {
    id: 'christmas_noel',
    nameVi: 'Giáng sinh Noel 🎄',
    nameEn: 'Christmas Noel 🎄',
    swatch:
      'radial-gradient(circle at 20% 15%, #163b2a 0%, #171516 52%, #2c1418 100%)',
  },
  {
    id: 'graphite',
    nameVi: 'Graphite mặc định',
    nameEn: 'Graphite Studio',
    swatch: 'linear-gradient(135deg, #141415 0%, #1c1c1f 100%)',
  },
  {
    id: 'midnight',
    nameVi: 'Đêm xanh Midnight',
    nameEn: 'Midnight Slate',
    swatch: 'radial-gradient(circle at 20% 15%, #1c2c44 0%, #101520 55%, #0c0d11 100%)',
  },
  {
    id: 'amber_glow',
    nameVi: 'Đèn phòng thu ấm',
    nameEn: 'Warm Studio Amber',
    swatch: 'radial-gradient(circle at 75% 15%, #3d2415 0%, #1b1512 50%, #121213 100%)',
  },
  {
    id: 'emerald_mist',
    nameVi: 'Rừng đêm Emerald',
    nameEn: 'Emerald Mist',
    swatch: 'radial-gradient(circle at 25% 20%, #123328 0%, #111b18 52%, #111213 100%)',
  },
  {
    id: 'twilight_violet',
    nameVi: 'Hoàng hôn tím',
    nameEn: 'Twilight Violet',
    swatch: 'radial-gradient(circle at 75% 20%, #331e4d 0%, #191422 54%, #111114 100%)',
  },
  {
    id: 'album_ambient',
    nameVi: 'Theo màu bìa bài hát',
    nameEn: 'Dynamic Album Art',
    swatch: 'linear-gradient(135deg, #6b3b2a 0%, #2a3350 50%, #1d2a2e 100%)',
  },
  {
    id: 'custom_image',
    nameVi: 'Ảnh nền tùy chọn',
    nameEn: 'Custom Wallpaper',
    swatch: 'linear-gradient(135deg, #2d2d34 0%, #19191d 100%)',
  },
];

const WEB_OFFLINE_LIST_KEY = 'crosstune_web_offline_v1';
const webOfflineBlobUrlCache = new Map();

function loadWebOfflineDownloads() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(WEB_OFFLINE_LIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_e) {
    return [];
  }
}

function saveWebOfflineDownloads(list) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(WEB_OFFLINE_LIST_KEY, JSON.stringify(Array.isArray(list) ? list : []));
  } catch (_e) {}
}

function openWebOfflineDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('Trình duyệt không hỗ trợ lưu nhạc offline (IndexedDB).'));
      return;
    }
    const req = window.indexedDB.open('crosstune_offline_audio_v1', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('tracks')) {
        db.createObjectStore('tracks', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không mở được bộ nhớ offline.'));
  });
}

async function saveWebOfflineBlob(trackId, blob) {
  // iOS Safari WebKit has a known bug where raw Blob objects stored in IndexedDB can lose their
  // file backing after reload. Storing the raw ArrayBuffer + mimeType works 100% reliably on iOS!
  const buffer = await blob.arrayBuffer();
  const mimeType = blob.type && blob.type.startsWith('audio/') ? blob.type : 'audio/mpeg';
  const db = await openWebOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    tx.objectStore('tracks').put({ id: trackId, buffer, mimeType, savedAt: Date.now() });
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error('Lưu tệp nhạc offline thất bại.'));
  });
}

async function getWebOfflineBlobUrl(trackId) {
  if (!trackId) return null;
  if (webOfflineBlobUrlCache.has(trackId)) return webOfflineBlobUrlCache.get(trackId);
  try {
    const db = await openWebOfflineDb();
    const record = await new Promise((resolve) => {
      const tx = db.transaction('tracks', 'readonly');
      const req = tx.objectStore('tracks').get(trackId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    if (record) {
      let playableBlob = null;
      if (record.buffer instanceof ArrayBuffer || ArrayBuffer.isView(record.buffer)) {
        playableBlob = new Blob([record.buffer], { type: record.mimeType || 'audio/mpeg' });
      } else if (record.blob) {
        playableBlob =
          record.blob.type && record.blob.type.startsWith('audio/')
            ? record.blob
            : new Blob([record.blob], { type: 'audio/mpeg' });
      }
      if (playableBlob && playableBlob.size > 10000) {
        const url = URL.createObjectURL(playableBlob);
        webOfflineBlobUrlCache.set(trackId, url);
        return url;
      }
    }
  } catch (_e) {}
  return null;
}

async function cacheCoverAsOfflineDataUrl(coverUrl) {
  if (!coverUrl) return '';
  if (coverUrl.startsWith('data:image/')) return coverUrl;
  try {
    const src = /^https?:\/\//i.test(coverUrl)
      ? `/api/image-proxy?url=${encodeURIComponent(coverUrl)}`
      : coverUrl;
    const res = await fetch(src);
    if (!res.ok) return '';
    const blob = await res.blob();
    const imgUrl = URL.createObjectURL(blob);
    try {
      const dataUrl = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const size = 240;
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              const scale = Math.max(size / img.width, size / img.height);
              const w = img.width * scale;
              const h = img.height * scale;
              ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
              resolve(canvas.toDataURL('image/jpeg', 0.82));
              return;
            }
          } catch (_e) {}
          resolve('');
        };
        img.onerror = () => resolve('');
        img.src = imgUrl;
      });
      return dataUrl;
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  } catch (_e) {
    return '';
  }
}

async function deleteWebOfflineBlob(trackId) {
  if (!trackId) return;
  const cachedUrl = webOfflineBlobUrlCache.get(trackId);
  if (cachedUrl) {
    try {
      URL.revokeObjectURL(cachedUrl);
    } catch (_e) {}
    webOfflineBlobUrlCache.delete(trackId);
  }
  try {
    const db = await openWebOfflineDb();
    await new Promise((resolve) => {
      const tx = db.transaction('tracks', 'readwrite');
      tx.objectStore('tracks').delete(trackId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (_e) {}
}

function GoogleGLogo({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

const isDesktopElectron =
  typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('electron');

const isMobileBrowser = () => {
  if (typeof window === 'undefined' || isDesktopElectron) return false;
  return (
    window.innerWidth < 768 ||
    /iphone|ipad|ipod|android|mobile/i.test(navigator.userAgent || '')
  );
};

const isStandalonePwa = () => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true
  );
};

const SESSION_STORAGE_KEY = 'crosstune_session_v2';
const LIBRARY_STORAGE_KEY = 'crosstune_library_v2';
const WEB_PROMO_SEEN_KEY = 'crosstune_web_promo_seen_v1';
const FEEDBACK_PROMPT_AT_KEY = 'crosstune_feedback_prompt_at_v1';
const getProfileStorageKey = (sub) => `crosstune_profile_v1_${sub}`;

// 10-Band Studio Equalizer Frequencies & Genre Curves (dB: -12 to +12)
const EQ_BANDS = [
  { freq: 32, label: '32Hz', type: 'lowshelf' },
  { freq: 64, label: '64Hz', type: 'peaking' },
  { freq: 125, label: '125Hz', type: 'peaking' },
  { freq: 250, label: '250Hz', type: 'peaking' },
  { freq: 500, label: '500Hz', type: 'peaking' },
  { freq: 1000, label: '1kHz', type: 'peaking' },
  { freq: 2000, label: '2kHz', type: 'peaking' },
  { freq: 4000, label: '4kHz', type: 'peaking' },
  { freq: 8000, label: '8kHz', type: 'peaking' },
  { freq: 16000, label: '16kHz', type: 'highshelf' },
];

const EQ_PRESETS = [
  { id: 'flat', nameVi: 'Phẳng (Flat)', nameEn: 'Flat', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'pop', nameVi: 'Pop / V-Pop', nameEn: 'Pop / V-Pop', gains: [2, 3, 2, 0, -1, 1, 3, 3, 2, 2] },
  { id: 'hiphop', nameVi: 'Rap / Hip-Hop', nameEn: 'Rap / Hip-Hop', gains: [6, 5.5, 4, 1.5, -1, 0, 1.5, 2.5, 3, 2] },
  { id: 'edm', nameVi: 'EDM / Remix', nameEn: 'EDM / Remix', gains: [6.5, 5, 3, 0, -1.5, 0.5, 2.5, 4, 5, 4.5] },
  { id: 'ballad', nameVi: 'Ballad / Acoustic', nameEn: 'Ballad / Acoustic', gains: [1, 1.5, 2, 1.5, 1, 2, 3.5, 3, 2, 1.5] },
  { id: 'lofi', nameVi: 'Lo-Fi / Chill', nameEn: 'Lo-Fi / Chill', gains: [3.5, 3, 2, 1, 0.5, -0.5, -1.5, -2.5, -3.5, -4] },
  { id: 'rnb', nameVi: 'R&B / Soul', nameEn: 'R&B / Soul', gains: [4.5, 4, 2.5, 0.5, -0.5, 1, 2.5, 2, 3, 2.5] },
  { id: 'rock', nameVi: 'Rock / Indie', nameEn: 'Rock / Indie', gains: [4, 3, 1.5, -1, -1.5, 1, 3, 4, 3.5, 3] },
  { id: 'vocal', nameVi: 'Rõ giọng hát', nameEn: 'Vocal Boost', gains: [-2, -1.5, -0.5, 1, 3, 4.5, 4.5, 3, 1.5, 0.5] },
  { id: 'noel_warm', nameVi: 'Noel Ấm Áp 🎄', nameEn: 'Warm Noel 🎄', gains: [2.5, 3, 2, 1.5, 0.5, 1, 2, 2.5, 3.5, 4] },
];

function detectAiEqProfile(track) {
  if (!track) return EQ_PRESETS.find((p) => p.id === 'pop');
  const hay = `${track.title || ''} ${track.artist || ''} ${track.album || ''}`.toLowerCase();
  if (/christmas|noel|giáng sinh|jingle|santa|mistletoe|winter|last christmas|all i want for christmas/.test(hay)) {
    return EQ_PRESETS.find((p) => p.id === 'noel_warm');
  }
  if (/remix|edm|house|techno|slap house|vinahouse|club|dj|hardstyle|phonk|bass|drop|dance/.test(hay)) {
    return EQ_PRESETS.find((p) => p.id === 'edm');
  }
  if (/rap|hip.?hop|trap|drill|freestyle|cypher|mck|obito|wxrdie|dangrangto|low g|tlinh|b ray|wean|lil|den vau|đen|justatee|andree|24k|travis|kendrick|drake|don toliver/.test(hay)) {
    return EQ_PRESETS.find((p) => p.id === 'hiphop');
  }
  if (/lofi|lo-fi|chill|study|sleep|rain|ambient|beats|instrumental|piano/.test(hay)) {
    return EQ_PRESETS.find((p) => p.id === 'lofi');
  }
  if (/r&b|rnb|soul|weeknd|sza|frank ocean|justin|soobin|wren evans|grey d|vstra/.test(hay)) {
    return EQ_PRESETS.find((p) => p.id === 'rnb');
  }
  if (/rock|metal|punk|indie|band|guitar|chillies|ngọt|cá hồi hoang|vũ\.|thịnh suy|cigarettes after sex/.test(hay)) {
    return EQ_PRESETS.find((p) => p.id === 'rock');
  }
  if (/ballad|acoustic|live|unplugged|cover|buồn|sad|hà anh tuấn|bùi anh tuấn|phan mạnh quỳnh|vũ cát tường|mỹ tâm|noo/.test(hay)) {
    return EQ_PRESETS.find((p) => p.id === 'ballad');
  }
  return EQ_PRESETS.find((p) => p.id === 'pop');
}

// Deterministic lightweight snowfall particles for Noel mode
const NOEL_SNOWFLAKES = Array.from({ length: 34 }, (_, i) => ({
  id: i,
  left: `${(i * 37 + 7) % 100}%`,
  size: 2 + (i % 4) * 1.4,
  dur: `${9 + (i % 7) * 2.2}s`,
  delay: `${-((i * 1.7) % 14)}s`,
  drift: `${(i % 2 === 0 ? 1 : -1) * (16 + (i % 5) * 10)}px`,
  opacity: 0.28 + (i % 4) * 0.14,
}));

const NOEL_LIGHTS = Array.from({ length: 22 }, (_, i) => {
  const colors = ['#f5b951', '#ef5b5b', '#4cc38a', '#f7d688', '#e5884b'];
  return {
    id: i,
    color: colors[i % colors.length],
    dur: `${2.2 + (i % 4) * 0.65}s`,
    delay: `${(i % 5) * 0.35}s`,
  };
});

function SantaHatIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 36 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 24C7 13 15 6 24 7C28 7.5 31 10.5 32 14.5C28 13 24 14 22.5 17.5C21 20.5 23 23 24 24H5Z"
        fill="#dc3545"
      />
      <rect x="3" y="22.5" width="23" height="5.5" rx="2.75" fill="#f8fafc" />
      <circle cx="31.5" cy="14.5" r="3.4" fill="#f8fafc" />
    </svg>
  );
}

function enhanceColor(r, g, b) {
  const max = Math.max(r, g, b, 1);
  const min = Math.min(r, g, b);
  const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
  let nr = r;
  let ng = g;
  let nb = b;

  const mid = (max + min) / 2;
  const satFactor = 1.45;
  nr = mid + (nr - mid) * satFactor;
  ng = mid + (ng - mid) * satFactor;
  nb = mid + (nb - mid) * satFactor;

  if (lum < 0.18) {
    const lift = 52;
    nr += lift;
    ng += lift * 0.85;
    nb += lift * 1.1;
  } else if (lum > 0.82) {
    nr *= 0.72;
    ng *= 0.72;
    nb *= 0.78;
  }

  return `rgb(${Math.max(18, Math.min(245, Math.round(nr)))}, ${Math.max(
    18,
    Math.min(245, Math.round(ng))
  )}, ${Math.max(24, Math.min(250, Math.round(nb)))})`;
}

export default function App() {
  // Navigation & Responsive Shell state
  const [activeNav, setActiveNav] = useState('home');
  const [navHistory, setNavHistory] = useState(['home']);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [sidebarOpenDesktop, setSidebarOpenDesktop] = useState(false);
  const [sidebarHoverDesktop, setSidebarHoverDesktop] = useState(false);
  const [sidebarDrawerMobile, setSidebarDrawerMobile] = useState(false);
  const ytMobileUnlockedRef = useRef(false);
  const [showQueuePanel, setShowQueuePanel] = useState(true);
  const [queueDrawerOpen, setQueueDrawerOpen] = useState(false);

  // Filter & Search state
  const [platformFilter, setPlatformFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchCollections, setSearchCollections] = useState([]);
  const [showAllSearchCollections, setShowAllSearchCollections] = useState(false);
  const [importedBanner, setImportedBanner] = useState(null);
  const [plSearchQuery, setPlSearchQuery] = useState('');
  const [plSearchResults, setPlSearchResults] = useState([]);
  const [isPlSearching, setIsPlSearching] = useState(false);
  const plSearchAbortRef = useRef(null);
  const plSearchInputRef = useRef(null);

  // Dynamic Spotify Home (Categories, Live Spotify Playlists, Live Spotify Albums) & Persistent Library
  const [activeCategory, setActiveCategory] = useState('all');
  const [homeCategories, setHomeCategories] = useState([]);
  const [spotifyPlaylists, setSpotifyPlaylists] = useState([]);
  const [spotifyAlbums, setSpotifyAlbums] = useState([]);
  const [dailyNewAlbums, setDailyNewAlbums] = useState([]);
  const [dailyDate, setDailyDate] = useState('');
  const [appleTopSongs, setAppleTopSongs] = useState([]);
  const [appleTopAlbums, setAppleTopAlbums] = useState([]);
  const [spotifyTopMixes, setSpotifyTopMixes] = useState([]);
  const [spotifyRecommendedToday, setSpotifyRecommendedToday] = useState([]);
  const [spotifySyncedAt, setSpotifySyncedAt] = useState(0);
  const [isRefreshingSpotifyHome, setIsRefreshingSpotifyHome] = useState(false);
  const [isHomeLoading, setIsHomeLoading] = useState(true);
  const [remoteCollection, setRemoteCollection] = useState({
    loading: false,
    type: null,
    id: null,
    data: null,
  });

  // Smart Auto-Radio Related Queue & Related Artists state
  const [autoRadio, setAutoRadio] = useState(true);
  const [isLoadingRelated, setIsLoadingRelated] = useState(false);
  const [relatedArtists, setRelatedArtists] = useState([]);
  const autoRadioRef = useRef(true);
  const recReqIdRef = useRef(0);
  const lastAutoTopUpSeedRef = useRef('');

  const [trending, setTrending] = useState([]);
  const [unifiedTracks, setUnifiedTracks] = useState([]);
  const [library, setLibrary] = useState(() => ({
    likedTrackIds: [],
    likedTracks: [],
    downloads: loadWebOfflineDownloads(),
    playlists: [],
  }));

  // Playback & Queue state
  const [currentTrack, setCurrentTrack] = useState(null);
  const [queue, setQueue] = useState([]);
  const [playHistory, setPlayHistory] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const isBufferingRef = useRef(false);
  const lastPlaybackErrorRef = useRef('');
  const guestStalledSecRef = useRef(0);
  useEffect(() => {
    isBufferingRef.current = isBuffering;
  }, [isBuffering]);
  const [currentTime, setCurrentTime] = useState(0);
  const [scrubTime, setScrubTime] = useState(null);
  const isScrubbingRef = useRef(false);
  const [duration, setDuration] = useState(228);
  const [volume, setVolume] = useState(0.82);
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('all');
  const [activeEngine, setActiveEngine] = useState('none');
  const activeEngineRef = useRef('none');
  useEffect(() => {
    activeEngineRef.current = activeEngine;
  }, [activeEngine]);

  // Lyrics, Fullscreen Theater & Modals
  const [showLyrics, setShowLyrics] = useState(false);
  const [showLyricCardModal, setShowLyricCardModal] = useState(false);
  const [wrappedData, setWrappedData] = useState(() => {
    try {
      const raw = localStorage.getItem('crosstune_wrapped_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.events)) return parsed;
      }
    } catch (_e) {}
    return { totalSeconds: 0, events: [] };
  });
  const lastWrappedLoggedTrackRef = useRef({ id: '', at: 0 });
  const [lyricsData, setLyricsData] = useState({
    synced: [],
    plain: null,
    lrcDuration: 0,
    loading: false,
  });
  const [isFullscreenTheater, setIsFullscreenTheater] = useState(false);
  const [fsPhase, setFsPhase] = useState('closed'); // 'closed' | 'entering' | 'open' | 'exiting'
  const [fsEnterKey, setFsEnterKey] = useState(0);
  const [isKaraokeMode, setIsKaraokeMode] = useState(false);
  const [karaokeDspActive, setKaraokeDspActive] = useState(false);
  const isKaraokeModeRef = useRef(false);
  const karaokeDspActiveRef = useRef(false);
  const karaokeNodesRef = useRef(null);
  const karaokeOriginalTrackRef = useRef(null);
  const karaokeBeatCacheRef = useRef(new Map());
  const [isFindingKaraokeBeat, setIsFindingKaraokeBeat] = useState(false);
  const [isMvMode, setIsMvMode] = useState(false);
  const [mvHudVisible, setMvHudVisible] = useState(true);
  const [activeDeck, setActiveDeck] = useState(0);
  const mvIdleTimerRef = useRef(null);
  const [isFsIdle, setIsFsIdle] = useState(false);

  // Offline MP3 + 10s Blurred MV Clip & App Settings (Language, Background, Storage)
  const [downloadingIds, setDownloadingIds] = useState({});
  const [offlineBgVideoUrl, setOfflineBgVideoUrl] = useState(null);
  const [language, setLanguage] = useState('vi');
  const [settingsTab, setSettingsTab] = useState('account'); // 'account' | 'appearance' | 'audio' | 'storage'
  const [showCloudAdvanced, setShowCloudAdvanced] = useState(false);
  const [noelMode, setNoelMode] = useState(true);
  const [bgPreset, setBgPreset] = useState(isDesktopElectron ? 'christmas_noel' : 'graphite');
  const [customBgUrl, setCustomBgUrl] = useState('');
  const [customBgUrlDraft, setCustomBgUrlDraft] = useState('');
  const [bgBlur, setBgBlur] = useState(14);
  const [bgDim, setBgDim] = useState(72);
  const [bgUploadState, setBgUploadState] = useState({ active: false, pct: 0, label: '' });
  const [offlineInfo, setOfflineInfo] = useState({ offlineDir: '', count: 0, totalBytes: 0 });
  // Google Auth, Upstash Cloud Sync & Auto-Update State
  const [totalListenSec, setTotalListenSec] = useState(() => {
    try {
      return Math.max(0, Number(localStorage.getItem('crosstune_listen_sec_v1')) || 0);
    } catch (_e) {
      return 0;
    }
  });
  const totalListenSecRef = useRef(totalListenSec);
  useEffect(() => {
    totalListenSecRef.current = totalListenSec;
    try {
      localStorage.setItem('crosstune_listen_sec_v1', String(Math.floor(totalListenSec)));
    } catch (_e) {}
  }, [totalListenSec]);

  const [authState, setAuthState] = useState({
    user: null,
    isAdmin: false,
    isSupporter: false,
    isContributor: false,
    supporterCelebrationSeen: true,
    supporterGrantId: 0,
    donateCode: '',
    hasPendingDonateClaim: false,
    hasGoogleConfig: false,
    hasUpstashConfig: false,
    appVersion: '1.0.0',
    isVercel: false,
    lastSyncedAt: 0,
  });
  const [supporterCelebration, setSupporterCelebration] = useState({
    open: false,
    isPreview: false,
  });
  const [isSubmittingDonateClaim, setIsSubmittingDonateClaim] = useState(false);
  const [adminData, setAdminData] = useState({
    loading: false,
    users: [],
    activeGuests: [],
    feedbacks: [],
    chatThreads: [],
    totalUsers: 0,
    hasUpstash: false,
    adminConfig: { announcement: '', announcementEnabled: false, downloadUrl: '', donateUrl: '' },
    embedSites: [],
  });
  const [embedBlockedByAdmin, setEmbedBlockedByAdmin] = useState(false);
  const [showAdminChat, setShowAdminChat] = useState(false);
  const [adminChatMessages, setAdminChatMessages] = useState([]);
  const [adminChatInput, setAdminChatInput] = useState('');
  const [isSendingAdminChat, setIsSendingAdminChat] = useState(false);
  const [adminChatUnread, setAdminChatUnread] = useState(0);
  const adminChatScrollRef = useRef(null);
  const prevAdminChatUnreadRef = useRef(0);
  const prevAdminInboxUnreadRef = useRef(null);
  const chatNotifyCtxRef = useRef(null);
  const [selectedAdminChatId, setSelectedAdminChatId] = useState('');
  const [adminReplyInput, setAdminReplyInput] = useState('');
  const [isSendingAdminReply, setIsSendingAdminReply] = useState(false);
  const adminConsoleChatScrollRef = useRef(null);
  const [adminTab, setAdminTab] = useState('users'); // 'users' | 'chat' | 'feedback' | 'config'
  const [adminUserSearch, setAdminUserSearch] = useState('');
  const [adminFeedbackFilter, setAdminFeedbackFilter] = useState('all'); // 'all' | 'open' | 'resolved'
  const chatVisitorIdRef = useRef('');
  if (!chatVisitorIdRef.current && typeof window !== 'undefined') {
    try {
      let vid = localStorage.getItem('crosstune_chat_visitor_id_v1');
      if (!vid) {
        vid = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem('crosstune_chat_visitor_id_v1', vid);
      }
      chatVisitorIdRef.current = vid;
    } catch (_e) {
      chatVisitorIdRef.current = `v_${Math.random().toString(36).slice(2, 10)}`;
    }
  }
  const [publicAnnouncement, setPublicAnnouncement] = useState({
    announcement: '',
    announcementEnabled: false,
    downloadUrl: '',
    donateUrl: '',
  });
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState('');
  const [showSatisfactionModal, setShowSatisfactionModal] = useState(false);
  const [satisfactionStep, setSatisfactionStep] = useState('ask'); // 'ask' | 'feedback' | 'donate' | 'thanks'
  const [feedbackCategories, setFeedbackCategories] = useState([]);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [cloudForm, setCloudForm] = useState({
    googleClientId: '',
    googleClientSecret: '',
    upstashUrl: '',
    upstashToken: '',
    updateManifestUrl: '',
  });
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [isSavingCloudCfg, setIsSavingCloudCfg] = useState(false);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [dismissedUpdateVer, setDismissedUpdateVer] = useState('');
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateJob, setUpdateJob] = useState({
    status: 'idle',
    pct: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    error: '',
  });
  const [showDownloadAppModal, setShowDownloadAppModal] = useState(false);
  const [showIosPwaModal, setShowIosPwaModal] = useState(false);
  const [mobileIntroPhase, setMobileIntroPhase] = useState(() => {
    if (typeof window === 'undefined' || !isMobileBrowser()) return 'done';
    try {
      if (sessionStorage.getItem('crosstune_mobile_intro_v1')) return 'done';
    } catch (_e) {}
    return 'show'; // 'show' | 'fade' | 'done'
  });
  const [showDonateModal, setShowDonateModal] = useState(false);
  const [donateTab, setDonateTab] = useState('vietqr'); // 'vietqr' | 'bmc'
  // CrossTune AI Assistant (Groq Llama 3.3 70B)
  const [showAiChat, setShowAiChat] = useState(false);
  const [aiMessages, setAiMessages] = useState([]);
  const [aiInput, setAiInput] = useState('');
  const [isAiThinking, setIsAiThinking] = useState(false);
  const aiScrollRef = useRef(null);
  const [profileDisplayName, setProfileDisplayName] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileAvatar, setProfileAvatar] = useState('');
  const [shareListening, setShareListening] = useState(() => {
    try {
      return localStorage.getItem('crosstune_share_listening_v1') !== '0';
    } catch (_e) {
      return true;
    }
  });
  const shareListeningRef = useRef(shareListening);
  useEffect(() => {
    shareListeningRef.current = shareListening;
  }, [shareListening]);
  const [remotePlayback, setRemotePlayback] = useState(null);
  const [communityFeed, setCommunityFeed] = useState({
    onlineCount: 0,
    listeners: [],
    guests: [],
    loading: false,
  });
  const guestIdRef = useRef('');
  if (!guestIdRef.current && typeof window !== 'undefined') {
    try {
      let gid = sessionStorage.getItem('crosstune_guest_id_v1');
      if (!gid) {
        gid = `g_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
        sessionStorage.setItem('crosstune_guest_id_v1', gid);
      }
      guestIdRef.current = gid;
    } catch (_e) {
      guestIdRef.current = `g_${Math.random().toString(36).slice(2, 10)}`;
    }
  }
  // Listen Together ("Nghe chung") Jam Room State
  const [publicRooms, setPublicRooms] = useState([]);
  const [showJamPanel, setShowJamPanel] = useState(false);
  const [jamState, setJamState] = useState({
    status: 'idle', // 'idle' | 'pending' | 'joined'
    code: '',
    isHost: false,
    room: null,
    roomSummary: null,
  });
  const [roomCreateForm, setRoomCreateForm] = useState({
    name: '',
    isPublic: true,
    requireApproval: true,
    queueMode: 'open', // 'open' | 'approval'
  });
  const [joinRoomCodeInput, setJoinRoomCodeInput] = useState('');
  const [isRoomBusy, setIsRoomBusy] = useState(false);
  const [roomSearchQuery, setRoomSearchQuery] = useState('');
  const [roomSearchResults, setRoomSearchResults] = useState([]);
  const [isRoomSearching, setIsRoomSearching] = useState(false);
  const [jamGuestDetached, setJamGuestDetached] = useState(false);
  const [jamAutoplayBlocked, setJamAutoplayBlocked] = useState(false);
  const jamStateRef = useRef(jamState);
  const jamGuestDetachedRef = useRef(false);
  const jamAutoplayBlockedRef = useRef(false);
  const restoredJamRef = useRef(false);
  const pendingRoomFromUrlRef = useRef('');
  const prevPendingReqCountRef = useRef(0);
  const prevPendingTracksCountRef = useRef(0);
  const lastHandledRoomCmdRef = useRef('');

  useEffect(() => {
    jamStateRef.current = jamState;
    try {
      if ((jamState.status === 'joined' || jamState.status === 'pending') && jamState.code) {
        localStorage.setItem(
          'crosstune_active_jam_v1',
          JSON.stringify({ code: jamState.code, savedAt: Date.now() })
        );
      } else if (jamState.status === 'idle') {
        localStorage.removeItem('crosstune_active_jam_v1');
      }
    } catch (_e) {}
  }, [jamState]);

  useEffect(() => {
    jamGuestDetachedRef.current = jamGuestDetached;
  }, [jamGuestDetached]);

  useEffect(() => {
    jamAutoplayBlockedRef.current = jamAutoplayBlocked;
  }, [jamAutoplayBlocked]);
  const playTrackRef = useRef(null);
  const playNextRef = useRef(null);
  const playPrevRef = useRef(null);
  const preResolvedStreamRef = useRef(new Map());
  const inFlightResolveRef = useRef(new Map());
  const lyricsCacheRef = useRef(new Map());
  const standbyYtCuedRef = useRef({ deckIdx: -1, videoId: '' });
  const standbyAudioPreloadedRef = useRef({ deckIdx: -1, trackId: '', streamUrl: '', streamType: 'progressive' });
  const deferredRecTimerRef = useRef(null);
  const savedVidMapRef = useRef(null);
  const getSavedVideoId = useCallback((trackId) => {
    if (!trackId) return '';
    if (!savedVidMapRef.current) {
      try {
        savedVidMapRef.current = JSON.parse(localStorage.getItem('crosstune_vid_cache_v1') || '{}') || {};
      } catch (_e) {
        savedVidMapRef.current = {};
      }
    }
    const vid = savedVidMapRef.current[trackId];
    return typeof vid === 'string' && /^[A-Za-z0-9_-]{11}$/.test(vid) ? vid : '';
  }, []);
  const rememberResolvedVideoId = useCallback((trackId, vid) => {
    if (!trackId || !vid || !/^[A-Za-z0-9_-]{11}$/.test(String(vid))) return;
    if (!savedVidMapRef.current) savedVidMapRef.current = {};
    if (savedVidMapRef.current[trackId] === vid) return;
    savedVidMapRef.current[trackId] = vid;
    try {
      const keys = Object.keys(savedVidMapRef.current);
      if (keys.length > 300) {
        for (const k of keys.slice(0, keys.length - 250)) delete savedVidMapRef.current[k];
      }
      localStorage.setItem('crosstune_vid_cache_v1', JSON.stringify(savedVidMapRef.current));
    } catch (_e) {}
  }, []);
  const playRequestSeqRef = useRef(0);
  const playAbortRef = useRef(null);
  const lastTrackSwitchAtRef = useRef(0);
  const userPausedRef = useRef(false);
  const lastAuthSubRef = useRef(null);
  const lastLocalPlayAtRef = useRef(0);
  const claimingUntilRef = useRef(0);
  const remotePlaybackRef = useRef(null);
  const deviceIdRef = useRef('');
  if (!deviceIdRef.current && typeof window !== 'undefined') {
    try {
      let id = sessionStorage.getItem('crosstune_device_id_v1');
      if (!id) {
        id = `${isDesktopElectron ? 'app' : 'web'}_${Date.now().toString(36)}_${Math.random()
          .toString(36)
          .slice(2, 8)}`;
        sessionStorage.setItem('crosstune_device_id_v1', id);
      }
      deviceIdRef.current = id;
    } catch (_e) {
      deviceIdRef.current = `dev_${Math.random().toString(36).slice(2, 10)}`;
    }
  }
  const deviceName = isDesktopElectron
    ? 'CrossTune App (PC)'
    : isMobileBrowser()
      ? 'CrossTune Mobile Web'
      : 'CrossTune Web';
  // 10-Band Real Web Audio Equalizer State
  const [eqEnabled, setEqEnabled] = useState(true);
  const [eqMode, setEqMode] = useState('ai'); // 'ai' | 'preset' | 'custom'
  const [eqPresetId, setEqPresetId] = useState('pop');
  const [eqCustomGains, setEqCustomGains] = useState([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const audioCtxRef = useRef(null);
  const eqFiltersRef = useRef([]);
  const connectedAudioDecksRef = useRef(new WeakSet());
  const t = I18N[language] || I18N.vi;
  const [coverPalette, setCoverPalette] = useState([
    'rgb(194, 106, 58)',
    'rgb(88, 96, 124)',
    'rgb(142, 76, 62)',
    'rgb(54, 72, 92)',
  ]);
  const [showImportModal, setShowImportModal] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      showToast('Đã kết nối mạng trở lại!');
    };
    const onOffline = () => {
      setIsOnline(false);
      setActiveNav('downloads');
      showToast('Chế độ Offline — đang hiển thị nhạc đã tải về máy');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setActiveNav('downloads');
    }
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);
  const resolvedVideoIdRef = useRef({ trackId: null, videoId: '' });
  const isRecoveringRef = useRef(false);
  const recoverStuckPlaybackRef = useRef(null);
  const serverYtDlpAvailableRef = useRef(true);
  const warmedDirectYtSetRef = useRef(new Set());
  const batchPrefetchedKeysRef = useRef(new Set());
  const [personalizedData, setPersonalizedData] = useState(null);
  const [isLoadingPersonalized, setIsLoadingPersonalized] = useState(false);
  const personalizedSigRef = useRef('');
  const shelfRefs = useRef({});
  const [expandedShelves, setExpandedShelves] = useState({});
  const [railTooltip, setRailTooltip] = useState(null);
  const [customCollection, setCustomCollection] = useState({
    loading: false,
    id: '',
    badge: '',
    title: '',
    subtitle: '',
    cover: '',
    tracks: [],
    sourceAlbum: null,
  });
  const collectionTracksCacheRef = useRef(new Map());
  const tabSearchInputRef = useRef(null);
  const scrollShelf = useCallback((key, dir) => {
    const el = shelfRefs.current[key];
    if (!el) return;
    const step = Math.max(320, Math.round(el.clientWidth * 0.75));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  }, []);
  const toggleShelfExpand = useCallback((key) => {
    setExpandedShelves((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);
  const [losslessMode, setLosslessMode] = useState(() => {
    try {
      const saved = localStorage.getItem('crosstune_lossless_v1');
      return saved === null ? true : saved === '1';
    } catch (_e) {
      return true;
    }
  });
  const [activeQualityLabel, setActiveQualityLabel] = useState('');

  const warmDirectYtHead = useCallback(
    async (vid) => {
      if (!isDesktopElectron || !serverYtDlpAvailableRef.current || !vid) return false;
      const key = `${vid}_${losslessMode ? '1' : '0'}`;
      if (warmedDirectYtSetRef.current.has(key)) return true;
      try {
        const r = await fetch(
          `/api/yt-audio/${vid}?prefetch=1${losslessMode ? '&quality=lossless' : ''}`
        );
        if (!r.ok) return false;
        const d = await r.json().catch(() => null);
        if (d?.ok && d?.cached) {
          warmedDirectYtSetRef.current.add(key);
          return true;
        }
      } catch (_e) {}
      return false;
    },
    [losslessMode]
  );

  const reportBadYouTubeSource = useCallback((vid, track) => {
    if (!vid || !/^[A-Za-z0-9_-]{6,20}$/.test(String(vid))) return;
    fetch('/api/report-bad-source', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoId: vid,
        artist: track?.artist || '',
        title: track?.title || '',
        duration: Number(track?.duration) || 0,
      }),
    }).catch(() => {});
  }, []);

  const prefetchVisibleBatch = useCallback(
    (tracks, batchKey) => {
      if (!Array.isArray(tracks) || tracks.length === 0) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (batchKey && batchPrefetchedKeysRef.current.has(batchKey)) return;
      const candidates = tracks
        .filter((tr) => tr?.id && tr.platform && tr.platform !== 'local' && !preResolvedStreamRef.current.has(tr.id))
        .slice(0, 6)
        .map((tr) => ({
          id: tr.id,
          platform: tr.platform,
          rawId: tr.rawId || '',
          videoId: tr.videoId || '',
          title: tr.title || '',
          artist: tr.artist || '',
          scQuery: tr.scQuery || '',
          duration: Number(tr.duration) || 0,
        }));
      if (candidates.length === 0) return;
      if (batchKey) batchPrefetchedKeysRef.current.add(batchKey);
      fetch('/api/prefetch-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tracks: candidates,
          preferAudio: isMobileBrowser(),
          quality: losslessMode ? 'lossless' : 'standard',
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          const map = res?.resolved || {};
          const vidsToWarm = [];
          Object.entries(map).forEach(([id, payload]) => {
            if (!payload || payload.error) return;
            preResolvedStreamRef.current.set(id, { data: payload, at: Date.now() });
            if (payload.videoId) {
              rememberResolvedVideoId(id, payload.videoId);
              if (vidsToWarm.length < 2) vidsToWarm.push(payload.videoId);
            }
          });
          if (isDesktopElectron && eqEnabledRef.current && serverYtDlpAvailableRef.current) {
            vidsToWarm.forEach((vid) => {
              warmDirectYtHead(vid);
            });
          }
        })
        .catch(() => {});
    },
    [losslessMode, warmDirectYtHead]
  );

  const preResolveTrack = useCallback(
    (track) => {
      if (!track?.id || track.platform === 'local') return null;
      if ((library.downloads || []).some((d) => d && d.id === track.id && d.isOffline)) return null;
      if (track.platform === 'youtube' && !isMobileBrowser() && (track.videoId || track.rawId)) {
        const directVid = track.videoId || track.rawId;
        if (isDesktopElectron && eqEnabledRef.current && serverYtDlpAvailableRef.current && directVid) {
          warmDirectYtHead(directVid);
        }
        return null; // 0ms direct play, no network needed!
      }
      const savedVid = !isMobileBrowser() ? getSavedVideoId(track.id) : '';
      if (savedVid && (track.platform === 'spotify' || track.platform === 'apple')) {
        const hit = {
          engine: 'youtube',
          videoId: savedVid,
          quality:
            track.platform === 'apple'
              ? 'Apple Hi-Res · OPUS 160k'
              : losslessMode
                ? 'OPUS 160k'
                : 'AAC 128k',
        };
        preResolvedStreamRef.current.set(track.id, { data: hit, at: Date.now() });
        if (isDesktopElectron && eqEnabledRef.current && serverYtDlpAvailableRef.current) {
          warmDirectYtHead(savedVid);
        }
        return Promise.resolve(hit);
      }
      const existing = preResolvedStreamRef.current.get(track.id);
      const maxAgeMs = existing?.data?.engine === 'audio' ? 7 * 60 * 1000 : 20 * 60 * 1000;
      if (existing && Date.now() - existing.at < maxAgeMs) {
        if (
          existing.data?.engine === 'audio' &&
          existing.data?.streamType !== 'hls' &&
          String(existing.data?.streamUrl || '').startsWith('/api/sc-proxy?')
        ) {
          fetch(`${existing.data.streamUrl}&prefetch=1`).catch(() => {});
        }
        return Promise.resolve(existing.data);
      }
      if (inFlightResolveRef.current.has(track.id)) {
        return inFlightResolveRef.current.get(track.id);
      }
      const params = new URLSearchParams({
        trackId: track.id || '',
        platform: track.platform,
        rawId: track.rawId || '',
        videoId: track.videoId || '',
        title: track.title || '',
        artist: track.artist || '',
        scQuery: track.scQuery || '',
        duration: String(track.duration || 0),
        preferAudio: isMobileBrowser() ? '1' : '0',
        quality: losslessMode ? 'lossless' : 'standard',
        externalAudioToken: track.externalAudioToken || '',
        externalUrl: track.externalUrl || '',
      });
      const p = fetch(`/api/resolve-play?${params.toString()}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && !data.error) {
            preResolvedStreamRef.current.set(track.id, { data, at: Date.now() });
            if (data.videoId) {
              rememberResolvedVideoId(track.id, data.videoId);
              if (isDesktopElectron && eqEnabledRef.current && serverYtDlpAvailableRef.current) {
                warmDirectYtHead(data.videoId);
              }
            } else if (
              data.engine === 'audio' &&
              data.streamType !== 'hls' &&
              String(data.streamUrl || '').startsWith('/api/sc-proxy?')
            ) {
              fetch(`${data.streamUrl}&prefetch=1`).catch(() => {});
            }
            return data;
          }
          return null;
        })
        .catch(() => null)
        .finally(() => {
          inFlightResolveRef.current.delete(track.id);
        });
      inFlightResolveRef.current.set(track.id, p);
      return p;
    },
    [library.downloads, losslessMode, warmDirectYtHead]
  );
  const toggleLosslessMode = useCallback(() => {
    setLosslessMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('crosstune_lossless_v1', next ? '1' : '0');
      } catch (_e) {}
      showToast(
        next
          ? 'Đã bật chế độ Lossless / Hi-Res Audio (Opus Master & FLAC/WAV)'
          : 'Đã chuyển về chất lượng âm thanh chuẩn 320kbps'
      );
      return next;
    });
  }, []);
  const [importUrlInput, setImportUrlInput] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [showNewPlaylistModal, setShowNewPlaylistModal] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [playlistPickerTrack, setPlaylistPickerTrack] = useState(null);
  const [toast, setToast] = useState(null);

  // Fullscreen 10s MV loop state
  const [bgMvVideoId, setBgMvVideoId] = useState(null);
  const [bgMvPlaying, setBgMvPlaying] = useState(false);
  const [bgLoopDip, setBgLoopDip] = useState(false);
  const [ytBgReady, setYtBgReady] = useState(false);

  // Dual-Deck 0-20s Mixup Crossfade & Per-Track Lyrics Sync Offset
  const [mixupSeconds, setMixupSeconds] = useState(0);
  const [showMixupPopover, setShowMixupPopover] = useState(false);
  const [isMixupBlending, setIsMixupBlending] = useState(false);
  const [lyricOffsets, setLyricOffsets] = useState({});

  // Dual-Deck Media Refs
  const searchInputRef = useRef(null);
  const audioDecksRef = useRef([null, null]);
  const hlsDecksRef = useRef([null, null]);
  const ytDecksRef = useRef([null, null]);
  const ytDecksReadyRef = useRef([false, false]);
  const pendingYtDecksRef = useRef([null, null]);
  const activeDeckRef = useRef(0);
  const deckEnginesRef = useRef(['none', 'none']);
  const deckGainRef = useRef([1, 0]);
  const crossfadeTimerRef = useRef(null);
  const isCrossfadingRef = useRef(false);
  const failedYtIdsRef = useRef(new Set());

  const volumeRef = useRef(0.82);
  const isMutedRef = useRef(false);
  const isPlayingRef = useRef(false);
  const mixupSecondsRef = useRef(0);
  const repeatModeRef = useRef('all');
  const triggerMixupRef = useRef(null);
  const lyricsFetchedDurRef = useRef(0);

  const ytBgPlayerRef = useRef(null);
  const ytBgReadyRef = useRef(false);
  const bgClipBoundsRef = useRef({ start: 35, end: 45 });

  const currentTrackRef = useRef(null);
  const handleTrackEndRef = useRef(null);
  const fsIdleTimerRef = useRef(null);
  const fsActiveLyricRef = useRef(null);
  const fsLyricsContainerRef = useRef(null);
  const lastFsMouseRef = useRef({ x: -1, y: -1 });
  const playerTrackGroupRef = useRef(null);
  const playerCoverRef = useRef(null);
  const fsMorphUnitRef = useRef(null);
  const fsCoverImgRef = useRef(null);
  const fsClosingRef = useRef(false);
  const playerOriginMetricsRef = useRef({ left: 20, bottomOffset: 16, size: 48 });
  const isSessionRestoredRef = useRef(false);
  const pendingResumeTimeRef = useRef(0);
  const targetSeekOnReadyRef = useRef(0);
  const currentTimeRef = useRef(0);
  const durationRef = useRef(228);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);
  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);
  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    mixupSecondsRef.current = mixupSeconds;
  }, [mixupSeconds]);
  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);
  useEffect(() => {
    autoRadioRef.current = autoRadio;
  }, [autoRadio]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const navigateTo = useCallback(
    (view) => {
      setActiveNav(view);
      setSidebarDrawerMobile(false);
      setNavHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        if (sliced[sliced.length - 1] === view) return sliced;
        const next = [...sliced, view];
        setHistoryIdx(next.length - 1);
        return next;
      });
    },
    [historyIdx]
  );

  const goBack = () => {
    if (historyIdx > 0) {
      const nextIdx = historyIdx - 1;
      setHistoryIdx(nextIdx);
      setActiveNav(navHistory[nextIdx]);
    }
  };

  const goForward = () => {
    if (historyIdx < navHistory.length - 1) {
      const nextIdx = historyIdx + 1;
      setHistoryIdx(nextIdx);
      setActiveNav(navHistory[nextIdx]);
    }
  };

  // Smart Related Tracks & Related Artists Queue Engine
  const queueRef = useRef([]);
  const playHistoryRef = useRef([]);
  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);
  useEffect(() => {
    playHistoryRef.current = playHistory;
  }, [playHistory]);

  const refreshRelatedQueue = useCallback(
    async (seedTrack, { mode = 'replace_auto', silent = true } = {}) => {
      if (!seedTrack || !seedTrack.title) return;
      const reqId = ++recReqIdRef.current;
      setIsLoadingRelated(true);

      try {
        const curQueue = queueRef.current;
        const hist = playHistoryRef.current;
        const keptQueue =
          mode === 'replace_auto' ? curQueue.filter((t) => t.userQueued) : curQueue;
        const excludeIds = [
          seedTrack.id,
          ...keptQueue.map((t) => t.id),
          ...hist.slice(0, 18).map((t) => t.id),
        ].filter(Boolean);

        const res = await fetch('/api/recommendations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            seedTrack,
            excludeIds,
            limit: 12,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (reqId !== recReqIdRef.current) return;

        if (Array.isArray(data.relatedArtists)) {
          setRelatedArtists(data.relatedArtists);
        }

        const incoming = Array.isArray(data.tracks) ? data.tracks : [];
        if (incoming.length === 0) return;

        setQueue((prev) => {
          if (mode === 'replace_auto') {
            const pinned = prev.filter((t) => t.userQueued && t.id !== seedTrack.id);
            const pinnedIds = new Set([seedTrack.id, ...pinned.map((t) => t.id)]);
            const freshAuto = incoming.filter((t) => !pinnedIds.has(t.id));
            return [...pinned, ...freshAuto];
          }
          // mode === 'append'
          const existingIds = new Set([seedTrack.id, ...prev.map((t) => t.id)]);
          const appended = incoming.filter((t) => !existingIds.has(t.id));
          return [...prev, ...appended];
        });

        if (!silent) {
          showToast(`Đã cập nhật ${incoming.length} bài liên quan tới "${seedTrack.title}"`);
        }
      } catch (err) {
        console.error('Related recommendations error:', err);
      } finally {
        if (reqId === recReqIdRef.current) setIsLoadingRelated(false);
      }
    },
    [showToast]
  );

  // Open a live Spotify Editorial Playlist or Dynamic Spotify Album
  const openSpotifyPlaylist = useCallback(
    async (plCard) => {
      const spId = String(plCard.spotifyPlaylistId || plCard.id || '').replace(/^sp_pl_/, '');
      if (!spId) return;
      navigateTo(`sp_playlist:${spId}`);
      setRemoteCollection({
        loading: true,
        type: 'spotify_playlist',
        id: spId,
        data: {
          title: plCard.title,
          subtitle: plCard.subtitle || 'Spotify',
          cover: plCard.cover,
          tracks: [],
        },
      });
      try {
        const res = await fetch(`/api/spotify-playlist/${encodeURIComponent(spId)}`);
        const data = await res.json();
        if (res.ok && !data.error) {
          if (Array.isArray(data.tracks) && data.tracks.length > 0) {
            collectionTracksCacheRef.current.set(`sp_pl:${spId}`, data.tracks);
          }
          setRemoteCollection({ loading: false, type: 'spotify_playlist', id: spId, data });
        } else {
          setRemoteCollection((prev) => ({ ...prev, loading: false }));
        }
      } catch (_e) {
        setRemoteCollection((prev) => ({ ...prev, loading: false }));
      }
    },
    [navigateTo]
  );

  const openAlbumDetail = useCallback(
    async (albumCard) => {
      const albId = String(albumCard.id || albumCard.collectionId || '');
      if (!albId) return;
      navigateTo(`album:${albId}`);
      setRemoteCollection({
        loading: true,
        type: 'album',
        id: albId,
        data: {
          title: albumCard.title,
          artist: albumCard.artist,
          cover: albumCard.cover,
          platform: albumCard.platform || 'spotify',
          releaseYear: albumCard.releaseYear || '',
          tracks: [],
        },
      });
      try {
        const res = await fetch(`/api/album/${encodeURIComponent(albId)}`);
        const data = await res.json();
        if (res.ok && !data.error) {
          if (albumCard.platform === 'apple') {
            data.platform = 'apple';
            if (Array.isArray(data.tracks)) {
              data.tracks = data.tracks.map((tr) => ({ ...tr, platform: 'apple', qualityHint: 'Apple Hi-Res' }));
            }
          }
          if (Array.isArray(data.tracks) && data.tracks.length > 0) {
            collectionTracksCacheRef.current.set(`alb:${albId}`, data.tracks);
          }
          setRemoteCollection({ loading: false, type: 'album', id: albId, data });
        } else {
          setRemoteCollection((prev) => ({ ...prev, loading: false }));
        }
      } catch (_e) {
        setRemoteCollection((prev) => ({ ...prev, loading: false }));
      }
    },
    [navigateTo]
  );

  const openYouTubePlaylist = useCallback(
    async (plCard) => {
      const plId = String(plCard.playlistId || plCard.id || '').replace(/^yt_pl_/, '');
      if (!plId) return;
      navigateTo(`yt_playlist:${plId}`);
      setRemoteCollection({
        loading: true,
        type: 'yt_playlist',
        id: plId,
        data: {
          title: plCard.title,
          artist: plCard.artist || 'YouTube',
          cover: plCard.cover,
          platform: 'youtube',
          tracks: [],
        },
      });
      try {
        const res = await fetch(`/api/youtube-playlist/${encodeURIComponent(plId)}`);
        const data = await res.json();
        if (res.ok && !data.error) {
          if (Array.isArray(data.tracks) && data.tracks.length > 0) {
            collectionTracksCacheRef.current.set(`yt_pl:${plId}`, data.tracks);
          }
          setRemoteCollection({ loading: false, type: 'yt_playlist', id: plId, data });
        } else {
          setRemoteCollection((prev) => ({ ...prev, loading: false }));
        }
      } catch (_e) {
        setRemoteCollection((prev) => ({ ...prev, loading: false }));
      }
    },
    [navigateTo]
  );

  const selectSpotifyCategory = useCallback(async (catId) => {
    setActiveCategory(catId);
    setIsHomeLoading(true);
    try {
      const res = await fetch(`/api/home?category=${encodeURIComponent(catId)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.categories)) setHomeCategories(data.categories);
      setSpotifyPlaylists(data.playlists || []);
      setSpotifyAlbums(data.albums || []);
      setDailyNewAlbums(data.dailyNewAlbums || []);
      if (data.dailyDate) setDailyDate(data.dailyDate);
      setAppleTopSongs(data.appleTopSongs || []);
      setAppleTopAlbums(data.appleTopAlbums || []);
      setSpotifyTopMixes(data.topMixes || []);
      setSpotifyRecommendedToday(data.recommendedToday || []);
      if (data.syncedAt) setSpotifySyncedAt(data.syncedAt);
      setTrending(data.trending || []);
      setUnifiedTracks(data.unifiedTracks || []);
    } catch (err) {
      console.error('Switch Spotify category error:', err);
    } finally {
      setIsHomeLoading(false);
    }
  }, []);

  const refreshSpotifyHome = useCallback(
    async (silent = false) => {
      setIsRefreshingSpotifyHome(true);
      try {
        const res = await fetch(
          `/api/home?category=${encodeURIComponent(activeCategory || 'all')}&force=1`,
          { cache: 'no-store' }
        );
        if (!res.ok) throw new Error('Refresh failed');
        const data = await res.json();
        if (Array.isArray(data.categories)) setHomeCategories(data.categories);
        setSpotifyPlaylists(data.playlists || []);
        setSpotifyAlbums(data.albums || []);
        setDailyNewAlbums(data.dailyNewAlbums || []);
        if (data.dailyDate) setDailyDate(data.dailyDate);
        setAppleTopSongs(data.appleTopSongs || []);
        setAppleTopAlbums(data.appleTopAlbums || []);
        setSpotifyTopMixes(data.topMixes || []);
        setSpotifyRecommendedToday(data.recommendedToday || []);
        setSpotifySyncedAt(data.syncedAt || Date.now());
        setTrending(data.trending || []);
        setUnifiedTracks(data.unifiedTracks || []);
        if (!silent) {
          showToast(
            language === 'en'
              ? 'Updated latest mixes & recommendations from Spotify!'
              : 'Đã cập nhật tuyển tập & gợi ý mới nhất từ Spotify!'
          );
        }
      } catch (_e) {
        if (!silent) {
          showToast(
            language === 'en'
              ? 'Could not refresh Spotify feed right now'
              : 'Chưa thể cập nhật từ Spotify lúc này'
          );
        }
      } finally {
        setIsRefreshingSpotifyHome(false);
      }
    },
    [activeCategory, language, showToast]
  );

  // Auto-refresh Spotify mixes & daily recommendations every 30 minutes
  useEffect(() => {
    const timer = setInterval(() => {
      refreshSpotifyHome(true);
    }, 30 * 60 * 1000);
    return () => clearInterval(timer);
  }, [refreshSpotifyHome]);

  // Load Dynamic Spotify Home, Persistent Library & Last Session on startup
  useEffect(() => {
    (async () => {
      setIsHomeLoading(true);
      try {
        try {
          localStorage.removeItem('crosstune_session_v1');
        } catch (_e) {}

        let savedSession = null;
        try {
          const rawLocal = localStorage.getItem(SESSION_STORAGE_KEY);
          if (rawLocal) savedSession = JSON.parse(rawLocal);
        } catch (_e) {}

        const initialCat = savedSession?.activeCategory || 'all';
        setActiveCategory(initialCat);

        const res = await fetch(`/api/home?category=${encodeURIComponent(initialCat)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.categories)) setHomeCategories(data.categories);
        setSpotifyPlaylists(data.playlists || []);
        setSpotifyAlbums(data.albums || []);
        setDailyNewAlbums(data.dailyNewAlbums || []);
        if (data.dailyDate) setDailyDate(data.dailyDate);
        setAppleTopSongs(data.appleTopSongs || []);
        setAppleTopAlbums(data.appleTopAlbums || []);
        setSpotifyTopMixes(data.topMixes || []);
        setSpotifyRecommendedToday(data.recommendedToday || []);
        setSpotifySyncedAt(data.syncedAt || Date.now());
        setTrending(data.trending || []);
        setUnifiedTracks(data.unifiedTracks || []);

        // Merge localStorage library (crucial for persistent Web data) with server/Upstash library
        let localWebLib = null;
        try {
          const rawLib = localStorage.getItem(LIBRARY_STORAGE_KEY);
          if (rawLib) localWebLib = JSON.parse(rawLib);
        } catch (_e) {}

        if (data.library || localWebLib) {
          const srvLib = data.library || {};
          const webLib = localWebLib || {};
          const mergedPlaylists = [
            ...(srvLib.playlists || []),
            ...(webLib.playlists || []).filter(
              (wp) => !(srvLib.playlists || []).some((sp) => sp.id === wp.id)
            ),
          ];
          const mergedLiked = [
            ...(srvLib.likedTracks || []),
            ...(webLib.likedTracks || []).filter(
              (wt) => !(srvLib.likedTracks || []).some((st) => st.id === wt.id)
            ),
          ];
          const mergedLikedIds = Array.from(
            new Set([
              ...(srvLib.likedTrackIds || []),
              ...(webLib.likedTrackIds || []),
              ...mergedLiked.map((tr) => tr.id),
            ])
          );
          const localWebDownloads = !isDesktopElectron ? loadWebOfflineDownloads() : [];
          setLibrary({
            likedTrackIds: mergedLikedIds,
            likedTracks: mergedLiked,
            playlists: mergedPlaylists,
            downloads: !isDesktopElectron
              ? localWebDownloads
              : srvLib.downloads || webLib.downloads || [],
          });
        }

        if (typeof data.capabilities?.ytDlpAvailable === 'boolean') {
          serverYtDlpAvailableRef.current = data.capabilities.ytDlpAvailable;
        }
        if (isDesktopElectron && !savedSession && data.library?.lastSession) {
          savedSession = data.library.lastSession;
        }

        const hasValidSavedTrack =
          savedSession?.currentTrack && !isLegacyDummyClientTrack(savedSession.currentTrack);

        if (savedSession) {
          if (typeof savedSession.volume === 'number') setVolume(savedSession.volume);
          if (typeof savedSession.isMuted === 'boolean') setIsMuted(savedSession.isMuted);
          if (typeof savedSession.isShuffle === 'boolean') setIsShuffle(savedSession.isShuffle);
          if (savedSession.repeatMode) setRepeatMode(savedSession.repeatMode);
          if (typeof savedSession.autoRadio === 'boolean') setAutoRadio(savedSession.autoRadio);
          if (savedSession.language === 'vi' || savedSession.language === 'en') {
            setLanguage(savedSession.language);
          }
          if (typeof savedSession.noelMode === 'boolean') setNoelMode(savedSession.noelMode);
          if (savedSession.bgPreset) setBgPreset(savedSession.bgPreset);
          if (typeof savedSession.eqEnabled === 'boolean') setEqEnabled(savedSession.eqEnabled);
          if (savedSession.eqMode === 'ai' || savedSession.eqMode === 'preset' || savedSession.eqMode === 'custom') {
            setEqMode(savedSession.eqMode);
          }
          if (savedSession.eqPresetId) setEqPresetId(savedSession.eqPresetId);
          if (Array.isArray(savedSession.eqCustomGains) && savedSession.eqCustomGains.length === 10) {
            setEqCustomGains(savedSession.eqCustomGains);
          }
          if (typeof savedSession.customBgUrl === 'string') {
            setCustomBgUrl(savedSession.customBgUrl);
            setCustomBgUrlDraft(savedSession.customBgUrl);
          }
          if (typeof savedSession.bgBlur === 'number') setBgBlur(savedSession.bgBlur);
          if (typeof savedSession.bgDim === 'number') setBgDim(savedSession.bgDim);
          if (typeof savedSession.mixupSeconds === 'number') {
            setMixupSeconds(Math.max(0, Math.min(20, savedSession.mixupSeconds)));
          }
          if (savedSession.lyricOffsets && typeof savedSession.lyricOffsets === 'object') {
            setLyricOffsets(savedSession.lyricOffsets);
          }
          if (savedSession.platformFilter) setPlatformFilter(savedSession.platformFilter);
          if (
            savedSession.activeNav &&
            !savedSession.activeNav.startsWith('search') &&
            !savedSession.activeNav.startsWith('sp_playlist:') &&
            !savedSession.activeNav.startsWith('album:') &&
            !savedSession.activeNav.startsWith('collection:')
          ) {
            setActiveNav(savedSession.activeNav);
          }
        }

        if (hasValidSavedTrack) {
          setCurrentTrack(savedSession.currentTrack);
          const restoredDur = savedSession.duration || savedSession.currentTrack.duration || 228;
          const restoredTime = Math.min(
            restoredDur - 1,
            Math.max(0, Number(savedSession.currentTime) || 0)
          );
          setDuration(restoredDur);
          setCurrentTime(restoredTime);
          pendingResumeTimeRef.current = restoredTime;

          const cleanSavedQueue = Array.isArray(savedSession.queue)
            ? savedSession.queue.filter((t) => !isLegacyDummyClientTrack(t))
            : [];
          if (cleanSavedQueue.length > 0) {
            setQueue(cleanSavedQueue);
          } else {
            refreshRelatedQueue(savedSession.currentTrack, { mode: 'replace_auto' });
          }
          if (Array.isArray(savedSession.playHistory)) {
            setPlayHistory(savedSession.playHistory.filter((t) => !isLegacyDummyClientTrack(t)));
          }
        } else {
          // First-time visit: do NOT auto-load or play any track until the user picks one
          setCurrentTrack(null);
          setQueue([]);
        }
      } catch (err) {
        console.error('Failed to load dynamic Spotify home feed:', err);
      } finally {
        setIsHomeLoading(false);
        isSessionRestoredRef.current = true;
      }
    })();
  }, [refreshRelatedQueue]);

  const saveSessionSnapshot = useCallback(
    (syncToDisk = true) => {
      if (!isSessionRestoredRef.current || !currentTrackRef.current) return;
      const snapshot = {
        currentTrack: currentTrackRef.current,
        currentTime: currentTimeRef.current,
        duration: durationRef.current,
        queue,
        playHistory: playHistory.slice(0, 25),
        volume,
        isMuted,
        isShuffle,
        repeatMode,
        mixupSeconds,
        lyricOffsets,
        platformFilter,
        activeNav,
        activeCategory,
        autoRadio,
        language,
        noelMode,
        bgPreset,
        customBgUrl,
        bgBlur,
        bgDim,
        eqEnabled,
        eqMode,
        eqPresetId,
        eqCustomGains,
        savedAt: Date.now(),
      };
      try {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(snapshot));
      } catch (_e) {}
      if (syncToDisk) {
        fetch('/api/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(snapshot),
        }).catch(() => {});
      }
    },
    [
      activeNav,
      isMuted,
      isShuffle,
      lyricOffsets,
      mixupSeconds,
      platformFilter,
      playHistory,
      queue,
      repeatMode,
      volume,
      activeCategory,
      autoRadio,
      language,
      noelMode,
      bgPreset,
      customBgUrl,
      bgBlur,
      bgDim,
      eqEnabled,
      eqMode,
      eqPresetId,
      eqCustomGains,
    ]
  );

  useEffect(() => {
    if (!isSessionRestoredRef.current) return;
    saveSessionSnapshot(true);
  }, [
    currentTrack,
    queue,
    volume,
    isMuted,
    isShuffle,
    repeatMode,
    mixupSeconds,
    lyricOffsets,
    platformFilter,
    activeNav,
    activeCategory,
    autoRadio,
    language,
    noelMode,
    bgPreset,
    customBgUrl,
    bgBlur,
    bgDim,
    eqEnabled,
    eqMode,
    eqPresetId,
    eqCustomGains,
    saveSessionSnapshot,
  ]);

  // Compute active 10-band EQ curve (AI Auto-EQ / Genre Preset / Custom)
  const aiDetectedEq = useMemo(() => detectAiEqProfile(currentTrack), [currentTrack]);
  const activeEqGains = useMemo(() => {
    if (!eqEnabled) return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    if (eqMode === 'ai') return aiDetectedEq?.gains || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    if (eqMode === 'preset') {
      return EQ_PRESETS.find((p) => p.id === eqPresetId)?.gains || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    }
    return eqCustomGains;
  }, [eqEnabled, eqMode, aiDetectedEq, eqPresetId, eqCustomGains]);

  const activeEqGainsRef = useRef([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const eqEnabledRef = useRef(eqEnabled);
  useEffect(() => {
    activeEqGainsRef.current = activeEqGains;
    eqEnabledRef.current = eqEnabled;
  }, [activeEqGains, eqEnabled]);

  // Lazily wire both HTML5 Audio Decks into a shared 10-Band Web Audio BiquadFilter + Studio Compressor chain
  // IMPORTANT: Skip AudioContext routing on Mobile browsers so iOS/Android keep playing audio in background when switching tabs/apps!
  const ensureAudioEqGraph = useCallback(() => {
    if (typeof window === 'undefined' || isMobileBrowser()) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      if (!audioCtxRef.current) {
        const ctx = new AudioCtx();
        const currentGains = activeEqGainsRef.current || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        const filters = EQ_BANDS.map((band, idx) => {
          const f = ctx.createBiquadFilter();
          f.type = band.type;
          f.frequency.value = band.freq;
          if (band.type === 'peaking') f.Q.value = 1.4;
          f.gain.value = Math.max(-12, Math.min(12, Number(currentGains[idx] || 0)));
          return f;
        });
        for (let i = 0; i < filters.length - 1; i++) {
          filters[i].connect(filters[i + 1]);
        }
        // Subtle studio limiter/compressor prevents clipping when boosting bass/treble +12dB
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -6;
        compressor.knee.value = 14;
        compressor.ratio.value = 3.5;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.16;

        // Real-time Karaoke Vocal Removal DSP Stage (Dry/Wet parallel routing before compressor)
        const eqOut = filters[filters.length - 1];
        const dryGain = ctx.createGain();
        const wetGain = ctx.createGain();
        dryGain.gain.value = karaokeDspActiveRef.current ? 0 : 1;
        wetGain.gain.value = karaokeDspActiveRef.current ? 1 : 0;

        // Dry normal stereo path
        eqOut.connect(dryGain);
        dryGain.connect(compressor);

        // Wet Karaoke path (Deep Studio Vocal Removal):
        // 1) Cascaded 24dB/oct Sub-Bass Preservation (<115Hz) so kick/bass stay punchy with ZERO low-vocal bleed!
        // 2) Precision Center Cancellation (L - R) + 24dB/oct HighPass (>125Hz)
        // 3) 3-Band Vocal Formant & Stereo Reverb/Double Ducking (420Hz / 1.35kHz / 3.2kHz) + Air Shimmer (+4.5dB @ 8.5kHz)
        const splitter = ctx.createChannelSplitter(2);

        const bassLpf1 = ctx.createBiquadFilter();
        bassLpf1.type = 'lowpass';
        bassLpf1.frequency.value = 115;
        bassLpf1.Q.value = 0.707;
        const bassLpf2 = ctx.createBiquadFilter();
        bassLpf2.type = 'lowpass';
        bassLpf2.frequency.value = 115;
        bassLpf2.Q.value = 0.707;
        const bassGain = ctx.createGain();
        bassGain.gain.value = 0.65;

        const invertR = ctx.createGain();
        invertR.gain.value = -1;
        const sideSum = ctx.createGain();
        sideSum.gain.value = 1.45;

        const sideHpf1 = ctx.createBiquadFilter();
        sideHpf1.type = 'highpass';
        sideHpf1.frequency.value = 125;
        sideHpf1.Q.value = 0.707;
        const sideHpf2 = ctx.createBiquadFilter();
        sideHpf2.type = 'highpass';
        sideHpf2.frequency.value = 125;
        sideHpf2.Q.value = 0.707;

        // Suppress lingering stereo vocal reverb & background vocal doubles across all 3 vocal formant bands
        const vocalBodyCut = ctx.createBiquadFilter();
        vocalBodyCut.type = 'peaking';
        vocalBodyCut.frequency.value = 420;
        vocalBodyCut.Q.value = 1.05;
        vocalBodyCut.gain.value = -6.5;

        const vocalCoreCut = ctx.createBiquadFilter();
        vocalCoreCut.type = 'peaking';
        vocalCoreCut.frequency.value = 1350;
        vocalCoreCut.Q.value = 0.8;
        vocalCoreCut.gain.value = -11.5;

        const vocalPresenceCut = ctx.createBiquadFilter();
        vocalPresenceCut.type = 'peaking';
        vocalPresenceCut.frequency.value = 3200;
        vocalPresenceCut.Q.value = 0.95;
        vocalPresenceCut.gain.value = -10.0;

        // Restore crisp hi-hats, acoustic shimmer & stereo instrument sparkle above vocal range
        const airBoost = ctx.createBiquadFilter();
        airBoost.type = 'highshelf';
        airBoost.frequency.value = 8200;
        airBoost.gain.value = 4.5;

        const karaokeOut = ctx.createGain();
        karaokeOut.gain.value = 1.1;

        eqOut.connect(splitter);
        // Mono sub-bass (<115Hz) — pure kick & bass, zero voice bleed
        splitter.connect(bassLpf1, 0);
        splitter.connect(bassLpf1, 1);
        bassLpf1.connect(bassLpf2);
        bassLpf2.connect(bassGain);
        bassGain.connect(karaokeOut);

        // Side instrumental (L - R) with aggressive 3-band background-vocal/reverb suppression
        splitter.connect(sideSum, 0);
        splitter.connect(invertR, 1);
        invertR.connect(sideSum);
        sideSum.connect(sideHpf1);
        sideHpf1.connect(sideHpf2);
        sideHpf2.connect(vocalBodyCut);
        vocalBodyCut.connect(vocalCoreCut);
        vocalCoreCut.connect(vocalPresenceCut);
        vocalPresenceCut.connect(airBoost);
        airBoost.connect(karaokeOut);

        karaokeOut.connect(wetGain);
        wetGain.connect(compressor);
        compressor.connect(ctx.destination);
        karaokeNodesRef.current = { dryGain, wetGain };
        ctx.onstatechange = () => {
          if (
            (ctx.state === 'suspended' || ctx.state === 'interrupted') &&
            isPlayingRef.current &&
            !userPausedRef.current
          ) {
            ctx.resume().catch(() => {});
          }
        };
        audioCtxRef.current = ctx;
        eqFiltersRef.current = filters;
      }
      const ctx = audioCtxRef.current;
      const firstFilter = eqFiltersRef.current[0];
      if (firstFilter) {
        for (const el of audioDecksRef.current) {
          if (el && !connectedAudioDecksRef.current.has(el)) {
            const src = ctx.createMediaElementSource(el);
            src.connect(firstFilter);
            connectedAudioDecksRef.current.add(el);
          }
        }
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch (_err) {
      return null;
    }
  }, []);

  // Smoothly ramp 10-band filter gains whenever EQ curve or active track changes
  useEffect(() => {
    const ctx = audioCtxRef.current;
    const filters = eqFiltersRef.current;
    if (!ctx || !filters.length) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    filters.forEach((filter, idx) => {
      const target = Math.max(-12, Math.min(12, Number(activeEqGains[idx] || 0)));
      filter.gain.setTargetAtTime(target, now, 0.04);
    });
  }, [activeEqGains]);

  // Smoothly crossfade Dry (full stereo) <-> Wet (DSP vocal removal fallback ONLY when karaokeDspActive is true)
  useEffect(() => {
    karaokeDspActiveRef.current = karaokeDspActive;
    const nodes = karaokeNodesRef.current;
    const ctx = audioCtxRef.current;
    if (!nodes || !ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    nodes.dryGain.gain.setTargetAtTime(karaokeDspActive ? 0 : 1, now, 0.05);
    nodes.wetGain.gain.setTargetAtTime(karaokeDspActive ? 1 : 0, now, 0.05);
  }, [karaokeDspActive]);

  const exitKaraokeRestoreOriginal = useCallback(() => {
    setIsKaraokeMode(false);
    isKaraokeModeRef.current = false;
    setKaraokeDspActive(false);
    karaokeDspActiveRef.current = false;
    const orig = karaokeOriginalTrackRef.current;
    if (orig) {
      karaokeOriginalTrackRef.current = null;
      const resumeSec = Math.max(0, Number(currentTimeRef.current) || 0);
      playTrack(orig, null, resumeSec, { forceRestart: false });
    }
  }, []);

  const switchToKaraokeBeat = useCallback(async () => {
    const tr = karaokeOriginalTrackRef.current || currentTrackRef.current;
    if (!tr || isFindingKaraokeBeat) return false;
    setIsFindingKaraokeBeat(true);
    try {
      const cleanTitle = String(tr.title || '')
        .replace(/\s*\(Karaoke Beat\)\s*$/i, '')
        .replace(/\(.*?\)|\[.*?\]/g, '')
        .trim();
      const cleanArtist = String(tr.artist || '').split(/,|&|feat\.?|ft\.?/i)[0].trim();
      const cacheKey = `${cleanTitle}__${cleanArtist}`.toLowerCase();
      let bestBeat = karaokeBeatCacheRef.current.get(cacheKey) || null;

      if (!bestBeat) {
        const q = `${cleanTitle} ${cleanArtist} beat instrumental karaoke`.trim();
        const r = await fetch(`/api/search?q=${encodeURIComponent(q)}&platform=youtube`);
        const d = await r.json();
        const origDur = Number(durationRef.current || tr.duration || 0);
        const candidates = (d.tracks || []).filter((x) => {
          if (!x?.videoId) return false;
          if (!/karaoke|beat|instrumental|không lời|khong loi/i.test(x.title || '')) return false;
          if (/\b(1\s*hour|nonstop|liên khúc|lien khuc|medley|cover)\b/i.test(x.title || '')) return false;
          return true;
        });
        candidates.sort((a, b) => {
          const scoreOf = (item) => {
            let s = 0;
            const tl = String(item.title || '').toLowerCase();
            if (/beat\s*(chuẩn|chuan|gốc|goc)|official\s*instrumental/i.test(tl)) s += 30;
            if (/instrumental|beat/i.test(tl)) s += 18;
            if (/karaoke/i.test(tl)) s += 12;
            if (/tone\s*(nữ|nu|nam)|remix|lofi|piano/i.test(tl)) s -= 10;
            if (origDur > 40 && item.duration > 40) {
              const diff = Math.abs(item.duration - origDur);
              if (diff <= 6) s += 25;
              else if (diff <= 15) s += 12;
              else if (diff > 35) s -= 25;
            }
            return s;
          };
          return scoreOf(b) - scoreOf(a);
        });
        bestBeat = candidates[0] || null;
        if (bestBeat) karaokeBeatCacheRef.current.set(cacheKey, bestBeat);
      }

      if (!bestBeat) return false;

      if (!karaokeOriginalTrackRef.current) {
        karaokeOriginalTrackRef.current = tr;
      }
      // Preserve current song's exact synced lyrics on the Beat track!
      if ((lyricsData.synced.length > 0 || lyricsData.plain) && bestBeat.id) {
        lyricsCacheRef.current.set(bestBeat.id, { ...lyricsData, loading: false });
      }
      const resumeSec = Math.max(0, Number(currentTimeRef.current) || 0);
      setKaraokeDspActive(false);
      karaokeDspActiveRef.current = false;
      setIsKaraokeMode(true);
      isKaraokeModeRef.current = true;
      playTrack(
        {
          ...bestBeat,
          title: `${cleanTitle} (Karaoke Beat)`,
          artist: tr.artist,
          cover: tr.cover || bestBeat.cover,
        },
        null,
        resumeSec,
        { forceRestart: false }
      );
      showToast('🎤 Đã chuyển sang Beat gốc (sạch 100% lời · giữ nguyên lực beat)!');
      return true;
    } catch (_e) {
      return false;
    } finally {
      setIsFindingKaraokeBeat(false);
    }
  }, [isFindingKaraokeBeat, lyricsData]);

  const toggleKaraokeMode = useCallback(async () => {
    if (isKaraokeModeRef.current) {
      exitKaraokeRestoreOriginal();
      showToast(language === 'en' ? 'Karaoke OFF · Original vocals restored' : 'Đã tắt Karaoke · Quay lại bản có lời');
      return;
    }
    setIsKaraokeMode(true);
    isKaraokeModeRef.current = true;
    const foundRealBeat = await switchToKaraokeBeat();
    if (!foundRealBeat && isKaraokeModeRef.current) {
      // Fallback to DSP Vocal Remover if no real Instrumental/Beat exists for this track
      ensureAudioEqGraph();
      setKaraokeDspActive(true);
      karaokeDspActiveRef.current = true;
      showToast(
        language === 'en'
          ? '🎤 No studio beat found — using real-time DSP vocal remover'
          : '🎤 Chưa có bản Beat riêng — đã tự chuyển sang tách lời DSP'
      );
    }
  }, [exitKaraokeRestoreOriginal, switchToKaraokeBeat, ensureAudioEqGraph, language]);

  // Mobile & Desktop Media Session API (enables Lock Screen controls & background playback on iOS/Android!)
  // Sync Mobile / iOS Lock Screen & Control Center Now Playing (Title, Artist, Cover Art, Live Progress, Prev/Next)
  const syncMediaSession = useCallback(
    (trackObj, playingFlag, posSec = null, durSec = null) => {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !trackObj) return;
      try {
        const rawCover = trackObj.cover || '';
        const absCover =
          rawCover.startsWith('http')
            ? rawCover
            : rawCover.startsWith('/')
              ? `${window.location.origin}${rawCover}`
              : '';
        const proxiedCover =
          rawCover.startsWith('http')
            ? `${window.location.origin}/api/image-proxy?url=${encodeURIComponent(rawCover)}`
            : absCover;
        const artwork = proxiedCover
          ? [
              { src: proxiedCover, sizes: '256x256', type: 'image/jpeg' },
              { src: proxiedCover, sizes: '512x512', type: 'image/jpeg' },
              ...(absCover && absCover !== proxiedCover
                ? [{ src: absCover, sizes: '512x512', type: 'image/jpeg' }]
                : []),
            ]
          : [];

        navigator.mediaSession.metadata = new window.MediaMetadata({
          title: trackObj.title || 'CrossTune',
          artist: trackObj.artist || 'CrossTune',
          album: trackObj.album || 'CrossTune',
          artwork,
        });
        navigator.mediaSession.playbackState = playingFlag ? 'playing' : 'paused';

        // Clear 10s seek handlers so iOS Lock Screen displays Previous / Next Track buttons!
        try {
          navigator.mediaSession.setActionHandler('seekbackward', null);
          navigator.mediaSession.setActionHandler('seekforward', null);
        } catch (_e) {}

        const pauseAllHardwareDecks = () => {
          userPausedRef.current = true;
          isPlayingRef.current = false;
          setIsPlaying(false);
          setIsBuffering(false);
          for (const el of audioDecksRef.current) {
            if (el) {
              try {
                el.pause();
              } catch (_e) {}
            }
          }
          for (let i = 0; i < 2; i++) {
            const yt = ytDecksRef.current[i];
            if (yt && ytDecksReadyRef.current[i]) {
              try {
                yt.pauseVideo();
              } catch (_e) {}
            }
          }
          try {
            navigator.mediaSession.playbackState = 'paused';
          } catch (_e) {}
        };

        navigator.mediaSession.setActionHandler('play', () => {
          userPausedRef.current = false;
          const d = activeDeckRef.current;
          const eng = deckEnginesRef.current[d];
          if (eng === 'audio') {
            const el = audioDecksRef.current[d];
            if (el && (el.currentSrc || el.src)) {
              el.play()
                .then(() => {
                  isPlayingRef.current = true;
                  setIsPlaying(true);
                })
                .catch(() => {
                  if (currentTrackRef.current) {
                    playTrackRef.current?.(
                      currentTrackRef.current,
                      'keep_existing_queue',
                      currentTimeRef.current || 0
                    );
                  }
                });
            } else if (currentTrackRef.current) {
              playTrackRef.current?.(
                currentTrackRef.current,
                'keep_existing_queue',
                currentTimeRef.current || 0
              );
            }
          } else if (eng === 'youtube' && ytDecksRef.current[d] && ytDecksReadyRef.current[d]) {
            ytDecksRef.current[d].playVideo();
            isPlayingRef.current = true;
            setIsPlaying(true);
          } else if (currentTrackRef.current) {
            playTrackRef.current?.(
              currentTrackRef.current,
              'keep_existing_queue',
              currentTimeRef.current || 0
            );
          }
          try {
            navigator.mediaSession.playbackState = 'playing';
          } catch (_e) {}
        });
        navigator.mediaSession.setActionHandler('pause', pauseAllHardwareDecks);
        try {
          navigator.mediaSession.setActionHandler('stop', pauseAllHardwareDecks);
        } catch (_e) {}
        navigator.mediaSession.setActionHandler('previoustrack', () => playPrevRef.current?.());
        navigator.mediaSession.setActionHandler('nexttrack', () => playNextRef.current?.());
        navigator.mediaSession.setActionHandler('seekto', (details) => {
          if (details && typeof details.seekTime === 'number') {
            const d = activeDeckRef.current;
            const eng = deckEnginesRef.current[d];
            if (eng === 'audio' && audioDecksRef.current[d]) {
              audioDecksRef.current[d].currentTime = details.seekTime;
            } else if (eng === 'youtube' && ytDecksRef.current[d] && ytDecksReadyRef.current[d]) {
              ytDecksRef.current[d].seekTo(details.seekTime, true);
            }
          }
        });

        const effectiveDur =
          typeof durSec === 'number' && Number.isFinite(durSec) && durSec > 0
            ? durSec
            : durationRef.current || trackObj.duration || 0;
        const effectivePos =
          typeof posSec === 'number' && Number.isFinite(posSec) && posSec >= 0
            ? posSec
            : currentTimeRef.current || 0;
        if (
          typeof navigator.mediaSession.setPositionState === 'function' &&
          effectiveDur > 0 &&
          Number.isFinite(effectiveDur)
        ) {
          navigator.mediaSession.setPositionState({
            duration: effectiveDur,
            playbackRate: playingFlag ? 1 : 0,
            position: Math.min(effectiveDur, Math.max(0, effectivePos)),
          });
        }
      } catch (_e) {}
    },
    []
  );

  // Hardware Headphone Controls (AirPods Pro, Bluetooth headsets, keyboard media keys) + Auto-Pause on Headphone Unplug/Disconnect
  const togglePlayPauseRef = useRef(null);
  useEffect(() => {
    const pauseAllNow = () => {
      userPausedRef.current = true;
      isPlayingRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      for (const el of audioDecksRef.current) {
        if (el) {
          try {
            el.pause();
          } catch (_e) {}
        }
      }
      for (let i = 0; i < 2; i++) {
        const yt = ytDecksRef.current[i];
        if (yt && ytDecksReadyRef.current[i]) {
          try {
            yt.pauseVideo();
          } catch (_e) {}
        }
      }
      try {
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
      } catch (_e) {}
    };

    const handleHardwareAction = (action) => {
      if (action === 'playpause') {
        togglePlayPauseRef.current?.();
      } else if (action === 'pause' || action === 'stop') {
        pauseAllNow();
      } else if (action === 'play') {
        if (!isPlayingRef.current) togglePlayPauseRef.current?.();
      } else if (action === 'next') {
        playNextRef.current?.();
      } else if (action === 'prev') {
        playPrevRef.current?.();
      }
    };

    // 1. Desktop Electron global hardware media keys (AirPods Pro / Bluetooth AVRCP / keyboard media keys)
    const unsubDesktop = window.crosstuneDesktop?.onMediaKey?.((action) => {
      handleHardwareAction(action);
    });

    // 2. Web browser DOM hardware media key events
    const onMediaKeyDown = (e) => {
      if (e.key === 'MediaPlayPause') {
        e.preventDefault();
        handleHardwareAction('playpause');
      } else if (e.key === 'MediaPause' || e.key === 'MediaStop') {
        e.preventDefault();
        handleHardwareAction('pause');
      } else if (e.key === 'MediaPlay') {
        e.preventDefault();
        handleHardwareAction('play');
      } else if (e.key === 'MediaTrackNext') {
        e.preventDefault();
        handleHardwareAction('next');
      } else if (e.key === 'MediaTrackPrevious') {
        e.preventDefault();
        handleHardwareAction('prev');
      }
    };
    window.addEventListener('keydown', onMediaKeyDown);

    // 3. Auto-Pause when ANY headphone (AirPods, Bluetooth, wired 3.5mm/USB-C with or without buttons) disconnects!
    let prevOutputIds = null;
    const snapshotOutputs = async () => {
      try {
        if (!navigator.mediaDevices?.enumerateDevices) return null;
        const devs = await navigator.mediaDevices.enumerateDevices();
        return new Set(
          devs
            .filter((d) => d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
            .map((d) => d.deviceId)
        );
      } catch (_e) {
        return null;
      }
    };
    snapshotOutputs().then((ids) => {
      prevOutputIds = ids;
    });

    const onDeviceChange = async () => {
      const nextIds = await snapshotOutputs();
      if (!nextIds) return;
      if (prevOutputIds && prevOutputIds.size > 0) {
        let removedAny = false;
        for (const oldId of prevOutputIds) {
          if (!nextIds.has(oldId)) {
            removedAny = true;
            break;
          }
        }
        if (removedAny && isPlayingRef.current && !userPausedRef.current) {
          pauseAllNow();
          showToast(
            language === 'en'
              ? '🎧 Headphones disconnected — playback paused'
              : '🎧 Tai nghe đã ngắt kết nối — tự động tạm dừng nhạc'
          );
        }
      }
      prevOutputIds = nextIds;
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange);

    return () => {
      if (typeof unsubDesktop === 'function') unsubDesktop();
      window.removeEventListener('keydown', onMediaKeyDown);
      navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange);
    };
  }, [language]);

  useEffect(() => {
    if (!currentTrack) return;
    syncMediaSession(currentTrack, isPlaying, currentTimeRef.current, durationRef.current);
  }, [currentTrack, isPlaying, duration, syncMediaSession]);

  // Real-time Listening Milestone Tracker (counts every 30s of genuine playback & syncs to cloud!)
  useEffect(() => {
    if (!isPlaying || !currentTrack) return;
    let lastMark = Date.now();
    const iv = setInterval(() => {
      if (!isPlayingRef.current || userPausedRef.current) {
        lastMark = Date.now();
        return;
      }
      const now = Date.now();
      const delta = Math.max(1, Math.min(60, Math.round((now - lastMark) / 1000)));
      lastMark = now;
      const nextTotal = totalListenSecRef.current + delta;
      setTotalListenSec(nextTotal);
      if (authState.user?.sub) {
        fetch('/api/user/listen-ping', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deltaSec: delta }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.ok && d.totalListenSec > totalListenSecRef.current) {
              setTotalListenSec(d.totalListenSec);
            }
          })
          .catch(() => {});
      }
    }, 30000);
    return () => clearInterval(iv);
  }, [isPlaying, currentTrack?.id, authState.user?.sub, showToast]);

  // Periodically sync iOS Lock Screen progress bar every 2s while playing
  useEffect(() => {
    if (!isPlaying || !currentTrack) return;
    const timer = setInterval(() => {
      syncMediaSession(currentTrackRef.current, true, currentTimeRef.current, durationRef.current);
    }, 2000);
    return () => clearInterval(timer);
  }, [isPlaying, currentTrack, syncMediaSession]);

  // Keep BOTH HTML5 <audio>, Web Audio EQ AudioContext, and YouTube IFrame alive across tab switches & phone lock screens!
  useEffect(() => {
    const keepPlaybackAlive = () => {
      if (userPausedRef.current || !isPlayingRef.current) return;
      if (audioCtxRef.current && audioCtxRef.current.state !== 'running') {
        audioCtxRef.current.resume().catch(() => {});
      }
      const d = activeDeckRef.current;
      const eng = deckEnginesRef.current[d];
      if (eng === 'audio' && audioDecksRef.current[d]) {
        const el = audioDecksRef.current[d];
        [80, 350, 900].forEach((ms) => {
          setTimeout(() => {
            if (
              !userPausedRef.current &&
              isPlayingRef.current &&
              deckEnginesRef.current[activeDeckRef.current] === 'audio' &&
              el &&
              el.paused &&
              el.src
            ) {
              if (audioCtxRef.current && audioCtxRef.current.state !== 'running') {
                audioCtxRef.current.resume().catch(() => {});
              }
              el.play().catch(() => {});
            }
          }, ms);
        });
      } else if (eng === 'youtube' && ytDecksRef.current[d] && ytDecksReadyRef.current[d]) {
        const ytEl = ytDecksRef.current[d];
        [150, 500, 1200].forEach((ms) => {
          setTimeout(() => {
            try {
              if (
                !userPausedRef.current &&
                isPlayingRef.current &&
                deckEnginesRef.current[activeDeckRef.current] === 'youtube'
              ) {
                const st = ytEl.getPlayerState?.();
                if (st !== window.YT?.PlayerState?.PLAYING && st !== window.YT?.PlayerState?.BUFFERING) {
                  ytEl.playVideo?.();
                }
              }
            } catch (_e) {}
          }, ms);
        });
      }
      try {
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
      } catch (_e) {}
    };

    document.addEventListener('visibilitychange', keepPlaybackAlive);
    window.addEventListener('blur', keepPlaybackAlive);
    return () => {
      document.removeEventListener('visibilitychange', keepPlaybackAlive);
      window.removeEventListener('blur', keepPlaybackAlive);
    };
  }, []);

  // Cross-Device Live Playback Sync + Strict 1-Device Lock (Web <-> Mobile <-> Desktop App)
  const pauseLocalForTakeover = useCallback(
    (takenByName) => {
      userPausedRef.current = true;
      const d = activeDeckRef.current;
      const eng = deckEnginesRef.current[d];
      if (eng === 'audio' && audioDecksRef.current[d]) {
        audioDecksRef.current[d].pause();
      } else if (eng === 'youtube' && ytDecksRef.current[d] && ytDecksReadyRef.current[d]) {
        try {
          ytDecksRef.current[d].pauseVideo();
        } catch (_e) {}
      }
      setIsPlaying(false);
      showToast(
        language === 'en'
          ? `Playback moved to ${takenByName || 'another device'}`
          : `Đang phát trên ${takenByName || 'thiết bị khác'} — đã tạm dừng tại đây`
      );
    },
    [language, showToast]
  );

  const pushPlaybackState = useCallback(
    async (overrides = {}) => {
      if (!authState.user?.sub) return;
      const isClaim = Boolean(overrides.claim);
      const playingNow =
        typeof overrides.isPlaying === 'boolean' ? overrides.isPlaying : isPlayingRef.current;
      const rawTrackNow = overrides.track !== undefined ? overrides.track : currentTrackRef.current;
      const syncedVideoId =
        rawTrackNow?.videoId ||
        (rawTrackNow?.id && resolvedVideoIdRef.current.trackId === rawTrackNow.id
          ? resolvedVideoIdRef.current.videoId
          : '');
      const trackNow = rawTrackNow
        ? {
            ...rawTrackNow,
            videoId: syncedVideoId || rawTrackNow.videoId || '',
            duration: Math.round(
              (typeof overrides.duration === 'number' && overrides.duration > 0
                ? overrides.duration
                : durationRef.current || rawTrackNow.duration || 0)
            ),
          }
        : null;
      const timeNow =
        typeof overrides.currentTime === 'number'
          ? overrides.currentTime
          : currentTimeRef.current || 0;
      const durNow =
        typeof overrides.duration === 'number' ? overrides.duration : durationRef.current || 0;
      if (isClaim && playingNow) {
        const nowTs = Date.now();
        lastLocalPlayAtRef.current = nowTs;
        claimingUntilRef.current = nowTs + 3500;
        remotePlaybackRef.current = null;
        setRemotePlayback(null);
      }
      try {
        const res = await fetch('/api/playback/state', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceId: deviceIdRef.current,
            deviceName,
            claim: isClaim,
            shareListening:
              typeof overrides.shareListening === 'boolean'
                ? overrides.shareListening
                : shareListeningRef.current,
            isPlaying: playingNow,
            track: trackNow,
            currentTime: timeNow,
            duration: durNow,
          }),
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          // Server says another device owns playback -> pause THIS device immediately!
          if (data && data.isOwner === false && isPlayingRef.current && Date.now() > claimingUntilRef.current) {
            pauseLocalForTakeover(data.takenOverBy || data.state?.deviceName);
          }
        }
      } catch (_e) {}
    },
    [authState.user?.sub, deviceName, pauseLocalForTakeover]
  );

  // Sync play/pause transitions: ONLY claim ownership when user transitions to playing (not heartbeats!)
  const prevSyncStateRef = useRef({ trackId: null, isPlaying: false });
  useEffect(() => {
    if (!authState.user?.sub || !currentTrack) return;
    const prev = prevSyncStateRef.current;
    const startedOrSwitched =
      (isPlaying && !prev.isPlaying) || (isPlaying && prev.trackId !== currentTrack.id);
    prevSyncStateRef.current = { trackId: currentTrack.id, isPlaying };
    pushPlaybackState({
      claim: startedOrSwitched,
      isPlaying,
      track: currentTrack,
      currentTime: currentTimeRef.current || 0,
      duration: durationRef.current || currentTrack.duration || 0,
    });
  }, [authState.user?.sub, currentTrack?.id, isPlaying, pushPlaybackState]);

  // Fast 1.8s poll when playing (instant pause on takeover) + 4s heartbeat (claim=false!)
  useEffect(() => {
    if (!authState.user?.sub) {
      remotePlaybackRef.current = null;
      setRemotePlayback(null);
      return;
    }

    const heartbeat = setInterval(() => {
      if (isPlayingRef.current && currentTrackRef.current) {
        pushPlaybackState({ claim: false, isPlaying: true });
      }
    }, 4000);

    // Keep user visible as "Online" in "Mọi người nghe gì" while tab is open (14s ping)
    pushPlaybackState({ claim: false, isPlaying: isPlayingRef.current });
    const presencePing = setInterval(() => {
      if (!isPlayingRef.current) {
        pushPlaybackState({ claim: false, isPlaying: false });
      }
    }, 14000);

    // Immediately mark offline when the user closes the browser tab or Desktop App
    const handleTabOffline = () => {
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon('/api/community/offline');
        } else {
          fetch('/api/community/offline', {
            method: 'POST',
            credentials: 'include',
            keepalive: true,
          }).catch(() => {});
        }
      } catch (_e) {}
    };
    window.addEventListener('pagehide', handleTabOffline);
    window.addEventListener('beforeunload', handleTabOffline);

    const pollRemote = async () => {
      try {
        const res = await fetch('/api/playback/state', {
          credentials: 'include',
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        const remote = data?.state;
        const now = data?.serverNow || Date.now();
        if (!remote || !remote.activeDeviceId) return;

        // If THIS device owns playback, clear remote banner
        if (remote.activeDeviceId === deviceIdRef.current) {
          remotePlaybackRef.current = null;
          setRemotePlayback(null);
          return;
        }

        const ageMs = Math.max(0, now - (remote.updatedAt || 0));
        const isFreshPlaying = Boolean(remote.isPlaying && ageMs < 40000);

        if (isFreshPlaying) {
          // STRICT 1-DEVICE LOCK: Server says ANOTHER device is the active owner -> pause THIS device immediately!
          if (isPlayingRef.current && Date.now() > claimingUntilRef.current) {
            pauseLocalForTakeover(remote.deviceName);
          }

          // Sync the remote track & estimated live timestamp onto this idle device
          const estTime = Math.min(
            remote.duration || remote.track?.duration || 9999,
            (remote.currentTime || 0) + ageMs / 1000
          );
          const nextRemote = { ...remote, estimatedTime: estTime };
          remotePlaybackRef.current = nextRemote;
          setRemotePlayback(nextRemote);

          if (!isPlayingRef.current && remote.track) {
            if (!currentTrackRef.current || currentTrackRef.current.id !== remote.track.id) {
              setCurrentTrack(remote.track);
              setDuration(remote.duration || remote.track.duration || 215);
            }
            setCurrentTime(estTime);
            pendingResumeTimeRef.current = estTime;
          }
        } else {
          remotePlaybackRef.current = null;
          setRemotePlayback(null);
        }
      } catch (_e) {}
    };

    pollRemote();
    const pollMs = isPlaying ? 1800 : 3200;
    const poller = setInterval(pollRemote, pollMs);
    return () => {
      clearInterval(heartbeat);
      clearInterval(presencePing);
      clearInterval(poller);
      window.removeEventListener('pagehide', handleTabOffline);
      window.removeEventListener('beforeunload', handleTabOffline);
    };
  }, [authState.user?.sub, isPlaying, pauseLocalForTakeover, pushPlaybackState]);

  // Anonymous Guest Visitor Heartbeat + Real-Time Playback Stuck/Buffering Telemetry (Admin-Only)
  useEffect(() => {
    if (authState.user?.sub || !guestIdRef.current) return;

    // 1s client-side playback progress watchdog to measure exact stalledSec if music freezes
    let lastCheckedTrackId = currentTrackRef.current?.id || '';
    let lastCheckedPos = currentTimeRef.current || 0;
    const stallTimer = setInterval(() => {
      const tr = currentTrackRef.current;
      const pos = currentTimeRef.current || 0;
      if (!tr || !isPlayingRef.current) {
        guestStalledSecRef.current = 0;
        lastCheckedTrackId = tr?.id || '';
        lastCheckedPos = pos;
        return;
      }
      if (tr.id !== lastCheckedTrackId) {
        guestStalledSecRef.current = isBufferingRef.current ? 1 : 0;
        lastCheckedTrackId = tr.id;
        lastCheckedPos = pos;
        return;
      }
      if (Math.abs(pos - lastCheckedPos) >= 0.25) {
        guestStalledSecRef.current = 0;
        lastPlaybackErrorRef.current = '';
        lastCheckedPos = pos;
      } else {
        guestStalledSecRef.current += 1;
      }
    }, 1000);

    const sendGuestPing = () => {
      const tr = currentTrackRef.current;
      const resolvedVid =
        resolvedVideoIdRef.current?.trackId === tr?.id ? resolvedVideoIdRef.current.videoId : '';
      const deviceName = isDesktopElectron
        ? 'CrossTune PC App'
        : isMobileBrowser()
          ? 'CrossTune Mobile'
          : 'CrossTune Web';
      fetch('/api/guest/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestId: guestIdRef.current,
          deviceName,
          activeView: activeNav,
          engine: activeEngineRef.current || 'none',
          isPlaying: isPlayingRef.current,
          isBuffering: isBufferingRef.current,
          stalledSec: guestStalledSecRef.current,
          lastError: lastPlaybackErrorRef.current || '',
          currentTime: currentTimeRef.current || 0,
          duration: durationRef.current || tr?.duration || 0,
          track: tr
            ? {
                id: tr.id,
                title: tr.title,
                artist: tr.artist,
                cover: tr.cover,
                duration: tr.duration,
                platform: tr.platform,
                rawId: tr.rawId || '',
                videoId: tr.videoId || resolvedVid || '',
              }
            : null,
        }),
      }).catch(() => {});
    };
    sendGuestPing();
    const iv = setInterval(sendGuestPing, isPlaying ? 6000 : 12000);
    const onUnload = () => {
      try {
        navigator.sendBeacon?.(
          '/api/guest/offline',
          JSON.stringify({ guestId: guestIdRef.current })
        );
      } catch (_e) {}
    };
    window.addEventListener('pagehide', onUnload);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      clearInterval(stallTimer);
      clearInterval(iv);
      window.removeEventListener('pagehide', onUnload);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [authState.user?.sub, activeNav, currentTrack?.id, isPlaying]);

  // Live Community Listening Feed ("Mọi người đang nghe gì")
  const fetchCommunityFeed = useCallback(async (showLoader = false) => {
    if (showLoader) setCommunityFeed((prev) => ({ ...prev, loading: true }));
    try {
      const r = await fetch('/api/community/listening', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (r.ok) {
        const d = await r.json();
        setCommunityFeed({
          onlineCount: Number(d.onlineCount || 0),
          listeners: Array.isArray(d.listeners) ? d.listeners : [],
          guests: Array.isArray(d.guests) ? d.guests : [],
          loading: false,
        });
      } else {
        setCommunityFeed((prev) => ({ ...prev, loading: false }));
      }
    } catch (_e) {
      setCommunityFeed((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    fetchCommunityFeed(activeNav === 'community');
    const ms = activeNav === 'community' ? 6000 : activeNav === 'home' ? 15000 : 30000;
    const timer = setInterval(() => fetchCommunityFeed(false), ms);
    return () => clearInterval(timer);
  }, [activeNav, authState.user?.sub, fetchCommunityFeed]);

  // ============================================================================
  // LISTEN TOGETHER ("NGHE CHUNG") — PUBLIC ROOMS, SHARE CODE/LINK, HOST APPROVAL & SYNC
  // ============================================================================
  const fetchPublicRooms = useCallback(async () => {
    try {
      const r = await fetch('/api/rooms/public', { credentials: 'include', cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        setPublicRooms(Array.isArray(d.rooms) ? d.rooms : []);
      }
    } catch (_e) {}
  }, []);

  useEffect(() => {
    fetchPublicRooms();
    const ms = activeNav === 'community' ? 6000 : 25000;
    const timer = setInterval(fetchPublicRooms, ms);
    return () => clearInterval(timer);
  }, [activeNav, fetchPublicRooms]);

  const handleCreateJamRoom = async (e) => {
    if (e) e.preventDefault();
    if (!authState.user?.sub) {
      showToast(
        language === 'en'
          ? 'Please sign in with Google to create a Listen Together room'
          : 'Vui lòng đăng nhập Google để tạo phòng nghe chung'
      );
      return;
    }
    setIsRoomBusy(true);
    try {
      const res = await fetch('/api/rooms/create', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roomCreateForm.name.trim() || undefined,
          isPublic: roomCreateForm.isPublic,
          requireApproval: roomCreateForm.requireApproval,
          queueMode: roomCreateForm.queueMode || 'open',
          track: currentTrackRef.current,
          currentTime: currentTimeRef.current || 0,
          duration: durationRef.current || 0,
          isPlaying: isPlayingRef.current,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Create failed');
      setJamState({
        status: 'joined',
        code: data.room.code,
        isHost: true,
        room: data.room,
        roomSummary: null,
      });
      prevPendingReqCountRef.current = 0;
      fetchPublicRooms();
      showToast(
        language === 'en'
          ? `Created Listen Together room ${data.room.code}!`
          : `Đã tạo phòng nghe chung mã ${data.room.code}!`
      );
    } catch (err) {
      showToast(err.message || 'Không thể tạo phòng lúc này');
    } finally {
      setIsRoomBusy(false);
    }
  };

  const handleJoinJamRoom = useCallback(
    async (rawCode) => {
      const clean = String(rawCode || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 8);
      if (!clean) return;
      if (!authState.user?.sub) {
        pendingRoomFromUrlRef.current = clean;
        showToast(
          language === 'en'
            ? `Sign in with Google to join room ${clean}`
            : `Vui lòng đăng nhập Google để tham gia phòng ${clean}`
        );
        return;
      }
      setIsRoomBusy(true);
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(clean)}/join`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Join failed');
        if (data.status === 'pending') {
          setJamState({
            status: 'pending',
            code: clean,
            isHost: false,
            room: null,
            roomSummary: data.roomSummary || null,
          });
          showToast(
            language === 'en'
              ? `Request sent! Waiting for host to approve (${clean})...`
              : `Đã gửi yêu cầu! Đang chờ chủ phòng ${clean} duyệt...`
          );
        } else if (data.status === 'joined') {
          setJamState({
            status: 'joined',
            code: clean,
            isHost: Boolean(data.isHost),
            room: data.room,
            roomSummary: null,
          });
          setJoinRoomCodeInput('');
          showToast(
            language === 'en'
              ? `Joined room ${clean}!`
              : `Đã vào phòng nghe chung ${clean}!`
          );
        }
      } catch (err) {
        showToast(err.message || 'Không tìm thấy phòng');
      } finally {
        setIsRoomBusy(false);
      }
    },
    [authState.user?.sub, language, showToast]
  );

  const handleLeaveJamRoom = async () => {
    const code = jamState.code;
    const wasHost = jamState.isHost;
    setJamState({ status: 'idle', code: '', isHost: false, room: null, roomSummary: null });
    setJamGuestDetached(false);
    setJamAutoplayBlocked(false);
    try {
      localStorage.removeItem('crosstune_active_jam_v1');
    } catch (_e) {}
    prevPendingReqCountRef.current = 0;
    if (code) {
      try {
        await fetch(`/api/rooms/${encodeURIComponent(code)}/leave`, {
          method: 'POST',
          credentials: 'include',
        });
      } catch (_e) {}
    }
    fetchPublicRooms();
    showToast(
      wasHost
        ? language === 'en'
          ? 'Closed Listen Together room'
          : 'Đã đóng phòng nghe chung'
        : language === 'en'
          ? 'Left Listen Together room'
          : 'Đã rời phòng nghe chung'
    );
  };

  const handleApproveRoomMember = async (targetSub, approve, targetName) => {
    if (!jamState.code || !jamState.isHost) return;
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(jamState.code)}/approve`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetSub, approve }),
      });
      const data = await res.json();
      if (res.ok && data.room) {
        setJamState((prev) => ({ ...prev, room: data.room }));
        prevPendingReqCountRef.current = (data.room.pendingRequests || []).length;
        showToast(
          approve
            ? `Đã duyệt ${targetName} vào phòng nghe chung!`
            : `Đã từ chối yêu cầu của ${targetName}`
        );
      }
    } catch (_e) {}
  };

  const handleUpdateRoomPrivacy = async (patch) => {
    if (!jamState.code || !jamState.isHost) return;
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(jamState.code)}/sync`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (res.ok && data.room) {
        setJamState((prev) => ({ ...prev, room: data.room }));
        fetchPublicRooms();
      }
    } catch (_e) {}
  };

  const handleRoomQueueAdd = useCallback(
    async (track, mode = 'end') => {
      if (!jamState.code || jamState.status !== 'joined' || !track) return;
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(jamState.code)}/queue/add`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ track, mode }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || 'Không thể thêm bài vào phòng');
          return;
        }
        if (data.room) {
          setJamState((prev) => ({ ...prev, room: data.room }));
        }
        if (data.playedNow && jamState.isHost && data.track) {
          playTrackRef.current?.(data.track, 'keep_existing_queue', 0, { forceRestart: true });
          showToast(`Đang phát ngay "${data.track.title}" cho cả phòng!`);
        } else if (data.pending) {
          showToast(`Đã gửi đề xuất "${track.title}" — chờ chủ phòng duyệt!`);
        } else if (mode === 'next') {
          showToast(`Đã ưu tiên "${track.title}" phát kế tiếp!`);
        } else {
          showToast(`Đã thêm "${track.title}" vào hàng đợi phòng!`);
        }
      } catch (_e) {
        showToast('Lỗi kết nối phòng nghe chung');
      }
    },
    [jamState.code, jamState.status, jamState.isHost, showToast]
  );

  const handleRoomQueueAction = useCallback(
    async (action, queueId, priority = 'end') => {
      if (!jamState.code || jamState.status !== 'joined') return;
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(jamState.code)}/queue/action`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, queueId, priority }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || 'Thao tác thất bại');
          return;
        }
        if (data.room) {
          setJamState((prev) => ({ ...prev, room: data.room }));
          prevPendingTracksCountRef.current = (data.room.pendingTracks || []).length;
        }
        if (data.playedTrack && jamState.isHost) {
          playTrackRef.current?.(data.playedTrack, 'keep_existing_queue', 0, { forceRestart: true });
          showToast(`Đang phát ngay "${data.playedTrack.title}" cho cả phòng!`);
        } else if (action === 'play_next') {
          showToast('Đã đẩy bài lên phát kế tiếp!');
        } else if (action === 'approve_track') {
          showToast(priority === 'next' ? 'Đã duyệt & ưu tiên phát kế tiếp!' : 'Đã duyệt bài vào hàng đợi phòng!');
        } else if (action === 'reject_track') {
          showToast('Đã từ chối đề xuất bài hát');
        } else if (action === 'remove') {
          showToast('Đã xóa bài khỏi hàng đợi phòng');
        }
      } catch (_e) {}
    },
    [jamState.code, jamState.status, jamState.isHost, showToast]
  );

  const handleRoomSkip = useCallback(async () => {
    if (!jamState.code || jamState.status !== 'joined') return;
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(jamState.code)}/skip`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể skip bài');
        return;
      }
      if (data.room) {
        setJamState((prev) => ({ ...prev, room: data.room }));
      }
      if (jamState.isHost) {
        if (data.nextTrack) {
          playTrackRef.current?.(data.nextTrack, 'keep_existing_queue', 0, { forceRestart: true });
          showToast(`Đã chuyển sang "${data.nextTrack.title}" từ hàng đợi phòng`);
        } else {
          playNextRef.current?.(true);
        }
      } else if (data.skipped) {
        showToast('Đủ phiếu Skip! Đang chuyển bài tiếp theo cho cả phòng...');
      } else {
        showToast(`Đã bình chọn Skip (${data.votes}/${data.needed} người)`);
      }
    } catch (_e) {}
  }, [jamState.code, jamState.status, jamState.isHost, showToast]);

  const handleRoomInlineSearch = async (e) => {
    e.preventDefault();
    const q = roomSearchQuery.trim();
    if (!q) {
      setRoomSearchResults([]);
      return;
    }
    setIsRoomSearching(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&platform=all`);
      const data = await res.json();
      setRoomSearchResults((data.tracks || []).slice(0, 8));
    } catch (_e) {
      setRoomSearchResults([]);
    } finally {
      setIsRoomSearching(false);
    }
  };

  const copyRoomShareLink = (code) => {
    const base = isDesktopElectron ? 'https://crosstune.vercel.app' : window.location.origin;
    const link = `${base}/?room=${code}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    showToast(
      language === 'en' ? `Copied share link: ${link}` : `Đã copy link mời nghe chung (${code})!`
    );
  };

  // Detect ?room=CODE in URL to auto-join when someone clicks a share link
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room');
      if (roomParam) {
        pendingRoomFromUrlRef.current = roomParam
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 8);
        setActiveNav('community');
        params.delete('room');
        const nextUrl =
          window.location.pathname + (params.toString() ? `?${params.toString()}` : '');
        window.history.replaceState({}, '', nextUrl);
      }
    } catch (_e) {}
  }, []);

  useEffect(() => {
    if (authState.user?.sub && pendingRoomFromUrlRef.current && jamState.status === 'idle') {
      const code = pendingRoomFromUrlRef.current;
      pendingRoomFromUrlRef.current = '';
      handleJoinJamRoom(code);
      return;
    }
    // Auto-reconnect to active Listen Together room after F5 reload / PWA reopen!
    if (authState.user?.sub && jamState.status === 'idle' && !restoredJamRef.current) {
      restoredJamRef.current = true;
      try {
        const raw = localStorage.getItem('crosstune_active_jam_v1');
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!parsed?.code || Date.now() - (parsed.savedAt || 0) > 6 * 60 * 60 * 1000) {
          localStorage.removeItem('crosstune_active_jam_v1');
          return;
        }
        (async () => {
          try {
            const res = await fetch(`/api/rooms/${encodeURIComponent(parsed.code)}`, {
              credentials: 'include',
              cache: 'no-store',
            });
            if (!res.ok) {
              localStorage.removeItem('crosstune_active_jam_v1');
              return;
            }
            const data = await res.json();
            if (data.status === 'joined' && data.room) {
              setJamState({
                status: 'joined',
                code: parsed.code,
                isHost: Boolean(data.isHost),
                room: data.room,
                roomSummary: null,
              });
              showToast(`Đã kết nối lại phòng nghe chung ${parsed.code}!`);
            } else if (data.status === 'pending') {
              setJamState({
                status: 'pending',
                code: parsed.code,
                isHost: false,
                room: null,
                roomSummary: data.roomSummary || null,
              });
            } else {
              localStorage.removeItem('crosstune_active_jam_v1');
            }
          } catch (_e) {}
        })();
      } catch (_e) {}
    }
  }, [authState.user?.sub, handleJoinJamRoom, jamState.status, showToast]);

  // 1-click Re-sync Guest to Host's exact live track & timestamp (works after F5 autoplay block OR after local Pause!)
  const resyncToRoomHost = useCallback(
    async (silent = false) => {
      const st = jamStateRef.current;
      if (st.status !== 'joined' || st.isHost || !st.code) return;
      setJamGuestDetached(false);
      jamGuestDetachedRef.current = false;
      setJamAutoplayBlocked(false);
      jamAutoplayBlockedRef.current = false;
      userPausedRef.current = false;

      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(st.code)}`, {
          credentials: 'include',
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.status !== 'joined' || !data.room) return;
        setJamState((prev) => ({ ...prev, room: data.room }));
        const pb = data.room.playback;
        if (!pb?.track) return;
        const now = data.serverNow || Date.now();
        const ageSec = pb.isPlaying ? Math.max(0, (now - (pb.updatedAt || now)) / 1000) : 0;
        const targetTime = Math.min(
          pb.duration || pb.track.duration || 9999,
          (pb.currentTime || 0) + ageSec
        );
        if (pb.isPlaying) {
          playTrackRef.current?.(pb.track, null, targetTime);
          if (!silent) showToast('Đã đồng bộ lại đúng giây với chủ phòng!');
        } else {
          setCurrentTrack(pb.track);
          setDuration(pb.duration || pb.track.duration || 215);
          setCurrentTime(targetTime);
          pendingResumeTimeRef.current = targetTime;
          setIsPlaying(false);
          if (!silent) showToast('Chủ phòng hiện đang tạm dừng nhạc');
        }
      } catch (_e) {}
    },
    [showToast]
  );

  // After F5 reload, if browser autoplay policy blocked Host sync, automatically unlock on the VERY FIRST click/tap/key!
  useEffect(() => {
    if (!jamAutoplayBlocked) return;
    const unlock = () => {
      if (jamAutoplayBlockedRef.current && jamStateRef.current.status === 'joined' && !jamStateRef.current.isHost) {
        resyncToRoomHost(true);
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
    window.addEventListener('keydown', unlock, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', unlock, { capture: true });
      window.removeEventListener('keydown', unlock, { capture: true });
    };
  }, [jamAutoplayBlocked, resyncToRoomHost]);

  // Host pushes live playback into Room immediately on change + every 2.5s
  useEffect(() => {
    if (jamState.status !== 'joined' || !jamState.isHost || !jamState.code) return;
    const pushHostRoom = async () => {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(jamState.code)}/sync`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            track: currentTrackRef.current,
            currentTime: currentTimeRef.current || 0,
            duration: durationRef.current || 0,
            isPlaying: isPlayingRef.current,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.room) {
            const pendCount = (data.room.pendingRequests || []).length;
            if (pendCount > prevPendingReqCountRef.current) {
              const newest = data.room.pendingRequests[pendCount - 1];
              showToast(
                `${newest?.name || 'Ai đó'} đang xin vào phòng nghe chung ${jamState.code}!`
              );
            }
            prevPendingReqCountRef.current = pendCount;

            const pendTracksCount = (data.room.pendingTracks || []).length;
            if (pendTracksCount > prevPendingTracksCountRef.current) {
              const newestTrk = data.room.pendingTracks[pendTracksCount - 1];
              showToast(
                `${newestTrk?.addedBy?.name || 'Thành viên'} đề xuất bài "${newestTrk?.track?.title || ''}" chờ duyệt!`
              );
            }
            prevPendingTracksCountRef.current = pendTracksCount;

            // Execute automatic Member Vote-Skip command on Host!
            const cmd = data.room.hostCommand;
            if (cmd?.id && cmd.id !== lastHandledRoomCmdRef.current) {
              lastHandledRoomCmdRef.current = cmd.id;
              fetch(`/api/rooms/${encodeURIComponent(jamState.code)}/sync`, {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ackCommandId: cmd.id }),
              }).catch(() => {});
              showToast('Thành viên đã bình chọn Skip — chuyển bài tiếp theo!');
              if (cmd.type === 'play_track' && cmd.track) {
                playTrackRef.current?.(cmd.track, 'keep_existing_queue', 0, { forceRestart: true });
              } else {
                playNextRef.current?.(true);
              }
            }

            setJamState((prev) => ({ ...prev, room: data.room }));
          }
        }
      } catch (_e) {}
    };
    pushHostRoom();
    const timer = setInterval(pushHostRoom, 2500);
    return () => clearInterval(timer);
  }, [jamState.status, jamState.isHost, jamState.code, currentTrack?.id, isPlaying, showToast]);

  // Guest polls Room every 2.2s (waits for approval if pending; syncs track/play/pause/time if joined!)
  useEffect(() => {
    if ((jamState.status !== 'joined' && jamState.status !== 'pending') || jamState.isHost || !jamState.code) {
      return;
    }
    const pollGuestRoom = async () => {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(jamState.code)}`, {
          credentials: 'include',
          cache: 'no-store',
        });
        if (res.status === 404) {
          setJamState({ status: 'idle', code: '', isHost: false, room: null, roomSummary: null });
          showToast('Chủ phòng đã đóng phòng nghe chung');
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (data.status === 'rejected') {
          setJamState({ status: 'idle', code: '', isHost: false, room: null, roomSummary: null });
          showToast('Chủ phòng đã từ chối yêu cầu tham gia');
          return;
        }
        if (data.status === 'pending') {
          setJamState((prev) => ({ ...prev, status: 'pending', roomSummary: data.roomSummary || prev.roomSummary }));
          return;
        }
        if (data.status === 'joined' && data.room) {
          const wasPending = jamState.status === 'pending';
          setJamState((prev) => ({
            ...prev,
            status: 'joined',
            isHost: Boolean(data.isHost),
            room: data.room,
          }));
          if (wasPending) {
            showToast(`Chủ phòng đã duyệt! Đang đồng bộ nhạc phòng ${data.room.code}...`);
          }

          // If Guest intentionally paused locally, keep updating room UI without rudely forcing playback!
          if (jamGuestDetachedRef.current) {
            return;
          }

          // Synchronize Guest playback strictly to Host's playback!
          const pb = data.room.playback;
          const now = data.serverNow || Date.now();
          if (pb && pb.track) {
            const ageSec = pb.isPlaying ? Math.max(0, (now - (pb.updatedAt || now)) / 1000) : 0;
            const targetTime = Math.min(
              pb.duration || pb.track.duration || 9999,
              (pb.currentTime || 0) + ageSec
            );

            if (!currentTrackRef.current || currentTrackRef.current.id !== pb.track.id) {
              if (pb.isPlaying) {
                playTrackRef.current?.(pb.track, null, targetTime);
              } else {
                setCurrentTrack(pb.track);
                setDuration(pb.duration || pb.track.duration || 215);
                setCurrentTime(targetTime);
                pendingResumeTimeRef.current = targetTime;
              }
            } else {
              // Same track: sync Play/Pause & drift (> 2.8s)
              const d = activeDeckRef.current;
              const eng = deckEnginesRef.current[d];
              if (pb.isPlaying && !isPlayingRef.current) {
                if (eng === 'none') {
                  playTrackRef.current?.(pb.track, null, targetTime);
                } else {
                  userPausedRef.current = false;
                  if (eng === 'audio' && audioDecksRef.current[d]) {
                    if (Math.abs((audioDecksRef.current[d].currentTime || 0) - targetTime) > 2.8) {
                      audioDecksRef.current[d].currentTime = targetTime;
                    }
                    audioDecksRef.current[d].play().catch((err) => {
                      if (err?.name === 'NotAllowedError') {
                        setJamAutoplayBlocked(true);
                      }
                    });
                  } else if (eng === 'youtube' && ytDecksRef.current[d] && ytDecksReadyRef.current[d]) {
                    ytDecksRef.current[d].seekTo(targetTime, true);
                    ytDecksRef.current[d].playVideo();
                  }
                }
              } else if (!pb.isPlaying && isPlayingRef.current) {
                userPausedRef.current = true;
                if (eng === 'audio' && audioDecksRef.current[d]) {
                  audioDecksRef.current[d].pause();
                } else if (eng === 'youtube' && ytDecksRef.current[d] && ytDecksReadyRef.current[d]) {
                  try {
                    ytDecksRef.current[d].pauseVideo();
                  } catch (_e) {}
                }
                setIsPlaying(false);
              } else if (pb.isPlaying && isPlayingRef.current) {
                const drift = Math.abs((currentTimeRef.current || 0) - targetTime);
                if (drift > 2.8) {
                  if (eng === 'audio' && audioDecksRef.current[d]) {
                    audioDecksRef.current[d].currentTime = targetTime;
                  } else if (eng === 'youtube' && ytDecksRef.current[d] && ytDecksReadyRef.current[d]) {
                    ytDecksRef.current[d].seekTo(targetTime, true);
                  }
                }
              }
            }
          }
        }
      } catch (_e) {}
    };
    pollGuestRoom();
    const timer = setInterval(pollGuestRoom, 2200);
    return () => clearInterval(timer);
  }, [jamState.status, jamState.isHost, jamState.code, showToast]);

  // Keep offline storage path & size info fresh for Settings & Downloads views
  const refreshOfflineInfo = useCallback(async () => {
    try {
      const r = await fetch('/api/offline/info');
      if (r.ok) {
        const d = await r.json();
        setOfflineInfo({
          offlineDir: d.offlineDir || '',
          count: d.count || 0,
          totalBytes: d.totalBytes || 0,
        });
      }
    } catch (_e) {}
  }, []);

  // Load Google Auth, Upstash Cloud status & Per-User Profile (strictly isolated per account)
  const refreshAuthStatus = useCallback(async () => {
    try {
      const r = await fetch('/api/auth/status', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!r.ok) return null;
      const d = await r.json();
      if (typeof d.totalListenSec === 'number' && d.totalListenSec > totalListenSecRef.current) {
        setTotalListenSec(d.totalListenSec);
      }
      const grantId = Number(d.supporterGrantId || 0);
      setAuthState({
        user: d.user || null,
        isAdmin: Boolean(d.isAdmin),
        isSupporter: Boolean(d.isSupporter),
        isContributor: Boolean(d.isContributor),
        supporterCelebrationSeen:
          typeof d.supporterCelebrationSeen === 'boolean' ? d.supporterCelebrationSeen : true,
        supporterGrantId: grantId,
        donateCode: d.donateCode || '',
        hasPendingDonateClaim: Boolean(d.hasPendingDonateClaim),
        hasGoogleConfig: Boolean(d.hasGoogleConfig),
        hasUpstashConfig: Boolean(d.hasUpstashConfig),
        appVersion: d.appVersion || '1.0.0',
        isVercel: Boolean(d.isVercel),
        lastSyncedAt: d.lastSyncedAt || 0,
      });

      // Trigger one-time Discord-Nitro-style Supporter / Contributor celebration popup if newly upgraded!
      // If revoked, clear local seen marker so re-granting later ALWAYS replays the animation!
      if (d.user?.sub) {
        let openedSupporterModal = false;
        const localSeenKey = `crosstune_supporter_celebrated_v1_${d.user.sub}`;
        if (!d.isSupporter) {
          try {
            localStorage.removeItem(localSeenKey);
          } catch (_e) {}
        } else if (!d.supporterCelebrationSeen) {
          const grantToken = String(grantId || 'active');
          let seenToken = '';
          try {
            seenToken = localStorage.getItem(localSeenKey) || '';
          } catch (_e) {}
          if (seenToken !== grantToken) {
            openedSupporterModal = true;
            setSupporterCelebration({ open: true, isPreview: false, variant: 'supporter' });
          }
        }

        const contribSeenKey = `crosstune_contributor_celebrated_v1_${d.user.sub}`;
        if (!d.isContributor) {
          try {
            localStorage.removeItem(contribSeenKey);
          } catch (_e) {}
        } else if (!openedSupporterModal) {
          let seenContrib = '';
          try {
            seenContrib = localStorage.getItem(contribSeenKey) || '';
          } catch (_e) {}
          if (!seenContrib) {
            setSupporterCelebration({ open: true, isPreview: false, variant: 'contributor' });
          }
        }
      }

      if (d.user?.sub) {
        let localUserProf = null;
        try {
          const raw = localStorage.getItem(getProfileStorageKey(d.user.sub));
          if (raw) localUserProf = JSON.parse(raw);
        } catch (_e) {}
        const resolvedProf = d.userProfile || localUserProf || null;
        setProfileDisplayName(resolvedProf?.displayName || '');
        setProfileBio(resolvedProf?.bio || '');
        setProfileAvatar(resolvedProf?.avatar || '');
        if (d.userProfile) {
          try {
            localStorage.setItem(getProfileStorageKey(d.user.sub), JSON.stringify(d.userProfile));
          } catch (_e) {}
        }
        lastAuthSubRef.current = d.user.sub;
      } else {
        // Logged out -> immediately clear any previous account's custom profile from memory
        setProfileDisplayName('');
        setProfileBio('');
        setProfileAvatar('');
        lastAuthSubRef.current = null;
      }

      if (d.cloudConfigPreview) {
        setCloudForm((prev) => ({
          ...prev,
          googleClientId: prev.googleClientId || d.cloudConfigPreview.googleClientId || '',
          upstashUrl: prev.upstashUrl || d.cloudConfigPreview.upstashUrl || '',
          updateManifestUrl: prev.updateManifestUrl || d.cloudConfigPreview.updateManifestUrl || '',
        }));
      }
      return d;
    } catch (_e) {
      return null;
    }
  }, []);

  const handleStartInAppUpdate = async () => {
    const dl =
      updateInfo?.downloadUrl ||
      publicAnnouncement.downloadUrl ||
      'https://github.com/QuangManuel/crosstune-app/releases/download/v1.0.2/CrossTune-Setup-1.0.2.exe';
    setUpdateJob({ status: 'downloading', pct: 2, downloadedBytes: 0, totalBytes: 0, error: '' });
    try {
      const res = await fetch('/api/update/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ downloadUrl: dl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể bắt đầu cập nhật');

      const poll = setInterval(async () => {
        try {
          const sr = await fetch('/api/update/status', { cache: 'no-store' });
          if (!sr.ok) return;
          const st = await sr.json();
          setUpdateJob(st);
          if (st.status === 'installing') {
            clearInterval(poll);
            showToast('Đang cài đặt bản mới & tự khởi động lại CrossTune...');
            setTimeout(() => {
              window.crosstuneDesktop?.close?.();
            }, 900);
          } else if (st.status === 'error') {
            clearInterval(poll);
            showToast(st.error || 'Lỗi tải bản cập nhật');
          }
        } catch (_e) {}
      }, 450);
    } catch (err) {
      setUpdateJob({
        status: 'error',
        pct: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        error: err.message || 'Lỗi cập nhật',
      });
      showToast(err.message || 'Không thể tải bản cập nhật');
    }
  };

  const checkAppUpdates = useCallback(
    async (silent = true) => {
      setIsCheckingUpdate(true);
      try {
        const r = await fetch('/api/update/check');
        if (r.ok) {
          const d = await r.json();
          setUpdateInfo(d);
          if (!silent) {
            if (d.hasUpdate) {
              showToast(`Có bản cập nhật mới: CrossTune v${d.latestVersion}!`);
            } else {
              showToast(`Bạn đang dùng phiên bản mới nhất (v${d.currentVersion})`);
            }
          }
        }
      } catch (_e) {
        if (!silent) showToast('Không thể kiểm tra cập nhật lúc này');
      } finally {
        setIsCheckingUpdate(false);
      }
    },
    []
  );

  // Smooth Mobile Intro Splash animation (runs once per session on Mobile Web)
  useEffect(() => {
    if (mobileIntroPhase !== 'show') return;
    const t1 = setTimeout(() => setMobileIntroPhase('fade'), 1150);
    const t2 = setTimeout(() => {
      setMobileIntroPhase('done');
      try {
        sessionStorage.setItem('crosstune_mobile_intro_v1', '1');
      } catch (_e) {}
    }, 1550);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [mobileIntroPhase]);

  const handleSaveProfile = useCallback(
    async (overrides = {}) => {
      if (!authState.user?.sub) {
        showToast(
          language === 'en'
            ? 'Please sign in with Google to save your profile'
            : 'Vui lòng đăng nhập Google để lưu hồ sơ cá nhân'
        );
        return;
      }
      const nextProf = {
        displayName:
          typeof overrides.displayName === 'string' ? overrides.displayName : profileDisplayName,
        bio: typeof overrides.bio === 'string' ? overrides.bio : profileBio,
        avatar: typeof overrides.avatar === 'string' ? overrides.avatar : profileAvatar,
      };
      try {
        localStorage.setItem(getProfileStorageKey(authState.user.sub), JSON.stringify(nextProf));
      } catch (_e) {}
      try {
        const res = await fetch('/api/user/profile', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextProf),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showToast(
            data?.error ||
              (language === 'en'
                ? 'Could not sync profile to Cloud'
                : 'Chưa lưu được hồ sơ lên Cloud')
          );
          return;
        }
        if (!overrides.silent) {
          showToast(
            language === 'en'
              ? 'Saved profile to Cloud!'
              : 'Đã lưu hồ sơ lên Cloud thành công!'
          );
        }
      } catch (_e) {
        showToast(
          language === 'en'
            ? 'Network error saving profile'
            : 'Lỗi mạng khi lưu hồ sơ lên Cloud'
        );
      }
    },
    [authState.user, language, profileAvatar, profileBio, profileDisplayName]
  );

  // Center-crop & compress custom user avatar to lightweight 256x256 WebP/JPEG (~15-25 KB)
  const handleUploadProfileAvatar = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!authState.user?.sub) {
      showToast(
        language === 'en'
          ? 'Please sign in with Google to change your avatar'
          : 'Vui lòng đăng nhập Google để đổi ảnh đại diện'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const sx = Math.round(((img.naturalWidth || img.width) - minSide) / 2);
        const sy = Math.round(((img.naturalHeight || img.height) - minSide) / 2);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        let out = canvas.toDataURL('image/webp', 0.78);
        if (!out.startsWith('data:image/webp')) {
          out = canvas.toDataURL('image/jpeg', 0.78);
        }
        setProfileAvatar(out);
        handleSaveProfile({ avatar: out, silent: true });
        showToast(
          language === 'en' ? 'Updated profile photo' : 'Đã nén & cập nhật ảnh đại diện'
        );
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    refreshAuthStatus();
    checkAppUpdates(true);
    if (!isDesktopElectron) {
      try {
        if (!localStorage.getItem(WEB_PROMO_SEEN_KEY)) {
          if (isMobileBrowser()) {
            // On Mobile Web: NEVER show Windows .exe download popup; show iPhone Home Screen App guide instead!
            if (!isStandalonePwa()) {
              const timer = setTimeout(() => setShowIosPwaModal(true), 1750);
              return () => clearTimeout(timer);
            }
          } else {
            const timer = setTimeout(() => setShowDownloadAppModal(true), 650);
            return () => clearTimeout(timer);
          }
        }
      } catch (_e) {}
    }
  }, [refreshAuthStatus, checkAppUpdates]);

  // Load Global Admin Announcement & Dynamic Links
  useEffect(() => {
    fetch('/api/public/announcement')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setPublicAnnouncement(d);
      })
      .catch(() => {});
  }, []);

  const handleSendAiMessage = async (customText) => {
    const text = String(customText !== undefined ? customText : aiInput).trim();
    if (!text || isAiThinking) return;
    setAiInput('');
    const nextHistory = [...aiMessages, { role: 'user', content: text }];
    setAiMessages(nextHistory);
    setIsAiThinking(true);
    setTimeout(() => {
      if (aiScrollRef.current) aiScrollRef.current.scrollTop = aiScrollRef.current.scrollHeight;
    }, 40);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          messages: aiMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          currentTrack: currentTrackRef.current
            ? {
                title: currentTrackRef.current.title,
                artist: currentTrackRef.current.artist,
                platform: currentTrackRef.current.platform,
              }
            : null,
          language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'CrossTune AI đang bận');
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply || 'Đây là gợi ý cho bạn!',
          tracks: Array.isArray(data.tracks) ? data.tracks : [],
        },
      ]);
    } catch (err) {
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err.message || 'Không thể kết nối CrossTune AI lúc này.',
          isError: true,
        },
      ]);
    } finally {
      setIsAiThinking(false);
      setTimeout(() => {
        if (aiScrollRef.current) aiScrollRef.current.scrollTop = aiScrollRef.current.scrollHeight;
      }, 60);
    }
  };

  // Gentle 12-minute Satisfaction Check -> Subtle Buy me a Coffee / Donate Prompt (max once every 7 days)
  useEffect(() => {
    try {
      const lastPrompt = Number(localStorage.getItem(FEEDBACK_PROMPT_AT_KEY) || 0);
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      if (Date.now() - lastPrompt < sevenDaysMs) return;
    } catch (_e) {}

    const timer = setTimeout(() => {
      setSatisfactionStep('ask');
      setShowSatisfactionModal(true);
      try {
        localStorage.setItem(FEEDBACK_PROMPT_AT_KEY, String(Date.now()));
      } catch (_e) {}
    }, 6 * 60 * 1000);

    return () => clearTimeout(timer);
  }, []);

  const FEEDBACK_TOPICS = useMemo(
    () => [
      { id: 'playback', label: language === 'en' ? '🎵 Playback / Stuck audio' : '🎵 Lỗi phát / kẹt nhạc' },
      { id: 'speed', label: language === 'en' ? '⚡ Loading speed' : '⚡ Tốc độ tải chậm' },
      { id: 'ui', label: language === 'en' ? '🎨 UI / Mobile layout' : '🎨 Giao diện / Mobile' },
      { id: 'jam', label: language === 'en' ? '👥 Listen Together' : '👥 Phòng nghe chung' },
      { id: 'feature', label: language === 'en' ? '💡 Feature idea' : '💡 Đề xuất tính năng' },
      { id: 'other', label: language === 'en' ? '✨ Other' : '✨ Góp ý khác' },
    ],
    [language]
  );

  const toggleFeedbackCategory = (label) => {
    setFeedbackCategories((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const openSatisfactionFeedback = (step = 'ask') => {
    setSatisfactionStep(step);
    setShowSatisfactionModal(true);
  };

  const handleSubmitFeedback = async (e) => {
    if (e) e.preventDefault();
    const trimmed = feedbackMessage.trim();
    if (feedbackCategories.length === 0 && trimmed.length < 2) {
      showToast(
        language === 'en'
          ? 'Please pick a topic or write a short note'
          : 'Vui lòng chọn nội dung hoặc nhập nhận xét ngắn nhé'
      );
      return;
    }
    setIsSubmittingFeedback(true);
    try {
      const tr = currentTrackRef.current;
      const deviceName = isDesktopElectron
        ? 'CrossTune PC App'
        : isMobileBrowser()
          ? 'CrossTune Mobile'
          : 'CrossTune Web';
      const r = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: 'feedback',
          categories: feedbackCategories,
          message: trimmed,
          guestId: guestIdRef.current || 'anon',
          userName: profileDisplayName || authState.user?.name || '',
          deviceName,
          appVersion: authState.appVersion || '1.0.2',
          currentTrack: tr
            ? { title: tr.title, artist: tr.artist, platform: tr.platform }
            : null,
        }),
      });
      if (!r.ok) {
        const errData = await r.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed');
      }
      setFeedbackCategories([]);
      setFeedbackMessage('');
      setSatisfactionStep('thanks');
      showToast(
        language === 'en'
          ? 'Feedback sent to Admin! Thank you ❤️'
          : 'Đã gửi góp ý đến Admin! Cảm ơn bạn nhiều ❤️'
      );
    } catch (err) {
      showToast(
        err?.message ||
          (language === 'en'
            ? 'Could not send feedback right now'
            : 'Chưa gửi được góp ý lúc này, thử lại sau nhé')
      );
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const handleAdminFeedbackAction = async (id, action) => {
    try {
      const r = await fetch('/api/admin/feedback/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      });
      if (!r.ok) throw new Error('Action failed');
      setAdminData((prev) => ({
        ...prev,
        feedbacks:
          action === 'delete'
            ? (prev.feedbacks || []).filter((f) => f.id !== id)
            : (prev.feedbacks || []).map((f) =>
                f.id === id
                  ? {
                      ...f,
                      status: action === 'resolve' ? 'resolved' : 'new',
                      resolvedAt: action === 'resolve' ? Date.now() : 0,
                    }
                  : f
              ),
      }));
      showToast(
        action === 'delete'
          ? 'Đã xóa góp ý'
          : action === 'resolve'
            ? 'Đã đánh dấu Đã fix ✓'
            : 'Đã mở lại góp ý'
      );
    } catch (_e) {
      showToast('Không thể cập nhật trạng thái góp ý');
    }
  };

  const USER_CHAT_QUICK_REPLIES = useMemo(
    () =>
      language === 'en'
        ? [
            '🎵 A song failed / stuck loading',
            '📱 Mobile UI issue',
            '👥 Question about Listen Together',
            '☕ Just donated / Supporter check',
            '💡 Suggest a new feature',
          ]
        : [
            '🎵 Bài hát bị lỗi / không phát được',
            '📱 Giao diện trên điện thoại bị lỗi',
            '👥 Hỏi về Phòng Nghe Chung',
            '☕ Mình vừa donate / nhờ duyệt Supporter',
            '💡 Muốn đề xuất tính năng mới',
          ],
    [language]
  );

  const ADMIN_CHAT_QUICK_REPLIES = useMemo(
    () => [
      '👋 Chào bạn, Admin đã nhận tin nhắn nhé!',
      '🔧 Mình đang kiểm tra và fix ngay, bạn đợi xíu nha!',
      '✅ Mình vừa fix xong rồi, bạn reload trang thử lại nhé!',
      '💚 Cảm ơn bạn đã ủng hộ! Mình đã nâng cấp Supporter cho bạn rồi đó!',
      '🎵 Bạn gửi mình xin tên bài hát + thiết bị đang dùng để mình check nhé!',
    ],
    []
  );

  const playChatNotifySound = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!chatNotifyCtxRef.current || chatNotifyCtxRef.current.state === 'closed') {
        chatNotifyCtxRef.current = new AudioCtx();
      }
      const ctx = chatNotifyCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const playTone = (freq, startOffset, duration, peakGain) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      };
      // Crisp pleasant two-note chime (A5 -> D6)
      playTone(880, 0, 0.13, 0.11);
      playTone(1174.66, 0.09, 0.18, 0.1);
    } catch (_e) {}
  }, []);

  const fetchUserAdminChat = useCallback(
    async (markRead = false) => {
      try {
        const vid = chatVisitorIdRef.current || guestIdRef.current || 'anon';
        const r = await fetch(
          `/api/chat/messages?visitorId=${encodeURIComponent(vid)}${markRead ? '&markRead=1' : ''}`
        );
        if (!r.ok) return;
        const d = await r.json();
        if (Array.isArray(d.messages)) {
          setAdminChatMessages(d.messages);
        }
        const unread = markRead ? 0 : Number(d.unreadForUser || 0);
        if (!markRead && unread > prevAdminChatUnreadRef.current && !showAdminChat) {
          playChatNotifySound();
          showToast(
            language === 'en'
              ? '💬 Admin replied to your message!'
              : '💬 Admin vừa phản hồi tin nhắn của bạn!'
          );
        }
        prevAdminChatUnreadRef.current = unread;
        setAdminChatUnread(unread);
      } catch (_e) {}
    },
    [language, showAdminChat, playChatNotifySound]
  );

  useEffect(() => {
    if (showAdminChat) {
      setAdminChatUnread(0);
      prevAdminChatUnreadRef.current = 0;
    }
    fetchUserAdminChat(showAdminChat);
    const intervalMs = showAdminChat ? 3500 : 10000;
    const iv = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchUserAdminChat(showAdminChat);
    }, intervalMs);
    return () => clearInterval(iv);
  }, [showAdminChat, authState.user?.sub, fetchUserAdminChat]);

  useEffect(() => {
    if (!showAdminChat) return;
    const el = adminChatScrollRef.current;
    if (el) {
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
      });
    }
  }, [showAdminChat, adminChatMessages.length]);

  const handleSendUserAdminChat = async (presetText = null) => {
    const text = String(presetText !== null ? presetText : adminChatInput).trim();
    if (!text || isSendingAdminChat) return;
    if (presetText === null) setAdminChatInput('');
    setIsSendingAdminChat(true);
    try {
      const tr = currentTrackRef.current;
      const deviceName = isDesktopElectron
        ? 'CrossTune PC App'
        : isMobileBrowser()
          ? 'CrossTune Mobile'
          : 'CrossTune Web';
      const r = await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId: chatVisitorIdRef.current || guestIdRef.current || 'anon',
          text,
          deviceName,
          userName: profileDisplayName || authState.user?.name || '',
          currentTrack: tr ? { title: tr.title, artist: tr.artist } : null,
        }),
      });
      if (!r.ok) throw new Error('Send failed');
      const d = await r.json();
      if (Array.isArray(d.messages)) {
        setAdminChatMessages(d.messages);
      }
      setAdminChatUnread(0);
      prevAdminChatUnreadRef.current = 0;
    } catch (_e) {
      showToast(language === 'en' ? 'Could not send message' : 'Chưa gửi được tin nhắn, thử lại nhé');
      if (presetText === null) setAdminChatInput(text);
    } finally {
      setIsSendingAdminChat(false);
    }
  };

  const fetchAdminChatThreads = useCallback(async () => {
    if (!authState.isAdmin) return;
    try {
      const r = await fetch('/api/admin/chats');
      if (!r.ok) return;
      const d = await r.json();
      if (Array.isArray(d.threads)) {
        const totalUnread = d.threads.reduce((sum, t) => sum + Number(t.unreadForAdmin || 0), 0);
        const prevUnread = prevAdminInboxUnreadRef.current;
        if (prevUnread !== null && totalUnread > prevUnread) {
          playChatNotifySound();
          const newest = d.threads.find((t) => Number(t.unreadForAdmin || 0) > 0);
          showToast(
            newest
              ? `💬 Tin nhắn mới từ ${newest.userName || 'Khách'}: "${String(newest.lastMessage || '').slice(0, 48)}"`
              : '💬 Bạn có tin nhắn mới từ người dùng!'
          );
        }
        prevAdminInboxUnreadRef.current = totalUnread;
        setAdminData((prev) => ({ ...prev, chatThreads: d.threads }));
      }
    } catch (_e) {}
  }, [authState.isAdmin, playChatNotifySound]);

  useEffect(() => {
    if (!authState.isAdmin) return;
    fetchAdminChatThreads();
    const intervalMs = activeNav === 'admin' && adminTab === 'chat' ? 3500 : 7500;
    const iv = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchAdminChatThreads();
    }, intervalMs);
    return () => clearInterval(iv);
  }, [activeNav, adminTab, authState.isAdmin, fetchAdminChatThreads]);

  const handleSelectAdminThread = useCallback(
    async (threadId) => {
      setSelectedAdminChatId(threadId);
      setAdminData((prev) => {
        const nextThreads = (prev.chatThreads || []).map((t) =>
          t.threadId === threadId ? { ...t, unreadForAdmin: 0 } : t
        );
        const nextTotal = nextThreads.reduce((s, t) => s + Number(t.unreadForAdmin || 0), 0);
        prevAdminInboxUnreadRef.current = nextTotal;
        return { ...prev, chatThreads: nextThreads };
      });
      fetch('/api/admin/chats/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ threadId, action: 'read' }),
      }).catch(() => {});
      requestAnimationFrame(() => {
        const el = adminConsoleChatScrollRef.current;
        if (el) el.scrollTop = el.scrollHeight;
      });
    },
    []
  );

  // Auto mark active thread as read the instant Admin opens the Chat tab
  useEffect(() => {
    if (activeNav !== 'admin' || adminTab !== 'chat' || !authState.isAdmin) return;
    const threads = adminData.chatThreads || [];
    const active =
      threads.find((t) => t.threadId === selectedAdminChatId) || threads[0] || null;
    if (active && Number(active.unreadForAdmin || 0) > 0) {
      handleSelectAdminThread(active.threadId);
    }
  }, [activeNav, adminTab, authState.isAdmin, selectedAdminChatId, adminData.chatThreads, handleSelectAdminThread]);

  const handleAdminSendChatReply = async (presetText = null) => {
    const activeThread =
      (adminData.chatThreads || []).find((t) => t.threadId === selectedAdminChatId) ||
      (adminData.chatThreads || [])[0];
    if (!activeThread) return;
    const text = String(presetText !== null ? presetText : adminReplyInput).trim();
    if (!text || isSendingAdminReply) return;
    if (presetText === null) setAdminReplyInput('');
    setIsSendingAdminReply(true);
    try {
      const r = await fetch('/api/admin/chats/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ threadId: activeThread.threadId, text }),
      });
      if (!r.ok) throw new Error('Reply failed');
      const d = await r.json();
      if (d.thread) {
        setAdminData((prev) => ({
          ...prev,
          chatThreads: [
            d.thread,
            ...(prev.chatThreads || []).filter((t) => t.threadId !== d.thread.threadId),
          ],
        }));
        setSelectedAdminChatId(d.thread.threadId);
        requestAnimationFrame(() => {
          const el = adminConsoleChatScrollRef.current;
          if (el) el.scrollTop = el.scrollHeight;
        });
      }
    } catch (_e) {
      showToast('Không thể gửi phản hồi lúc này');
      if (presetText === null) setAdminReplyInput(text);
    } finally {
      setIsSendingAdminReply(false);
    }
  };

  const handleAdminDeleteChatThread = async (threadId) => {
    try {
      const r = await fetch('/api/admin/chats/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ threadId, action: 'delete' }),
      });
      if (!r.ok) throw new Error('Delete failed');
      setAdminData((prev) => ({
        ...prev,
        chatThreads: (prev.chatThreads || []).filter((t) => t.threadId !== threadId),
      }));
      if (selectedAdminChatId === threadId) setSelectedAdminChatId('');
      showToast('Đã xóa cuộc trò chuyện');
    } catch (_e) {
      showToast('Không thể xóa cuộc trò chuyện');
    }
  };

  const loadAdminOverview = useCallback(async () => {
    if (!authState.isAdmin) return;
    setAdminData((p) => ({ ...p, loading: true }));
    try {
      const r = await fetch('/api/admin/overview');
      if (!r.ok) throw new Error('Forbidden');
      const d = await r.json();
      setAdminData({
        loading: false,
        users: Array.isArray(d.users) ? d.users : [],
        activeGuests: Array.isArray(d.activeGuests) ? d.activeGuests : [],
        feedbacks: Array.isArray(d.feedbacks) ? d.feedbacks : [],
        chatThreads: Array.isArray(d.chatThreads) ? d.chatThreads : [],
        embedSites: Array.isArray(d.embedSites) ? d.embedSites : [],
        totalUsers: d.totalUsers || 0,
        hasUpstash: Boolean(d.hasUpstash),
        adminConfig: d.adminConfig || {
          announcement: '',
          announcementEnabled: false,
          downloadUrl: '',
          donateUrl: '',
        },
      });
    } catch (_e) {
      setAdminData((p) => ({ ...p, loading: false }));
    }
  }, [authState.isAdmin]);

  useEffect(() => {
    if (activeNav === 'admin' && authState.isAdmin) {
      loadAdminOverview();
      const iv = setInterval(() => loadAdminOverview(), 10000);
      return () => clearInterval(iv);
    }
  }, [activeNav, authState.isAdmin, loadAdminOverview]);

  const handleSaveAdminConfig = async (e) => {
    if (e) e.preventDefault();
    try {
      const payload = {
        ...adminData.adminConfig,
        announcementEnabled:
          Boolean(adminData.adminConfig.announcement?.trim()) &&
          (adminData.adminConfig.announcementEnabled || true),
      };
      const r = await fetch('/api/admin/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!r.ok) throw new Error('Save failed');
      const d = await r.json();
      if (d.adminConfig) {
        setAdminData((p) => ({ ...p, adminConfig: d.adminConfig }));
        setPublicAnnouncement(d.adminConfig);
        setDismissedAnnouncement('');
      }
      showToast('Đã lưu & bật thông báo toàn app thành công!');
    } catch (_e) {
      showToast('Lỗi lưu cấu hình Admin');
    }
  };

  // Detect BOTH external <iframe> embeds AND external referral links (document.referrer) and report to Admin Panel
  useEffect(() => {
    if (typeof window === 'undefined' || isDesktopElectron) return;
    let isEmbedded = false;
    try {
      isEmbedded = window.self !== window.top;
    } catch (_e) {
      isEmbedded = true;
    }
    let parentOrigin = '';
    try {
      if (isEmbedded && window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0) {
        parentOrigin = String(window.location.ancestorOrigins[0] || '');
      }
    } catch (_e) {}
    const refUrl = String(document.referrer || parentOrigin || '').trim();
    if (!isEmbedded && !refUrl) return;
    let host = '';
    try {
      host = new URL(refUrl || parentOrigin).hostname.toLowerCase();
    } catch (_e) {}
    const ownHost = String(window.location.hostname || '').toLowerCase();
    if (
      !host ||
      host === ownHost ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === 'accounts.google.com'
    ) {
      return;
    }
    fetch('/api/embed-ping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        host,
        url: refUrl || parentOrigin,
        kind: isEmbedded ? 'iframe' : 'referral',
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (isEmbedded && d?.blocked) setEmbedBlockedByAdmin(true);
      })
      .catch(() => {});
  }, []);

  const handleAdminEmbedAction = async (domain, action) => {
    if (!domain) return;
    try {
      const r = await fetch('/api/admin/embeds/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain, action }),
      });
      if (!r.ok) throw new Error('Failed');
      setAdminData((p) => ({
        ...p,
        embedSites:
          action === 'delete'
            ? (p.embedSites || []).filter((s) => s.domain !== domain)
            : (p.embedSites || []).map((s) =>
                s.domain === domain ? { ...s, blocked: action === 'block' } : s
              ),
      }));
      showToast(
        action === 'delete'
          ? `Đã xóa ${domain} khỏi danh sách nhúng`
          : action === 'block'
            ? `Đã chặn ${domain} nhúng CrossTune`
            : `Đã mở lại quyền nhúng cho ${domain}`
      );
    } catch (_e) {
      showToast('Không thể cập nhật trạng thái web nhúng');
    }
  };

  const handleToggleAdminSupporter = async (u) => {
    if (!u?.sub) return;
    const nextVal = !u.isSupporter;
    try {
      const r = await fetch('/api/admin/supporter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sub: u.sub, isSupporter: nextVal }),
      });
      if (!r.ok) throw new Error('Update failed');
      setAdminData((p) => ({
        ...p,
        users: p.users.map((item) =>
          item.sub === u.sub
            ? {
                ...item,
                isSupporter: nextVal,
                supporterSince: nextVal ? Date.now() : 0,
                pendingDonateClaim: nextVal ? null : item.pendingDonateClaim,
              }
            : item
        ),
      }));
      showToast(
        nextVal
          ? `Đã nâng cấp ${u.name || u.email} lên CrossTune Supporter!`
          : `Đã gỡ huy hiệu Supporter của ${u.name || u.email}`
      );
      if (authState.user?.sub === u.sub) {
        try {
          if (nextVal) localStorage.removeItem(`crosstune_supporter_celebrated_v1_${u.sub}`);
        } catch (_e) {}
        fetchAuthStatus();
      }
    } catch (_e) {
      showToast('Không thể cập nhật trạng thái Supporter');
    }
  };

  const handleToggleAdminContributor = async (u) => {
    if (!u?.sub) return;
    const nextVal = !u.isContributor;
    try {
      const r = await fetch('/api/admin/contributor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sub: u.sub, isContributor: nextVal }),
      });
      if (!r.ok) throw new Error('Update failed');
      setAdminData((p) => ({
        ...p,
        users: p.users.map((item) =>
          item.sub === u.sub ? { ...item, isContributor: nextVal } : item
        ),
      }));
      showToast(
        nextVal
          ? `Đã cấp huy hiệu Người đóng góp cho ${u.name || u.email}!`
          : `Đã gỡ huy hiệu Người đóng góp của ${u.name || u.email}`
      );
      if (authState.user?.sub === u.sub) {
        fetchAuthStatus();
      }
    } catch (_e) {
      showToast('Không thể cập nhật trạng thái Người đóng góp');
    }
  };

  const handleSubmitDonateClaim = async () => {
    if (!authState.user?.sub) {
      showToast('Vui lòng đăng nhập Google trước để nhận huy hiệu Supporter!');
      return;
    }
    setIsSubmittingDonateClaim(true);
    try {
      const r = await fetch('/api/donate/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: donateTab }),
      });
      const data = await r.json();
      if (!r.ok || !data.ok) throw new Error(data.error || 'Lỗi gửi xác nhận');
      setAuthState((prev) => ({
        ...prev,
        hasPendingDonateClaim: true,
        donateCode: data.code || prev.donateCode,
      }));
      showToast(
        language === 'en'
          ? 'Confirmation sent! Admin will unlock your Supporter badge shortly.'
          : 'Đã gửi xác nhận! Admin sẽ mở khóa huy hiệu Supporter cho bạn ngay khi kiểm tra.'
      );
    } catch (err) {
      showToast(err.message || 'Không thể gửi xác nhận lúc này');
    } finally {
      setIsSubmittingDonateClaim(false);
    }
  };

  const handleCompleteSupporterCelebration = async () => {
    const wasPreview = supporterCelebration.isPreview;
    const finishedVariant = supporterCelebration.variant || 'supporter';
    setSupporterCelebration({ open: false, isPreview: false, variant: 'supporter' });
    if (wasPreview) return;
    if (finishedVariant === 'contributor') {
      if (authState.user?.sub) {
        try {
          localStorage.setItem(`crosstune_contributor_celebrated_v1_${authState.user.sub}`, 'seen');
        } catch (_e) {}
      }
      return;
    }
    if (authState.user?.sub) {
      try {
        localStorage.setItem(
          `crosstune_supporter_celebrated_v1_${authState.user.sub}`,
          String(authState.supporterGrantId || 'active')
        );
      } catch (_e) {}
    }
    setAuthState((prev) => ({ ...prev, supporterCelebrationSeen: true }));
    try {
      await fetch('/api/supporter/ack-celebration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
    } catch (_e) {}
  };

  // Live check every 30s so revoke -> re-grant updates live and triggers celebration immediately!
  useEffect(() => {
    if (!authState.user?.sub) return;
    const iv = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchAuthStatus();
      }
    }, 30000);
    return () => clearInterval(iv);
  }, [authState.user?.sub]);

  const handleDeleteAdminUser = async (sub, label) => {
    try {
      const r = await fetch(`/api/admin/users/${encodeURIComponent(sub)}`, {
        method: 'DELETE',
      });
      if (!r.ok) throw new Error('Delete failed');
      setAdminData((p) => ({
        ...p,
        users: p.users.filter((u) => u.sub !== sub),
        totalUsers: Math.max(0, p.totalUsers - 1),
      }));
      showToast(`Đã xóa dữ liệu cloud của ${label}`);
    } catch (_e) {
      showToast('Không thể xóa dữ liệu user');
    }
  };

  const handleGoogleLogin = async () => {
    const cloudBase =
      (authState.cloudAuthOrigin || 'https://crosstune.vercel.app').replace(/\/+$/, '');
    const authUrl =
      isDesktopElectron && !authState.hasGoogleConfig
        ? `${cloudBase}/api/auth/google?desktop_port=${encodeURIComponent(window.location.port || '3001')}`
        : `${window.location.origin}/api/auth/google`;

    if (window.crosstuneDesktop?.openExternal) {
      window.crosstuneDesktop.openExternal(authUrl);
      showToast(
        language === 'en'
          ? 'Opening browser to sign in with Google...'
          : 'Đang mở trình duyệt để đăng nhập Google...'
      );
      let tries = 0;
      const timer = setInterval(async () => {
        tries += 1;
        const st = await refreshAuthStatus();
        if (st?.user) {
          clearInterval(timer);
          showToast(
            language === 'en'
              ? `Signed in as ${st.user.name}`
              : `Đã đăng nhập Google: ${st.user.name}`
          );
          try {
            const libRes = await fetch('/api/library');
            if (libRes.ok) {
              const libData = await libRes.json();
              if (libData) setLibrary(libData);
            }
          } catch (_e) {}
        } else if (tries >= 45) {
          clearInterval(timer);
        }
      }, 2000);
    } else {
      window.location.href = authUrl;
    }
  };

  const handleGoogleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
      });
    } catch (_e) {}

    // Immediately clear active account, personalized data, history & cached library from state + storage
    setAuthState((prev) => ({
      ...prev,
      user: null,
      isAdmin: false,
      isSupporter: false,
      supporterCelebrationSeen: true,
      supporterGrantId: 0,
      donateCode: '',
      hasPendingDonateClaim: false,
    }));
    setProfileDisplayName('');
    setProfileBio('');
    setProfileAvatar('');
    setPersonalizedData(null);
    personalizedSigRef.current = '';
    setPlayHistory([]);
    setLibrary((prev) => ({
      likedTrackIds: [],
      likedTracks: [],
      playlists: [],
      downloads: isDesktopElectron ? prev.downloads || [] : [],
      savedAlbums: [],
    }));
    lastAuthSubRef.current = null;
    if (activeNav === 'profile' || activeNav === 'admin') {
      setActiveNav('home');
    }
    try {
      localStorage.removeItem(LIBRARY_STORAGE_KEY);
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        delete parsed.profileDisplayName;
        delete parsed.profileBio;
        delete parsed.profileAvatar;
        delete parsed.playHistory;
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(parsed));
      }
    } catch (_e) {}

    await refreshAuthStatus();
    showToast(language === 'en' ? 'Signed out of Google account' : 'Đã đăng xuất tài khoản Google');
  };

  const handleSaveCloudConfig = async (e) => {
    if (e) e.preventDefault();
    setIsSavingCloudCfg(true);
    try {
      const payload = {
        googleClientId: cloudForm.googleClientId,
        upstashUrl: cloudForm.upstashUrl,
        updateManifestUrl: cloudForm.updateManifestUrl,
      };
      if (cloudForm.googleClientSecret.trim()) {
        payload.googleClientSecret = cloudForm.googleClientSecret.trim();
      }
      if (cloudForm.upstashToken.trim()) {
        payload.upstashToken = cloudForm.upstashToken.trim();
      }
      const res = await fetch('/api/cloud/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      await refreshAuthStatus();
      if (data.upstashOk) {
        showToast('Đã lưu & kết nối Upstash Redis thành công!');
      } else if (data.upstashError) {
        showToast(`Đã lưu cấu hình (Lỗi Upstash: ${data.upstashError})`);
      } else {
        showToast('Đã lưu cấu hình Cloud & Cập nhật');
      }
    } catch (_e) {
      showToast('Lỗi lưu cấu hình Cloud');
    } finally {
      setIsSavingCloudCfg(false);
    }
  };

  const handleSyncCloudNow = async () => {
    setIsSyncingCloud(true);
    try {
      const res = await fetch('/api/cloud/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ direction: 'both', library }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      if (data.library) setLibrary(data.library);
      await refreshAuthStatus();
      showToast('Đã đồng bộ dữ liệu lên Upstash Redis!');
    } catch (err) {
      showToast(`Lỗi đồng bộ: ${err.message}`);
    } finally {
      setIsSyncingCloud(false);
    }
  };

  useEffect(() => {
    refreshOfflineInfo();
  }, [library.downloads.length, refreshOfflineInfo]);

  const handleUploadCustomBg = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBgUploadState({
      active: true,
      pct: 10,
      label: language === 'en' ? 'Reading & compressing image...' : 'Đang đọc & nén ảnh...',
    });

    try {
      // 1. Compress & resize image on Canvas (max 1920px, WebP/JPEG 0.82)
      const compressedDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Read failed'));
        reader.onload = () => {
          setBgUploadState({
            active: true,
            pct: 25,
            label: language === 'en' ? 'Optimizing resolution...' : 'Đang tối ưu dung lượng ảnh...',
          });
          const img = new Image();
          img.onerror = () => reject(new Error('Invalid image'));
          img.onload = () => {
            const maxDim = 1920;
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            if (w > maxDim || h > maxDim) {
              const scale = maxDim / Math.max(w, h);
              w = Math.round(w * scale);
              h = Math.round(h * scale);
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            let out = canvas.toDataURL('image/webp', 0.82);
            if (!out.startsWith('data:image/webp')) {
              out = canvas.toDataURL('image/jpeg', 0.82);
            }
            resolve(out);
          };
          img.src = String(reader.result || '');
        };
        reader.readAsDataURL(file);
      });

      const approxKb = Math.round((compressedDataUrl.length * 0.75) / 1024);
      setBgUploadState({
        active: true,
        pct: 40,
        label:
          language === 'en'
            ? `Uploading compressed image (${approxKb} KB)...`
            : `Đang tải ảnh đã nén (${approxKb} KB)...`,
      });

      // 2. Upload with real XHR upload progress %
      const uploadedUrl = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/settings/background', true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            const pct = Math.min(96, Math.round(40 + (ev.loaded / ev.total) * 56));
            setBgUploadState({
              active: true,
              pct,
              label:
                language === 'en'
                  ? `Uploading (${approxKb} KB)...`
                  : `Đang tải lên (${approxKb} KB)...`,
            });
          }
        };
        xhr.onload = () => {
          try {
            const data = JSON.parse(xhr.responseText || '{}');
            if (xhr.status >= 200 && xhr.status < 300 && data.url) {
              resolve(data.url);
            } else {
              reject(new Error(data.error || `HTTP ${xhr.status}`));
            }
          } catch (err) {
            reject(err);
          }
        };
        xhr.onerror = () => reject(new Error('Network error'));
        xhr.send(JSON.stringify({ dataUrl: compressedDataUrl }));
      });

      setBgUploadState({
        active: true,
        pct: 100,
        label: language === 'en' ? 'Done!' : 'Hoàn tất!',
      });

      // On Vercel Web (/tmp is ephemeral), persist compressed dataUrl directly in localStorage if <= 380KB
      const finalUrl = !isDesktopElectron && approxKb <= 380 ? compressedDataUrl : uploadedUrl;
      setCustomBgUrl(finalUrl);
      setCustomBgUrlDraft(uploadedUrl);
      setBgPreset('custom_image');
      showToast(
        language === 'en'
          ? `Background updated (${approxKb} KB)`
          : `Đã nén (${approxKb} KB) & cập nhật ảnh nền`
      );
      setTimeout(() => {
        setBgUploadState({ active: false, pct: 0, label: '' });
      }, 900);
    } catch (_err) {
      setBgUploadState({ active: false, pct: 0, label: '' });
      showToast(language === 'en' ? 'Failed to upload image' : 'Không tải được ảnh nền');
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      if (isPlaying && isSessionRestoredRef.current) saveSessionSnapshot(false);
    }, 1500);
    const diskInterval = setInterval(() => {
      if (isPlaying && isSessionRestoredRef.current) saveSessionSnapshot(true);
    }, 8000);

    const handleBeforeUnload = () => {
      if (!isSessionRestoredRef.current || !currentTrackRef.current) return;
      const payload = JSON.stringify({
        currentTrack: currentTrackRef.current,
        currentTime: currentTimeRef.current,
        duration: durationRef.current,
        queue,
        playHistory: playHistory.slice(0, 25),
        volume,
        isMuted,
        isShuffle,
        repeatMode,
        mixupSeconds,
        lyricOffsets,
        platformFilter,
        activeNav,
        activeCategory,
        autoRadio,
        language,
        noelMode,
        bgPreset,
        customBgUrl,
        bgBlur,
        bgDim,
        eqEnabled,
        eqMode,
        eqPresetId,
        eqCustomGains,
        savedAt: Date.now(),
      });
      try {
        localStorage.setItem(SESSION_STORAGE_KEY, payload);
      } catch (_e) {}
      if (navigator.sendBeacon) navigator.sendBeacon('/api/session', payload);
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      clearInterval(interval);
      clearInterval(diskInterval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [
    activeNav,
    isMuted,
    isPlaying,
    isShuffle,
    lyricOffsets,
    mixupSeconds,
    platformFilter,
    playHistory,
    queue,
    repeatMode,
    saveSessionSnapshot,
    volume,
  ]);

  const persistLibrary = useCallback(async (nextLib) => {
    setLibrary(nextLib);
    try {
      localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(nextLib));
    } catch (_e) {}
    try {
      await fetch('/api/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextLib),
      });
    } catch (err) {
      console.error('Save library failed:', err);
    }
  }, []);

  // Real-time Cross-Device Library Sync (Liked Songs, Playlists, Downloads, Albums)
  // Keeps Desktop App, Web Browser, and Mobile in sync automatically when signed in with Google!
  useEffect(() => {
    if (!authState.user?.sub) return;
    let cancelled = false;
    const pullCloudLibrary = async () => {
      try {
        const res = await fetch('/api/library', { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data || cancelled) return;
        const localWebDl = !isDesktopElectron ? loadWebOfflineDownloads() : [];
        const localWebDlMap = new Map(localWebDl.map((d) => [d.id, d]));
        const mergedDownloads = [];
        const seenDl = new Set();
        for (const d of [...localWebDl, ...(Array.isArray(data.downloads) ? data.downloads : [])]) {
          if (!d?.id || seenDl.has(d.id)) continue;
          seenDl.add(d.id);
          const hasLocalFile = isDesktopElectron ? Boolean(d.isOffline) : localWebDlMap.has(d.id);
          mergedDownloads.push({
            ...d,
            isOffline: hasLocalFile,
            syncedFromCloud: !hasLocalFile,
          });
        }
        const likedTracks = Array.isArray(data.likedTracks) ? data.likedTracks : [];
        const likedTrackIds = Array.from(
          new Set([
            ...(Array.isArray(data.likedTrackIds) ? data.likedTrackIds : []),
            ...likedTracks.map((t) => t.id),
          ])
        );
        setLibrary((prev) => ({
          ...prev,
          likedTracks,
          likedTrackIds,
          playlists: Array.isArray(data.playlists) ? data.playlists : prev.playlists || [],
          downloads: mergedDownloads,
          savedAlbums: Array.isArray(data.savedAlbums) ? data.savedAlbums : prev.savedAlbums || [],
        }));
      } catch (_e) {}
    };

    pullCloudLibrary();
    const timer = setInterval(pullCloudLibrary, 12000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') pullCloudLibrary();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [authState.user?.sub, isDesktopElectron]);

  const fetchPersonalizedRecommendations = useCallback(
    async (force = false) => {
      // Strictly require signed-in Google account AND real listening activity (>= 2 tracks)!
      if (!authState.user?.sub) {
        setPersonalizedData(null);
        personalizedSigRef.current = '';
        return;
      }
      const liked = library.likedTracks || [];
      const recent = playHistory || [];
      const plTracks = (library.playlists || []).flatMap((p) => p.tracks || []).slice(0, 60);
      if (liked.length + recent.length + plTracks.length < 2) {
        setPersonalizedData(null);
        personalizedSigRef.current = '';
        return;
      }

      const sig = `${authState.user.sub}|${liked.slice(0, 8).map((t) => t.id).join(',')}|${recent.slice(0, 6).map((t) => t.id).join(',')}`;
      if (!force && sig === personalizedSigRef.current && personalizedData?.ready) return;
      personalizedSigRef.current = sig;

      setIsLoadingPersonalized(true);
      try {
        const res = await fetch('/api/recommendations/personalized', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            likedTracks: liked.slice(0, 50),
            recentTracks: recent.slice(0, 40),
            playlistTracks: plTracks,
            force,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ready) setPersonalizedData(data);
          else setPersonalizedData(null);
        }
      } catch (_e) {
      } finally {
        setIsLoadingPersonalized(false);
      }
    },
    [authState.user?.sub, library.likedTracks, library.playlists, playHistory, personalizedData?.ready]
  );

  useEffect(() => {
    if (!authState.user?.sub) {
      setPersonalizedData(null);
      personalizedSigRef.current = '';
      return;
    }
    const t = setTimeout(() => {
      fetchPersonalizedRecommendations(false);
    }, 900);
    return () => clearTimeout(t);
  }, [authState.user?.sub, library.likedTracks?.length, playHistory.length, fetchPersonalizedRecommendations]);

  const findSavedPersonalizedPlaylist = useCallback(
    (album) => {
      if (!album) return null;
      const normTitle = String(album.title || '').trim().toLowerCase();
      return (
        (library.playlists || []).find(
          (p) =>
            (album.id && p.sourceAlbumId === album.id) ||
            (normTitle && String(p.name || '').trim().toLowerCase() === normTitle)
        ) || null
      );
    },
    [library.playlists]
  );

  const savePersonalizedAlbumAsPlaylist = useCallback(
    (album) => {
      if (!album || !Array.isArray(album.tracks) || album.tracks.length === 0) return;
      const existing = findSavedPersonalizedPlaylist(album);
      if (existing) {
        showToast(
          language === 'en'
            ? `"${album.title}" is already in your Playlists`
            : `Album "${album.title}" đã có trong Danh sách phát rồi`
        );
        return;
      }
      const newPl = {
        id: `pl_auto_${Date.now()}`,
        sourceAlbumId: album.id || '',
        name: album.title,
        subtitle: album.subtitle || 'Album tạo riêng bởi CrossTune',
        cover: album.cover || album.tracks[0]?.cover || '',
        tracks: album.tracks,
      };
      persistLibrary({
        ...library,
        playlists: [newPl, ...(library.playlists || [])],
      });
      showToast(
        language === 'en'
          ? `Saved "${album.title}" to your Library`
          : `Đã lưu album "${album.title}" vào Danh sách phát!`
      );
    },
    [library, persistLibrary, language, findSavedPersonalizedPlaylist]
  );

  const deletePlaylist = useCallback(
    (playlistId) => {
      if (!playlistId) return;
      const target = (library.playlists || []).find((p) => p.id === playlistId);
      if (!target) return;
      const nextPlaylists = (library.playlists || []).filter((p) => p.id !== playlistId);
      const nextDeletedIds = Array.from(
        new Set([...(library.deletedPlaylistIds || []), playlistId])
      ).slice(-100);
      persistLibrary({
        ...library,
        playlists: nextPlaylists,
        deletedPlaylistIds: nextDeletedIds,
      });
      if (activeNav === `playlist:${playlistId}`) {
        navigateTo('home');
      }
      showToast(
        language === 'en'
          ? `Deleted playlist "${target.name}"`
          : `Đã xóa danh sách phát "${target.name}"`
      );
    },
    [library, persistLibrary, activeNav, language]
  );

  // Dual-Deck Volume & Crossfade Helpers
  const applyDeckVolumes = useCallback(() => {
    const master = isMutedRef.current ? 0 : volumeRef.current;
    for (let d = 0; d < 2; d++) {
      const gain = Math.max(0, Math.min(1, deckGainRef.current[d]));
      const effective = Math.max(0, Math.min(1, master * gain));
      const audioEl = audioDecksRef.current[d];
      if (audioEl) audioEl.volume = effective;
      const ytEl = ytDecksRef.current[d];
      if (ytEl && ytDecksReadyRef.current[d] && typeof ytEl.setVolume === 'function') {
        try {
          ytEl.setVolume(Math.round(effective * 100));
        } catch (_e) {}
      }
    }
  }, []);

  const stopDeck = useCallback((d) => {
    if (hlsDecksRef.current[d]) {
      hlsDecksRef.current[d].destroy();
      hlsDecksRef.current[d] = null;
    }
    const audioEl = audioDecksRef.current[d];
    if (audioEl) {
      audioEl.pause();
      audioEl.removeAttribute('src');
    }
    const ytEl = ytDecksRef.current[d];
    if (ytEl && ytDecksReadyRef.current[d] && typeof ytEl.pauseVideo === 'function') {
      try {
        ytEl.pauseVideo();
      } catch (_e) {}
    }
    deckEnginesRef.current[d] = 'none';
  }, []);

  const cancelCrossfade = useCallback(() => {
    if (crossfadeTimerRef.current) {
      clearInterval(crossfadeTimerRef.current);
      crossfadeTimerRef.current = null;
    }
    if (isCrossfadingRef.current) {
      isCrossfadingRef.current = false;
      setIsMixupBlending(false);
      const cur = activeDeckRef.current;
      stopDeck(1 - cur);
      deckGainRef.current[cur] = 1;
      deckGainRef.current[1 - cur] = 0;
      applyDeckVolumes();
    }
  }, [applyDeckVolumes, stopDeck]);

  const startHtmlAudioOnDeck = useCallback(
    (deckIdx, streamUrl, streamType = 'progressive', expectedReqId = null) => {
      if (expectedReqId !== null && expectedReqId !== playRequestSeqRef.current) return;
      const audio = audioDecksRef.current[deckIdx];
      if (!audio) return;

      const ytEl = ytDecksRef.current[deckIdx];
      if (ytEl && ytDecksReadyRef.current[deckIdx]) {
        try {
          ytEl.pauseVideo();
        } catch (_e) {}
      }
      if (hlsDecksRef.current[deckIdx]) {
        hlsDecksRef.current[deckIdx].destroy();
        hlsDecksRef.current[deckIdx] = null;
      }

      deckEnginesRef.current[deckIdx] = 'audio';
      if (deckIdx === activeDeckRef.current) setActiveEngine('audio');

      // IMPORTANT: NEVER set crossOrigin="anonymous" on Mobile OR on external cross-origin CDN URLs!
      // Direct SoundCloud CDN streams fail CORS on iOS Safari / Mobile Chrome if crossOrigin="anonymous" is set.
      // Only enable crossOrigin="anonymous" on Desktop same-origin endpoints (/api/sc-proxy, /api/yt-audio, /api/offline-media) for Web Audio 10-Band EQ!
      const urlStr = String(streamUrl || '');
      const isSameOriginHttp =
        urlStr.startsWith('/') ||
        (typeof window !== 'undefined' && urlStr.startsWith(window.location.origin));
      if (isMobileBrowser() || !isSameOriginHttp) {
        audio.removeAttribute('crossOrigin');
      } else {
        audio.crossOrigin = 'anonymous';
        ensureAudioEqGraph();
      }
      applyDeckVolumes();

      const preferNativeHls =
        streamType === 'hls' &&
        Boolean(audio.canPlayType && audio.canPlayType('application/vnd.apple.mpegurl')) &&
        isMobileBrowser();

      if (streamType === 'hls' && !preferNativeHls && Hls.isSupported()) {
        const hlsSource =
          isMobileBrowser() && /^https?:\/\//i.test(urlStr) && !isSameOriginHttp
            ? `/api/sc-proxy?url=${encodeURIComponent(urlStr)}`
            : urlStr;
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          fragLoadingTimeOut: 9000,
          manifestLoadingTimeOut: 8000,
        });
        hlsDecksRef.current[deckIdx] = hls;
        let hlsRecoverTries = 0;
        hls.loadSource(hlsSource);
        hls.attachMedia(audio);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (expectedReqId !== null && expectedReqId !== playRequestSeqRef.current) {
            hls.destroy();
            return;
          }
          ensureAudioEqGraph();
          applyDeckVolumes();
          audio.play().catch((err) => {
            if (deckIdx !== activeDeckRef.current) return;
            if (err?.name === 'AbortError') return;
            if (err?.name === 'NotAllowedError') {
              setIsBuffering(false);
              setIsPlaying(false);
              if (jamStateRef.current.status === 'joined' && !jamStateRef.current.isHost) {
                setJamAutoplayBlocked(true);
              }
              return;
            }
            recoverStuckPlaybackRef.current?.('audio_error');
          });
        });
        hls.on(Hls.Events.ERROR, (_ev, data) => {
          if (!data?.fatal || deckIdx !== activeDeckRef.current) return;
          if (hlsRecoverTries < 1) {
            hlsRecoverTries += 1;
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              try {
                hls.startLoad();
                return;
              } catch (_e) {}
            } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              try {
                hls.recoverMediaError();
                return;
              } catch (_e) {}
            }
          }
          try {
            hls.destroy();
          } catch (_e) {}
          if (hlsDecksRef.current[deckIdx] === hls) hlsDecksRef.current[deckIdx] = null;
          recoverStuckPlaybackRef.current?.('audio_error');
        });
      } else {
        audio.src = streamUrl;
        audio.load();
        ensureAudioEqGraph();
        applyDeckVolumes();
        audio.play().catch((err) => {
          if (deckIdx !== activeDeckRef.current) return;
          if (err?.name === 'AbortError') return;
          if (err?.name === 'NotAllowedError') {
            setIsBuffering(false);
            setIsPlaying(false);
            if (jamStateRef.current.status === 'joined' && !jamStateRef.current.isHost) {
              setJamAutoplayBlocked(true);
            }
            return;
          }
          recoverStuckPlaybackRef.current?.('audio_error');
        });
      }
    },
    [applyDeckVolumes, ensureAudioEqGraph, showToast]
  );

  // Initialize Dual YouTube Audio Decks + 10s Looping Muted MV Background Player
  useEffect(() => {
    const initPlayers = () => {
      if (!window.YT || !window.YT.Player) return;

      [0, 1].forEach((deckIdx) => {
        if (ytDecksRef.current[deckIdx]) return;
        ytDecksRef.current[deckIdx] = new window.YT.Player(`yt-deck-${deckIdx}`, {
          height: '100%',
          width: '100%',
          videoId: 'rFZHOHl-L8A',
          playerVars: {
            autoplay: 0,
            controls: 0,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            iv_load_policy: 3,
            disablekb: 1,
            origin: typeof window !== 'undefined' ? window.location.origin : undefined,
          },
          events: {
            onReady: (event) => {
              ytDecksReadyRef.current[deckIdx] = true;
              applyDeckVolumes();
              if (pendingYtDecksRef.current[deckIdx]) {
                const vid = pendingYtDecksRef.current[deckIdx];
                pendingYtDecksRef.current[deckIdx] = null;
                event.target.loadVideoById({ videoId: vid, suggestedQuality: 'small' });
              }
            },
            onStateChange: (event) => {
              // Strictly ignore delayed YouTube events if this deck already switched to HTML5 <audio> (prevents EQ hot-swap stuck Play icon!)
              if (deckIdx !== activeDeckRef.current || deckEnginesRef.current[deckIdx] !== 'youtube') {
                return;
              }
              const YTState = window.YT.PlayerState;
              if (event.data === YTState.PLAYING) {
                applyDeckVolumes();
                setIsPlaying(true);
                setIsBuffering(false);
                const d = event.target.getDuration();
                if (d && d > 0) setDuration(d);
                if (targetSeekOnReadyRef.current > 1) {
                  const seekTarget = targetSeekOnReadyRef.current;
                  targetSeekOnReadyRef.current = 0;
                  event.target.seekTo(seekTarget, true);
                }
              } else if (event.data === YTState.PAUSED) {
                if (document.hidden && !userPausedRef.current && isPlayingRef.current) {
                  setTimeout(() => {
                    try {
                      if (
                        !userPausedRef.current &&
                        deckEnginesRef.current[activeDeckRef.current] === 'youtube'
                      ) {
                        event.target.playVideo();
                      }
                    } catch (_e) {}
                  }, 120);
                  setTimeout(() => {
                    try {
                      if (
                        !userPausedRef.current &&
                        deckEnginesRef.current[activeDeckRef.current] === 'youtube'
                      ) {
                        const st = event.target.getPlayerState?.();
                        if (st !== window.YT?.PlayerState?.PLAYING) event.target.playVideo();
                      }
                    } catch (_e) {}
                  }, 450);
                  return;
                }
                setIsPlaying(false);
                setIsBuffering(false);
              } else if (event.data === YTState.BUFFERING) {
                setIsBuffering(true);
              } else if (event.data === YTState.CUED) {
                // On Mobile Safari/Chrome, YouTube IFrame sometimes enters CUED instead of PLAYING -> nudge play!
                if (isPlayingRef.current && !userPausedRef.current) {
                  try {
                    event.target.playVideo();
                  } catch (_e) {}
                }
              } else if (event.data === YTState.ENDED) {
                if (handleTrackEndRef.current) handleTrackEndRef.current();
              }
            },
            onError: async (event) => {
              if (deckIdx !== activeDeckRef.current) return;
              const track = currentTrackRef.current;
              if (!track) return;
              const failedVid = event.target?.getVideoData?.()?.video_id;

              // On Desktop App: if the OFFICIAL YouTube video blocks iframe embedding (Error 101/150),
              // On Desktop Electron with working yt-dlp: immediately stream the EXACT official video's audio via /api/yt-audio/:id.
              // On Web/Mobile (or if yt-dlp unavailable): flag this videoId globally & recover immediately via alternate YouTube / SoundCloud!
              if (
                isDesktopElectron &&
                serverYtDlpAvailableRef.current &&
                failedVid &&
                !failedYtIdsRef.current.has(`direct_${failedVid}`)
              ) {
                failedYtIdsRef.current.add(`direct_${failedVid}`);
                startHtmlAudioOnDeck(deckIdx, `/api/yt-audio/${failedVid}`, 'progressive');
                return;
              }

              if (failedVid) {
                failedYtIdsRef.current.add(failedVid);
                if (!isDesktopElectron && (event?.data === 100 || event?.data === 101 || event?.data === 150 || event?.data === 153)) {
                  reportBadYouTubeSource(failedVid, track);
                }
              }
              recoverStuckPlaybackRef.current?.('yt_error');
            },
          },
        });
      });

      if (!ytBgPlayerRef.current) {
        ytBgPlayerRef.current = new window.YT.Player('yt-bg-loop-mount', {
          height: '100%',
          width: '100%',
          videoId: 'rFZHOHl-L8A',
          playerVars: {
            autoplay: 0,
            mute: 1,
            controls: 0,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            iv_load_policy: 3,
            disablekb: 1,
          },
          events: {
            onReady: (ev) => {
              ytBgReadyRef.current = true;
              ev.target.mute();
              setYtBgReady(true);
            },
            onStateChange: (ev) => {
              const YTState = window.YT.PlayerState;
              if (ev.data === YTState.PLAYING) {
                ev.target.mute();
                try {
                  ev.target.setPlaybackQuality('small');
                } catch (_e) {}
                setBgMvPlaying(true);
              } else if (ev.data === YTState.ENDED) {
                ev.target.seekTo(bgClipBoundsRef.current.start, true);
                ev.target.playVideo();
              }
            },
            onError: () => {
              setBgMvPlaying(false);
            },
          },
        });
      }
    };

    if (window.YT && window.YT.Player) {
      initPlayers();
    } else {
      const existing = document.querySelector('script[src*="youtube.com/iframe_api"]');
      if (!existing) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
      window.onYouTubeIframeAPIReady = initPlayers;
    }
  }, [applyDeckVolumes, startHtmlAudioOnDeck]);

  // Bulletproof 3-tier automatic recovery when any stream errors, stalls, or freezes (never spins forever!)
  const recoverStuckPlayback = useCallback(
    async (reason = 'timeout') => {
      const track = currentTrackRef.current;
      if (!track || userPausedRef.current || isRecoveringRef.current) return;
      const d = activeDeckRef.current;
      const retryCountKey = `retries_${track.id}`;
      const tries = Number(failedYtIdsRef.current[retryCountKey] || 0);
      if (tries >= 3) {
        lastPlaybackErrorRef.current = 'Stream unavailable';
        setIsBuffering(false);
        setIsPlaying(false);
        showToast(
          language === 'en'
            ? `Stream unavailable for "${track.title}"`
            : `Không thể tải nguồn phát cho "${track.title}"`
        );
        return;
      }

      isRecoveringRef.current = true;
      failedYtIdsRef.current[retryCountKey] = tries + 1;
      const reqIdAtStart = playRequestSeqRef.current;

      // Preserve current playback position if recovering from a mid-song stall
      if ((currentTimeRef.current || 0) > 2) {
        targetSeekOnReadyRef.current = currentTimeRef.current;
      }

      // Evict stale client stream cache so we always fetch a fresh working URL
      preResolvedStreamRef.current.delete(track.id);

      const curEngine = deckEnginesRef.current[d];
      const curAudioSrc = String(audioDecksRef.current[d]?.getAttribute('src') || '');
      const wasDirectYtAudio = curEngine === 'audio' && curAudioSrc.includes('/api/yt-audio/');
      const wasExternalScAudio =
        curEngine === 'audio' && /^https?:\/\//i.test(curAudioSrc) && !curAudioSrc.includes('/api/sc-proxy');
      const wasProxiedScAudio = curEngine === 'audio' && curAudioSrc.includes('/api/sc-proxy');

      const directSrcVid = curAudioSrc.match(/\/api\/yt-audio\/([^/?#]+)/)?.[1] || '';
      const resolvedTrackVid =
        resolvedVideoIdRef.current?.trackId === track.id ? resolvedVideoIdRef.current.videoId : '';
      const currentVid =
        directSrcVid ||
        (curEngine === 'youtube' ? ytDecksRef.current[d]?.getVideoData?.()?.video_id : '') ||
        resolvedTrackVid ||
        track.videoId ||
        (track.platform === 'youtube' ? track.rawId : '') ||
        '';

      if (wasDirectYtAudio && currentVid) {
        failedYtIdsRef.current.add(`direct_${currentVid}`);
        if (!isDesktopElectron) failedYtIdsRef.current.add(currentVid);
      } else if ((curEngine === 'youtube' || reason === 'yt_error') && currentVid) {
        // On Web/Mobile (Vercel), ALWAYS skip the broken/stalled videoId immediately so we jump to a playable alternate!
        // On Desktop Electron, try direct /api/yt-audio first on try 0, then skip videoId on try >= 1.
        if (!isDesktopElectron || tries >= 1 || failedYtIdsRef.current.has(`direct_${currentVid}`)) {
          failedYtIdsRef.current.add(currentVid);
        }
      }
      if (wasProxiedScAudio) {
        failedYtIdsRef.current.add('sc_direct');
      }

      // Deterministic 3-tier fallback ladder:
      // - Stuck on external SoundCloud CDN -> retry via same-origin /api/sc-proxy with bust=1 (fixes ISP/CORS/TLS stalls!)
      // - Stuck on YouTube IFrame:
      //     * Desktop Electron: try /api/yt-audio/:vid -> alternate YouTube -> SoundCloud /api/sc-proxy!
      //     * Desktop Web (Korea/AdBlocker/YouTube geo-block): try 1 alternate YT vid on try 0 (unless yt_not_ready),
      //       then IMMEDIATELY switch to SoundCloud <audio> via /api/sc-proxy (fixes Busan/KR Stream unavailable!)
      //     * Mobile: SoundCloud audio / alternate YouTube!
      const desktopWebScFallback =
        !isMobileBrowser() &&
        !isDesktopElectron &&
        (reason === 'yt_not_ready' || tries >= 1) &&
        !failedYtIdsRef.current.has('sc_direct');
      const wantProxyAudio =
        wasExternalScAudio ||
        desktopWebScFallback ||
        (track.platform === 'soundcloud' && tries >= 0);
      const wantForceDirectYt =
        isDesktopElectron &&
        serverYtDlpAvailableRef.current &&
        !wasDirectYtAudio &&
        (curEngine === 'youtube' || reason === 'yt_error' || reason === 'yt_not_ready' || tries >= 1);
      const wantPreferAudio =
        wasDirectYtAudio || (reason === 'audio_error' && track.platform !== 'soundcloud')
          ? false
          : track.platform === 'soundcloud' ||
            desktopWebScFallback ||
            (isMobileBrowser() && tries === 0) ||
            wantForceDirectYt;

      try {
        const params = new URLSearchParams({
          trackId: track.id || '',
          platform: track.platform,
          rawId: track.rawId || '',
          videoId: track.videoId || currentVid || '',
          title: track.title || '',
          artist: track.artist || '',
          scQuery: track.scQuery || '',
          duration: String(track.duration || 0),
          skipIds: Array.from(failedYtIdsRef.current)
            .filter((x) => !String(x).startsWith('retries_'))
            .join(','),
          forceDirectAudio: wantForceDirectYt ? '1' : '0',
          preferAudio: wantPreferAudio ? '1' : '0',
          fallbackAudio: wantPreferAudio ? '1' : '0',
          proxyAudio: wantProxyAudio ? '1' : '0',
          bust: '1',
          quality: losslessMode ? 'lossless' : 'standard',
        });

        const controller = new AbortController();
        const abortTimer = setTimeout(() => controller.abort(), 7500);
        const r = await fetch(`/api/resolve-play?${params.toString()}`, { signal: controller.signal });
        clearTimeout(abortTimer);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const resolved = await r.json();

        // Abort if user switched songs or paused while recovery was in-flight
        if (
          reqIdAtStart !== playRequestSeqRef.current ||
          currentTrackRef.current?.id !== track.id ||
          userPausedRef.current
        ) {
          return;
        }

        if (resolved.engine === 'audio' && resolved.streamUrl) {
          setIsBuffering(true);
          setIsPlaying(true);
          startHtmlAudioOnDeck(d, resolved.streamUrl, resolved.streamType, reqIdAtStart);
        } else if (resolved.engine === 'youtube' && resolved.videoId && ytDecksRef.current[d] && ytDecksReadyRef.current[d]) {
          stopDeck(d);
          deckEnginesRef.current[d] = 'youtube';
          setActiveEngine('youtube');
          setBgMvVideoId(resolved.videoId);
          setIsBuffering(true);
          setIsPlaying(true);
          ytDecksRef.current[d].loadVideoById({
            videoId: resolved.videoId,
            suggestedQuality: 'small',
          });
          try {
            ytDecksRef.current[d].playVideo();
          } catch (_e) {}
        } else if (
          isDesktopElectron &&
          serverYtDlpAvailableRef.current &&
          resolved.videoId &&
          !failedYtIdsRef.current.has(`direct_${resolved.videoId}`)
        ) {
          // Desktop last-resort: YT IFrame isn't ready -> stream /api/yt-audio directly!
          failedYtIdsRef.current.add(`direct_${resolved.videoId}`);
          setIsBuffering(true);
          setIsPlaying(true);
          startHtmlAudioOnDeck(d, `/api/yt-audio/${resolved.videoId}`, 'progressive', reqIdAtStart);
        } else {
          lastPlaybackErrorRef.current = 'No playable source';
          setIsBuffering(false);
          setIsPlaying(false);
        }
      } catch (_e) {
        if (reqIdAtStart === playRequestSeqRef.current && currentTrackRef.current?.id === track.id) {
          lastPlaybackErrorRef.current = 'Resolve timeout';
          if (tries >= 2) {
            setIsBuffering(false);
            setIsPlaying(false);
          }
        }
      } finally {
        isRecoveringRef.current = false;
      }
    },
    [language, losslessMode, showToast, startHtmlAudioOnDeck, stopDeck]
  );
  recoverStuckPlaybackRef.current = recoverStuckPlayback;

  // Continuous Stuck-Playback Watchdog: monitors BOTH playing & buffering states,
  // but NEVER false-triggers on background tabs where browsers throttle timers!
  useEffect(() => {
    if ((!isPlaying && !isBuffering) || !currentTrack) return;
    const startTrackId = currentTrack.id;
    const readLiveEnginePos = () => {
      const d = activeDeckRef.current;
      const eng = deckEnginesRef.current[d];
      if (eng === 'audio' && audioDecksRef.current[d]) {
        return Number(audioDecksRef.current[d].currentTime) || 0;
      }
      if (eng === 'youtube' && ytDecksRef.current[d] && ytDecksReadyRef.current[d]) {
        try {
          return Number(ytDecksRef.current[d].getCurrentTime?.()) || 0;
        } catch (_e) {}
      }
      return currentTimeRef.current || 0;
    };
    let lastPos = readLiveEnginePos();
    let nudgeCount = 0;
    const onVisChange = () => {
      // Reset baseline when returning to tab so background timer throttle never causes a false stall!
      lastPos = readLiveEnginePos();
      nudgeCount = 0;
    };
    document.addEventListener('visibilitychange', onVisChange);

    const iv = setInterval(() => {
      if (
        document.hidden ||
        currentTrackRef.current?.id !== startTrackId ||
        userPausedRef.current ||
        isRecoveringRef.current
      ) {
        return;
      }
      if (!isPlayingRef.current && !isBuffering) return;
      const curPos = readLiveEnginePos();
      if (Math.abs(curPos - lastPos) >= 0.25) {
        lastPos = curPos;
        nudgeCount = 0;
        return;
      }
      const d = activeDeckRef.current;
      const eng = deckEnginesRef.current[d];

      // If YouTube IFrame script failed to load / isn't ready yet -> recover straight to HTML5 <audio>!
      if (eng === 'youtube' && !ytDecksReadyRef.current[d]) {
        recoverStuckPlayback('yt_not_ready');
        return;
      }
      if (eng === 'youtube') {
        try {
          ytDecksRef.current[d]?.playVideo?.();
        } catch (_e) {}
      } else if (eng === 'audio') {
        const el = audioDecksRef.current[d];
        if (el && el.paused && el.src && nudgeCount === 0) {
          nudgeCount += 1;
          el.play().catch(() => {});
          return;
        }
      }
      recoverStuckPlayback('timeout');
    }, isMobileBrowser() ? 3400 : 5600);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [isPlaying, isBuffering, currentTrack?.id, recoverStuckPlayback]);

  // 80ms Master Playback Clock
  useEffect(() => {
    const timer = setInterval(() => {
      const d = activeDeckRef.current;
      const eng = deckEnginesRef.current[d];
      let ct = null;
      let dur = null;

      if (eng === 'youtube') {
        const p = ytDecksRef.current[d];
        if (p && ytDecksReadyRef.current[d] && typeof p.getCurrentTime === 'function') {
          ct = p.getCurrentTime();
          dur = p.getDuration();
          try {
            const ytSt = p.getPlayerState?.();
            if (ytSt === window.YT?.PlayerState?.PLAYING && !isPlayingRef.current && !userPausedRef.current) {
              setIsPlaying(true);
              setIsBuffering(false);
            }
          } catch (_e) {}
        }
      } else if (eng === 'audio') {
        const a = audioDecksRef.current[d];
        if (a && !a.paused) {
          ct = a.currentTime;
          dur = a.duration;
          if (!a.ended && !isPlayingRef.current && !userPausedRef.current) {
            setIsPlaying(true);
            setIsBuffering(false);
          }
        }
      }

      if (typeof ct === 'number' && !Number.isNaN(ct)) setCurrentTime(ct);
      if (typeof dur === 'number' && Number.isFinite(dur) && dur > 0) setDuration(dur);

      const mixSec = isMobileBrowser() || document.hidden ? 0 : mixupSecondsRef.current;
      const effectiveDur = dur && dur > 0 ? dur : durationRef.current;
      if (
        mixSec > 0 &&
        isPlayingRef.current &&
        !isCrossfadingRef.current &&
        repeatModeRef.current !== 'one' &&
        typeof ct === 'number' &&
        ct > 4 &&
        effectiveDur > mixSec + 6
      ) {
        const remaining = effectiveDur - ct;
        if (remaining <= mixSec && remaining > 0.6 && triggerMixupRef.current) {
          triggerMixupRef.current(remaining);
        }
      }
    }, 80);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    applyDeckVolumes();
  }, [volume, isMuted, applyDeckVolumes]);

  // Pre-warm queue[0] & queue[1] (Stream + Lyrics + Album Art + Standby YouTube Deck Pre-Cue)
  // Makes Fullscreen & normal Next-Track switching near-instant instead of waiting 4-5s!
  useEffect(() => {
    if (!currentTrack || queue.length === 0) return;
    const targets = queue.slice(0, 2).filter((tr) => tr?.id);
    if (targets.length === 0) return;
    let cancelled = false;

    targets.forEach((nextTrack, idx) => {
      // 1. Pre-load cover art into browser image cache (0ms Fullscreen backdrop switch)
      if (nextTrack.cover && typeof Image !== 'undefined') {
        const img = new Image();
        img.src = nextTrack.cover;
      }

      // 2. Pre-fetch synced lyrics into lyricsCacheRef (0ms Fullscreen lyrics switch)
      if (!lyricsCacheRef.current.has(nextTrack.id)) {
        const lParams = new URLSearchParams({
          trackId: nextTrack.id || '',
          title: nextTrack.title || '',
          artist: nextTrack.artist || '',
          duration: String(Math.round(nextTrack.duration || 0)),
        });
        fetch(`/api/lyrics?${lParams.toString()}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((lData) => {
            if (!cancelled && lData) {
              lyricsCacheRef.current.set(nextTrack.id, {
                synced: lData.synced || [],
                plain: lData.plain || null,
                lrcDuration: lData.lrcDuration || 0,
                loading: false,
              });
            }
          })
          .catch(() => {});
      }

      // 3. Pre-resolve playback stream + pre-buffer queue[0] on Standby <audio> OR YouTube Deck (true 0ms Next-Track!)
      const preBufferStandbyAudio = (streamUrl, streamType = 'progressive') => {
        if (
          cancelled ||
          idx !== 0 ||
          isMobileBrowser() ||
          isCrossfadingRef.current ||
          !streamUrl ||
          streamType !== 'progressive'
        ) {
          return;
        }
        const standbyIdx = 1 - activeDeckRef.current;
        if (
          standbyAudioPreloadedRef.current.deckIdx === standbyIdx &&
          standbyAudioPreloadedRef.current.streamUrl === streamUrl
        ) {
          return;
        }
        const standbyEl = audioDecksRef.current[standbyIdx];
        if (!standbyEl) return;
        try {
          const isSameOrigin =
            String(streamUrl).startsWith('/') ||
            (typeof window !== 'undefined' && String(streamUrl).startsWith(window.location.origin));
          if (isSameOrigin) {
            standbyEl.crossOrigin = 'anonymous';
          } else {
            standbyEl.removeAttribute('crossOrigin');
          }
          standbyEl.preload = 'auto';
          standbyEl.src = streamUrl;
          standbyEl.load();
          standbyAudioPreloadedRef.current = {
            deckIdx: standbyIdx,
            trackId: nextTrack.id,
            streamUrl,
            streamType,
          };
        } catch (_e) {}
      };

      const cueNextTrackOnStandby = (resolved) => {
        if (cancelled || idx !== 0 || isMobileBrowser() || isCrossfadingRef.current || !resolved) {
          return;
        }
        if (resolved.engine === 'audio' && resolved.streamUrl) {
          preBufferStandbyAudio(resolved.streamUrl, resolved.streamType || 'progressive');
          return;
        }
        if (resolved.engine !== 'youtube' || !resolved.videoId) return;

        if (isDesktopElectron && eqEnabledRef.current) {
          // Pre-warm direct InnerTube URL AND pre-buffer first bytes onto Standby <audio> deck -> 0ms gapless Next!
          const ytAudioUrl = `/api/yt-audio/${resolved.videoId}${losslessMode ? '?quality=lossless' : ''}`;
          fetch(`${ytAudioUrl}${ytAudioUrl.includes('?') ? '&' : '?'}prefetch=1`)
            .then(() => {
              if (!cancelled) preBufferStandbyAudio(ytAudioUrl, 'progressive');
            })
            .catch(() => {});
          return;
        }

        const standbyIdx = 1 - activeDeckRef.current;
        if (
          standbyYtCuedRef.current.deckIdx === standbyIdx &&
          standbyYtCuedRef.current.videoId === resolved.videoId
        ) {
          return;
        }
        const ytStandby = ytDecksRef.current[standbyIdx];
        if (ytStandby && ytDecksReadyRef.current[standbyIdx] && typeof ytStandby.cueVideoById === 'function') {
          try {
            ytStandby.cueVideoById({ videoId: resolved.videoId, suggestedQuality: 'small' });
            standbyYtCuedRef.current = { deckIdx: standbyIdx, videoId: resolved.videoId };
          } catch (_e) {}
        }
      };

      if (nextTrack.platform === 'youtube' && !isMobileBrowser() && (nextTrack.videoId || nextTrack.rawId)) {
        cueNextTrackOnStandby({ engine: 'youtube', videoId: nextTrack.videoId || nextTrack.rawId });
      } else {
        const p = preResolveTrack(nextTrack);
        if (p && typeof p.then === 'function') {
          p.then((resolved) => cueNextTrackOnStandby(resolved)).catch(() => {});
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, queue, preResolveTrack]);

  // Pre-warm visible Community Live Listener tracks + top Home / Search / Collection tracks so tapping ANY song starts in ~0ms!
  useEffect(() => {
    if (activeNav !== 'community' || !Array.isArray(communityFeed?.listeners)) return;
    communityFeed.listeners
      .slice(0, 4)
      .forEach((l) => {
        if (l?.track?.id && l.track.id !== currentTrackRef.current?.id) {
          preResolveTrack(l.track);
        }
      });
  }, [activeNav, communityFeed?.listeners, preResolveTrack]);

  useEffect(() => {
    let candidates = [];
    if (activeNav === 'home') {
      candidates = [
        ...(personalizedData?.recommendedTracks || []).slice(0, 2),
        ...(unifiedTracks || []).slice(0, 3),
      ];
    } else if (activeNav === 'search') {
      candidates = (searchResults || []).slice(0, 4);
    } else if (activeNav.startsWith('collection:')) {
      candidates = (customCollection?.tracks || []).slice(0, 4);
    } else if (activeNav.startsWith('sp_playlist:') || activeNav.startsWith('album:')) {
      candidates = (remoteCollection?.data?.tracks || []).slice(0, 4);
    }
    if (!candidates.length) return;
    const timer = setTimeout(() => {
      candidates.slice(0, 4).forEach((tr) => {
        if (tr?.id && tr.id !== currentTrackRef.current?.id) {
          preResolveTrack(tr);
        }
      });
    }, 120);
    return () => clearTimeout(timer);
  }, [
    activeNav,
    unifiedTracks,
    personalizedData?.recommendedTracks,
    searchResults,
    customCollection?.tracks,
    remoteCollection?.data?.tracks,
    preResolveTrack,
  ]);

  const loadTrackOntoDeck = useCallback(
    async (deckIdx, track, expectedReqId = null) => {
      const reqId = expectedReqId ?? playRequestSeqRef.current;
      // 0. Local Lossless File Playback (FLAC / WAV / ALAC / MP3 imported from device — bit-perfect 0ms!)
      let data = null;
      if (track?.platform === 'local' && track?.localObjectUrl) {
        data = {
          engine: 'audio',
          streamType: 'progressive',
          streamUrl: track.localObjectUrl,
          isOffline: true,
          quality: track.losslessLabel || 'FLAC / WAV Lossless',
        };
      }

      // 0.5. Web / Mobile PWA IndexedDB Offline-First Playback (0ms, works with airplane mode!)
      if (!data && !isDesktopElectron && track?.id && isDownloaded(track.id)) {
        const offlineBlobUrl = await getWebOfflineBlobUrl(track.id);
        if (offlineBlobUrl) {
          data = {
            engine: 'audio',
            streamType: 'progressive',
            streamUrl: offlineBlobUrl,
            isOffline: true,
            quality: 'Offline Audio',
          };
        }
      }

      // 0.75. 0ms Direct YouTube Play on Desktop/Web whenever videoId is already known (Track OR LocalStorage Cache!)
      const knownDirectVid =
        track?.videoId && /^[A-Za-z0-9_-]{11}$/.test(String(track.videoId))
          ? String(track.videoId)
          : track?.platform === 'youtube' &&
              track?.rawId &&
              /^[A-Za-z0-9_-]{11}$/.test(String(track.rawId))
            ? String(track.rawId)
            : track?.platform === 'spotify'
              ? getSavedVideoId(track.id)
              : '';
      if (
        !data &&
        (track?.platform === 'youtube' || track?.platform === 'spotify') &&
        !isMobileBrowser() &&
        !isDownloaded(track.id) &&
        knownDirectVid
      ) {
        data = {
          engine: 'youtube',
          videoId: knownDirectVid,
          quality: losslessMode ? 'OPUS 160k' : 'AAC 128k',
        };
      }

      // Use pre-resolved stream or join in-flight hover/touch pre-resolve immediately -> 0ms switch!
      const cached = !data && track?.id ? preResolvedStreamRef.current.get(track.id) : null;
      const cachedMaxAge = cached?.data?.engine === 'audio' ? 7 * 60 * 1000 : 20 * 60 * 1000;
      if (!data && cached && Date.now() - cached.at < cachedMaxAge) {
        data = cached.data;
      } else if (!data && track?.id && inFlightResolveRef.current.has(track.id)) {
        const joined = await Promise.race([
          inFlightResolveRef.current.get(track.id),
          new Promise((resolve) => setTimeout(() => resolve(null), 5000)),
        ]);
        if (joined && !joined.error) data = joined;
      }
      if (!data) {
        if (playAbortRef.current) {
          try {
            playAbortRef.current.abort();
          } catch (_e) {}
        }
        const ac = new AbortController();
        playAbortRef.current = ac;
        const resolveTimeout = setTimeout(() => {
          try {
            ac.abort();
          } catch (_e) {}
        }, 8500);

        const params = new URLSearchParams({
          trackId: track.id || '',
          platform: track.platform,
          rawId: track.rawId || '',
          videoId: track.videoId || '',
          title: track.title || '',
          artist: track.artist || '',
          scQuery: track.scQuery || '',
          duration: String(track.duration || 0),
          preferAudio: isMobileBrowser() ? '1' : '0',
          quality: track.platform === 'apple' || losslessMode ? 'lossless' : 'standard',
          externalAudioToken: track.externalAudioToken || '',
          externalUrl: track.externalUrl || '',
        });
        try {
          const res = await fetch(`/api/resolve-play?${params.toString()}`, { signal: ac.signal });
          data = await res.json();
          if (!res.ok || data.error) throw new Error(data.error || 'Stream unavailable');
          if (track?.id && (data.engine === 'youtube' || data.engine === 'audio')) {
            preResolvedStreamRef.current.set(track.id, { data, at: Date.now() });
            if (data.videoId) rememberResolvedVideoId(track.id, data.videoId);
          }
        } finally {
          clearTimeout(resolveTimeout);
        }
      }

      // Discard stale response if user already skipped to another track!
      if (reqId !== playRequestSeqRef.current) return;

      if (deckIdx === activeDeckRef.current) {
        setOfflineBgVideoUrl(data.offlineBgVideoUrl || track.offlineBgVideoUrl || null);
        setActiveQualityLabel(
          track?.isLosslessFile
            ? track.losslessLabel || 'FLAC LOSSLESS'
            : data.quality || (losslessMode ? 'OPUS 160k' : 'AAC 128k')
        );
        if (data.videoId && track?.id) {
          resolvedVideoIdRef.current = { trackId: track.id, videoId: data.videoId };
          // Immediately refresh cloud playback state with exact resolved videoId so other devices play the identical master!
          if (authState.user?.sub && isPlayingRef.current) {
            pushPlaybackState({
              claim: false,
              isPlaying: true,
              track: { ...track, videoId: data.videoId },
            });
          }
        }
      }

      // Desktop Zero-Wait Fast-Start + 10-Band EQ (auto-lossless for Apple Music Hi-Res!)
      const effectiveLossless = track.platform === 'apple' || losslessMode;
      const directWarmKey = data.videoId ? `${data.videoId}_${effectiveLossless ? '1' : '0'}` : '';
      if (
        isDesktopElectron &&
        serverYtDlpAvailableRef.current &&
        eqEnabledRef.current &&
        data.engine === 'youtube' &&
        data.videoId &&
        warmedDirectYtSetRef.current.has(directWarmKey) &&
        !failedYtIdsRef.current.has(`direct_${data.videoId}`)
      ) {
        data = {
          ...data,
          engine: 'audio',
          streamType: 'progressive',
          streamUrl: `/api/yt-audio/${data.videoId}${effectiveLossless ? '?quality=lossless' : ''}`,
          quality:
            track.platform === 'apple'
              ? 'Apple Hi-Res · OPUS 160k · EQ'
              : losslessMode
                ? 'OPUS 160k · EQ'
                : 'AAC 128k · EQ',
        };
      }

      if (data.engine === 'youtube' && data.videoId) {
        // Ensure HTML5 audio on this deck is paused so audio + YouTube NEVER play simultaneously!
        const audioEl = audioDecksRef.current[deckIdx];
        if (audioEl) {
          try {
            audioEl.pause();
          } catch (_e) {}
        }
        deckEnginesRef.current[deckIdx] = 'youtube';
        if (deckIdx === activeDeckRef.current) {
          setActiveEngine('youtube');
          setBgMvVideoId(data.videoId);
        }
        // Fast-path: if this videoId was ALREADY pre-cued on the standby YouTube deck, swap straight to it & play!
        const standbyIdx = 1 - deckIdx;
        const canUsePreCued =
          !isMobileBrowser() &&
          deckIdx === activeDeckRef.current &&
          standbyYtCuedRef.current.deckIdx === standbyIdx &&
          standbyYtCuedRef.current.videoId === data.videoId &&
          ytDecksRef.current[standbyIdx] &&
          ytDecksReadyRef.current[standbyIdx];

        if (canUsePreCued) {
          // Pause old active deck cleanly
          const oldYt = ytDecksRef.current[deckIdx];
          if (oldYt && ytDecksReadyRef.current[deckIdx]) {
            try {
              oldYt.pauseVideo();
            } catch (_e) {}
          }
          activeDeckRef.current = standbyIdx;
          deckEnginesRef.current[standbyIdx] = 'youtube';
          deckGainRef.current[standbyIdx] = 1;
          deckGainRef.current[deckIdx] = 0;
          standbyYtCuedRef.current = { deckIdx: -1, videoId: '' };
          applyDeckVolumes();
          try {
            ytDecksRef.current[standbyIdx].playVideo();
          } catch (_e) {}
        } else {
          applyDeckVolumes();
          const ytEl = ytDecksRef.current[deckIdx];
          if (ytEl && ytDecksReadyRef.current[deckIdx]) {
            const startSec = targetSeekOnReadyRef.current > 0 ? targetSeekOnReadyRef.current : 0;
            ytEl.loadVideoById({
              videoId: data.videoId,
              startSeconds: startSec,
              suggestedQuality: 'small',
            });
          } else {
            pendingYtDecksRef.current[deckIdx] = data.videoId;
          }
        }
      } else if (data.engine === 'audio' && data.streamUrl) {
        if (deckIdx === activeDeckRef.current && data.videoId) {
          setBgMvVideoId(data.videoId);
        }
        // True 0ms Gapless Fast-Path: if Standby <audio> deck ALREADY pre-buffered this exact streamUrl, swap & play!
        const standbyIdx = 1 - deckIdx;
        const pre = standbyAudioPreloadedRef.current;
        const standbyEl = audioDecksRef.current[standbyIdx];
        if (
          !isMobileBrowser() &&
          deckIdx === activeDeckRef.current &&
          standbyEl &&
          pre.deckIdx === standbyIdx &&
          pre.streamUrl === data.streamUrl &&
          standbyEl.readyState >= 2
        ) {
          stopDeck(deckIdx);
          activeDeckRef.current = standbyIdx;
          deckEnginesRef.current[standbyIdx] = 'audio';
          deckGainRef.current[standbyIdx] = 1;
          deckGainRef.current[deckIdx] = 0;
          standbyAudioPreloadedRef.current = { deckIdx: -1, trackId: '', streamUrl: '', streamType: 'progressive' };
          setActiveEngine('audio');
          ensureAudioEqGraph();
          applyDeckVolumes();
          try {
            if (targetSeekOnReadyRef.current > 1) {
              standbyEl.currentTime = targetSeekOnReadyRef.current;
              targetSeekOnReadyRef.current = 0;
            }
            standbyEl.play().catch(() => {
              startHtmlAudioOnDeck(standbyIdx, data.streamUrl, data.streamType, reqId);
            });
          } catch (_e) {
            startHtmlAudioOnDeck(standbyIdx, data.streamUrl, data.streamType, reqId);
          }
        } else {
          startHtmlAudioOnDeck(deckIdx, data.streamUrl, data.streamType, reqId);
        }
      }
    },
    [applyDeckVolumes, startHtmlAudioOnDeck]
  );

  const playTrack = useCallback(
    async (track, customQueue = null, resumeFromSec = 0, options = null) => {
      if (!track) return;
      const forceRestart = Boolean(options?.forceRestart);

      // Offline Mode Guard: when device has no internet (e.g. iOS Airplane Mode), only allow downloaded / local tracks!
      const isLocallyPlayable =
        track.platform === 'local' ||
        (library.downloads || []).some((d) => d && d.id === track.id && d.isOffline);
      if (typeof navigator !== 'undefined' && navigator.onLine === false && !isLocallyPlayable) {
        showToast(
          language === 'en'
            ? 'Offline mode — only downloaded tracks can be played without internet!'
            : 'Bạn đang ở chế độ Offline — chỉ có thể phát các bài đã tải về máy!'
        );
        return;
      }

      // Clicking the currently loaded track: either instant 0ms restart from 00:00 (forceRestart) or Pause/Resume toggle!
      const curDeck = activeDeckRef.current;
      const curEngine = deckEnginesRef.current[curDeck];
      if (
        currentTrackRef.current?.id === track.id &&
        resumeFromSec <= 0 &&
        curEngine !== 'none'
      ) {
        if (isPlayingRef.current && isCrossfadingRef.current) cancelCrossfade();
        if (forceRestart) {
          userPausedRef.current = false;
          setCurrentTime(0);
          setIsPlaying(true);
          setIsBuffering(false);
          if (curEngine === 'audio' && audioDecksRef.current[curDeck]) {
            try {
              audioDecksRef.current[curDeck].currentTime = 0;
              audioDecksRef.current[curDeck].play().catch(() => {});
            } catch (_e) {}
            return;
          }
          if (
            curEngine === 'youtube' &&
            ytDecksRef.current[curDeck] &&
            ytDecksReadyRef.current[curDeck]
          ) {
            try {
              ytDecksRef.current[curDeck].seekTo(0, true);
              ytDecksRef.current[curDeck].playVideo();
            } catch (_e) {}
            return;
          }
        }
        if (curEngine === 'audio' && audioDecksRef.current[curDeck]) {
          if (isPlayingRef.current) {
            userPausedRef.current = true;
            audioDecksRef.current[curDeck].pause();
          } else {
            userPausedRef.current = false;
            audioDecksRef.current[curDeck].play().catch(() => {});
          }
          return;
        }
        if (
          curEngine === 'youtube' &&
          ytDecksRef.current[curDeck] &&
          ytDecksReadyRef.current[curDeck]
        ) {
          if (isPlayingRef.current) {
            userPausedRef.current = true;
            ytDecksRef.current[curDeck].pauseVideo();
          } else {
            userPausedRef.current = false;
            ytDecksRef.current[curDeck].playVideo();
          }
          return;
        }
      }

      userPausedRef.current = false;
      lastPlaybackErrorRef.current = '';
      guestStalledSecRef.current = 0;

      // CRITICAL FOR MOBILE iOS SAFARI / ANDROID CHROME:
      // Synchronously unlock BOTH HTML5 <audio> AND YouTube IFrame INSIDE the tap handler BEFORE any async fetch,
      // so neither engine ever gets blocked by Mobile autoplay policies after /api/resolve-play returns!
      if (isMobileBrowser()) {
        try {
          const mobAudio = audioDecksRef.current[0];
          if (mobAudio && mobAudio.paused && !mobAudio.src) {
            mobAudio.removeAttribute('crossOrigin');
            mobAudio.src =
              'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
            mobAudio.play().catch(() => {});
          }
        } catch (_e) {}
        if (!ytMobileUnlockedRef.current && ytDecksRef.current[0] && ytDecksReadyRef.current[0]) {
          try {
            const yt0 = ytDecksRef.current[0];
            ytMobileUnlockedRef.current = true;
            yt0.mute?.();
            yt0.playVideo?.();
            setTimeout(() => {
              try {
                if (deckEnginesRef.current[0] !== 'youtube') yt0.pauseVideo?.();
                yt0.unMute?.();
              } catch (_e) {}
            }, 60);
          } catch (_e) {}
        }
      }

      const reqId = ++playRequestSeqRef.current;
      lastTrackSwitchAtRef.current = Date.now();

      cancelCrossfade();
      // IMPORTANT: Keep Standby deck intact if it ALREADY pre-buffered/pre-cued THIS track for 0ms instant swap!
      // CRITICAL FOR BACKGROUND TABS & MOBILE LOCK SCREEN:
      // When document.hidden is true, NEVER call stopDeck(curA) (removeAttribute('src')) on an active <audio> deck,
      // because stripping src tears down the OS background audio session and causes next-track play() to be blocked!
      if (!isMobileBrowser() && !document.hidden) {
        const curA = activeDeckRef.current;
        const standbyA = 1 - curA;
        const hasPreBufferedAudio =
          standbyAudioPreloadedRef.current.deckIdx === standbyA &&
          standbyAudioPreloadedRef.current.trackId === track.id;
        const hasPreCuedYt =
          standbyYtCuedRef.current.deckIdx === standbyA &&
          standbyYtCuedRef.current.videoId &&
          (standbyYtCuedRef.current.videoId === track.videoId ||
            standbyYtCuedRef.current.videoId === track.rawId ||
            standbyYtCuedRef.current.videoId === getSavedVideoId(track.id));
        stopDeck(curA);
        if (!hasPreBufferedAudio && !hasPreCuedYt) {
          stopDeck(standbyA);
          standbyAudioPreloadedRef.current = { deckIdx: -1, trackId: '', streamUrl: '', streamType: 'progressive' };
          standbyYtCuedRef.current = { deckIdx: -1, videoId: '' };
        }
      } else if (isMobileBrowser()) {
        stopDeck(1);
        activeDeckRef.current = 0;
      } else {
        // Hidden Desktop Web tab: keep current unlocked deck active (only stop standby deck) so background next-track stays 100% alive!
        const curA = activeDeckRef.current;
        stopDeck(1 - curA);
      }
      failedYtIdsRef.current = new Set();
      isRecoveringRef.current = false;

      if (currentTrack && currentTrack.id !== track.id) {
        setPlayHistory((prev) => [currentTrack, ...prev.slice(0, 29)]);
      }

      const d = activeDeckRef.current;
      deckGainRef.current[d] = 1;
      deckGainRef.current[1 - d] = 0;
      applyDeckVolumes();

      pendingResumeTimeRef.current = 0;
      targetSeekOnReadyRef.current = resumeFromSec > 1 ? resumeFromSec : 0;

      setCurrentTrack(track);
      setCurrentTime(resumeFromSec > 1 ? resumeFromSec : 0);
      setDuration(track.duration || 215);
      setIsBuffering(true);
      setIsPlaying(true);

      if (deferredRecTimerRef.current) {
        clearTimeout(deferredRecTimerRef.current);
        deferredRecTimerRef.current = null;
      }
      if (Array.isArray(customQueue)) {
        const pinned = queueRef.current.filter((t) => t.userQueued && t.id !== track.id);
        const pinnedIds = new Set([track.id, ...pinned.map((t) => t.id)]);
        const rest = customQueue.filter((t) => !pinnedIds.has(t.id));
        setQueue([...pinned, ...rest]);
      } else if (autoRadioRef.current && customQueue !== 'keep_existing_queue') {
        lastAutoTopUpSeedRef.current = track.id;
        // Audio-First Priority: defer heavy related-track scraping by 750ms so audio stream gets 100% bandwidth first!
        deferredRecTimerRef.current = setTimeout(() => {
          if (currentTrackRef.current?.id === track.id) {
            refreshRelatedQueue(track, { mode: 'replace_auto' });
          }
        }, 750);
      }

      try {
        await loadTrackOntoDeck(d, track, reqId);
      } catch (err) {
        if (err?.name === 'AbortError' || reqId !== playRequestSeqRef.current) return;
        console.error('Play error:', err);
        lastPlaybackErrorRef.current = String(err?.message || 'Stream error').slice(0, 80);
        setIsBuffering(false);
        setIsPlaying(false);
        showToast(`Không phát được "${track.title}"`);
      }
    },
    [
      applyDeckVolumes,
      cancelCrossfade,
      currentTrack,
      loadTrackOntoDeck,
      refreshRelatedQueue,
      showToast,
      stopDeck,
    ]
  );

  useEffect(() => {
    if (!currentTrack?.id || !isPlaying) return;
    const now = Date.now();
    const last = lastWrappedLoggedTrackRef.current;
    if (last.id === currentTrack.id && now - last.at < 45000) return;
    lastWrappedLoggedTrackRef.current = { id: currentTrack.id, at: now };
    setWrappedData((prev) => {
      const next = {
        totalSeconds: Number(prev?.totalSeconds || 0),
        events: [
          {
            at: now,
            hour: new Date().getHours(),
            sec: Number(currentTrack.duration || 180),
            track: {
              id: currentTrack.id,
              title: currentTrack.title,
              artist: currentTrack.artist,
              cover: currentTrack.cover || '',
              platform: currentTrack.platform || 'spotify',
              rawId: currentTrack.rawId || '',
              videoId: currentTrack.videoId || '',
              duration: Number(currentTrack.duration || 180),
            },
          },
          ...(Array.isArray(prev?.events) ? prev.events.slice(0, 799) : []),
        ],
      };
      try {
        localStorage.setItem('crosstune_wrapped_v1', JSON.stringify(next));
      } catch (_e) {}
      return next;
    });
  }, [currentTrack?.id, isPlaying]);

  useEffect(() => {
    if (!isPlaying || !currentTrack?.id) return;
    const timer = setInterval(() => {
      setWrappedData((prev) => {
        const next = {
          totalSeconds: Number(prev?.totalSeconds || 0) + 15,
          events: Array.isArray(prev?.events) ? prev.events : [],
        };
        try {
          localStorage.setItem('crosstune_wrapped_v1', JSON.stringify(next));
        } catch (_e) {}
        return next;
      });
    }, 15000);
    return () => clearInterval(timer);
  }, [isPlaying, currentTrack?.id]);

  useEffect(() => {
    playTrackRef.current = playTrack;
  }, [playTrack]);

  // Desktop Live EQ Hot-Swap (Zero-Wait Background Upgrade):
  // While a cold track plays INSTANTLY (~250ms) on YouTube IFrame, warm its 256KB Head-Bytes in RAM in the background.
  // The exact millisecond RAM head-bytes are ready, seamlessly hot-swap onto /api/yt-audio/:vid so 10-Band EQ activates with zero stall!
  useEffect(() => {
    if (
      !isDesktopElectron ||
      !serverYtDlpAvailableRef.current ||
      !eqEnabled ||
      activeEngine !== 'youtube' ||
      !currentTrack
    ) {
      return;
    }
    const vid =
      (resolvedVideoIdRef.current?.trackId === currentTrack.id && resolvedVideoIdRef.current?.videoId) ||
      currentTrack.videoId ||
      (currentTrack.platform === 'youtube' ? currentTrack.rawId : '');
    if (!vid || failedYtIdsRef.current.has(`direct_${vid}`)) return;

    let cancelled = false;
    const trackIdAtStart = currentTrack.id;
    const reqIdAtStart = playRequestSeqRef.current;

    (async () => {
      const ok = await warmDirectYtHead(vid);
      if (
        cancelled ||
        reqIdAtStart !== playRequestSeqRef.current ||
        currentTrackRef.current?.id !== trackIdAtStart ||
        userPausedRef.current ||
        deckEnginesRef.current[activeDeckRef.current] !== 'youtube'
      ) {
        return;
      }
      if (!ok) {
        failedYtIdsRef.current.add(`direct_${vid}`);
        return;
      }
      const d = activeDeckRef.current;
      const pos = Math.max(0, (currentTimeRef.current || 0) + 0.08);
      targetSeekOnReadyRef.current = pos;
      startHtmlAudioOnDeck(
        d,
        `/api/yt-audio/${vid}${losslessMode ? '?quality=lossless' : ''}`,
        'progressive',
        reqIdAtStart
      );
    })();

    return () => {
      cancelled = true;
    };
  }, [eqEnabled, activeEngine, currentTrack?.id, losslessMode, startHtmlAudioOnDeck, warmDirectYtHead]);

  // Spotify-style Visible Top-6 Batch Pre-Warm: whenever Home, Playlist, Album, Collection or Search renders tracks,
  // quietly pre-resolve the first 6 visible tracks into Redis + RAM (+ 256KB head-bytes on Desktop) BEFORE user taps!
  useEffect(() => {
    let targetTracks = [];
    let batchKey = '';
    if (activeNav === 'home') {
      const picks = personalizedData?.quickPicks?.length ? personalizedData.quickPicks : unifiedTracks;
      if (picks?.length) {
        targetTracks = picks;
        batchKey = `home_${picks[0]?.id || ''}`;
      }
    } else if (activeNav === 'search' && searchResults.length > 0) {
      targetTracks = searchResults;
      batchKey = `search_${searchResults[0]?.id || ''}`;
    } else if (
      (activeNav.startsWith('sp_playlist:') || activeNav.startsWith('album:')) &&
      !remoteCollection.loading &&
      remoteCollection?.data?.tracks?.length
    ) {
      targetTracks = remoteCollection.data.tracks;
      batchKey = `rc_${remoteCollection.id || remoteCollection.data.tracks[0]?.id || ''}`;
    } else if (activeNav === 'collection_detail' && customCollection?.tracks?.length) {
      targetTracks = customCollection.tracks;
      batchKey = `col_${customCollection.id || customCollection.tracks[0]?.id || ''}`;
    }
    if (!targetTracks.length || !batchKey) return;
    const t = setTimeout(() => prefetchVisibleBatch(targetTracks, batchKey), 450);
    return () => clearTimeout(t);
  }, [
    activeNav,
    unifiedTracks,
    personalizedData,
    searchResults,
    remoteCollection,
    customCollection,
    prefetchVisibleBatch,
  ]);

  // Auto-extend Up Next queue with related tracks/artists whenever queue drops low (<= 3 tracks)
  useEffect(() => {
    if (!isSessionRestoredRef.current || !autoRadio || !currentTrack || isLoadingRelated) return;
    if (queue.length <= 3) {
      const topUpKey = `${currentTrack.id}__${queue.length}`;
      if (lastAutoTopUpSeedRef.current === topUpKey) return;
      lastAutoTopUpSeedRef.current = topUpKey;
      refreshRelatedQueue(currentTrack, { mode: 'append' });
    }
  }, [autoRadio, currentTrack, isLoadingRelated, queue.length, refreshRelatedQueue]);

  // Automatic 0-20s Dual-Deck Equal-Power Mixup Transition
  useEffect(() => {
    triggerMixupRef.current = async (remainingSec) => {
      let nextTrack = null;
      let nextQueue = queue;

      if (queue.length > 0) {
        const nextIdx = isShuffle ? Math.floor(Math.random() * queue.length) : 0;
        nextTrack = queue[nextIdx];
        const rem = queue.filter((_, idx) => idx !== nextIdx);
        if (repeatMode === 'all' && currentTrack) rem.push(currentTrack);
        nextQueue = rem;
      } else if (repeatMode === 'all' && unifiedTracks.length > 0) {
        const pool = [...unifiedTracks];
        nextTrack = isShuffle ? pool[Math.floor(Math.random() * pool.length)] : pool[0];
        nextQueue = pool.filter((t) => t.id !== nextTrack.id);
      }

      if (!nextTrack) return;

      const outDeck = activeDeckRef.current;
      const inDeck = 1 - outDeck;
      const fadeSec = Math.max(1.5, Math.min(mixupSecondsRef.current, remainingSec));

      isCrossfadingRef.current = true;
      setIsMixupBlending(true);
      stopDeck(inDeck);
      failedYtIdsRef.current = new Set();
      isRecoveringRef.current = false;

      if (currentTrack) {
        setPlayHistory((prev) => [currentTrack, ...prev.slice(0, 29)]);
      }

      activeDeckRef.current = inDeck;
      setActiveDeck(inDeck);
      deckGainRef.current[outDeck] = 1;
      deckGainRef.current[inDeck] = 0;
      applyDeckVolumes();

      setQueue(nextQueue);
      setCurrentTrack(nextTrack);
      setCurrentTime(0);
      setDuration(nextTrack.duration || 215);

      try {
        await loadTrackOntoDeck(inDeck, nextTrack);
      } catch (_err) {
        cancelCrossfade();
        return;
      }

      const startMs = Date.now();
      const totalMs = fadeSec * 1000;

      if (crossfadeTimerRef.current) clearInterval(crossfadeTimerRef.current);
      crossfadeTimerRef.current = setInterval(() => {
        const elapsed = Date.now() - startMs;
        const p = Math.min(1, elapsed / totalMs);

        deckGainRef.current[outDeck] = Math.cos(p * Math.PI * 0.5);
        deckGainRef.current[inDeck] = Math.sin(p * Math.PI * 0.5);
        applyDeckVolumes();

        if (p >= 1) {
          clearInterval(crossfadeTimerRef.current);
          crossfadeTimerRef.current = null;
          stopDeck(outDeck);
          deckGainRef.current[inDeck] = 1;
          deckGainRef.current[outDeck] = 0;
          applyDeckVolumes();
          isCrossfadingRef.current = false;
          setIsMixupBlending(false);
        }
      }, 80);
    };
  }, [
    applyDeckVolumes,
    cancelCrossfade,
    currentTrack,
    isShuffle,
    loadTrackOntoDeck,
    queue,
    repeatMode,
    stopDeck,
    unifiedTracks,
  ]);

  const togglePlayPause = useCallback(() => {
    // In Listen Together room as Guest:
    // - Clicking Play snaps straight back into live sync with Host!
    // - Clicking Pause detaches locally so 2.2s poll won't fight the user until they press Play / Re-sync!
    if (jamStateRef.current.status === 'joined' && !jamStateRef.current.isHost) {
      if (!isPlaying) {
        resyncToRoomHost(false);
        return;
      } else {
        setJamGuestDetached(true);
        jamGuestDetachedRef.current = true;
        showToast('Đã tạm dừng cục bộ — bấm Play hoặc "Đồng bộ lại" để nghe tiếp theo chủ phòng');
      }
    }

    // If another device is currently playing, clicking the normal Play button seamlessly takes over at the exact second!
    if (!isPlaying && remotePlaybackRef.current?.isPlaying && remotePlaybackRef.current?.track) {
      const rem = remotePlaybackRef.current;
      const resumeAt = Math.max(0, rem.estimatedTime || rem.currentTime || 0);
      claimingUntilRef.current = Date.now() + 3500;
      remotePlaybackRef.current = null;
      setRemotePlayback(null);
      playTrack(rem.track, null, resumeAt);
      pushPlaybackState({
        claim: true,
        isPlaying: true,
        track: rem.track,
        currentTime: resumeAt,
        duration: rem.duration || rem.track.duration || 0,
      });
      return;
    }

    if (!currentTrack) {
      if (unifiedTracks.length > 0) playTrack(unifiedTracks[0], unifiedTracks.slice(1));
      return;
    }
    const d = activeDeckRef.current;
    const eng = deckEnginesRef.current[d];

    if (eng === 'none') {
      playTrack(currentTrack, null, pendingResumeTimeRef.current);
      return;
    }
    if (isPlaying && isCrossfadingRef.current) cancelCrossfade();

    // Determine TRUE live playback state from hardware audio/YouTube decks (never get trapped by stale UI state!)
    const audioEl = audioDecksRef.current[d];
    const ytEl = ytDecksRef.current[d];
    const audioPlaying = Boolean(audioEl && !audioEl.paused && !audioEl.ended && audioEl.src);
    let ytPlaying = false;
    if (ytEl && ytDecksReadyRef.current[d]) {
      try {
        ytPlaying = ytEl.getPlayerState?.() === window.YT?.PlayerState?.PLAYING;
      } catch (_e) {}
    }
    const actuallyPlaying =
      eng === 'audio' ? audioPlaying : eng === 'youtube' ? ytPlaying : Boolean(isPlaying || audioPlaying || ytPlaying);

    if (actuallyPlaying) {
      userPausedRef.current = true;
      setIsPlaying(false);
      setIsBuffering(false);
      // Pause BOTH decks & engines so a lingering background deck can never keep playing!
      for (let i = 0; i < 2; i++) {
        try {
          audioDecksRef.current[i]?.pause?.();
        } catch (_e) {}
        if (ytDecksRef.current[i] && ytDecksReadyRef.current[i]) {
          try {
            ytDecksRef.current[i].pauseVideo?.();
          } catch (_e) {}
        }
      }
      return;
    }

    if (eng === 'audio' && audioEl) {
      userPausedRef.current = false;
      claimingUntilRef.current = Date.now() + 3500;
      setIsPlaying(true);
      audioEl.play().catch(() => {
        setIsPlaying(false);
      });
      pushPlaybackState({ claim: true, isPlaying: true });
    } else if (eng === 'youtube' && ytEl && ytDecksReadyRef.current[d]) {
      userPausedRef.current = false;
      claimingUntilRef.current = Date.now() + 3500;
      setIsPlaying(true);
      ytEl.playVideo();
      pushPlaybackState({ claim: true, isPlaying: true });
    }
    return;
  }, [cancelCrossfade, currentTrack, isPlaying, playTrack, pushPlaybackState, resyncToRoomHost, showToast, unifiedTracks]);

  useEffect(() => {
    togglePlayPauseRef.current = togglePlayPause;
  }, [togglePlayPause]);

  const playNext = useCallback(
    (bypassRoomQueue = false) => {
      // When Host is in an active Listen Together room and the Room Queue has songs, play them FIRST!
      if (
        !bypassRoomQueue &&
        jamState.status === 'joined' &&
        jamState.isHost &&
        (jamState.room?.queue?.length || 0) > 0
      ) {
        handleRoomSkip();
        return;
      }
      if (queue.length === 0) {
        if (repeatMode === 'all' && unifiedTracks.length > 0) {
          const nextPool = [...unifiedTracks];
          const first = isShuffle
            ? nextPool[Math.floor(Math.random() * nextPool.length)]
            : nextPool[0];
          playTrack(
            first,
            nextPool.filter((t) => t.id !== first.id)
          );
        } else {
          setIsPlaying(false);
        }
        return;
      }

      const nextIdx = isShuffle ? Math.floor(Math.random() * queue.length) : 0;
      const nextTrack = queue[nextIdx];
      const remaining = queue.filter((_, idx) => idx !== nextIdx);
      if (repeatMode === 'all' && !autoRadio && currentTrack) remaining.push(currentTrack);
      setQueue(remaining);
      playTrack(nextTrack, 'keep_existing_queue');
    },
    [
      autoRadio,
      currentTrack,
      handleRoomSkip,
      isShuffle,
      jamState.isHost,
      jamState.room?.queue?.length,
      jamState.status,
      playTrack,
      queue,
      repeatMode,
      unifiedTracks,
    ]
  );

  const seekTo = (targetSec) => {
    cancelCrossfade();
    const clamped = Math.max(0, Math.min(duration || 1, targetSec));
    setCurrentTime(clamped);
    const d = activeDeckRef.current;
    const eng = deckEnginesRef.current[d];
    if (eng === 'audio' && audioDecksRef.current[d]) {
      audioDecksRef.current[d].currentTime = clamped;
    } else if (eng === 'youtube' && ytDecksRef.current[d] && ytDecksReadyRef.current[d]) {
      ytDecksRef.current[d].seekTo(clamped, true);
    }
  };

  const playPrev = useCallback(() => {
    if (currentTime > 4) {
      seekTo(0);
      return;
    }
    if (playHistory.length > 0) {
      const [prevTrack, ...rest] = playHistory;
      setPlayHistory(rest);
      if (currentTrack) setQueue((q) => [currentTrack, ...q]);
      playTrack(prevTrack);
    } else {
      seekTo(0);
    }
  }, [currentTime, currentTrack, playHistory, playTrack]);

  useEffect(() => {
    playNextRef.current = playNext;
    playPrevRef.current = playPrev;
    handleTrackEndRef.current = () => {
      if (repeatMode === 'one' && currentTrack) playTrack(currentTrack);
      else playNext();
    };
  }, [currentTrack, playNext, playPrev, playTrack, repeatMode]);

  // Lyrics fetching & duration matching (with 0ms cache hit for Fullscreen Next-Track!)
  const fetchLyricsForTrack = useCallback(async (track, targetDuration, forceRefresh = false) => {
    if (!track) return;
    lyricsFetchedDurRef.current = targetDuration || 0;
    const cachedLyrics = !forceRefresh && track.id ? lyricsCacheRef.current.get(track.id) : null;
    if (cachedLyrics && currentTrackRef.current?.id === track.id) {
      setLyricsData(cachedLyrics);
      return;
    }
    try {
      const params = new URLSearchParams({
        trackId: forceRefresh ? '' : track.id || '',
        title: track.title,
        artist: track.artist,
        duration: String(Math.round(targetDuration || track.duration || 0)),
      });
      const res = await fetch(`/api/lyrics?${params.toString()}`);
      const data = await res.json();
      const payload = {
        synced: data.synced || [],
        plain: data.plain || null,
        lrcDuration: data.lrcDuration || 0,
        loading: false,
      };
      if (track.id) lyricsCacheRef.current.set(track.id, payload);
      if (currentTrackRef.current?.id === track.id) {
        setLyricsData(payload);
      }
    } catch (_e) {
      if (currentTrackRef.current?.id === track.id) {
        setLyricsData({ synced: [], plain: null, lrcDuration: 0, loading: false });
      }
    }
  }, []);

  useEffect(() => {
    if (!currentTrack) return;
    const cachedLyrics = currentTrack.id ? lyricsCacheRef.current.get(currentTrack.id) : null;
    if (cachedLyrics) {
      setLyricsData(cachedLyrics);
      lyricsFetchedDurRef.current = currentTrack.duration || duration || 0;
      return;
    }
    setLyricsData((prev) => ({ ...prev, loading: true }));
    // Audio-First Priority: if Lyrics UI is open, fetch immediately; otherwise defer 650ms so audio loads first!
    if (isFullscreenTheater || showLyrics) {
      fetchLyricsForTrack(currentTrack, currentTrack.duration || duration, false);
      return;
    }
    const t = setTimeout(() => {
      if (currentTrackRef.current?.id === currentTrack.id) {
        fetchLyricsForTrack(currentTrack, currentTrack.duration || duration, false);
      }
    }, 650);
    return () => clearTimeout(t);
  }, [currentTrack?.id, isFullscreenTheater, showLyrics, fetchLyricsForTrack]);

  useEffect(() => {
    if (!currentTrack || !duration || duration <= 0) return;
    if (Math.abs(duration - lyricsFetchedDurRef.current) >= 6) {
      fetchLyricsForTrack(currentTrack, duration, true);
    }
  }, [duration, currentTrack, fetchLyricsForTrack]);

  // Sync offline background video clip URL if currentTrack is already downloaded in library.downloads
  useEffect(() => {
    if (!currentTrack) {
      setOfflineBgVideoUrl(null);
      return;
    }
    const dlEntry = (library.downloads || []).find((d) => d && d.id === currentTrack.id);
    if (dlEntry?.offlineBgVideoUrl) {
      setOfflineBgVideoUrl(dlEntry.offlineBgVideoUrl);
    } else if (!currentTrack.offlineBgVideoUrl) {
      setOfflineBgVideoUrl(null);
    }
  }, [currentTrack?.id, library.downloads]);
  useEffect(() => {
    if (!currentTrack) return;
    if (currentTrack.videoId) {
      setBgMvVideoId(currentTrack.videoId);
      return;
    }
    // Audio-First Priority: ONLY query YouTube MV when Fullscreen Theater is actually open!
    if (!isFullscreenTheater) return;
    let cancelled = false;
    (async () => {
      try {
        const params = new URLSearchParams({
          title: currentTrack.title || '',
          artist: currentTrack.artist || '',
        });
        const r = await fetch(`/api/resolve-mv?${params.toString()}`);
        const d = await r.json();
        if (!cancelled) setBgMvVideoId(d.videoId || null);
      } catch (_e) {
        if (!cancelled) setBgMvVideoId(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, isFullscreenTheater]);

  useEffect(() => {
    const bgPlayer = ytBgPlayerRef.current;
    if (!bgPlayer || !ytBgReadyRef.current) return;

    if (!isFullscreenTheater || !bgMvVideoId || offlineBgVideoUrl) {
      setBgMvPlaying(false);
      try {
        bgPlayer.pauseVideo();
      } catch (_e) {}
      return;
    }

    const estDur = currentTrack?.duration || 210;
    const clipStart = Math.max(24, Math.min(70, Math.floor(estDur * 0.28)));
    const clipEnd = clipStart + 10;
    bgClipBoundsRef.current = { start: clipStart, end: clipEnd };

    setBgMvPlaying(false);
    try {
      bgPlayer.mute();
      bgPlayer.loadVideoById({
        videoId: bgMvVideoId,
        startSeconds: clipStart,
        suggestedQuality: 'small',
      });
    } catch (_e) {}

    const loopTimer = setInterval(() => {
      try {
        if (!ytBgPlayerRef.current || typeof ytBgPlayerRef.current.getCurrentTime !== 'function') {
          return;
        }
        const ct = ytBgPlayerRef.current.getCurrentTime();
        const { start, end } = bgClipBoundsRef.current;
        if (typeof ct === 'number' && (ct >= end || ct < start - 3)) {
          setBgLoopDip(true);
          setTimeout(() => {
            try {
              ytBgPlayerRef.current?.seekTo(start, true);
              ytBgPlayerRef.current?.playVideo();
            } catch (_e) {}
            setTimeout(() => setBgLoopDip(false), 350);
          }, 220);
        }
      } catch (_e) {}
    }, 400);

    return () => clearInterval(loopTimer);
  }, [isFullscreenTheater, bgMvVideoId, offlineBgVideoUrl, currentTrack?.id, ytBgReady]);

  // Extract 4 dominant cover colors for Fullscreen stage (deferred 550ms when not visible so audio connects first)
  useEffect(() => {
    if (!currentTrack?.cover) return;
    let cancelled = false;
    const runExtract = () => {
      if (cancelled) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        try {
          const size = 24;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, size, size);
          const { data } = ctx.getImageData(0, 0, size, size);

          const sampleQuadrant = (x0, y0, x1, y1) => {
            let r = 0;
            let g = 0;
            let b = 0;
            let count = 0;
            for (let y = y0; y < y1; y++) {
              for (let x = x0; x < x1; x++) {
                const idx = (y * size + x) * 4;
                r += data[idx];
                g += data[idx + 1];
                b += data[idx + 2];
                count++;
              }
            }
            return enhanceColor(r / count, g / count, b / count);
          };

          const half = size / 2;
          setCoverPalette([
            sampleQuadrant(0, 0, half, half),
            sampleQuadrant(half, 0, size, half),
            sampleQuadrant(0, half, half, size),
            sampleQuadrant(half, half, size, size),
          ]);
        } catch (_e) {}
      };
      img.src = `/api/image-proxy?url=${encodeURIComponent(currentTrack.cover)}`;
    };

    if (isFullscreenTheater || bgPreset === 'album_ambient') {
      runExtract();
      return () => {
        cancelled = true;
      };
    }
    const t = setTimeout(runExtract, 550);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [currentTrack?.cover, isFullscreenTheater, bgPreset]);

  // Fullscreen Enter / Exit & Idle Auto-Hide
  const resetFsIdleTimer = useCallback(() => {
    setIsFsIdle(false);
    if (fsIdleTimerRef.current) clearTimeout(fsIdleTimerRef.current);
    fsIdleTimerRef.current = setTimeout(() => {
      setIsFsIdle(true);
    }, 2800);
  }, []);

  const handleFsMouseMove = useCallback(
    (e) => {
      const dx = Math.abs(e.screenX - lastFsMouseRef.current.x);
      const dy = Math.abs(e.screenY - lastFsMouseRef.current.y);
      if (dx < 3 && dy < 3) return;
      lastFsMouseRef.current = { x: e.screenX, y: e.screenY };
      resetFsIdleTimer();
    },
    [resetFsIdleTimer]
  );

  const openFullscreen = useCallback(() => {
    if (fsClosingRef.current) return;
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    // Capture EXACT pixel position of the bottom-left player bar cover before entering Fullscreen
    if (playerCoverRef.current) {
      const rect = playerCoverRef.current.getBoundingClientRect();
      if (rect.width > 0) {
        playerOriginMetricsRef.current = {
          left: rect.left,
          bottomOffset: Math.max(8, window.innerHeight - rect.bottom),
          size: rect.width,
        };
      }
    }
    document.documentElement.scrollLeft = 0;
    document.body.scrollLeft = 0;
    setFsEnterKey((k) => k + 1);
    setFsPhase('entering');
    setIsFullscreenTheater(true);
    resetFsIdleTimer();
    if (window.crosstuneDesktop?.setFullScreen) {
      window.crosstuneDesktop.setFullScreen(true).catch(() => {});
    } else if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }, [resetFsIdleTimer]);

  // Shared-Element FLIP Enter Animation: Morph from exact bottom-left player cover box up to Fullscreen stage!
  useLayoutEffect(() => {
    if (!isFullscreenTheater || fsPhase !== 'entering') return;
    const morphEl = fsMorphUnitRef.current;
    const imgEl = fsCoverImgRef.current;
    if (!morphEl || !imgEl) {
      setFsPhase('open');
      return;
    }

    const morphRect = morphEl.getBoundingClientRect();
    const imgRect = imgEl.getBoundingClientRect();
    const m = playerOriginMetricsRef.current;
    const originCx = m.left + m.size / 2;
    const originCy = window.innerHeight - m.bottomOffset - m.size / 2;
    const targetCx = imgRect.left + imgRect.width / 2;
    const targetCy = imgRect.top + imgRect.height / 2;

    const pivotX = targetCx - morphRect.left;
    const pivotY = targetCy - morphRect.top;
    const dx = originCx - targetCx;
    const dy = originCy - targetCy;
    const scale = Math.max(0.11, m.size / Math.max(1, imgRect.width));

    morphEl.style.transition = 'none';
    morphEl.style.transformOrigin = `${pivotX}px ${pivotY}px`;
    morphEl.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
    imgEl.style.transition = 'none';
    imgEl.style.borderRadius = `${Math.round(8 / scale)}px`;
    void morphEl.offsetHeight;

    let cancelled = false;
    let fired = false;
    const playEnter = () => {
      if (cancelled || fired || !fsMorphUnitRef.current) return;
      fired = true;
      fsMorphUnitRef.current.style.transition =
        'transform 540ms cubic-bezier(0.22, 1, 0.36, 1)';
      fsMorphUnitRef.current.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
      if (fsCoverImgRef.current) {
        fsCoverImgRef.current.style.transition =
          'border-radius 540ms cubic-bezier(0.22, 1, 0.36, 1)';
        fsCoverImgRef.current.style.borderRadius = '20px';
      }
      setFsPhase('open');
    };

    const raf1 = requestAnimationFrame(() => requestAnimationFrame(playEnter));
    const fallbackTimer = setTimeout(playEnter, 32);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      clearTimeout(fallbackTimer);
    };
  }, [isFullscreenTheater, fsPhase, fsEnterKey]);

  // Shared-Element FLIP Exit Animation: Shrink & glide Fullscreen cover straight back into bottom-left player box!
  const runAnimatedFullscreenExit = useCallback(() => {
    if (fsClosingRef.current) return;
    fsClosingRef.current = true;
    setIsFsIdle(false);
    setFsPhase('exiting');
    if (fsIdleTimerRef.current) clearTimeout(fsIdleTimerRef.current);

    let started = false;
    const launchExitFlight = () => {
      if (started) return;
      started = true;
      const morphEl = fsMorphUnitRef.current;
      const imgEl = fsCoverImgRef.current;
      const barEl = playerCoverRef.current;
      if (morphEl && imgEl && barEl) {
        const currentTransform = getComputedStyle(morphEl).transform;
        morphEl.style.transition = 'none';
        morphEl.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
        void morphEl.offsetHeight;

        const morphRect = morphEl.getBoundingClientRect();
        const imgRect = imgEl.getBoundingClientRect();
        const barRect = barEl.getBoundingClientRect();

        const pivotX = imgRect.left + imgRect.width / 2 - morphRect.left;
        const pivotY = imgRect.top + imgRect.height / 2 - morphRect.top;
        const dx = barRect.left + barRect.width / 2 - (imgRect.left + imgRect.width / 2);
        const dy = barRect.top + barRect.height / 2 - (imgRect.top + imgRect.height / 2);
        const scale = Math.max(0.11, barRect.width / Math.max(1, imgRect.width));

        morphEl.style.transformOrigin = `${pivotX}px ${pivotY}px`;
        if (currentTransform && currentTransform !== 'none') {
          morphEl.style.transform = currentTransform;
        }
        void morphEl.offsetHeight;

        morphEl.style.transition = 'transform 460ms cubic-bezier(0.32, 0.72, 0, 1)';
        morphEl.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
        imgEl.style.transition = 'border-radius 460ms cubic-bezier(0.32, 0.72, 0, 1)';
        imgEl.style.borderRadius = `${Math.round(8 / scale)}px`;
      }

      setTimeout(() => {
        setIsFullscreenTheater(false);
        if (isKaraokeModeRef.current) {
          exitKaraokeRestoreOriginal();
        }
        setFsPhase('closed');
        fsClosingRef.current = false;
      }, 475);
    };

    requestAnimationFrame(() => requestAnimationFrame(launchExitFlight));
    setTimeout(launchExitFlight, 28);
  }, []);

  const closeFullscreen = useCallback(() => {
    if (fsClosingRef.current) return;
    if (window.crosstuneDesktop?.setFullScreen) {
      window.crosstuneDesktop.setFullScreen(false).catch(() => {});
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    runAnimatedFullscreenExit();
  }, [runAnimatedFullscreenExit]);

  useEffect(() => {
    if (window.crosstuneDesktop?.onFullScreenChanged) {
      return window.crosstuneDesktop.onFullScreenChanged((isFs) => {
        if (isFs) {
          setIsFullscreenTheater(true);
        } else if (isFullscreenTheater && !fsClosingRef.current) {
          runAnimatedFullscreenExit();
        }
      });
    }
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreenTheater && !fsClosingRef.current) {
        runAnimatedFullscreenExit();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isFullscreenTheater, runAnimatedFullscreenExit]);

  useEffect(() => {
    if (!isFullscreenTheater) {
      if (fsIdleTimerRef.current) clearTimeout(fsIdleTimerRef.current);
      return;
    }
    resetFsIdleTimer();
    return () => {
      if (fsIdleTimerRef.current) clearTimeout(fsIdleTimerRef.current);
    };
  }, [isFullscreenTheater, resetFsIdleTimer]);

  // Keyboard shortcuts: Ctrl+K / "/" to focus search, Space to Play/Pause, Esc to close modals/fullscreen
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (activeNav === 'search' && tabSearchInputRef.current) {
          tabSearchInputRef.current.focus();
        } else if (searchInputRef.current && searchInputRef.current.offsetParent !== null) {
          searchInputRef.current.focus();
        } else {
          navigateTo('search');
          setTimeout(() => tabSearchInputRef.current?.focus(), 60);
        }
        return;
      }
      if (e.key === 'Escape') {
        if (isFullscreenTheater) {
          closeFullscreen();
          return;
        }
        setShowImportModal(false);
        setShowNewPlaylistModal(false);
        setPlaylistPickerTrack(null);
        setShowMixupPopover(false);
        setShowLyrics(false);
        setSidebarDrawerMobile(false);
        setQueueDrawerOpen(false);
        return;
      }
      if (isFullscreenTheater) resetFsIdleTimer();
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.key === '/') {
        e.preventDefault();
        if (activeNav === 'search' && tabSearchInputRef.current) {
          tabSearchInputRef.current.focus();
        } else if (searchInputRef.current && searchInputRef.current.offsetParent !== null) {
          searchInputRef.current.focus();
        } else {
          navigateTo('search');
          setTimeout(() => tabSearchInputRef.current?.focus(), 60);
        }
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeFullscreen, isFullscreenTheater, resetFsIdleTimer, togglePlayPause]);

  // Search & URL import (with abort + sequence guard so searches never stall or double-fire)
  const searchSeqRef = useRef(0);
  const searchAbortRef = useRef(null);
  const lastSearchKeyRef = useRef('');

  const executeSearch = useCallback(
    async (q, plat = platformFilter) => {
      const trimmed = String(q || '').trim();
      if (!trimmed) {
        setSearchResults([]);
        setSearchCollections([]);
        setShowAllSearchCollections(false);
        setImportedBanner(null);
        setIsSearching(false);
        return;
      }
      const seq = ++searchSeqRef.current;
      lastSearchKeyRef.current = `${trimmed}|${plat}`;
      if (searchAbortRef.current) {
        try {
          searchAbortRef.current.abort();
        } catch (_e) {}
      }
      const ctrl = new AbortController();
      searchAbortRef.current = ctrl;
      const timeoutId = setTimeout(() => ctrl.abort(), 12000);

      setIsSearching(true);
      setShowAllSearchCollections(false);
      navigateTo('search');
      try {
        const params = new URLSearchParams({ q: trimmed, platform: plat });
        const res = await fetch(`/api/search?${params.toString()}`, { signal: ctrl.signal });
        const data = await res.json();
        if (seq !== searchSeqRef.current) return;
        setSearchResults(data.tracks || []);
        setSearchCollections(Array.isArray(data.collections) ? data.collections : []);
        if (data.isImportedUrl) {
          setImportedBanner({
            type: data.importedType,
            title: data.importedTitle,
            cover: data.importedCover,
            tracks: data.tracks || [],
          });
        } else {
          setImportedBanner(null);
        }
      } catch (err) {
        if (err?.name !== 'AbortError') {
          console.error('Search error:', err);
        }
      } finally {
        clearTimeout(timeoutId);
        if (seq === searchSeqRef.current) {
          setIsSearching(false);
        }
      }
    },
    [navigateTo, platformFilter]
  );

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    if (lastSearchKeyRef.current === `${trimmed}|${platformFilter}`) return;
    const timer = setTimeout(() => {
      executeSearch(trimmed, platformFilter);
    }, 450);
    return () => clearTimeout(timer);
  }, [searchQuery, platformFilter, executeSearch]);

  useEffect(() => {
    if (activeNav !== 'search') return;
    const el = tabSearchInputRef.current;
    if (!el) return;
    el.focus();
    try {
      const len = el.value.length;
      el.setSelectionRange(len, len);
    } catch (_e) {}
  }, [activeNav]);

  const handleImportUrlSubmit = async (e) => {
    e.preventDefault();
    if (!importUrlInput.trim()) return;
    setIsImporting(true);
    try {
      const res = await fetch('/api/import-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: importUrlInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Không đọc được liên kết');

      if (
        data.type === 'playlist' ||
        data.type === 'album' ||
        (data.tracks && data.tracks.length > 1)
      ) {
        const newPl = {
          id: `pl_${Date.now()}`,
          name: data.title || 'Imported playlist',
          subtitle: `${data.tracks.length} tracks`,
          cover: data.cover || data.tracks[0]?.cover,
          tracks: data.tracks,
        };
        const nextLib = {
          ...library,
          playlists: [newPl, ...library.playlists],
        };
        await persistLibrary(nextLib);
        setShowImportModal(false);
        setImportUrlInput('');
        navigateTo(`playlist:${newPl.id}`);
        showToast(`Đã lưu danh sách phát "${newPl.name}" (${data.tracks.length} bài)`);
      } else if (data.tracks?.length === 1) {
        const track = data.tracks[0];
        setShowImportModal(false);
        setImportUrlInput('');
        playTrack(track);
        showToast(`Đang phát "${track.title}"`);
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setIsImporting(false);
    }
  };

  // Library actions
  const isLiked = (trackId) => library.likedTrackIds.includes(trackId);

  const toggleLike = (track, e) => {
    if (e) e.stopPropagation();
    if (!track) return;
    const exists = library.likedTrackIds.includes(track.id);
    const nextIds = exists
      ? library.likedTrackIds.filter((id) => id !== track.id)
      : [track.id, ...library.likedTrackIds];
    const nextTracks = exists
      ? library.likedTracks.filter((t) => t.id !== track.id)
      : [track, ...library.likedTracks.filter((t) => t.id !== track.id)];

    persistLibrary({ ...library, likedTrackIds: nextIds, likedTracks: nextTracks });
    showToast(exists ? `Đã bỏ thích "${track.title}"` : `Đã lưu "${track.title}" vào Liked songs`);
  };

  const addToQueue = (track, e) => {
    if (e) e.stopPropagation();
    if (jamState.status === 'joined' && jamState.code) {
      handleRoomQueueAdd(track, 'end');
      return;
    }
    const pinnedTrack = {
      ...track,
      userQueued: true,
      autoRecommended: false,
      recommendReason: 'Đã ghim tiếp theo',
    };
    setQueue((prev) => {
      const withoutDup = prev.filter((t) => t.id !== track.id);
      const userPinned = withoutDup.filter((t) => t.userQueued);
      const autoTail = withoutDup.filter((t) => !t.userQueued);
      return [...userPinned, pinnedTrack, ...autoTail];
    });
    showToast(`Đã ghim "${track.title}" phát tiếp theo`);
  };

  const isDownloaded = useCallback(
    (trackId) => (library.downloads || []).some((d) => d && d.id === trackId && d.isOffline),
    [library.downloads]
  );

  const downloadTrackOffline = async (track, e) => {
    if (e) e.stopPropagation();
    if (!track) return;
    if (downloadingIds[track.id]) return;
    if (isDownloaded(track.id)) {
      showToast(
        language === 'en'
          ? `"${track.title}" is already saved for offline listening`
          : `"${track.title}" đã tải offline sẵn sàng nghe không cần mạng`
      );
      return;
    }

    setDownloadingIds((prev) => ({ ...prev, [track.id]: true }));

    // Web / Mobile PWA: Save audio Blob directly into device IndexedDB so it plays offline on the go!
    if (!isDesktopElectron) {
      showToast(
        language === 'en'
          ? `Saving "${track.title}" to device for offline listening...`
          : `Đang tải "${track.title}" về máy để nghe offline...`
      );
      try {
        const params = new URLSearchParams({
          platform: track.platform || '',
          rawId: track.rawId || '',
          videoId: track.videoId || '',
          title: track.title || '',
          artist: track.artist || '',
          scQuery: track.scQuery || '',
        });
        const res = await fetch(`/api/offline/web-audio?${params.toString()}`);
        if (!res.ok) {
          let errMsg = 'Không tải được nhạc offline cho bài này';
          try {
            const j = await res.json();
            if (j?.error) errMsg = j.error;
          } catch (_e) {}
          throw new Error(errMsg);
        }
        const [blob, offlineCoverDataUrl] = await Promise.all([
          res.blob(),
          cacheCoverAsOfflineDataUrl(track.originalCover || track.cover || ''),
        ]);
        if (!blob || blob.size < 10000) {
          throw new Error('Dữ liệu âm thanh tải về không hợp lệ.');
        }
        await saveWebOfflineBlob(track.id, blob);
        const entry = {
          ...track,
          originalCover: track.originalCover || track.cover || '',
          cover: offlineCoverDataUrl || track.cover || '',
          isOffline: true,
          offlineWebIndexedDb: true,
          mp3SizeBytes: blob.size,
          downloadedAt: Date.now(),
        };
        const currentLocal = loadWebOfflineDownloads().filter((d) => d && d.id !== track.id);
        const nextLocal = [entry, ...currentLocal];
        saveWebOfflineDownloads(nextLocal);
        const nextLib = {
          ...library,
          downloads: [entry, ...(library.downloads || []).filter((d) => d && d.id !== track.id)],
        };
        persistLibrary(nextLib);
        const mb = (blob.size / (1024 * 1024)).toFixed(1);
        showToast(
          language === 'en'
            ? `Saved "${track.title}" offline (${mb} MB)`
            : `Đã lưu "${track.title}" về máy (${mb} MB) — nghe không cần mạng!`
        );
      } catch (err) {
        showToast(`Lỗi tải "${track.title}": ${err.message}`);
      } finally {
        setDownloadingIds((prev) => {
          const copy = { ...prev };
          delete copy[track.id];
          return copy;
        });
      }
      return;
    }

    showToast(
      track.platform === 'soundcloud'
        ? `Đang tải MP3 offline: "${track.title}"...`
        : `Đang tải MP3 + trích đoạn MV mờ 10s: "${track.title}"...`
    );

    try {
      const res = await fetch('/api/offline/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Tải MP3 thất bại');
      }
      if (data.library) setLibrary(data.library);
      if (currentTrackRef.current?.id === track.id && data.downloadEntry?.offlineBgVideoUrl) {
        setOfflineBgVideoUrl(data.downloadEntry.offlineBgVideoUrl);
      }
      showToast(
        language === 'en' ? `Downloaded "${track.title}"` : `Đã tải xuống "${track.title}"`
      );
    } catch (err) {
      showToast(`Lỗi tải "${track.title}": ${err.message}`);
    } finally {
      setDownloadingIds((prev) => {
        const copy = { ...prev };
        delete copy[track.id];
        return copy;
      });
    }
  };

  const removeOfflineTrack = async (track, e) => {
    if (e) e.stopPropagation();
    if (!track) return;
    if (!isDesktopElectron) {
      await deleteWebOfflineBlob(track.id);
      const nextLocal = loadWebOfflineDownloads().filter((d) => d && d.id !== track.id);
      saveWebOfflineDownloads(nextLocal);
      setLibrary((prev) => ({
        ...prev,
        downloads: (prev.downloads || []).filter((d) => d && d.id !== track.id),
      }));
      showToast(
        language === 'en'
          ? `Removed offline track "${track.title}"`
          : `Đã xóa bản offline "${track.title}" khỏi máy`
      );
      return;
    }
    try {
      const res = await fetch(`/api/offline/${encodeURIComponent(track.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.library) {
        setLibrary(data.library);
        showToast(`Đã xóa tệp MP3 offline "${track.title}"`);
      }
    } catch (_e) {}
  };

  const openOfflineMusicFolder = async () => {
    try {
      await fetch('/api/offline/open-folder', { method: 'POST' });
    } catch (_e) {}
  };

  const handleCreatePlaylist = (e) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    const newPl = {
      id: `pl_${Date.now()}`,
      name: newPlaylistName.trim(),
      subtitle: 'Multi-source playlist',
      cover:
        currentTrack?.cover ||
        'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=600&q=80',
      tracks: playlistPickerTrack ? [playlistPickerTrack] : [],
    };
    persistLibrary({ ...library, playlists: [...library.playlists, newPl] });
    setNewPlaylistName('');
    setShowNewPlaylistModal(false);
    if (playlistPickerTrack) {
      showToast(`Đã thêm "${playlistPickerTrack.title}" vào "${newPl.name}"`);
      setPlaylistPickerTrack(null);
    } else {
      navigateTo(`playlist:${newPl.id}`);
      showToast(`Đã tạo danh sách phát "${newPl.name}"`);
    }
  };

  const addTrackToPlaylist = (playlistId, track) => {
    const nextPlaylists = library.playlists.map((pl) => {
      if (pl.id !== playlistId) return pl;
      if (pl.tracks.some((t) => t.id === track.id)) return pl;
      return {
        ...pl,
        cover: pl.tracks.length === 0 || !pl.cover ? track.cover : pl.cover,
        tracks: [...pl.tracks, track],
      };
    });
    persistLibrary({ ...library, playlists: nextPlaylists });
    const targetPl = library.playlists.find((p) => p.id === playlistId);
    setPlaylistPickerTrack(null);
    showToast(`Đã thêm "${track.title}" vào "${targetPl?.name}"`);
  };

  const executePlaylistSearch = useCallback(async (q) => {
    const trimmed = String(q || '').trim();
    if (!trimmed) {
      setPlSearchResults([]);
      setIsPlSearching(false);
      return;
    }
    if (plSearchAbortRef.current) {
      try {
        plSearchAbortRef.current.abort();
      } catch (_e) {}
    }
    const ctrl = new AbortController();
    plSearchAbortRef.current = ctrl;
    setIsPlSearching(true);
    try {
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(trimmed)}&platform=all`,
        { signal: ctrl.signal }
      );
      if (!res.ok) return;
      const data = await res.json();
      setPlSearchResults(Array.isArray(data.tracks) ? data.tracks.slice(0, 14) : []);
    } catch (err) {
      if (err?.name !== 'AbortError') console.error('Playlist search error:', err);
    } finally {
      if (plSearchAbortRef.current === ctrl) setIsPlSearching(false);
    }
  }, []);

  useEffect(() => {
    const trimmed = plSearchQuery.trim();
    if (!trimmed) {
      setPlSearchResults([]);
      setIsPlSearching(false);
      return;
    }
    const timer = setTimeout(() => {
      executePlaylistSearch(trimmed);
    }, 420);
    return () => clearTimeout(timer);
  }, [plSearchQuery, executePlaylistSearch]);

  useEffect(() => {
    if (!activeNav.startsWith('playlist:')) {
      setPlSearchQuery('');
      setPlSearchResults([]);
    }
  }, [activeNav]);

  const saveImportedBannerAsPlaylist = () => {
    if (!importedBanner || !importedBanner.tracks?.length) return;
    const newPl = {
      id: `pl_${Date.now()}`,
      name: importedBanner.title || 'Imported mix',
      subtitle: `${importedBanner.tracks.length} tracks`,
      cover: importedBanner.cover || importedBanner.tracks[0]?.cover,
      tracks: importedBanner.tracks,
    };
    persistLibrary({ ...library, playlists: [newPl, ...library.playlists] });
    showToast(`Đã lưu "${newPl.name}" vào Playlists`);
  };

  // Filtered tracks (100% personalized per logged-in user + full Apple Music filter support!)
  const baseHomeTracks =
    authState.user?.sub &&
    personalizedData?.hasTaste &&
    personalizedData?.personalizedUnifiedTracks?.length
      ? personalizedData.personalizedUnifiedTracks
      : unifiedTracks;

  const filteredHomeTracks =
    platformFilter === 'all'
      ? baseHomeTracks
      : platformFilter === 'apple'
        ? appleTopSongs.length > 0
          ? appleTopSongs
          : baseHomeTracks.filter((t) => t.platform === 'apple')
        : baseHomeTracks.filter((t) => t.platform === platformFilter);

  const filteredTrending =
    platformFilter === 'all'
      ? authState.user?.sub &&
        personalizedData?.hasTaste &&
        personalizedData?.personalizedUnifiedTracks?.length >= 4
        ? personalizedData.personalizedUnifiedTracks.slice(0, 4)
        : trending
      : filteredHomeTracks.slice(0, 4);

  // Shuffle & Random Collection Playback + Custom Collection Tracklist Detail Helpers
  const shuffleTrackArray = useCallback((arr) => {
    const copy = Array.isArray(arr) ? [...arr] : [];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, []);

  const playRandomFromTracks = useCallback(
    (tracks, label = '') => {
      const valid = (Array.isArray(tracks) ? tracks : []).filter((tr) => tr && tr.title);
      if (valid.length === 0) return;
      const shuffled = shuffleTrackArray(valid);
      const first = shuffled[0];
      const rest = shuffled.slice(1);
      playTrack(first, rest, 0, { forceRestart: true });
      showToast(
        language === 'en'
          ? `Shuffling ${label || first.title}`
          : `Phát ngẫu nhiên${label ? ` · ${label}` : `: ${first.title}`}`
      );
    },
    [language, playTrack, showToast, shuffleTrackArray]
  );

  const openTracksCollection = useCallback(
    ({ id, badge = '', title = '', subtitle = '', cover = '', tracks = [], sourceAlbum = null }) => {
      const colId = String(id || `mix_${Date.now()}`);
      setCustomCollection({
        loading: false,
        id: colId,
        badge,
        title,
        subtitle,
        cover: cover || tracks?.[0]?.cover || '',
        tracks: Array.isArray(tracks) ? tracks : [],
        sourceAlbum,
      });
      navigateTo(`collection:${colId}`);
    },
    [navigateTo]
  );

  const openRadioCollection = useCallback(
    async ({ id, title, artist, cover, seedTrack = null, badge = 'Radio' }) => {
      const cleanArtist = String(artist || seedTrack?.artist || title || '').trim();
      const colId = String(id || `radio_${cleanArtist}`).replace(/\s+/g, '_');
      const cacheKey = `radio:${cleanArtist.toLowerCase()}|${String(seedTrack?.title || '').toLowerCase()}`;
      const cached = collectionTracksCacheRef.current.get(cacheKey);
      if (cached && cached.length > 0) {
        setCustomCollection({
          loading: false,
          id: colId,
          badge,
          title: title || `${cleanArtist} Radio`,
          subtitle: cleanArtist,
          cover: cover || seedTrack?.cover || cached[0]?.cover || '',
          tracks: cached,
          sourceAlbum: null,
        });
        navigateTo(`collection:${colId}`);
        return;
      }

      const initialTracks = seedTrack && seedTrack.platform ? [seedTrack] : [];
      setCustomCollection({
        loading: true,
        id: colId,
        badge,
        title: title || `${cleanArtist} Radio`,
        subtitle: cleanArtist,
        cover: cover || seedTrack?.cover || '',
        tracks: initialTracks,
        sourceAlbum: null,
      });
      navigateTo(`collection:${colId}`);

      try {
        const params = new URLSearchParams({
          artist: cleanArtist,
          title: seedTrack?.title || cleanArtist,
          limit: '18',
        });
        const res = await fetch(`/api/related?${params.toString()}`);
        const data = await res.json();
        const related = Array.isArray(data?.tracks) ? data.tracks : [];
        const combined = [
          ...initialTracks,
          ...related.filter((r) => !initialTracks.some((it) => it.id === r.id)),
        ];
        if (combined.length > 0) {
          collectionTracksCacheRef.current.set(cacheKey, combined);
        }
        setCustomCollection((prev) =>
          prev.id === colId
            ? {
                ...prev,
                loading: false,
                cover: prev.cover || combined[0]?.cover || '',
                tracks: combined,
              }
            : prev
        );
      } catch (_e) {
        setCustomCollection((prev) => (prev.id === colId ? { ...prev, loading: false } : prev));
      }
    },
    [navigateTo]
  );

  const playRandomSpotifyPlaylist = useCallback(
    async (plCard) => {
      const spId = String(plCard?.spotifyPlaylistId || plCard?.id || '').replace(/^sp_pl_/, '');
      if (!spId) return;
      const cached = collectionTracksCacheRef.current.get(`sp_pl:${spId}`);
      if (cached && cached.length > 0) {
        playRandomFromTracks(cached, plCard.title);
        return;
      }
      showToast(language === 'en' ? `Shuffling ${plCard.title}...` : `Đang trộn bài ${plCard.title}...`);
      try {
        const res = await fetch(`/api/spotify-playlist/${encodeURIComponent(spId)}`);
        const data = await res.json();
        if (res.ok && Array.isArray(data?.tracks) && data.tracks.length > 0) {
          collectionTracksCacheRef.current.set(`sp_pl:${spId}`, data.tracks);
          playRandomFromTracks(data.tracks, plCard.title);
        }
      } catch (_e) {}
    },
    [language, playRandomFromTracks, showToast]
  );

  const playRandomSpotifyAlbum = useCallback(
    async (albumCard) => {
      const albId = String(albumCard?.id || albumCard?.collectionId || '');
      if (!albId) return;
      const cached = collectionTracksCacheRef.current.get(`alb:${albId}`);
      if (cached && cached.length > 0) {
        playRandomFromTracks(cached, albumCard.title);
        return;
      }
      showToast(language === 'en' ? `Shuffling ${albumCard.title}...` : `Đang trộn bài ${albumCard.title}...`);
      try {
        const res = await fetch(`/api/album/${encodeURIComponent(albId)}`);
        const data = await res.json();
        if (res.ok && Array.isArray(data?.tracks) && data.tracks.length > 0) {
          collectionTracksCacheRef.current.set(`alb:${albId}`, data.tracks);
          playRandomFromTracks(data.tracks, albumCard.title);
        }
      } catch (_e) {}
    },
    [language, playRandomFromTracks, showToast]
  );

  // Launch a live 3-platform Artist / Mix Radio station (shuffled random track!)
  const playArtistRadioStation = useCallback(
    async (artistName, seedTrack = null, label = '') => {
      const cleanArtist = String(artistName || seedTrack?.artist || '').trim();
      if (!cleanArtist && !seedTrack) return;
      const cacheKey = `radio:${cleanArtist.toLowerCase()}|${String(seedTrack?.title || '').toLowerCase()}`;
      const cached = collectionTracksCacheRef.current.get(cacheKey);
      if (cached && cached.length > 0) {
        playRandomFromTracks(cached, label || `${cleanArtist} Radio`);
        return;
      }
      showToast(
        language === 'en'
          ? `Shuffling ${label || cleanArtist || seedTrack.title} Radio...`
          : `Đang phát ngẫu nhiên ${label || cleanArtist || seedTrack.title}...`
      );
      try {
        const params = new URLSearchParams({
          artist: cleanArtist,
          title: seedTrack?.title || cleanArtist,
          limit: '18',
        });
        const res = await fetch(`/api/related?${params.toString()}`);
        const data = await res.json();
        const related = Array.isArray(data?.tracks) ? data.tracks : [];
        if (Array.isArray(data?.relatedArtists) && data.relatedArtists.length > 0) {
          setRelatedArtists(data.relatedArtists);
        }
        const initial = seedTrack && seedTrack.platform ? [seedTrack] : [];
        const combined = [
          ...initial,
          ...related.filter((r) => !initial.some((it) => it.id === r.id)),
        ];
        if (combined.length > 0) {
          collectionTracksCacheRef.current.set(cacheKey, combined);
          playRandomFromTracks(combined, label || `${cleanArtist} Radio`);
        } else if (seedTrack) {
          playTrack(seedTrack, null, 0, { forceRestart: true });
        }
      } catch {
        if (seedTrack) playTrack(seedTrack, null, 0, { forceRestart: true });
      }
    },
    [language, playRandomFromTracks, playTrack, showToast]
  );

  // Dynamic "Made for you / Based on your recent listening" Editorial Mix Grid (Image 1)
  const madeForYouCards = useMemo(() => {
    const cards = [];
    const trackPool = unifiedTracks.length > 0 ? unifiedTracks : trending;
    const allArtists = Array.from(
      new Set(
        trackPool
          .map((tr) => String(tr.artist || '').split(/[,&•]/)[0].trim())
          .filter(Boolean)
      )
    );

    // Card 1: Current Track / Recent Listening Radio
    if (currentTrack) {
      const coArtists = allArtists
        .filter((a) => a.toLowerCase() !== String(currentTrack.artist || '').toLowerCase())
        .slice(0, 3);
      cards.push({
        id: `mfy_radio_${currentTrack.id}`,
        eyebrow: t.madeForYou,
        title: `${currentTrack.title.slice(0, 22)}${currentTrack.title.length > 22 ? '…' : ''} Radio`,
        subtitle: 'Radio · CrossTune',
        cover: currentTrack.cover,
        backdrop: currentTrack.cover,
        artistsLine:
          coArtists.length > 0
            ? `With ${currentTrack.artist}, ${coArtists.join(', ')} and more`
            : `Based on ${currentTrack.artist}`,
        type: 'radio',
        seedTrack: currentTrack,
        artistName: currentTrack.artist,
      });
    }

    // When logged in with analyzed taste, prioritize THIS user's personal playlists & mixes FIRST!
    if (authState.user?.sub && personalizedData?.hasTaste) {
      (library.playlists || []).slice(0, 2).forEach((pl) => {
        if (pl.tracks?.length > 0) {
          cards.push({
            id: `mfy_userpl_${pl.id}`,
            eyebrow: t.madeForYou,
            title: pl.name,
            subtitle: 'Playlist của bạn',
            cover: pl.cover || pl.tracks[0]?.cover || '',
            backdrop: pl.cover || pl.tracks[0]?.cover || '',
            artistsLine: `${pl.tracks.length} bài hát`,
            type: 'tracks',
            tracks: pl.tracks,
          });
        }
      });
      (personalizedData.personalizedTopMixes || []).slice(0, 4).forEach((mix) => {
        cards.push({
          id: `mfy_pmix_${mix.id}`,
          eyebrow: t.madeForYou,
          title: mix.title,
          subtitle: 'Mix riêng theo gu của bạn',
          cover: mix.cover,
          backdrop: mix.cover,
          artistsLine: mix.artistsText || 'CrossTune AI Mix',
          type: 'tracks',
          tracks: mix.tracks || [],
        });
      });
    }

    // Live Spotify Playlists turned into full-bleed editorial cards
    spotifyPlaylists.slice(0, 6).forEach((pl, idx) => {
      const sampleArtists = allArtists.slice((idx * 2) % Math.max(1, allArtists.length), ((idx * 2) % Math.max(1, allArtists.length)) + 3);
      cards.push({
        id: `mfy_pl_${pl.id}`,
        eyebrow: idx % 2 === 0 ? t.basedOnRecent : t.madeForYou,
        title: pl.title,
        subtitle: 'Playlist · Spotify',
        cover: pl.cover,
        backdrop: pl.cover,
        artistsLine:
          pl.description ||
          (sampleArtists.length > 0
            ? `With ${sampleArtists.join(', ')} and more`
            : `${pl.trackCount || 50} tracks`),
        type: 'playlist',
        playlist: pl,
      });
    });

    // Fill up to 8 cards with thematic mixes from live albums / tracks
    const mixTitles = ['Chill Mix', 'Sad Mix', 'Hype Mix', 'Indie Mix', 'Late Night Mix'];
    let mIdx = 0;
    while (cards.length < 8 && trackPool.length > mIdx) {
      const seed = trackPool[(mIdx * 3) % trackPool.length];
      const co = allArtists.slice(mIdx, mIdx + 3);
      cards.push({
        id: `mfy_mix_${mIdx}_${seed.id}`,
        eyebrow: mIdx % 2 === 0 ? t.madeForYou : t.basedOnRecent,
        title: mixTitles[mIdx % mixTitles.length],
        subtitle: 'Mix · 3 platforms',
        cover: seed.cover,
        backdrop: seed.cover,
        artistsLine: co.length > 0 ? `With ${co.join(', ')} and more` : seed.artist,
        type: 'radio',
        seedTrack: seed,
        artistName: seed.artist,
      });
      mIdx += 1;
    }

    return cards.slice(0, 8);
  }, [currentTrack, spotifyPlaylists, unifiedTracks, trending, t.madeForYou, t.basedOnRecent, authState.user?.sub, personalizedData, library.playlists]);

  // 100% Personalized Home Data Selectors (switches seamlessly to user's analyzed taste when signed in!)
  const hasUserPersonalHome = Boolean(authState.user?.sub && personalizedData?.hasTaste);
  const homeTopMixes =
    hasUserPersonalHome && personalizedData?.personalizedTopMixes?.length
      ? personalizedData.personalizedTopMixes
      : spotifyTopMixes;
  const homeRecommendedToday =
    hasUserPersonalHome && personalizedData?.personalizedRecommendedToday?.length
      ? personalizedData.personalizedRecommendedToday
      : spotifyRecommendedToday;
  const homeAlbums =
    hasUserPersonalHome && personalizedData?.userTailoredAlbums?.length
      ? personalizedData.userTailoredAlbums
      : spotifyAlbums;
  const homeDailyNewAlbums =
    personalizedData?.dailyNewReleases?.length
      ? personalizedData.dailyNewReleases
      : dailyNewAlbums;

  // Dynamic "Popular radio" & "Recommended Stations" Horizontal Pastel Artist Radio Strips (Personalized per user!)
  const { popularRadioStations, recommendedStations } = useMemo(() => {
    const palette = [
      '#b4a7f5', // lavender
      '#8ce6cf', // mint
      '#dda2f6', // lilac
      '#f7a072', // peach
      '#fbd971', // warm yellow
      '#8ebcf8', // sky blue
      '#ff7466', // coral
      '#a6cc68', // sage
    ];
    const personalSeeds =
      hasUserPersonalHome && personalizedData?.personalizedRadio?.length
        ? personalizedData.personalizedRadio.map((r) => ({
            id: r.id,
            title: r.title,
            artist: r.artist,
            cover: r.cover,
            platform: 'spotify',
          }))
        : [];
    const sourcePool = [
      ...personalSeeds,
      ...(hasUserPersonalHome ? personalizedData?.personalizedUnifiedTracks || [] : []),
      ...(library.likedTracks || []),
      ...unifiedTracks,
      ...homeAlbums.map((alb) => ({
        id: alb.id,
        title: alb.title,
        artist: alb.artist,
        cover: alb.cover,
        platform: alb.platform || 'spotify',
      })),
    ];

    const artistMap = new Map();
    for (const tr of sourcePool) {
      if (!tr || !tr.artist || !tr.cover) continue;
      const primary = String(tr.artist).split(/[,&•xX×]/)[0].trim();
      if (!primary || primary.length < 2) continue;
      const key = primary.toLowerCase();
      if (!artistMap.has(key)) {
        artistMap.set(key, {
          name: primary,
          cover: tr.cover,
          seedTrack: tr.platform ? tr : null,
        });
      }
    }

    const entries = Array.from(artistMap.values());
    const buildStations = (list, colorOffset = 0) =>
      list.map((item, idx) => {
        const leftPeer = entries[(idx + 1 + colorOffset) % Math.max(1, entries.length)] || item;
        const rightPeer = entries[(idx + 2 + colorOffset) % Math.max(1, entries.length)] || item;
        const withNames = Array.from(
          new Set(
            [leftPeer.name, rightPeer.name, entries[(idx + 3 + colorOffset) % Math.max(1, entries.length)]?.name]
              .filter((n) => n && n !== item.name)
          )
        ).slice(0, 3);
        return {
          id: `radio_${colorOffset}_${idx}_${item.name}`,
          artist: item.name,
          color: palette[(idx + colorOffset) % palette.length],
          centerCover: item.cover,
          leftCover: leftPeer.cover,
          rightCover: rightPeer.cover,
          subtitle:
            withNames.length > 0
              ? `With ${withNames.join(', ')} and more`
              : `Non-stop ${item.name} radio`,
          seedTrack: item.seedTrack,
        };
      });

    const popList = entries.slice(0, 10);
    const recSeedNames = [
      ...relatedArtists.map((a) => (typeof a === 'string' ? a : a?.name)).filter(Boolean),
      ...(library.likedTracks || []).map((tr) => String(tr.artist || '').split(/[,&•]/)[0].trim()),
    ];
    const recEntries = [];
    const seenRec = new Set();
    for (const nm of recSeedNames) {
      const k = nm.toLowerCase();
      if (seenRec.has(k)) continue;
      const found = artistMap.get(k);
      if (found) {
        seenRec.add(k);
        recEntries.push(found);
      }
    }
    for (let i = entries.length - 1; i >= 0 && recEntries.length < 10; i--) {
      const e = entries[i];
      const k = e.name.toLowerCase();
      if (!seenRec.has(k)) {
        seenRec.add(k);
        recEntries.push(e);
      }
    }

    return {
      popularRadioStations: buildStations(popList, 0),
      recommendedStations: buildStations(recEntries.slice(0, 10), 1),
    };
  }, [unifiedTracks, homeAlbums, library.likedTracks, relatedArtists, hasUserPersonalHome, personalizedData]);

  // Lyrics timing & manual sync offset (exact timestamp clock + 0.15s crisp visual lead)
  const currentManualOffset = currentTrack ? Number(lyricOffsets[currentTrack.id] || 0) : 0;

  const adjustLyricOffset = (deltaSec) => {
    if (!currentTrack) return;
    setLyricOffsets((prev) => {
      const cur = Number(prev[currentTrack.id] || 0);
      const nextVal = Math.round((cur + deltaSec) * 2) / 2;
      return { ...prev, [currentTrack.id]: nextVal };
    });
  };

  const resetLyricOffset = () => {
    if (!currentTrack) return;
    setLyricOffsets((prev) => {
      const copy = { ...prev };
      delete copy[currentTrack.id];
      return copy;
    });
  };

  const activeLyricIdx = (() => {
    if (!lyricsData.synced.length) return -1;
    const effectiveClock = currentTime + 0.15 + currentManualOffset;
    let idx = -1;
    for (let i = 0; i < lyricsData.synced.length; i++) {
      if (effectiveClock >= lyricsData.synced[i].time) idx = i;
      else break;
    }
    return idx;
  })();

  useEffect(() => {
    if (!isFullscreenTheater || activeLyricIdx < 0) return;
    document.documentElement.scrollLeft = 0;
    document.body.scrollLeft = 0;
    const container = fsLyricsContainerRef.current;
    const lineEl = fsActiveLyricRef.current;
    if (container && lineEl) {
      const targetTop = lineEl.offsetTop - container.clientHeight * 0.42 + lineEl.clientHeight / 2;
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior: 'smooth',
      });
    }
  }, [activeLyricIdx, isFullscreenTheater]);

  const displayTime = scrubTime !== null ? scrubTime : currentTime;
  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (displayTime / duration) * 100)) : 0;

  const computeTimeFromPointer = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width || 1)));
    return ratio * (duration || 1);
  };

  const handleScrubPointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isScrubbingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_err) {}
    const nextSec = computeTimeFromPointer(e);
    setScrubTime(nextSec);
  };

  const handleScrubPointerMove = (e) => {
    if (!isScrubbingRef.current) return;
    setScrubTime(computeTimeFromPointer(e));
  };

  const handleScrubPointerUp = (e) => {
    if (!isScrubbingRef.current) return;
    isScrubbingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch (_err) {}
    const finalSec = computeTimeFromPointer(e);
    setScrubTime(null);
    seekTo(finalSec);
  };

  const platformDisplayName =
    currentTrack?.platform === 'spotify'
      ? 'Spotify'
      : currentTrack?.platform === 'apple'
        ? 'Apple Music'
        : currentTrack?.platform === 'youtube'
          ? 'YouTube'
          : currentTrack?.platform === 'local'
            ? 'Local'
            : currentTrack?.platform === 'tiktok'
              ? 'TikTok'
              : currentTrack?.platform === 'facebook'
                ? 'Facebook'
                : 'SoundCloud';

  const activePlaylist = activeNav.startsWith('playlist:')
    ? library.playlists.find((p) => `playlist:${p.id}` === activeNav)
    : null;

  // Toggle Queue button behavior: on >= 1280px toggles docked column, below 1280px opens slide-over drawer
  const handleQueueToggle = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1280) {
      setQueueDrawerOpen((v) => !v);
    } else {
      setShowQueuePanel((v) => !v);
    }
  };

  const handleSidebarToggle = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarDrawerMobile((v) => !v);
    } else {
      setSidebarOpenDesktop((prev) => {
        const next = !prev;
        if (!next) setSidebarHoverDesktop(false);
        return next;
      });
    }
  };

  const showRailTip = (e, label, sub = '') => {
    const rect = e.currentTarget.getBoundingClientRect();
    setRailTooltip({
      label,
      sub,
      y: Math.round(rect.top + rect.height / 2),
    });
  };

  const hideRailTip = () => setRailTooltip(null);

  // Reusable Sidebar Content (Icon-Only 68px Rail on Desktop >= 1024px; Clean Minimal Drawer on Mobile/Tablet < 1024px)
  const renderSidebarContent = (isRail = false) => {
    const adminUnreadChatCount = authState.isAdmin
      ? (adminData.chatThreads || []).reduce((sum, th) => sum + Number(th.unreadForAdmin || 0), 0)
      : 0;
    const sidebarChatBadgeCount = authState.isAdmin
      ? adminUnreadChatCount + adminChatUnread
      : adminChatUnread;

    const navItems = [
      { id: 'home', label: t.home, icon: Home },
      {
        id: 'community',
        label: language === 'en' ? 'Live Listeners' : 'Mọi người nghe gì',
        icon: Users,
        count: communityFeed.onlineCount > 0 ? communityFeed.onlineCount : 0,
        isLive: communityFeed.onlineCount > 0,
      },
      { id: 'discover', label: t.discover, icon: Compass },
      { id: 'search', label: t.search, icon: Search },
      { id: 'library', label: t.library, icon: Library },
      {
        id: 'liked',
        label: t.liked,
        icon: Heart,
        count: library.likedTracks.length,
      },
      {
        id: 'wrapped',
        label: 'Wrapped',
        icon: Sparkles,
      },
      ...(!isDesktopElectron
        ? [
            {
              id: 'downloads',
              label: t.downloads,
              icon: Download,
              count: library.downloads.length,
            },
          ]
        : []),
      {
        id: 'settings',
        label: t.settings,
        icon: Settings,
      },
      ...(authState.isAdmin
        ? [
            {
              id: 'admin',
              label: language === 'en' ? 'Admin Panel' : 'Quản trị Admin',
              icon: Shield,
              unreadBadge: adminUnreadChatCount,
            },
          ]
        : []),
    ];

    if (isRail) {
      return (
        <div
          onMouseLeave={hideRailTip}
          className="h-full flex flex-col justify-between select-none"
        >
          <div className="flex-1 w-full overflow-y-auto no-scrollbar flex flex-col items-center pt-4 pb-4">
            {/* Top Brand Icon (exact h-9 to match expanded sidebar) */}
            <div className="h-9 flex items-center justify-center shrink-0">
              <button
                onMouseEnter={(e) => showRailTip(e, 'CrossTune')}
                onMouseLeave={hideRailTip}
                onClick={() => {
                  hideRailTip();
                  setPlatformFilter('all');
                  navigateTo('home');
                }}
                className="w-9 h-9 rounded-[10px] hover:bg-[#1d1d21] flex items-center justify-center cursor-pointer transition-colors relative shrink-0"
              >
                <span className="relative inline-flex items-center justify-center w-[20px] h-[20px]">
                  <CrossTuneLogo className="w-[18px] h-[18px] text-[#ededed]" />
                  {noelMode && (
                    <SantaHatVector className="w-[20px] h-[15px] absolute -top-[10px] left-1/2 -translate-x-1/2 drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)] pointer-events-none" />
                  )}
                </span>
              </button>
            </div>

            {/* Primary Nav Icons (exact mt-5 space-y-1 & h-9 to match expanded sidebar) */}
            <nav className="mt-5 space-y-1 flex flex-col items-center w-full px-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                const subText =
                  item.isLive && item.count > 0
                    ? language === 'en'
                      ? `${item.count} live`
                      : `${item.count} trực tuyến`
                    : item.count > 0
                      ? `${item.count}`
                      : '';
                return (
                  <button
                    key={item.id}
                    onMouseEnter={(e) => showRailTip(e, item.label, subText)}
                    onMouseLeave={hideRailTip}
                    onClick={() => {
                      hideRailTip();
                      navigateTo(item.id);
                      if (item.id === 'search') {
                        setTimeout(() => tabSearchInputRef.current?.focus(), 60);
                      }
                    }}
                    className={`relative w-9 h-9 rounded-[9px] flex items-center justify-center transition-colors cursor-pointer ${
                      active
                        ? 'surface-active-nav text-[#ededed] shadow-sm'
                        : 'text-[#85858b] hover:text-[#ededed] hover:bg-[#19191c]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 ${
                        active ? 'text-[#ededed]' : item.isLive ? 'text-[#4cc38a]' : ''
                      }`}
                      strokeWidth={active ? 1.85 : 1.55}
                    />
                    {item.isLive && (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#4cc38a] ring-2 ring-[#0f0f10] animate-pulse" />
                    )}
                    {item.unreadBadge > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#ef4444] text-white text-[10px] font-bold flex items-center justify-center shadow">
                        {item.unreadBadge > 9 ? '9+' : item.unreadBadge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Compact Playlist Thumbnails / Icons (exact mt-5 pt-4 & h-9 rows to match expanded) */}
            <div className="mt-5 pt-4 border-t border-[rgba(237,237,237,0.08)] flex flex-col items-center w-full px-2">
              <div className="h-6 mb-2 flex items-center justify-center">
                <button
                  onMouseEnter={(e) =>
                    showRailTip(
                      e,
                      language === 'en' ? 'New playlist' : 'Tạo danh sách phát'
                    )
                  }
                  onMouseLeave={hideRailTip}
                  onClick={() => {
                    hideRailTip();
                    setPlaylistPickerTrack(null);
                    setShowNewPlaylistModal(true);
                  }}
                  className="w-6 h-6 rounded-[6px] bg-white/[0.04] hover:bg-[#232327] border border-white/[0.07] text-[#a1a1a6] hover:text-[#ededed] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                </button>
              </div>

              <div className="space-y-1 flex flex-col items-center w-full">
                {library.playlists.map((pl) => {
                  const active = activeNav === `playlist:${pl.id}`;
                  return (
                    <button
                      key={pl.id}
                      onMouseEnter={(e) =>
                        showRailTip(
                          e,
                          pl.name,
                          `${pl.tracks?.length || 0} ${language === 'en' ? 'tracks' : 'bài'}`
                        )
                      }
                      onMouseLeave={hideRailTip}
                      onClick={() => {
                        hideRailTip();
                        navigateTo(`playlist:${pl.id}`);
                      }}
                      className={`relative w-9 h-9 rounded-[8px] overflow-hidden flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        active
                          ? 'ring-2 ring-[#e5884b] bg-[#232327]'
                          : 'opacity-85 hover:opacity-100 bg-[#1b1b1e] border border-white/[0.07]'
                      }`}
                    >
                      {pl.cover ? (
                        <img src={pl.cover} alt={pl.name} className="w-full h-full object-cover" />
                      ) : (
                        <ListMusic className="w-4 h-4 text-[#a1a1a6]" strokeWidth={1.5} />
                      )}
                    </button>
                  );
                })}

                {spotifyPlaylists.slice(0, 5).map((spPl) => {
                  const active = activeNav === `sp_playlist:${spPl.spotifyPlaylistId}`;
                  return (
                    <button
                      key={spPl.id}
                      onMouseEnter={(e) => showRailTip(e, spPl.title, 'Spotify')}
                      onMouseLeave={hideRailTip}
                      onClick={() => {
                        hideRailTip();
                        openSpotifyPlaylist(spPl);
                      }}
                      className={`relative w-9 h-9 rounded-[8px] overflow-hidden flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        active
                          ? 'ring-2 ring-[#4cc38a] bg-[#232327]'
                          : 'opacity-85 hover:opacity-100 bg-[#1b1b1e] border border-white/[0.07]'
                      }`}
                    >
                      {spPl.cover ? (
                        <img src={spPl.cover} alt={spPl.title} className="w-full h-full object-cover" />
                      ) : (
                        <span className="w-2 h-2 rounded-full bg-[#4cc38a]" />
                      )}
                      <span className="absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full bg-[#4cc38a] ring-1 ring-black/80" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Rail Footer: Vertical 3-button stack (matches expanded sidebar 1:1 so 0px vertical shift on hover!) */}
          <div className="px-2 py-3 border-t border-[rgba(237,237,237,0.08)] flex flex-col items-center gap-2 w-full shrink-0">
            <button
              onMouseEnter={(e) =>
                showRailTip(
                  e,
                  language === 'en' ? 'Chat with Admin' : 'Chat với Admin',
                  language === 'en' ? 'Saved · Quick reply' : 'Lưu tin nhắn · Phản hồi nhanh'
                )
              }
              onMouseLeave={hideRailTip}
              onClick={() => {
                hideRailTip();
                if (authState.isAdmin && adminUnreadChatCount > 0) {
                  setAdminTab('chat');
                  navigateTo('admin');
                } else {
                  setAdminChatUnread(0);
                  prevAdminChatUnreadRef.current = 0;
                  setShowAdminChat((v) => !v);
                }
              }}
              className="relative w-9 h-9 rounded-[10px] bg-[#38bdf8]/12 hover:bg-[#38bdf8]/22 border border-[#38bdf8]/30 text-[#7dd3fc] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <MessageCircle className="w-4 h-4" strokeWidth={1.85} />
              {sidebarChatBadgeCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#ef4444] text-white text-[10px] font-bold flex items-center justify-center shadow animate-pulse">
                  {sidebarChatBadgeCount > 9 ? '9+' : sidebarChatBadgeCount}
                </span>
              )}
            </button>
            <button
              onMouseEnter={(e) =>
                showRailTip(
                  e,
                  language === 'en' ? 'Rate & Feedback' : 'Góp ý & Đánh giá',
                  language === 'en' ? 'Report bug to Admin' : 'Báo lỗi cho Admin'
                )
              }
              onMouseLeave={hideRailTip}
              onClick={() => {
                hideRailTip();
                openSatisfactionFeedback('ask');
              }}
              className="w-9 h-9 rounded-[10px] bg-[#e5884b]/12 hover:bg-[#e5884b]/22 border border-[#e5884b]/30 text-[#e5884b] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <MessageSquareQuote className="w-4 h-4" strokeWidth={1.85} />
            </button>
            <button
              onMouseEnter={(e) =>
                showRailTip(
                  e,
                  language === 'en' ? 'Buy me a Coffee' : 'Ủng hộ CrossTune',
                  language === 'en' ? 'Support developer' : 'Mời 1 ly cà phê'
                )
              }
              onMouseLeave={hideRailTip}
              onClick={() => {
                hideRailTip();
                setDonateTab(language === 'en' ? 'bmc' : 'vietqr');
                setShowDonateModal(true);
              }}
              className="w-9 h-9 rounded-[10px] bg-[#f5b951]/12 hover:bg-[#f5b951]/22 border border-[#f5b951]/30 text-[#f5b951] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Coffee className="w-4 h-4" strokeWidth={1.85} />
            </button>

            <div className="h-9 flex items-center justify-center w-full shrink-0">
              {authState.user ? (
                <button
                  onMouseEnter={(e) =>
                    showRailTip(
                      e,
                      profileDisplayName || authState.user.name,
                      authState.isAdmin
                        ? 'Admin'
                        : authState.isSupporter
                          ? 'Supporter'
                          : language === 'en'
                            ? 'Account'
                            : 'Tài khoản'
                    )
                  }
                  onMouseLeave={hideRailTip}
                  onClick={() => {
                    hideRailTip();
                    setSettingsTab('account');
                    navigateTo('settings');
                  }}
                  className="cursor-pointer group"
                >
                  <div
                    className={
                      authState.isAdmin
                        ? 'p-[1.5px] rounded-full bg-gradient-to-tr from-[#f59e0b] via-[#fde68a] to-[#ef4444]'
                        : authState.isSupporter
                          ? 'p-[1.5px] rounded-full bg-gradient-to-tr from-[#059669] via-[#4ade80] to-[#22c55e]'
                          : ''
                    }
                  >
                    {profileAvatar || authState.user.picture ? (
                      <img
                        src={profileAvatar || authState.user.picture}
                        alt={profileDisplayName || authState.user.name}
                        className="w-7 h-7 rounded-full object-cover border border-[rgba(237,237,237,0.16)] group-hover:border-[#e5884b] transition-colors"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-[#232325] border border-[rgba(237,237,237,0.12)] flex items-center justify-center text-[12px] font-medium text-[#ededed]">
                        {(profileDisplayName || authState.user.name || 'G')[0].toUpperCase()}
                      </div>
                    )}
                  </div>
                </button>
              ) : (
                <button
                  onMouseEnter={(e) =>
                    showRailTip(
                      e,
                      language === 'en' ? 'Sign in with Google' : 'Đăng nhập Google'
                    )
                  }
                  onMouseLeave={hideRailTip}
                  onClick={() => {
                    hideRailTip();
                    handleGoogleLogin();
                  }}
                  className="w-9 h-9 rounded-[9px] surface-raised hover:bg-[#2a2a2e] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <GoogleGLogo className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    // Clean Minimal Mobile / Tablet Slide-Over Drawer (< 1024px)
    return (
      <div className="h-full flex flex-col justify-between select-none">
        <div className="flex-1 overflow-y-auto custom-scrollbar px-3.5 pt-4 pb-4">
          <div className="h-9 flex items-center justify-between px-1">
            <button
              onClick={() => {
                setPlatformFilter('all');
                navigateTo('home');
              }}
              className="flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline-none relative"
            >
              <span className="relative inline-flex items-center justify-center w-[20px] h-[20px]">
                <CrossTuneLogo className="w-[18px] h-[18px] text-[#ededed]" />
                {noelMode && (
                  <SantaHatVector className="w-[20px] h-[15px] absolute -top-[10px] left-1/2 -translate-x-1/2 drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)] pointer-events-none" />
                )}
              </span>
              <span className="text-[16px] font-medium tracking-tight text-[#ededed]">
                CrossTune
              </span>
            </button>
            <button
              onClick={handleSidebarToggle}
              title={
                sidebarOpenDesktop
                  ? language === 'en'
                    ? 'Collapse sidebar to icons'
                    : 'Thu gọn thanh bên về icon'
                  : language === 'en'
                    ? 'Pin full sidebar open'
                    : 'Ghim mở rộng thanh bên'
              }
              className={`w-7 h-7 rounded-[6px] transition-colors flex items-center justify-center cursor-pointer ${
                sidebarOpenDesktop
                  ? 'text-[#e5884b] bg-[#e5884b]/12 hover:bg-[#e5884b]/20'
                  : 'text-[#85858b] hover:text-[#ededed] hover:bg-[#232325]'
              }`}
            >
              <PanelLeft className="hidden lg:block w-4 h-4" strokeWidth={1.6} />
              <X className="lg:hidden w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          <nav className="mt-5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigateTo(item.id)}
                  className={`w-full h-9 flex items-center justify-between px-2.5 rounded-[8px] text-[13.5px] transition-colors cursor-pointer ${
                    active
                      ? 'surface-active-nav text-[#ededed] font-medium'
                      : 'text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#19191b]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#ededed]' : item.isLive ? 'text-[#4cc38a]' : 'text-[#85858b]'
                      }`}
                      strokeWidth={1.5}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.isLive && item.count > 0 && (
                    <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-full bg-[#4cc38a]/15 text-[#4cc38a] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a] animate-pulse" />
                      {item.count}
                    </span>
                  )}
                  {item.unreadBadge > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#ef4444] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      {item.unreadBadge > 9 ? '9+' : item.unreadBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-5 pt-4 border-t border-[rgba(237,237,237,0.08)]">
            <div className="flex items-center justify-between px-2.5 mb-2">
              <span className="text-[11px] font-mono text-[#85858b]">{t.playlistsLabel}</span>
              <button
                onClick={() => {
                  setSidebarDrawerMobile(false);
                  setPlaylistPickerTrack(null);
                  setShowNewPlaylistModal(true);
                }}
                className="w-6 h-6 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
            <div className="space-y-1">
              {library.playlists.map((pl) => {
                const active = activeNav === `playlist:${pl.id}`;
                return (
                  <div
                    key={pl.id}
                    onClick={() => navigateTo(`playlist:${pl.id}`)}
                    className={`group w-full h-9 flex items-center justify-between gap-1.5 px-2.5 rounded-[8px] text-[13.5px] transition-colors cursor-pointer ${
                      active
                        ? 'surface-active-nav text-[#ededed] font-medium'
                        : 'text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#19191b]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0 flex-1">
                      {pl.cover ? (
                        <img
                          src={pl.cover}
                          alt=""
                          className="w-5 h-5 rounded-[4px] object-cover shrink-0"
                        />
                      ) : (
                        <ListMusic className="w-4 h-4 shrink-0 text-[#85858b]" strokeWidth={1.5} />
                      )}
                      <span className="truncate">{pl.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deletePlaylist(pl.id);
                      }}
                      className="w-6 h-6 rounded-[6px] text-[#85858b] hover:text-[#ef5b5b] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}

              {spotifyPlaylists.slice(0, 5).map((spPl) => {
                const active = activeNav === `sp_playlist:${spPl.spotifyPlaylistId}`;
                return (
                  <button
                    key={spPl.id}
                    onClick={() => openSpotifyPlaylist(spPl)}
                    className={`w-full h-9 flex items-center gap-2.5 px-2.5 rounded-[8px] text-[13.5px] transition-colors cursor-pointer ${
                      active
                        ? 'surface-active-nav text-[#ededed] font-medium'
                        : 'text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#19191b]'
                    }`}
                  >
                    {spPl.cover ? (
                      <img
                        src={spPl.cover}
                        alt=""
                        className="w-5 h-5 rounded-[4px] object-cover shrink-0"
                      />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a] shrink-0" />
                    )}
                    <span className="truncate">{spPl.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-2.5 py-3 border-t border-[rgba(237,237,237,0.08)] flex flex-col gap-2 shrink-0">
          <button
            onClick={() => {
              setSidebarDrawerMobile(false);
              if (authState.isAdmin && adminUnreadChatCount > 0) {
                setAdminTab('chat');
                navigateTo('admin');
              } else {
                setAdminChatUnread(0);
                prevAdminChatUnreadRef.current = 0;
                setShowAdminChat(true);
              }
            }}
            className="relative w-full h-9 px-2.5 rounded-[10px] bg-[#38bdf8]/10 hover:bg-[#38bdf8]/18 border border-[#38bdf8]/30 flex items-center gap-2.5 text-left transition-colors cursor-pointer shrink-0"
          >
            <MessageCircle className="w-4 h-4 text-[#7dd3fc] shrink-0" strokeWidth={1.85} />
            <span className="text-[12.5px] font-medium text-[#7dd3fc] truncate flex-1">
              {language === 'en' ? 'Chat with Admin' : 'Chat với Admin'}
            </span>
            {sidebarChatBadgeCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#ef4444] text-white text-[10px] font-bold flex items-center justify-center shrink-0 animate-pulse">
                {sidebarChatBadgeCount > 9 ? '9+' : sidebarChatBadgeCount}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setSidebarDrawerMobile(false);
              openSatisfactionFeedback('ask');
            }}
            className="w-full h-9 px-2.5 rounded-[10px] bg-[#e5884b]/10 hover:bg-[#e5884b]/18 border border-[#e5884b]/30 flex items-center gap-2.5 text-left transition-colors cursor-pointer shrink-0"
          >
            <MessageSquareQuote className="w-4 h-4 text-[#e5884b] shrink-0" strokeWidth={1.85} />
            <span className="text-[12.5px] font-medium text-[#e5884b] truncate flex-1">
              {language === 'en' ? 'Rate & Feedback' : 'Góp ý & Đánh giá'}
            </span>
          </button>
          <button
            onClick={() => {
              setSidebarDrawerMobile(false);
              setDonateTab(language === 'en' ? 'bmc' : 'vietqr');
              setShowDonateModal(true);
            }}
            className="w-full h-9 px-2.5 rounded-[10px] bg-[#f5b951]/10 hover:bg-[#f5b951]/18 border border-[#f5b951]/30 flex items-center gap-2.5 text-left transition-colors cursor-pointer shrink-0"
          >
            <Coffee className="w-4 h-4 text-[#f5b951] shrink-0" strokeWidth={1.85} />
            <span className="text-[12.5px] font-medium text-[#f5b951] truncate flex-1">
              {language === 'en' ? 'Buy me a Coffee' : 'Ủng hộ CrossTune'}
            </span>
          </button>
          {authState.user ? (
            <div className="h-9 flex items-center justify-between gap-2 px-1">
              <button
                onClick={() => {
                  setSidebarDrawerMobile(false);
                  setSettingsTab('account');
                  navigateTo('settings');
                }}
                className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
              >
                <div
                  className={
                    authState.isAdmin
                      ? 'p-[1.5px] rounded-full bg-gradient-to-tr from-[#f59e0b] via-[#fde68a] to-[#ef4444] shrink-0'
                      : authState.isSupporter
                        ? 'p-[1.5px] rounded-full bg-gradient-to-tr from-[#059669] via-[#4ade80] to-[#22c55e] shrink-0'
                        : 'shrink-0'
                  }
                >
                  {profileAvatar || authState.user.picture ? (
                    <img
                      src={profileAvatar || authState.user.picture}
                      alt={profileDisplayName || authState.user.name}
                      className="w-7 h-7 rounded-full object-cover border border-[rgba(237,237,237,0.16)] shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-[#232325] flex items-center justify-center text-[12px] font-medium text-[#ededed] shrink-0">
                      {(profileDisplayName || authState.user.name || 'G')[0].toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-[13px] font-semibold truncate ${
                      authState.isAdmin
                        ? 'name-shimmer-admin'
                        : authState.isSupporter
                          ? 'name-shimmer-supporter'
                          : authState.isContributor
                            ? 'name-shimmer-contributor'
                            : 'text-[#ededed]'
                    }`}
                  >
                    {profileDisplayName || authState.user.name}
                  </div>
                  <div className="text-[10.5px] truncate mt-0.5 flex items-center gap-1">
                    {authState.isAdmin ? (
                      <span className="text-[#fcd34d]">Admin</span>
                    ) : authState.isSupporter ? (
                      <span className="text-[#4ade80]">✦ Supporter</span>
                    ) : authState.isContributor ? (
                      <span className="text-[#a78bfa]">✦ Người đóng góp</span>
                    ) : (
                      <span className="text-[#4cc38a]">● Đã đồng bộ</span>
                    )}
                  </div>
                </div>
              </button>
              <button
                onClick={handleGoogleLogout}
                className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ef5b5b] flex items-center justify-center cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
          ) : (
            <button
              onClick={handleGoogleLogin}
              className="w-full h-9 px-3 rounded-[8px] surface-raised text-[13px] font-medium text-[#ededed] flex items-center justify-center gap-2 cursor-pointer"
            >
              <GoogleGLogo className="w-4 h-4 shrink-0" />
              <span>{language === 'en' ? 'Sign in' : 'Đăng nhập'}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  // Reusable Queue Panel Content (with Auto-Radio Related Queue & Related Artists Strip)
  const renderQueueContent = (isDrawer = false) => (
    <div className="h-full flex flex-col min-h-0">
      <div className="h-12 px-3.5 border-b border-[rgba(237,237,237,0.08)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[14px] font-medium text-[#ededed]">{t.upNext}</span>
          <span className="text-[12px] font-mono tabular-nums text-[#85858b]">
            {queue.length}
          </span>
          {isLoadingRelated && (
            <Loader2 className="w-3.5 h-3.5 text-[#e5884b] animate-spin" />
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              const nextVal = !autoRadio;
              setAutoRadio(nextVal);
              if (nextVal && currentTrack) {
                refreshRelatedQueue(currentTrack, { mode: 'replace_auto', silent: false });
              } else {
                showToast(
                  nextVal
                    ? 'Đã bật tự động gợi ý nhạc liên quan'
                    : 'Đã tắt tự động gợi ý nhạc liên quan'
                );
              }
            }}
            title="Tự động nạp nhạc & nghệ sĩ liên quan tới bài đang nghe"
            className={`h-7 px-2 rounded-[6px] text-[11px] font-mono inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
              autoRadio
                ? 'bg-[#232325] border-[#e5884b]/45 text-[#ededed]'
                : 'bg-transparent border-[rgba(237,237,237,0.08)] text-[#85858b] hover:text-[#ededed]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                autoRadio ? 'bg-[#e5884b]' : 'bg-[#85858b]'
              }`}
            />
            <span>Auto</span>
          </button>

          {currentTrack && (
            <button
              onClick={() =>
                refreshRelatedQueue(currentTrack, { mode: 'replace_auto', silent: false })
              }
              title="Làm mới danh sách gợi ý theo bài đang nghe"
              className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors flex items-center justify-center cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoadingRelated ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
            </button>
          )}

          <button
            onClick={() => {
              setQueue((q) => [...q].sort(() => Math.random() - 0.5));
              showToast('Đã trộn thứ tự hàng đợi');
            }}
            title="Trộn hàng đợi"
            className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors flex items-center justify-center cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
          {queue.length > 0 && (
            <button
              onClick={() => {
                setAutoRadio(false);
                setQueue([]);
              }}
              title="Xoá hàng đợi"
              className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          )}
          {isDrawer && (
            <button
              onClick={() => setQueueDrawerOpen(false)}
              title="Đóng"
              className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      {/* Related Artists Quick Chips */}
      {relatedArtists.length > 0 && (
        <div className="px-3.5 py-2.5 border-b border-[rgba(237,237,237,0.06)] shrink-0">
          <div className="text-[11px] font-mono text-[#85858b] mb-1.5">{t.relatedArtists}</div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {relatedArtists.slice(0, 7).map((artName) => (
              <button
                key={artName}
                onClick={() => {
                  setSearchQuery(artName);
                  executeSearch(artName, 'all');
                }}
                className="h-6 px-2 rounded-[5px] bg-[#19191b] hover:bg-[#232325] border border-[rgba(237,237,237,0.08)] text-[11px] text-[#a1a1a6] hover:text-[#ededed] whitespace-nowrap transition-colors cursor-pointer"
              >
                {artName}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1 min-h-0">
        {queue.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-3">
            <p className="text-[13px] text-[#85858b]">
              {isLoadingRelated
                ? 'Đang phân tích bài đang nghe và nạp nhạc liên quan...'
                : 'Hàng đợi đang trống.'}
            </p>
            {currentTrack && !isLoadingRelated && (
              <button
                onClick={() => {
                  setAutoRadio(true);
                  refreshRelatedQueue(currentTrack, { mode: 'replace_auto', silent: false });
                }}
                className="h-8 px-3 rounded-[7px] surface-raised text-[12px] text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Gợi ý nhạc liên quan</span>
              </button>
            )}
          </div>
        ) : (
          queue.map((item, idx) => (
            <div
              key={`${item.id}_${idx}`}
              onClick={() => {
                const remaining = queue.filter((_, i) => i !== idx);
                setQueue(remaining);
                playTrack(item, 'keep_existing_queue');
              }}
              className="group py-1.5 min-h-[56px] flex items-center justify-between gap-2.5 px-2 rounded-[8px] hover:bg-[#1e1e21] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-10 h-10 rounded-[6px] overflow-hidden shrink-0 bg-[#232325] border border-[rgba(237,237,237,0.08)]">
                  <img
                    src={item.cover}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Play className="w-3.5 h-3.5 text-[#ededed] fill-current ml-0.5" />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[#ededed] truncate">
                    {item.title}
                  </div>
                  <div className="text-[12px] text-[#85858b] truncate flex items-center gap-1.5">
                    <span className="truncate">{item.artist}</span>
                    {item.userQueued && (
                      <span className="text-[10px] font-mono text-[#e5884b] shrink-0">· Đã thêm</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0" title={item.platform}>
                <PlatformSquareBadge platform={item.platform} size="md" />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setQueue((q) => q.filter((_, i) => i !== idx));
                  }}
                  title="Bỏ khỏi hàng đợi"
                  className="w-0 opacity-0 overflow-hidden group-hover:w-6 group-hover:opacity-100 h-6 rounded-[5px] text-[#85858b] hover:text-[#e5484d] hover:bg-[#232325] transition-[width,opacity,color] duration-150 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  // Reusable Track List Table (Strictly aligned columns, uniform 48px row height, responsive breakpoints)
  const renderTrackTable = (
    tracksList,
    contextQueue = tracksList,
    emptyText = 'Chưa có bài hát nào trong mục này'
  ) => {
    if (!tracksList || tracksList.length === 0) {
      return (
        <div className="surface-card rounded-[12px] py-12 px-4 text-center text-[13px] text-[#85858b]">
          {emptyText}
        </div>
      );
    }
    return (
      <div className="surface-card rounded-[12px] overflow-hidden">
        <table className="w-full text-left border-collapse table-fixed">
          <thead className="hidden sm:table-header-group">
            <tr className="h-11 border-b border-[rgba(237,237,237,0.08)] text-[12.5px] font-medium text-[#85858b]">
              <th className="pl-4 pr-2 w-11 font-medium">#</th>
              <th className="px-2 font-medium">Track</th>
              <th className="px-2 font-medium w-[21%] hidden md:table-cell">Artist</th>
              <th
                className={`px-2 font-medium w-[17%] ${
                  showQueuePanel ? 'hidden 2xl:table-cell' : 'hidden xl:table-cell'
                }`}
              >
                Album
              </th>
              <th className="px-2 w-16 font-medium text-center">Source</th>
              <th className="pl-2 pr-4 w-[76px] font-medium text-right">Time</th>
              <th className="pl-3 pr-4 w-[124px] sm:w-[152px] font-medium text-right whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgba(237,237,237,0.05)] text-[15px]">
            {tracksList.map((track, idx) => {
              const active = currentTrack?.id === track.id;
              const liked = isLiked(track.id);
              return (
                <tr
                  key={`${track.id}_${idx}`}
                  onPointerDown={() => preResolveTrack(track)}
                  onMouseEnter={() => preResolveTrack(track)}
                  onClick={() => playTrack(track, contextQueue)}
                  className={`group h-[66px] sm:h-[60px] cursor-pointer transition-colors ${
                    active ? 'bg-[#232325]' : 'hover:bg-[#1e1e21]'
                  }`}
                >
                  <td className="hidden sm:table-cell pl-4 pr-2 w-11 text-[13px] font-mono tabular-nums text-[#85858b]">
                    {active ? (
                      <EqualizerMini playing={isPlaying} />
                    ) : (
                      String(idx + 1).padStart(2, '0')
                    )}
                  </td>
                  <td className="pl-3.5 sm:pl-2 pr-2 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-11 h-11 sm:w-10 sm:h-10 rounded-[7px] shrink-0 bg-[#232325] border border-[rgba(237,237,237,0.08)]">
                        <img
                          src={
                            track.cover ||
                            'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=300&q=80'
                          }
                          alt={track.title}
                          loading="lazy"
                          decoding="async"
                          onError={(ev) => {
                            if (ev.currentTarget.dataset.fallbackApplied) return;
                            ev.currentTarget.dataset.fallbackApplied = '1';
                            ev.currentTarget.src = '/icon-192.png';
                          }}
                          className="w-full h-full object-cover rounded-[7px]"
                        />
                        <span className="sm:hidden absolute -bottom-1 -right-1 rounded-[5px] ring-2 ring-[#19191b] scale-[0.74] origin-bottom-right pointer-events-none">
                          <PlatformSquareBadge platform={track.platform} size="sm" />
                        </span>
                        <span className="absolute inset-0 rounded-[7px] bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          {active && isPlaying ? (
                            <Pause className="w-4 h-4 text-[#ededed] fill-current" />
                          ) : (
                            <Play className="w-4 h-4 text-[#ededed] fill-current" />
                          )}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`truncate text-[14.5px] font-medium leading-snug ${
                            active ? 'text-[#e5884b]' : 'text-[#ededed]'
                          }`}
                        >
                          {track.title}
                        </div>
                        <div className="text-[12.5px] text-[#85858b] truncate md:hidden mt-0.5 flex items-center gap-1.5">
                          <span className="truncate">{track.artist}</span>
                          <span className="sm:hidden shrink-0 font-mono text-[11.5px] opacity-75">
                            · {track.time || formatTime(track.duration)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 text-[13.5px] text-[#a1a1a6] truncate hidden md:table-cell">
                    {track.artist}
                  </td>
                  <td
                    className={`px-2 text-[13.5px] text-[#85858b] truncate ${
                      showQueuePanel ? 'hidden 2xl:table-cell' : 'hidden xl:table-cell'
                    }`}
                  >
                    {track.album || 'Single'}
                  </td>
                  <td className="hidden sm:table-cell px-2 text-center">
                    <span title={track.platform} className="inline-flex justify-center">
                      <PlatformSquareBadge platform={track.platform} size="md" />
                    </span>
                  </td>
                  <td className="hidden sm:table-cell pl-2 pr-4 text-[13px] font-mono tabular-nums text-[#85858b] text-right">
                    {track.time || formatTime(track.duration)}
                  </td>
                  <td
                    className="pl-3 pr-3.5 sm:pr-4 w-[124px] sm:w-[152px] text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-1 sm:gap-1.5">
                      <button
                        onClick={(e) => addToQueue(track, e)}
                        title="Thêm vào hàng đợi"
                        className="hidden sm:inline-flex w-7 h-7 rounded-[6px] hover:bg-[#2a2a2f] text-[#85858b] hover:text-[#ededed] items-center justify-center transition-colors cursor-pointer"
                      >
                        <ListPlus className="w-4 h-4" strokeWidth={1.6} />
                      </button>
                      {!isDesktopElectron && (
                        <button
                          onClick={(e) => downloadTrackOffline(track, e)}
                          title={
                            isDownloaded(track.id)
                              ? 'Đã tải MP3 offline'
                              : language === 'en'
                                ? 'Download track'
                                : 'Tải nhạc xuống'
                          }
                          className={`inline-flex w-7 h-7 rounded-[6px] hover:bg-[#232325] transition-colors items-center justify-center cursor-pointer ${
                            isDownloaded(track.id)
                              ? 'text-[#4cc38a]'
                              : downloadingIds[track.id]
                                ? 'text-[#e5884b]'
                                : 'text-[#85858b] hover:text-[#ededed]'
                          }`}
                        >
                          {downloadingIds[track.id] ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : isDownloaded(track.id) ? (
                            <Check className="w-4 h-4" strokeWidth={1.85} />
                          ) : (
                            <Download className="w-4 h-4" strokeWidth={1.6} />
                          )}
                        </button>
                      )}
                      <button
                        onClick={(e) => toggleLike(track, e)}
                        title="Yêu thích"
                        className={`w-7 h-7 rounded-[6px] hover:bg-[#232325] transition-colors inline-flex items-center justify-center cursor-pointer ${
                          liked ? 'text-[#e5484d]' : 'text-[#85858b] hover:text-[#ededed]'
                        }`}
                      >
                        <Heart
                          className="w-4 h-4"
                          strokeWidth={1.6}
                          fill={liked ? 'currentColor' : 'none'}
                        />
                      </button>
                      {activeNav === 'downloads' ? (
                        <button
                          onClick={(e) => removeOfflineTrack(track, e)}
                          title="Xóa tệp MP3 offline"
                          className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#e5484d] hover:bg-[#232325] transition-colors inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.6} />
                        </button>
                      ) : (
                        <button
                          onClick={() => setPlaylistPickerTrack(track)}
                          title="Thêm vào Playlist hoặc Queue"
                          className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors inline-flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-4 h-4" strokeWidth={1.6} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  // Fullscreen YouTube MV Cinema helpers (promotes the live playing YouTube deck with zero desync)
  const canWatchMv = Boolean(
    currentTrack && (currentTrack.platform === 'youtube' || activeEngine === 'youtube')
  );

  const resetMvIdleTimer = useCallback(() => {
    setMvHudVisible(true);
    if (mvIdleTimerRef.current) clearTimeout(mvIdleTimerRef.current);
    mvIdleTimerRef.current = setTimeout(() => {
      setMvHudVisible(false);
    }, 3200);
  }, []);

  const openMvMode = useCallback(() => {
    if (!currentTrack) return;
    if (isFullscreenTheater) {
      setIsFullscreenTheater(false);
      setFsPhase('closed');
    }
    const d = activeDeckRef.current;
    setActiveDeck(d);

    // If currently playing via native <audio> (e.g. Mobile Background Audio), seamlessly switch to YouTube MV at the same timestamp!
    const targetVid = bgMvVideoId || currentTrack.videoId || (currentTrack.platform === 'youtube' ? currentTrack.rawId : null);
    if (deckEnginesRef.current[d] !== 'youtube' && targetVid) {
      const resumeAt = Math.max(0, currentTimeRef.current || 0);
      const audioEl = audioDecksRef.current[d];
      if (audioEl) {
        audioEl.pause();
        audioEl.removeAttribute('src');
      }
      deckEnginesRef.current[d] = 'youtube';
      setActiveEngine('youtube');
      targetSeekOnReadyRef.current = resumeAt;
      const ytEl = ytDecksRef.current[d];
      if (ytEl && ytDecksReadyRef.current[d]) {
        ytEl.loadVideoById({ videoId: targetVid, startSeconds: Math.floor(resumeAt), suggestedQuality: 'hd1080' });
      } else {
        pendingYtDecksRef.current[d] = targetVid;
      }
    }

    setIsMvMode(true);
    resetMvIdleTimer();
    try {
      ytDecksRef.current[d]?.setPlaybackQuality?.('hd1080');
    } catch (_e) {}
  }, [bgMvVideoId, currentTrack, isFullscreenTheater, resetMvIdleTimer]);

  const closeMvMode = useCallback(() => {
    setIsMvMode(false);
    if (mvIdleTimerRef.current) clearTimeout(mvIdleTimerRef.current);
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    const d = activeDeckRef.current;
    try {
      ytDecksRef.current[d]?.setPlaybackQuality?.('small');
    } catch (_e) {}
  }, []);

  useEffect(() => {
    if (!isMvMode) return;
    if (activeEngine !== 'youtube' && currentTrack?.platform !== 'youtube') {
      closeMvMode();
    }
  }, [activeEngine, closeMvMode, currentTrack?.platform, isMvMode]);

  useEffect(() => {
    if (!isMvMode) return;
    const onKey = (e) => {
      if (e.key === 'Escape') closeMvMode();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeMvMode, isMvMode]);

  return (
    <div className="fixed inset-0 bg-[#141415] text-[#ededed] w-full overflow-hidden flex flex-col">
      {/* Native Desktop Titlebar (Graphite #0f0f10, hidden 100% in Fullscreen / MV Cinema) */}
      {isDesktopElectron && (!isFullscreenTheater || fsPhase === 'exiting') && !isMvMode && (
        <div
          style={{ WebkitAppRegion: 'drag' }}
          className="h-8 shrink-0 bg-[#0f0f10] border-b border-[rgba(237,237,237,0.08)] pl-3 flex items-center justify-between select-none z-50"
        >
          <div className="flex items-center gap-2">
            <CrossTuneLogo className="w-3.5 h-3.5 text-[#ededed]" />
            <span className="text-[12px] font-mono text-[#85858b]">CrossTune</span>
          </div>
          <div style={{ WebkitAppRegion: 'no-drag' }} className="flex items-center h-full">
            <button
              onClick={() => window.crosstuneDesktop?.minimize?.()}
              title="Minimize"
              className="h-full px-3.5 text-[#85858b] hover:text-[#ededed] hover:bg-[#19191b] transition-colors flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
            <button
              onClick={() => window.crosstuneDesktop?.toggleMaximize?.()}
              title="Maximize"
              className="h-full px-3.5 text-[#85858b] hover:text-[#ededed] hover:bg-[#19191b] transition-colors flex items-center justify-center cursor-pointer"
            >
              <Square className="w-3 h-3" strokeWidth={1.5} />
            </button>
            <button
              onClick={() => window.crosstuneDesktop?.close?.()}
              title="Close"
              className="h-full px-3.5 text-[#85858b] hover:text-white hover:bg-[#e5484d] transition-colors flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}

      {/* Persistent Dual YouTube Decks — invisible in Audio mode, promoted to Fullscreen HD MV Cinema when isMvMode=true */}
      <div
        onMouseMove={isMvMode ? resetMvIdleTimer : undefined}
        onTouchStart={isMvMode ? resetMvIdleTimer : undefined}
        className={
          isMvMode
            ? `fixed inset-0 z-[105] bg-[#050506] flex items-center justify-center overflow-hidden select-none ${
                mvHudVisible ? 'cursor-default' : 'cursor-none'
              }`
            : 'fixed bottom-2 right-2 w-[200px] h-[120px] opacity-[0.01] z-0 pointer-events-none overflow-hidden'
        }
      >
        <div
          className={
            isMvMode
              ? activeDeck === 0
                ? 'w-full h-full max-w-[100vw] max-h-[100vh] flex items-center justify-center'
                : 'hidden'
              : 'w-full h-full'
          }
        >
          <div id="yt-deck-0" className="w-full h-full" />
        </div>
        <div
          className={
            isMvMode
              ? activeDeck === 1
                ? 'w-full h-full max-w-[100vw] max-h-[100vh] flex items-center justify-center'
                : 'hidden'
              : 'w-full h-full'
          }
        >
          <div id="yt-deck-1" className="w-full h-full" />
        </div>

        {/* Click-to-toggle HUD / Play overlay & Cinema Controls when watching MV */}
        {isMvMode && currentTrack && (
          <>
            {/* Invisible tap layer to toggle HUD / play-pause */}
            <div
              onClick={() => {
                if (!mvHudVisible) {
                  resetMvIdleTimer();
                } else {
                  togglePlayPause();
                  resetMvIdleTimer();
                }
              }}
              className="absolute inset-0 z-10"
            />

            {/* Top Cinema Bar (Auto-hides after 3.2s idle) */}
            <div
              className={`absolute top-0 inset-x-0 z-20 px-4 sm:px-8 pt-4 sm:pt-6 pb-12 bg-gradient-to-b from-black/85 via-black/45 to-transparent flex items-center justify-between gap-3 transition-[opacity,transform] duration-350 ${
                mvHudVisible
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 -translate-y-4 pointer-events-none'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ff0033]/20 border border-[#ff0033]/40 text-[#ff4d6d] text-[11px] font-semibold shrink-0">
                  <Film className="w-3.5 h-3.5" />
                  MV HD
                </span>
                <div className="min-w-0">
                  <div className="text-[14px] sm:text-[16px] font-semibold text-white truncate">
                    {currentTrack.title}
                  </div>
                  <div className="text-[12px] text-white/65 truncate">{currentTrack.artist}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (document.fullscreenElement) {
                      document.exitFullscreen?.().catch(() => {});
                    } else {
                      document.documentElement.requestFullscreen?.().catch(() => {});
                    }
                    resetMvIdleTimer();
                  }}
                  title={language === 'en' ? 'Browser fullscreen' : 'Toàn màn hình trình duyệt'}
                  className="h-9 px-3 rounded-[9px] bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-[12px] text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {language === 'en' ? 'Full Screen' : 'Phóng to'}
                  </span>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    closeMvMode();
                  }}
                  className="h-9 px-3.5 rounded-[9px] bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-[12px] font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>{language === 'en' ? 'Close MV' : 'Thoát MV'}</span>
                </button>
              </div>
            </div>

            {/* Bottom Cinema Playback Controls (Auto-hides after 3.2s idle) */}
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute bottom-0 inset-x-0 z-20 px-4 sm:px-8 pb-5 sm:pb-7 pt-14 bg-gradient-to-t from-black/90 via-black/55 to-transparent space-y-3 transition-[opacity,transform] duration-350 ${
                mvHudVisible
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 translate-y-4 pointer-events-none'
              }`}
            >
              {/* Scrubber */}
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono tabular-nums text-white/75 w-10 text-right">
                  {formatTime(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, duration || 1)}
                  step={0.5}
                  value={Math.min(duration || 1, currentTime || 0)}
                  onChange={(e) => {
                    seekTo(Number(e.target.value));
                    resetMvIdleTimer();
                  }}
                  className="flex-1 h-1.5 accent-[#ff4d6d] bg-white/25 rounded-full cursor-pointer"
                />
                <span className="text-[11px] font-mono tabular-nums text-white/75 w-10">
                  {formatTime(duration)}
                </span>
              </div>

              {/* Playback Actions */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      playPrev();
                      resetMvIdleTimer();
                    }}
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      togglePlayPause();
                      resetMvIdleTimer();
                    }}
                    className="w-11 h-11 rounded-full bg-white text-[#111113] hover:scale-105 transition-transform flex items-center justify-center cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-5 h-5 fill-current" />
                    ) : (
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      playNext();
                      resetMvIdleTimer();
                    }}
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <div className="hidden sm:flex items-center gap-2">
                    <button
                      onClick={() => setIsMuted((m) => !m)}
                      className="text-white/75 hover:text-white cursor-pointer"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="w-4 h-4 text-[#e5484d]" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={isMuted ? 0 : volume}
                      onChange={(e) => {
                        setIsMuted(false);
                        setVolume(Number(e.target.value));
                      }}
                      className="w-24 accent-white h-1 bg-white/25 rounded-full cursor-pointer"
                    />
                  </div>
                  <button
                    onClick={() => {
                      closeMvMode();
                      openFullscreen();
                    }}
                    className="h-8 px-3 rounded-[8px] bg-white/10 hover:bg-white/20 border border-white/15 text-[12px] text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquareQuote className="w-3.5 h-3.5" />
                    <span>Lyrics</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* FULLSCREEN LAYER 1 (z-90): Swirling Cover & Palette Waves (Fades smoothly on FLIP Enter/Exit) */}
      {isFullscreenTheater && currentTrack && (
        <div
          className={`fixed -inset-4 z-[90] bg-[#05070d] pointer-events-none overflow-hidden transition-opacity duration-450 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            fsPhase === 'open' ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <img
            key={`fs_kb1_${currentTrack.cover}`}
            src={currentTrack.cover}
            alt=""
            style={{ top: '-18%', left: '-18%', width: '136%', height: '136%' }}
            className="absolute object-cover opacity-65 blur-[44px] saturate-[1.85] fs-cover-motion-1 transition-opacity duration-1000"
          />
          <img
            key={`fs_kb2_${currentTrack.cover}`}
            src={currentTrack.cover}
            alt=""
            style={{ top: '-18%', left: '-18%', width: '136%', height: '136%' }}
            className="absolute object-cover opacity-50 blur-[58px] saturate-[2.1] fs-cover-motion-2 mix-blend-screen transition-opacity duration-1000"
          />
          <div
            style={{ backgroundColor: coverPalette[0], transition: 'background-color 1.5s ease' }}
            className="fs-mesh-blob-1 absolute -top-[15%] -left-[10%] w-[58vw] h-[58vw] rounded-full opacity-55 blur-[110px]"
          />
          <div
            style={{ backgroundColor: coverPalette[1], transition: 'background-color 1.5s ease' }}
            className="fs-mesh-blob-2 absolute top-[5%] -right-[12%] w-[55vw] h-[55vw] rounded-full opacity-50 blur-[115px]"
          />
          <div
            style={{ backgroundColor: coverPalette[2], transition: 'background-color 1.5s ease' }}
            className="fs-mesh-blob-3 absolute -bottom-[18%] left-[10%] w-[56vw] h-[56vw] rounded-full opacity-50 blur-[110px]"
          />
          <div
            style={{ backgroundColor: coverPalette[3], transition: 'background-color 1.5s ease' }}
            className="fs-mesh-blob-4 absolute -bottom-[12%] -right-[8%] w-[52vw] h-[52vw] rounded-full opacity-45 blur-[110px]"
          />
        </div>
      )}

      {/* FULLSCREEN LAYER 2A (z-94): Offline Pre-Blurred 10-Second Looping MV Clip (Works 100% Offline!) */}
      {isFullscreenTheater && offlineBgVideoUrl && (
        <div
          className={`fixed -inset-4 z-[94] pointer-events-none overflow-hidden transition-opacity duration-450 ${
            fsPhase === 'open' ? 'opacity-78' : 'opacity-0'
          }`}
        >
          <video
            key={offlineBgVideoUrl}
            src={offlineBgVideoUrl}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover scale-112 blur-[10px] saturate-[1.45] brightness-[0.62]"
          />
        </div>
      )}

      {/* FULLSCREEN LAYER 2B (z-95): Dedicated Online Muted 10-Second Looping Low-Res MV Clip Backdrop */}
      <div
        className={
          isFullscreenTheater && bgMvPlaying && !offlineBgVideoUrl
            ? `fixed -inset-4 z-[95] pointer-events-none overflow-hidden transition-opacity duration-450 ${
                fsPhase !== 'open' ? 'opacity-0' : bgLoopDip ? 'opacity-35' : 'opacity-72'
              }`
            : 'fixed bottom-2 left-2 w-[260px] h-[150px] opacity-[0.001] -z-10 pointer-events-none overflow-hidden'
        }
      >
        <div
          style={{
            position: 'absolute',
            top: '-20%',
            left: '-20%',
            width: '140%',
            height: '140%',
            transform: 'scale(1.14)',
          }}
          className="fs-mv-video-stage blur-[26px] saturate-[1.48] brightness-[0.65]"
        >
          <div id="yt-bg-loop-mount" />
        </div>
      </div>

      {/* Dual HTML5 Audio Decks */}
      {[0, 1].map((deckIdx) => (
        <audio
          key={deckIdx}
          ref={(el) => {
            audioDecksRef.current[deckIdx] = el;
          }}
          crossOrigin={isMobileBrowser() ? undefined : 'anonymous'}
          playsInline
          preload="auto"
          onPlay={() => {
            ensureAudioEqGraph();
            if (deckIdx !== activeDeckRef.current || deckEnginesRef.current[deckIdx] !== 'audio') return;
            setIsPlaying(true);
            setIsBuffering(false);
          }}
          onPause={(e) => {
            if (deckIdx !== activeDeckRef.current || deckEnginesRef.current[deckIdx] !== 'audio') return;
            if (document.hidden && !userPausedRef.current && isPlayingRef.current) {
              const el = e.currentTarget;
              setTimeout(() => {
                if (!userPausedRef.current && el && el.paused && el.src) {
                  el.play().catch(() => {});
                }
              }, 120);
              return;
            }
            setIsPlaying(false);
          }}
          onWaiting={() => {
            if (deckIdx !== activeDeckRef.current || deckEnginesRef.current[deckIdx] !== 'audio') return;
            setIsBuffering(true);
          }}
          onStalled={() => {
            if (deckIdx !== activeDeckRef.current || deckEnginesRef.current[deckIdx] !== 'audio') return;
            if (isPlayingRef.current && !userPausedRef.current) {
              setIsBuffering(true);
            }
          }}
          onPlaying={(e) => {
            if (deckIdx !== activeDeckRef.current || deckEnginesRef.current[deckIdx] !== 'audio') return;
            setIsPlaying(true);
            setIsBuffering(false);
            if (targetSeekOnReadyRef.current > 1) {
              const seekTarget = targetSeekOnReadyRef.current;
              targetSeekOnReadyRef.current = 0;
              e.currentTarget.currentTime = seekTarget;
            }
            // Re-push MediaSession metadata right when audio starts playing (required by iOS Safari Lock Screen!)
            syncMediaSession(
              currentTrackRef.current,
              true,
              e.currentTarget.currentTime,
              e.currentTarget.duration
            );
          }}
          onTimeUpdate={(e) => {
            if (deckIdx !== activeDeckRef.current) return;
            setCurrentTime(e.currentTarget.currentTime);
          }}
          onLoadedMetadata={(e) => {
            if (deckIdx !== activeDeckRef.current) return;
            if (e.currentTarget.duration && Number.isFinite(e.currentTarget.duration)) {
              setDuration(e.currentTarget.duration);
            }
          }}
          onEnded={() => {
            if (deckIdx !== activeDeckRef.current) return;
            if (handleTrackEndRef.current) handleTrackEndRef.current();
          }}
          onError={(e) => {
            if (deckIdx !== activeDeckRef.current) return;
            if (!audioDecksRef.current[deckIdx]?.getAttribute('src')) return;
            const errCode = e?.currentTarget?.error?.code || 0;
            // Ignore transient abort errors triggered while rapidly switching tracks,
            // but immediately recover on fatal decode/src-not-supported errors (code >= 3)!
            if (Date.now() - lastTrackSwitchAtRef.current < 500 && errCode < 3) return;
            recoverStuckPlayback('audio_error');
          }}
        />
      ))}

      {/* ==================================================================== */}
      {/* MAIN RESPONSIVE APP SHELL (MIDDLE ROW: SIDEBAR + CONTENT + QUEUE)    */}
      {/* ==================================================================== */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {/* Desktop Left Sidebar (>= 1024px): 68px Icon-Only by default; Hover OR Click expands FULL 248px Sidebar with all text! */}
        <div
          onMouseEnter={() => setSidebarHoverDesktop(true)}
          onMouseLeave={() => setSidebarHoverDesktop(false)}
          className={`hidden lg:block relative shrink-0 z-40 transition-[width] duration-200 ease-out ${
            sidebarOpenDesktop ? 'w-[248px]' : 'w-[68px]'
          }`}
        >
          <aside
            className={`h-full surface-sidebar overflow-hidden transition-[width,box-shadow] duration-200 ease-out ${
              sidebarOpenDesktop || sidebarHoverDesktop ? 'w-[248px]' : 'w-[68px]'
            } ${
              !sidebarOpenDesktop && sidebarHoverDesktop
                ? 'absolute inset-y-0 left-0 shadow-[18px_0_44px_rgba(0,0,0,0.72)] border-r border-[rgba(237,237,237,0.12)]'
                : ''
            }`}
          >
            {renderSidebarContent(!(sidebarOpenDesktop || sidebarHoverDesktop))}
          </aside>
        </div>

        {/* Mobile / Tablet Slide-Over Left Sidebar Drawer (< 1024px) */}
        {sidebarDrawerMobile && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              onClick={() => setSidebarDrawerMobile(false)}
              className="fixed inset-0 bg-black/60"
            />
            <aside
              style={{
                paddingTop: 'env(safe-area-inset-top, 0px)',
                paddingBottom: 'env(safe-area-inset-bottom, 0px)',
              }}
              className="relative w-[248px] max-w-[82vw] h-full surface-sidebar z-50 animate-popover"
            >
              {renderSidebarContent(false)}
            </aside>
          </div>
        )}

        {/* Gentle Vector Snowflake Snowfall Overlay (non-blocking, toggleable in Settings) */}
        {noelMode && (
          <div className="fixed inset-0 pointer-events-none z-[35] overflow-hidden" aria-hidden="true">
            {NOEL_SNOWFLAKES.map((flake) => (
              <span
                key={flake.id}
                className="noel-snowflake !bg-none text-[#e0f2fe]"
                style={{
                  left: flake.left,
                  width: `${flake.size * 2.2}px`,
                  height: `${flake.size * 2.2}px`,
                  '--snow-dur': flake.dur,
                  '--snow-delay': flake.delay,
                  '--snow-drift': flake.drift,
                  '--snow-opacity': flake.opacity,
                }}
              >
                <SnowflakeVector className="w-full h-full drop-shadow-[0_0_4px_rgba(224,242,254,0.45)]" />
              </span>
            ))}
          </div>
        )}

        {/* Center Workspace Column (Topbar + Scrollable Content + Customizable Background) */}
        <div className="relative flex-1 flex flex-col min-w-0 bg-[#141415] overflow-hidden">
          {/* Dynamic Customizable Workspace Background Layer */}
          {bgPreset !== 'graphite' && (
            <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden select-none">
              {bgPreset === 'christmas_noel' && (
                <div
                  className="absolute inset-0 transition-opacity duration-500"
                  style={{
                    background:
                      'radial-gradient(ellipse 80% 58% at 16% 10%, rgba(28, 108, 72, 0.36), transparent 62%), radial-gradient(ellipse 72% 54% at 86% 18%, rgba(186, 46, 54, 0.24), transparent 58%), radial-gradient(ellipse 68% 50% at 52% 94%, rgba(229, 152, 75, 0.16), transparent 60%), linear-gradient(180deg, #101513 0%, #121214 100%)',
                  }}
                />
              )}
              {bgPreset === 'midnight' && (
                <div
                  className="absolute inset-0 transition-opacity duration-500"
                  style={{
                    background:
                      'radial-gradient(ellipse 85% 65% at 18% 12%, rgba(44, 88, 152, 0.42), transparent 62%), radial-gradient(ellipse 75% 60% at 85% 88%, rgba(28, 56, 112, 0.34), transparent 60%), linear-gradient(180deg, #0f131b 0%, #101218 100%)',
                  }}
                />
              )}
              {bgPreset === 'amber_glow' && (
                <div
                  className="absolute inset-0 transition-opacity duration-500"
                  style={{
                    background:
                      'radial-gradient(ellipse 80% 60% at 78% 12%, rgba(229, 136, 75, 0.28), transparent 60%), radial-gradient(ellipse 70% 55% at 16% 85%, rgba(164, 82, 42, 0.22), transparent 60%), linear-gradient(180deg, #171311 0%, #131213 100%)',
                  }}
                />
              )}
              {bgPreset === 'emerald_mist' && (
                <div
                  className="absolute inset-0 transition-opacity duration-500"
                  style={{
                    background:
                      'radial-gradient(ellipse 80% 60% at 24% 14%, rgba(52, 168, 118, 0.28), transparent 62%), radial-gradient(ellipse 70% 55% at 82% 84%, rgba(24, 96, 86, 0.25), transparent 60%), linear-gradient(180deg, #101715 0%, #111314 100%)',
                  }}
                />
              )}
              {bgPreset === 'twilight_violet' && (
                <div
                  className="absolute inset-0 transition-opacity duration-500"
                  style={{
                    background:
                      'radial-gradient(ellipse 80% 60% at 76% 14%, rgba(139, 92, 246, 0.28), transparent 62%), radial-gradient(ellipse 70% 55% at 20% 86%, rgba(88, 28, 135, 0.24), transparent 60%), linear-gradient(180deg, #15121c 0%, #111114 100%)',
                  }}
                />
              )}
              {bgPreset === 'album_ambient' && (
                <>
                  {currentTrack?.cover ? (
                    <img
                      src={currentTrack.cover}
                      alt=""
                      style={{
                        filter: `blur(${Math.max(18, bgBlur)}px) saturate(1.35)`,
                        transform: 'scale(1.18)',
                      }}
                      className="absolute inset-0 w-full h-full object-cover opacity-55 transition-all duration-700"
                    />
                  ) : (
                    <div
                      className="absolute inset-0"
                      style={{
                        background: `radial-gradient(ellipse 80% 60% at 25% 20%, rgba(${coverPalette[0]}, 0.36), transparent 65%), radial-gradient(ellipse 70% 60% at 80% 80%, rgba(${coverPalette[1]}, 0.30), transparent 65%)`,
                      }}
                    />
                  )}
                  <div
                    className="absolute inset-0 transition-colors duration-500"
                    style={{ backgroundColor: `rgba(14, 14, 16, ${Math.min(0.94, Math.max(0.32, bgDim / 100))})` }}
                  />
                </>
              )}
              {bgPreset === 'custom_image' && (
                <>
                  {customBgUrl ? (
                    <img
                      src={customBgUrl}
                      alt=""
                      style={{
                        filter: `blur(${bgBlur}px)`,
                        transform: bgBlur > 0 ? 'scale(1.08)' : 'scale(1)',
                      }}
                      className="absolute inset-0 w-full h-full object-cover transition-all duration-500"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-[#141415]" />
                  )}
                  <div
                    className="absolute inset-0 transition-colors duration-300"
                    style={{ backgroundColor: `rgba(14, 14, 16, ${Math.min(0.94, Math.max(0.25, bgDim / 100))})` }}
                  />
                </>
              )}
            </div>
          )}

          {/* Balanced 3-Zone Top Header Bar (56px + iOS Safe-Area Top for Standalone Home Screen PWA) */}
          <header
            style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
            className={`relative shrink-0 surface-topbar z-30 ${
              bgPreset !== 'graphite' ? '!bg-[#141415]/78 backdrop-blur-md' : ''
            }`}
          >
            <div className="h-14 px-3 sm:px-6 flex items-center justify-between gap-3">
            {/* Zone 1 (Left): Sidebar Toggle + Mobile Brand + History Back / Forward */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleSidebarToggle}
                title={t.navLabel}
                className={`${
                  sidebarOpenDesktop ? 'flex lg:hidden' : 'flex'
                } w-8 h-8 rounded-[8px] surface-raised text-[#a1a1a6] hover:text-[#ededed] items-center justify-center shrink-0 cursor-pointer`}
              >
                <PanelLeft className="w-4 h-4" strokeWidth={1.5} />
              </button>

              <button
                onClick={() => navigateTo('home')}
                className="flex md:hidden items-center gap-2 text-left cursor-pointer"
              >
                <span className="relative inline-flex items-center justify-center w-[19px] h-[19px]">
                  <CrossTuneLogo className="w-[17px] h-[17px] text-[#ededed]" />
                  {noelMode && (
                    <SantaHatVector className="w-[18px] h-[13px] absolute -top-[8px] left-1/2 -translate-x-1/2 pointer-events-none" />
                  )}
                </span>
                <span className="text-[15px] font-medium tracking-tight text-[#ededed]">
                  CrossTune
                </span>
              </button>

              <div className="hidden sm:flex items-center gap-0.5 shrink-0">
                <button
                  onClick={goBack}
                  disabled={historyIdx <= 0}
                  className="w-8 h-8 rounded-[8px] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#19191b] disabled:opacity-30 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  onClick={goForward}
                  disabled={historyIdx >= navHistory.length - 1}
                  className="w-8 h-8 rounded-[8px] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#19191b] disabled:opacity-30 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>

            {/* Zone 2 (Center): Desktop Quick Search (hidden on Search tab & Mobile for clean minimalism) */}
            {activeNav !== 'search' ? (
              <div className="hidden md:flex flex-1 items-center justify-center gap-2 min-w-0 max-w-[620px] mx-auto">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    executeSearch(searchQuery, platformFilter);
                  }}
                  className="flex-1 max-w-[400px] h-9 rounded-[9px] bg-[#19191b]/90 border border-[rgba(237,237,237,0.08)] focus-within:border-[rgba(237,237,237,0.24)] focus-within:bg-[#1e1e21] px-3 flex items-center gap-2 transition-colors min-w-0"
                >
                  {isSearching ? (
                    <Loader2 className="w-4 h-4 text-[#a1a1a6] animate-spin shrink-0" />
                  ) : (
                    <Search className="w-4 h-4 text-[#85858b] shrink-0" strokeWidth={1.5} />
                  )}
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="w-full bg-transparent text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none select-text min-w-0"
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSearchResults([]);
                        setImportedBanner(null);
                      }}
                      className="text-[#85858b] hover:text-[#ededed] cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  ) : (
                    <span className="keycap hidden lg:inline-block shrink-0">/</span>
                  )}
                </form>

                <div className="hidden lg:flex items-center h-9 p-1 rounded-[9px] bg-[#19191b]/90 border border-[rgba(237,237,237,0.08)] gap-0.5 shrink-0">
                  {[
                    { id: 'all', label: t.all, icon: null },
                    { id: 'spotify', label: 'Spotify', icon: <SpotifyGlyph className="w-4 h-4 text-[#4cc38a]" /> },
                    { id: 'apple', label: 'Apple Music', icon: <AppleMusicGlyph className="w-4 h-4 text-[#fa243c]" /> },
                    { id: 'youtube', label: 'YouTube', icon: <YouTubeGlyph className="w-4 h-4 text-[#e5484d]" /> },
                    { id: 'soundcloud', label: 'SoundCloud', icon: <SoundCloudGlyph className="w-4 h-4 text-[#e5884b]" /> },
                  ].map((tab) => {
                    const active = platformFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setPlatformFilter(tab.id)}
                        title={tab.label}
                        className={`h-7 ${tab.icon ? 'w-8 justify-center' : 'px-2.5'} rounded-[6px] text-[12px] flex items-center transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#262629] text-[#ededed] font-medium shadow-sm'
                            : 'text-[#85858b] hover:text-[#ededed] hover:bg-[#222226]/70 opacity-75 hover:opacity-100'
                        }`}
                      >
                        {tab.icon ? tab.icon : <span>{tab.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex-1" />
            )}

            {/* Zone 3 (Right): Download App (Web) + Import + Queue + Settings */}
            <div className="flex items-center gap-1.5 shrink-0">
              {!isDesktopElectron && (
                <button
                  onClick={() => setShowDownloadAppModal(true)}
                  title={language === 'en' ? 'Download Desktop App' : 'Tải ứng dụng CrossTune (.exe)'}
                  className="hidden md:inline-flex h-8 px-2.5 rounded-[8px] bg-[#e5884b] hover:bg-[#ef975d] text-[#111113] text-[12px] font-semibold items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                >
                  <MonitorDown className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>{language === 'en' ? 'Get App' : 'Tải App'}</span>
                </button>
              )}
              <button
                onClick={() => setShowImportModal(true)}
                title={t.importLink}
                className="inline-flex w-8 h-8 rounded-[8px] surface-card text-[#a1a1a6] hover:text-[#ededed] items-center justify-center cursor-pointer"
              >
                <Link2 className="w-4 h-4" strokeWidth={1.5} />
              </button>

              <button
                onClick={() => setShowAiChat((v) => !v)}
                title="CrossTune AI"
                className={`h-8 px-2.5 rounded-[8px] border text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  showAiChat
                    ? 'bg-[#e5884b] border-[#f3a668] text-[#111113]'
                    : 'surface-card border-[#e5884b]/35 text-[#ededed] hover:bg-[#242429]'
                }`}
              >
                <Sparkles className={`w-3.5 h-3.5 ${showAiChat ? 'text-[#111113]' : 'text-[#e5884b]'}`} />
                <span>AI</span>
              </button>

              <button
                onClick={handleQueueToggle}
                title={t.upNext}
                className={`h-8 px-2.5 rounded-[8px] border text-[13px] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  (showQueuePanel && typeof window !== 'undefined' && window.innerWidth >= 1280) ||
                  queueDrawerOpen
                    ? 'surface-active-nav text-[#ededed]'
                    : 'surface-card text-[#a1a1a6] hover:text-[#ededed]'
                }`}
              >
                <ListMusic className="w-4 h-4" strokeWidth={1.5} />
                <span className="font-mono text-[12px] tabular-nums">{queue.length}</span>
              </button>

              <button
                onClick={() => navigateTo('settings')}
                title={t.settings}
                className={`hidden md:inline-flex w-8 h-8 rounded-[8px] border items-center justify-center transition-colors cursor-pointer ${
                  activeNav === 'settings'
                    ? 'surface-active-nav text-[#e5884b]'
                    : 'surface-card text-[#a1a1a6] hover:text-[#ededed]'
                }`}
              >
                <Settings className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            </div>

            {/* Seamless Luxury Evergreen Pine Garland, Fairy Lights & 3D Glass Ornaments */}
            {noelMode && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 -bottom-[35px] z-20 overflow-hidden"
              >
                <NoelGarlandVector className="w-full h-[38px] drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]" />
              </div>
            )}
          </header>

          {/* Offline Network Mode Banner (iOS Home Screen PWA / Airplane Mode) */}
          {!isOnline && (
            <div className="relative z-20 px-3 sm:px-6 py-2 bg-[#e5884b]/18 border-b border-[#e5884b]/35 flex items-center justify-between gap-2 text-[12px] text-[#f6c397] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Download className="w-3.5 h-3.5 text-[#e5884b] shrink-0" />
                <span className="truncate font-medium">
                  {language === 'en'
                    ? 'Offline Mode — Playing downloaded songs without internet'
                    : 'Chế độ Offline (Không có mạng) — Chỉ phát các bài hát đã tải về máy'}
                </span>
              </div>
              {activeNav !== 'downloads' && (
                <button
                  onClick={() => navigateTo('downloads')}
                  className="px-2.5 py-1 rounded-[6px] bg-[#e5884b] text-[#111113] text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  {language === 'en' ? 'Open Offline' : 'Mở nhạc Offline'}
                </button>
              )}
            </div>
          )}

          {/* Main Scrollable Stage */}
          <main className="relative z-10 flex-1 overflow-y-auto custom-scrollbar px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-8 md:pb-6">
            <div className="max-w-[1360px] mx-auto space-y-6 sm:space-y-8">
              {/* ============================================================ */}
              {/* VIEW 1: DYNAMIC SPOTIFY HOME (CATEGORIES, PLAYLISTS, ALBUMS) */}
              {/* ============================================================ */}
              {activeNav === 'home' && (
                <div key={`home_${platformFilter}`} className="animate-view-enter space-y-7">
                  {/* Global Admin Announcement Banner */}
                  {publicAnnouncement.announcementEnabled &&
                    publicAnnouncement.announcement &&
                    dismissedAnnouncement !== publicAnnouncement.announcement && (
                      <div className="rounded-[12px] px-4 py-3 bg-[#1c1b1e] border border-[#e5884b]/35 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0 text-[13px] text-[#ededed]">
                          <Megaphone className="w-4 h-4 text-[#e5884b] shrink-0" />
                          <span className="truncate">{publicAnnouncement.announcement}</span>
                        </div>
                        <button
                          onClick={() => setDismissedAnnouncement(publicAnnouncement.announcement)}
                          className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ededed] flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                  {/* Auto-Update Banner (Desktop App only) */}
                  {isDesktopElectron &&
                    updateInfo?.hasUpdate &&
                    dismissedUpdateVer !== updateInfo.latestVersion && (
                    <div className="rounded-[14px] p-4 bg-gradient-to-r from-[#241c16] via-[#1c1a19] to-[#16221c] border border-[#e5884b]/45 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <ArrowUpCircle className="w-5 h-5 text-[#e5884b] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-[#ededed]">
                            {updateInfo.title || `Có bản cập nhật mới CrossTune v${updateInfo.latestVersion}`}
                          </div>
                          {updateInfo.notes?.length > 0 && (
                            <p className="text-[12px] text-[#a1a1a6] mt-0.5 line-clamp-2">
                              {updateInfo.notes.join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => {
                            const url = updateInfo.downloadUrl;
                            if (url) {
                              if (window.crosstuneDesktop?.openExternal) {
                                window.crosstuneDesktop.openExternal(url);
                              } else {
                                const iframe = document.createElement('iframe');
                                iframe.style.display = 'none';
                                iframe.src = `/api/download/windows?url=${encodeURIComponent(url)}`;
                                document.body.appendChild(iframe);
                                setTimeout(() => {
                                  try {
                                    iframe.remove();
                                  } catch (_e) {}
                                }, 60000);
                                showToast('Đang tải xuống bản cập nhật CrossTune...');
                              }
                            }
                          }}
                          className="h-8 px-3.5 rounded-[8px] bg-[#e5884b] hover:bg-[#ef975d] text-[#111113] text-[13px] font-medium cursor-pointer"
                        >
                          {language === 'en' ? 'Update now' : 'Cập nhật ngay'}
                        </button>
                        {!updateInfo.forceUpdate && (
                          <button
                            onClick={() => setDismissedUpdateVer(updateInfo.latestVersion)}
                            className="w-8 h-8 rounded-[8px] text-[#85858b] hover:text-[#ededed] hover:bg-white/5 flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TOP HERO: Personalized Taste & Auto-Generated User Albums (ONLY when signed in + has real listening history!) */}
                  {authState.user?.sub &&
                    personalizedData?.ready &&
                    (personalizedData.personalizedAlbums?.length > 0 ||
                      personalizedData.recommendedTracks?.length > 0) && (
                      <section className="space-y-5">
                        {/* Clean Minimal Header + Inline Artist Chips */}
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <h2 className="text-[19px] sm:text-[21px] font-medium tracking-[-0.015em] text-[#ededed] leading-tight">
                            {language === 'en' ? 'Made For You' : 'Dành riêng cho bạn'}
                          </h2>

                          {personalizedData.topArtists?.length > 0 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                              {personalizedData.topArtists.slice(0, 5).map((a) => (
                                <button
                                  key={a.key || a.name}
                                  onClick={() => {
                                    setSearchQuery(a.name);
                                    setPlatformFilter('all');
                                    executeSearch(a.name, 'all');
                                  }}
                                  className="h-6 px-2.5 rounded-[6px] bg-[#19191b] hover:bg-[#232327] border border-[rgba(237,237,237,0.08)] hover:border-[rgba(237,237,237,0.18)] text-[11.5px] text-[#a1a1a6] hover:text-[#ededed] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  {a.name}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Editorial Mix Grid (click card -> view tracklist; click Play button -> play random!) */}
                        {personalizedData.personalizedAlbums?.length > 0 && (
                          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                            {personalizedData.personalizedAlbums.map((alb) => {
                              const savedPl = findSavedPersonalizedPlaylist(alb);
                              const backdropImg =
                                alb.tracks?.[1]?.cover || alb.tracks?.[2]?.cover || alb.cover;
                              return (
                                <div key={alb.id} className="min-w-0">
                                  <div
                                    onClick={() =>
                                      openTracksCollection({
                                        id: alb.id,
                                        badge: alb.badge || 'Mix',
                                        title: alb.title,
                                        subtitle: alb.subtitle || '',
                                        cover: alb.cover,
                                        tracks: alb.tracks || [],
                                        sourceAlbum: alb,
                                      })
                                    }
                                    className="relative aspect-[4/4.1] rounded-[12px] overflow-hidden bg-[#19191b] border border-[rgba(237,237,237,0.08)] hover:border-[rgba(237,237,237,0.22)] cursor-pointer group shadow-[0_10px_28px_rgba(0,0,0,0.35)]"
                                  >
                                    {backdropImg && (
                                      <img
                                        src={backdropImg}
                                        alt={alb.title}
                                        loading="lazy"
                                        className="absolute inset-0 w-full h-full object-cover scale-[1.03] transition-transform duration-500 group-hover:scale-[1.08]"
                                      />
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-b from-black/78 via-black/24 to-black/85" />

                                    <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        {alb.cover && (
                                          <img
                                            src={alb.cover}
                                            alt=""
                                            loading="lazy"
                                            className="w-10 h-10 sm:w-11 sm:h-11 rounded-[7px] object-cover border border-white/15 shadow-md shrink-0"
                                          />
                                        )}
                                        <div className="min-w-0">
                                          <div className="text-[14.5px] sm:text-[15.5px] font-semibold text-white truncate leading-tight drop-shadow">
                                            {alb.title}
                                          </div>
                                          <div className="text-[11px] font-mono text-white/60 truncate mt-0.5">
                                            {alb.badge}
                                          </div>
                                        </div>
                                      </div>

                                      <button
                                        type="button"
                                        title={
                                          savedPl
                                            ? language === 'en'
                                              ? 'Open saved playlist'
                                              : 'Đã lưu · Bấm để mở'
                                            : language === 'en'
                                              ? 'Save to Playlists'
                                              : 'Lưu vào Danh sách phát'
                                        }
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (savedPl) {
                                            navigateTo(`playlist:${savedPl.id}`);
                                          } else {
                                            savePersonalizedAlbumAsPlaylist(alb);
                                          }
                                        }}
                                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full backdrop-blur-md border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                                          savedPl
                                            ? 'bg-[#4cc38a]/25 border-[#4cc38a]/50 text-[#6ee7b7]'
                                            : 'bg-black/45 hover:bg-black/75 border-white/15 hover:border-white/30 text-white/85 hover:text-white'
                                        }`}
                                      >
                                        {savedPl ? (
                                          <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                                        ) : (
                                          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                                        )}
                                      </button>
                                    </div>

                                    <div className="absolute inset-x-3 bottom-3 flex items-end justify-end">
                                      <button
                                        type="button"
                                        title={
                                          language === 'en'
                                            ? 'Shuffle & play random'
                                            : 'Phát ngẫu nhiên trong album'
                                        }
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          playRandomFromTracks(alb.tracks, alb.title);
                                        }}
                                        className="w-9 h-9 rounded-full bg-[#ededed] hover:bg-white text-[#111113] shadow-[0_6px_18px_rgba(0,0,0,0.55)] flex items-center justify-center shrink-0 active:scale-95 hover:scale-105 transition-all cursor-pointer"
                                      >
                                        <Play className="w-4 h-4 fill-current ml-0.5" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Quick-Picks 2-Row Horizontal Grid (Apple Music / Studio-Dark Style) */}
                        {personalizedData.recommendedTracks?.length > 0 && (
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                              <div className="text-[13px] font-medium text-[#a1a1a6]">
                                {language === 'en' ? 'Quick picks' : 'Gợi ý cho bạn'}
                              </div>
                              <div className="hidden sm:inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => scrollShelf('personalRecs', -1)}
                                  className="w-7 h-7 rounded-[7px] surface-raised hover:bg-[#2a2a2e] text-[#a1a1a6] hover:text-[#ededed] flex items-center justify-center cursor-pointer transition-colors"
                                >
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => scrollShelf('personalRecs', 1)}
                                  className="w-7 h-7 rounded-[7px] surface-raised hover:bg-[#2a2a2e] text-[#a1a1a6] hover:text-[#ededed] flex items-center justify-center cursor-pointer transition-colors"
                                >
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div
                              ref={(el) => {
                                shelfRefs.current.personalRecs = el;
                              }}
                              className="grid grid-rows-2 grid-flow-col auto-cols-[235px] sm:auto-cols-[265px] gap-2 overflow-x-auto pb-1 no-scrollbar scroll-smooth"
                            >
                              {personalizedData.recommendedTracks.map((tr) => (
                                <div
                                  key={tr.id}
                                  onPointerDown={() => preResolveTrack(tr)}
                                  onMouseEnter={() => preResolveTrack(tr)}
                                  onClick={() =>
                                    playTrack(
                                      tr,
                                      personalizedData.recommendedTracks.filter((x) => x.id !== tr.id)
                                    )
                                  }
                                  className="group px-2.5 py-2 rounded-[10px] surface-card hover:bg-[#1f1f23] border border-[rgba(237,237,237,0.06)] hover:border-[rgba(237,237,237,0.14)] flex items-center gap-3 cursor-pointer transition-colors"
                                >
                                  <div className="relative w-11 h-11 rounded-[7px] overflow-hidden shrink-0 bg-[#232325] border border-[rgba(237,237,237,0.08)]">
                                    <img
                                      src={tr.cover}
                                      alt={tr.title}
                                      loading="lazy"
                                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    />
                                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                      <Play className="w-4 h-4 text-white fill-current ml-0.5" />
                                    </div>
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="text-[13.5px] font-medium text-[#ededed] truncate">
                                      {tr.title}
                                    </div>
                                    <div className="text-[12px] text-[#85858b] truncate mt-0.5">
                                      {tr.artist}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </section>
                    )}

                  {/* Minimal Hero Split: Crisp 1-line Copy Left, Tactile Vinyl Sleeve & Platter Right */}
                  <section className="surface-card rounded-[16px] p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center overflow-hidden">
                    <div className="md:col-span-7 space-y-3">
                      <h1 className="text-[22px] sm:text-[27px] font-medium tracking-[-0.02em] text-[#ededed] leading-[1.18]">
                        {t.heroTitle}
                      </h1>
                      <p className="text-[13.5px] text-[#85858b] leading-[20px]">
                        {t.heroDesc}
                      </p>
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => playRandomFromTracks(unifiedTracks)}
                          className="h-9 px-4 rounded-[8px] bg-[#ededed] hover:bg-white text-[#111113] text-[13.5px] font-medium inline-flex items-center gap-2 active:scale-[0.98] transition-[background-color,transform] cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{t.playRadio}</span>
                        </button>
                        <button
                          onClick={() => setShowImportModal(true)}
                          className="h-9 px-3.5 rounded-[8px] surface-raised hover:bg-[#2a2a2e] text-[#ededed] text-[13.5px] font-normal inline-flex items-center gap-1.5 active:scale-[0.98] transition-[background-color,transform] cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                          <span>{t.pastePlaylistLink}</span>
                        </button>
                      </div>
                    </div>

                    {/* Product Moment: Larger Album Sleeve Left + Proportionate Spinning Vinyl Right */}
                    <div className="md:col-span-5 flex items-center justify-center md:justify-end py-2">
                      {currentTrack && (
                        <div
                          onClick={togglePlayPause}
                          title="Phát / Tạm dừng đĩa đang chọn"
                          className="relative flex items-center cursor-pointer group pr-14 sm:pr-16"
                        >
                          {/* Proportionate Vinyl Disc (smaller than album sleeve, like a real vinyl record) */}
                          <div
                            style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
                            className="vinyl-disc animate-vinyl-spin absolute right-0 top-1/2 -translate-y-1/2 w-[132px] h-[132px] sm:w-[158px] sm:h-[158px] rounded-full flex items-center justify-center z-0"
                          >
                            {/* Center Record Label */}
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-[#e5884b]/80 shadow-inner relative flex items-center justify-center">
                              <img
                                src={currentTrack.cover}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute w-2.5 h-2.5 rounded-full bg-[#111113] border border-white/30" />
                            </div>
                          </div>

                          {/* Larger Square Album Sleeve on the Left, Layered Above the Vinyl */}
                          <div className="relative z-10 w-40 h-40 sm:w-48 sm:h-48 rounded-[10px] overflow-visible bg-[#232325] border border-[rgba(237,237,237,0.16)] shadow-[14px_12px_32px_rgba(0,0,0,0.78)] transition-transform duration-300 group-hover:-translate-x-1">
                            {noelMode && (
                              <SantaHatVector className="w-10 h-8 absolute -top-[18px] -right-[14px] rotate-[14deg] z-20 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)] pointer-events-none" />
                            )}
                            <div className="w-full h-full rounded-[10px] overflow-hidden relative">
                              <img
                                src={currentTrack.cover}
                                alt={currentTrack.title}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/88 via-black/48 to-transparent">
                                <div className="text-[11px] font-mono text-[#e5884b]">
                                  {isPlaying ? 'Now spinning' : 'On deck'}
                                </div>
                                <div className="text-[13px] font-medium text-[#ededed] truncate">
                                  {currentTrack.title}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Section A: Minimal Editorial Mix Grid (click card -> tracklist; click Play -> random!) */}
                  {madeForYouCards.length > 0 && (
                    <section className="space-y-3">
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                        {madeForYouCards.map((card) => (
                          <div key={card.id} className="min-w-0">
                            <div
                              onClick={() => {
                                if (card.type === 'tracks' && card.tracks?.length) {
                                  openTracksCollection({
                                    id: card.id,
                                    badge: card.subtitle || 'Mix',
                                    title: card.title,
                                    subtitle: card.artistsLine || '',
                                    cover: card.cover,
                                    tracks: card.tracks,
                                  });
                                } else if (card.type === 'playlist' && card.playlist) {
                                  openSpotifyPlaylist(card.playlist);
                                } else {
                                  openRadioCollection({
                                    id: card.id,
                                    title: card.title,
                                    artist: card.artistName,
                                    cover: card.cover,
                                    seedTrack: card.seedTrack,
                                  });
                                }
                              }}
                              className="relative aspect-[4/4.1] rounded-[12px] overflow-hidden bg-[#19191b] border border-[rgba(237,237,237,0.08)] hover:border-[rgba(237,237,237,0.2)] cursor-pointer group"
                            >
                              <img
                                src={card.backdrop}
                                alt={card.title}
                                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                              />
                              <div className="absolute inset-0 bg-gradient-to-b from-black/68 via-black/18 to-black/75" />

                              {/* Top-Left Mini Cover + Title */}
                              <div className="absolute top-3 left-3 right-3 flex items-center gap-2.5">
                                <img
                                  src={card.cover}
                                  alt=""
                                  className="w-10 h-10 rounded-[6px] object-cover border border-white/15 shadow-md shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-[14.5px] font-semibold text-white truncate leading-tight drop-shadow">
                                    {card.title}
                                  </div>
                                </div>
                              </div>

                              {/* Bottom-Right Random Play Button */}
                              <div className="absolute inset-x-3 bottom-3 flex items-end justify-end">
                                <button
                                  type="button"
                                  title={
                                    language === 'en'
                                      ? 'Shuffle & play random'
                                      : 'Phát ngẫu nhiên trong danh sách'
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (card.type === 'tracks' && card.tracks?.length) {
                                      playRandomFromTracks(card.tracks, card.title);
                                    } else if (card.type === 'playlist' && card.playlist) {
                                      playRandomSpotifyPlaylist(card.playlist);
                                    } else {
                                      playArtistRadioStation(
                                        card.artistName,
                                        card.seedTrack,
                                        card.title
                                      );
                                    }
                                  }}
                                  className="w-9 h-9 rounded-full bg-[#ededed] hover:bg-white text-[#111113] shadow-lg flex items-center justify-center shrink-0 opacity-95 lg:opacity-0 lg:translate-y-1 lg:group-hover:opacity-100 lg:group-hover:translate-y-0 active:scale-95 hover:scale-105 transition-all cursor-pointer"
                                >
                                  <Play className="w-4 h-4 fill-current ml-0.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Section A2: Personalized "Your top mixes" */}
                  {homeTopMixes.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#ededed]">
                          {language === 'en' ? 'Your top mixes' : 'Tuyển tập hàng đầu cho bạn'}
                        </h2>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => toggleShelfExpand('topMixes')}
                            className="h-7 px-2.5 rounded-[7px] text-[12px] font-medium text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] transition-colors cursor-pointer"
                          >
                            {expandedShelves.topMixes
                              ? language === 'en'
                                ? 'Collapse'
                                : 'Thu gọn'
                              : t.showAll}
                          </button>
                          {!expandedShelves.topMixes && (
                            <div className="hidden sm:inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => scrollShelf('topMixes', -1)}
                                title={language === 'en' ? 'Scroll left' : 'Trượt sang trái'}
                                className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => scrollShelf('topMixes', 1)}
                                title={language === 'en' ? 'Scroll right' : 'Trượt sang phải'}
                                className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div
                        ref={(el) => {
                          shelfRefs.current.topMixes = el;
                        }}
                        className={
                          expandedShelves.topMixes
                            ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 pb-2'
                            : 'flex gap-3.5 overflow-x-auto pb-2 no-scrollbar snap-x scroll-smooth'
                        }
                      >
                        {homeTopMixes.map((mix) => (
                          <div
                            key={mix.id}
                            onClick={() =>
                              openTracksCollection({
                                id: mix.id,
                                badge: 'Spotify Mix',
                                title: mix.title,
                                subtitle: mix.artistsText || 'Spotify',
                                cover: mix.cover,
                                tracks: mix.tracks || [],
                              })
                            }
                            className={`group cursor-pointer ${
                              expandedShelves.topMixes
                                ? 'w-full'
                                : 'w-[148px] sm:w-[164px] shrink-0 snap-start'
                            }`}
                          >
                            <div className="relative aspect-square rounded-[10px] overflow-hidden bg-[#1e1e22] border border-[rgba(237,237,237,0.08)] shadow-[0_10px_24px_rgba(0,0,0,0.4)]">
                              {mix.cover && (
                                <img
                                  src={mix.cover}
                                  alt={mix.title}
                                  loading="lazy"
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                              <div className="absolute top-2 left-2 w-5 h-5 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center">
                                <SpotifyGlyph className="w-3.5 h-3.5 text-[#1db954]" />
                              </div>
                              <button
                                type="button"
                                title={
                                  language === 'en'
                                    ? 'Shuffle & play random'
                                    : 'Phát ngẫu nhiên trong Mix'
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playRandomFromTracks(mix.tracks, mix.title);
                                }}
                                className="absolute bottom-10 right-2.5 w-9 h-9 rounded-full bg-[#1db954] hover:bg-[#22d35e] text-[#09120c] flex items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.55)] opacity-95 lg:opacity-0 lg:translate-y-2 lg:group-hover:opacity-100 lg:group-hover:translate-y-0 active:scale-95 hover:scale-105 transition-all duration-200 cursor-pointer"
                              >
                                <Play className="w-4 h-4 fill-current ml-0.5" />
                              </button>
                              <div
                                className="absolute inset-x-0 bottom-2 px-2.5 py-1 flex items-center"
                                style={{
                                  backgroundColor: mix.accent,
                                  boxShadow: '0 2px 10px rgba(0,0,0,0.45)',
                                }}
                              >
                                <span className="text-[12px] font-bold text-[#0e0e11] truncate tracking-[-0.01em]">
                                  {mix.title}
                                </span>
                              </div>
                              <div
                                className="absolute inset-x-0 bottom-0 h-1"
                                style={{ backgroundColor: mix.accent }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Section A3: Personalized "Recommended for today" */}
                  {homeRecommendedToday.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#ededed]">
                          {language === 'en' ? 'Recommended today' : 'Gợi ý hôm nay'}
                        </h2>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => toggleShelfExpand('recToday')}
                            className="h-7 px-2.5 rounded-[7px] text-[12px] font-medium text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#232325] transition-colors cursor-pointer"
                          >
                            {expandedShelves.recToday
                              ? language === 'en'
                                ? 'Collapse'
                                : 'Thu gọn'
                              : t.showAll}
                          </button>
                          {!expandedShelves.recToday && (
                            <div className="hidden sm:inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => scrollShelf('recToday', -1)}
                                title={language === 'en' ? 'Scroll left' : 'Trượt sang trái'}
                                className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => scrollShelf('recToday', 1)}
                                title={language === 'en' ? 'Scroll right' : 'Trượt sang phải'}
                                className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div
                        ref={(el) => {
                          shelfRefs.current.recToday = el;
                        }}
                        className={
                          expandedShelves.recToday
                            ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 pb-2'
                            : 'flex gap-3.5 overflow-x-auto pb-2 no-scrollbar snap-x scroll-smooth'
                        }
                      >
                        {homeRecommendedToday.map((rec) => (
                          <div
                            key={rec.id}
                            onClick={() => {
                              if (rec.type === 'album' && rec.album) {
                                openAlbumDetail(rec.album);
                              } else if (rec.track) {
                                openRadioCollection({
                                  id: rec.id,
                                  title: rec.title,
                                  artist: rec.artist,
                                  cover: rec.cover,
                                  seedTrack: rec.track,
                                  badge: 'Mix',
                                });
                              }
                            }}
                            className={`group cursor-pointer space-y-1.5 ${
                              expandedShelves.recToday
                                ? 'w-full'
                                : 'w-[144px] sm:w-[158px] shrink-0 snap-start'
                            }`}
                          >
                            <div className="relative aspect-square rounded-[10px] overflow-hidden bg-[#1e1e22] border border-[rgba(237,237,237,0.08)]">
                              {rec.cover && (
                                <img
                                  src={rec.cover}
                                  alt={rec.title}
                                  loading="lazy"
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                              )}
                              <button
                                type="button"
                                title={
                                  language === 'en'
                                    ? 'Shuffle & play random'
                                    : 'Phát ngẫu nhiên'
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (rec.type === 'album' && rec.album) {
                                    playRandomSpotifyAlbum(rec.album);
                                  } else if (rec.track) {
                                    playArtistRadioStation(rec.artist, rec.track, rec.title);
                                  }
                                }}
                                className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-[#1db954] hover:bg-[#22d35e] text-[#09120c] flex items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.55)] opacity-95 lg:opacity-0 lg:translate-y-2 lg:group-hover:opacity-100 lg:group-hover:translate-y-0 active:scale-95 hover:scale-105 transition-all duration-200 cursor-pointer"
                              >
                                <Play className="w-4 h-4 fill-current ml-0.5" />
                              </button>
                            </div>
                            <div className="px-0.5 min-w-0">
                              <div className="text-[13px] font-medium text-[#ededed] truncate">
                                {rec.title}
                              </div>
                              <div className="text-[11.5px] text-[#85858b] truncate">
                                {rec.artist}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Section A4: Daily New Album Releases from Spotify & Apple Music */}
                  {homeDailyNewAlbums.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#ededed] truncate">
                            {language === 'en' ? 'New releases today' : 'Album mới phát hành hằng ngày'}
                          </h2>
                          {dailyDate && (
                            <span className="px-2 py-0.5 rounded-full bg-[#1db954]/14 border border-[#1db954]/30 text-[10.5px] font-mono text-[#4cc38a] shrink-0">
                              {dailyDate}
                            </span>
                          )}
                        </div>
                        <div className="hidden sm:inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => scrollShelf('dailyNew', -1)}
                            className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => scrollShelf('dailyNew', 1)}
                            className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div
                        ref={(el) => {
                          shelfRefs.current.dailyNew = el;
                        }}
                        className="flex gap-3.5 overflow-x-auto pb-2 no-scrollbar snap-x scroll-smooth"
                      >
                        {homeDailyNewAlbums.map((alb) => (
                          <div
                            key={`daily_${alb.id}`}
                            onClick={() => openAlbumDetail(alb)}
                            className="group cursor-pointer space-y-1.5 w-[144px] sm:w-[158px] shrink-0 snap-start"
                          >
                            <div className="relative aspect-square rounded-[10px] overflow-hidden bg-[#1e1e22] border border-[rgba(237,237,237,0.08)]">
                              {alb.cover && (
                                <img
                                  src={alb.cover}
                                  alt={alb.title}
                                  loading="lazy"
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                              )}
                              <div className="absolute top-2 left-2">
                                <PlatformSquareBadge platform={alb.platform || 'spotify'} size="sm" />
                              </div>
                              {alb.releaseDate && (
                                <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-sm text-[9.5px] font-mono text-[#ededed]">
                                  {alb.releaseDate.slice(5)}
                                </span>
                              )}
                              <button
                                type="button"
                                title={language === 'en' ? 'Shuffle & play album' : 'Phát ngẫu nhiên trong album'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playRandomSpotifyAlbum(alb);
                                }}
                                className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-[#ededed] hover:bg-white text-[#111113] flex items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.55)] opacity-95 lg:opacity-0 lg:translate-y-2 lg:group-hover:opacity-100 lg:group-hover:translate-y-0 active:scale-95 hover:scale-105 transition-all duration-200 cursor-pointer"
                              >
                                <Play className="w-4 h-4 fill-current ml-0.5" />
                              </button>
                            </div>
                            <div className="px-0.5 min-w-0">
                              <div className="text-[13px] font-medium text-[#ededed] truncate">
                                {alb.title}
                              </div>
                              <div className="text-[11.5px] text-[#85858b] truncate">
                                {alb.artist}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Section A5: Apple Music Hi-Res Top Songs */}
                  {appleTopSongs.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 h-6 rounded-[6px] bg-[#fa243c]/18 border border-[#fa243c]/35 text-[#ff4d63] inline-flex items-center justify-center shrink-0">
                            <AppleMusicGlyph className="w-3.5 h-3.5" />
                          </span>
                          <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#ededed] truncate">
                            Apple Music · Hi-Res
                          </h2>
                        </div>
                        <div className="hidden sm:inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => scrollShelf('appleTop', -1)}
                            className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => scrollShelf('appleTop', 1)}
                            className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div
                        ref={(el) => {
                          shelfRefs.current.appleTop = el;
                        }}
                        className="flex gap-3 overflow-x-auto pb-2 no-scrollbar snap-x scroll-smooth"
                      >
                        {appleTopSongs.slice(0, 12).map((tr) => {
                          const isCur = currentTrack?.id === tr.id;
                          return (
                            <div
                              key={tr.id}
                              onMouseEnter={() => preResolveTrack(tr)}
                              onPointerDown={() => preResolveTrack(tr)}
                              onClick={() => playTrack(tr, appleTopSongs.filter((x) => x.id !== tr.id))}
                              className="group cursor-pointer space-y-1.5 w-[138px] sm:w-[152px] shrink-0 snap-start"
                            >
                              <div
                                className={`relative aspect-square rounded-[10px] overflow-hidden bg-[#1e1e22] border ${
                                  isCur ? 'border-[#fa243c]' : 'border-[rgba(237,237,237,0.08)]'
                                }`}
                              >
                                {tr.cover && (
                                  <img
                                    src={tr.cover}
                                    alt={tr.title}
                                    loading="lazy"
                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                )}
                                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-sm text-[9px] font-mono text-[#ff6b7f] border border-[#fa243c]/35">
                                  HI-RES
                                </span>
                                <span className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-[#fa243c] text-white flex items-center justify-center shadow-lg opacity-95 lg:opacity-0 lg:translate-y-1 lg:group-hover:opacity-100 lg:group-hover:translate-y-0 transition-all">
                                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                                </span>
                              </div>
                              <div className="px-0.5 min-w-0">
                                <div className="text-[13px] font-medium text-[#ededed] truncate">
                                  {tr.title}
                                </div>
                                <div className="text-[11.5px] text-[#85858b] truncate">
                                  {tr.artist}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Section B: Popular radio Horizontal Strip */}
                  {popularRadioStations.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#ededed]">
                          {t.popularRadio}
                        </h2>
                        <div className="hidden sm:inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => scrollShelf('popRadio', -1)}
                            className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => scrollShelf('popRadio', 1)}
                            className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div
                        ref={(el) => {
                          shelfRefs.current.popRadio = el;
                        }}
                        className="flex items-start gap-3.5 overflow-x-auto no-scrollbar pb-1 scroll-smooth"
                      >
                        {popularRadioStations.map((st) => (
                          <div
                            key={st.id}
                            onClick={() =>
                              openRadioCollection({
                                id: st.id,
                                title: `${st.artist} Radio`,
                                artist: st.artist,
                                cover: st.centerCover,
                                seedTrack: st.seedTrack,
                              })
                            }
                            className="w-[154px] sm:w-[168px] shrink-0 cursor-pointer group"
                          >
                            <div
                              style={{ backgroundColor: st.color }}
                              className="aspect-square rounded-[10px] p-3 flex flex-col justify-between relative overflow-hidden shadow-md transition-transform duration-200 group-hover:-translate-y-0.5"
                            >
                              <div className="flex items-center justify-between">
                                <span className="w-4 h-4 rounded-full bg-black/85 flex items-center justify-center">
                                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                </span>
                                <span className="text-[10px] font-bold tracking-[0.08em] text-[#111113]">
                                  RADIO
                                </span>
                              </div>

                              <div className="flex items-center justify-center my-1">
                                <img
                                  src={st.leftCover}
                                  alt=""
                                  className="w-10 h-10 rounded-full object-cover -mr-3 shadow-sm border border-black/10"
                                />
                                <img
                                  src={st.centerCover}
                                  alt={st.artist}
                                  className="w-[68px] h-[68px] rounded-full object-cover z-10 shadow-lg ring-2 ring-black/10"
                                />
                                <img
                                  src={st.rightCover}
                                  alt=""
                                  className="w-10 h-10 rounded-full object-cover -ml-3 shadow-sm border border-black/10"
                                />
                              </div>

                              <div className="text-[15px] font-bold text-[#111113] truncate leading-tight pr-8">
                                {st.artist}
                              </div>

                              <button
                                type="button"
                                title={
                                  language === 'en'
                                    ? 'Shuffle & play random'
                                    : 'Phát ngẫu nhiên Radio'
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playArtistRadioStation(
                                    st.artist,
                                    st.seedTrack,
                                    `${st.artist} Radio`
                                  );
                                }}
                                className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full bg-[#111113] text-white shadow-lg flex items-center justify-center opacity-95 lg:opacity-0 lg:translate-y-1 lg:group-hover:opacity-100 lg:group-hover:translate-y-0 active:scale-95 hover:scale-105 transition-all cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Section C: Recommended Stations Horizontal Strip */}
                  {recommendedStations.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#ededed]">
                          {t.recommendedStations}
                        </h2>
                        <div className="hidden sm:inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => scrollShelf('recStations', -1)}
                            className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => scrollShelf('recStations', 1)}
                            className="w-7 h-7 rounded-full surface-raised hover:bg-[#2c2c30] text-[#d4d4d8] flex items-center justify-center cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div
                        ref={(el) => {
                          shelfRefs.current.recStations = el;
                        }}
                        className="flex items-start gap-3.5 overflow-x-auto no-scrollbar pb-1 scroll-smooth"
                      >
                        {recommendedStations.map((st) => (
                          <div
                            key={st.id}
                            onClick={() =>
                              openRadioCollection({
                                id: st.id,
                                title: `${st.artist} Radio`,
                                artist: st.artist,
                                cover: st.centerCover,
                                seedTrack: st.seedTrack,
                              })
                            }
                            className="w-[154px] sm:w-[168px] shrink-0 cursor-pointer group"
                          >
                            <div
                              style={{ backgroundColor: st.color }}
                              className="aspect-square rounded-[10px] p-3 flex flex-col justify-between relative overflow-hidden shadow-md transition-transform duration-200 group-hover:-translate-y-0.5"
                            >
                              <div className="flex items-center justify-between">
                                <span className="w-4 h-4 rounded-full bg-black/85 flex items-center justify-center">
                                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                </span>
                                <span className="text-[10px] font-bold tracking-[0.08em] text-[#111113]">
                                  RADIO
                                </span>
                              </div>

                              <div className="flex items-center justify-center my-1">
                                <img
                                  src={st.leftCover}
                                  alt=""
                                  className="w-10 h-10 rounded-full object-cover -mr-3 shadow-sm border border-black/10"
                                />
                                <img
                                  src={st.centerCover}
                                  alt={st.artist}
                                  className="w-[68px] h-[68px] rounded-full object-cover z-10 shadow-lg ring-2 ring-black/10"
                                />
                                <img
                                  src={st.rightCover}
                                  alt=""
                                  className="w-10 h-10 rounded-full object-cover -ml-3 shadow-sm border border-black/10"
                                />
                              </div>

                              <div className="text-[15px] font-bold text-[#111113] truncate leading-tight pr-8">
                                {st.artist}
                              </div>

                              <button
                                type="button"
                                title={
                                  language === 'en'
                                    ? 'Shuffle & play random'
                                    : 'Phát ngẫu nhiên Radio'
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playArtistRadioStation(
                                    st.artist,
                                    st.seedTrack,
                                    `${st.artist} Radio`
                                  );
                                }}
                                className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full bg-[#111113] text-white shadow-lg flex items-center justify-center opacity-95 lg:opacity-0 lg:translate-y-1 lg:group-hover:opacity-100 lg:group-hover:translate-y-0 active:scale-95 hover:scale-105 transition-all cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Minimal Category Pill Bar */}
                  {homeCategories.length > 0 && (
                    <section className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {homeCategories.map((cat) => {
                        const selected = activeCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            onClick={() => selectSpotifyCategory(cat.id)}
                            className={`h-8 px-3.5 rounded-[8px] text-[13px] whitespace-nowrap border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#ededed] border-[#ededed] text-[#111113] font-medium'
                                : 'bg-[#19191b] border-[rgba(237,237,237,0.08)] text-[#a1a1a6] hover:text-[#ededed] hover:border-[rgba(237,237,237,0.18)]'
                            }`}
                          >
                            {cat.label}
                          </button>
                        );
                      })}
                      {isHomeLoading && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e5884b] shrink-0 ml-1" />
                      )}
                    </section>
                  )}

                  {/* Section 1: Live Spotify Playlists */}
                  {spotifyPlaylists.length > 0 && (
                    <section className="space-y-3">
                      <h2 className="text-[16px] font-medium text-[#ededed]">
                        {t.spotifyPlaylistsTitle}
                      </h2>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        {spotifyPlaylists.slice(0, 6).map((pl) => (
                          <div
                            key={pl.id}
                            onClick={() => openSpotifyPlaylist(pl)}
                            className="surface-card rounded-[12px] p-2.5 flex flex-col gap-2 cursor-pointer group"
                          >
                            <div className="aspect-square rounded-[8px] overflow-hidden relative bg-[#232325]">
                              <img
                                src={pl.cover}
                                alt={pl.title}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <button
                                type="button"
                                title={
                                  language === 'en'
                                    ? 'Shuffle & play random'
                                    : 'Phát ngẫu nhiên trong playlist'
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playRandomSpotifyPlaylist(pl);
                                }}
                                className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-[#ededed] hover:bg-white text-[#111113] opacity-95 lg:opacity-0 lg:group-hover:opacity-100 lg:translate-y-1 lg:group-hover:translate-y-0 active:scale-95 hover:scale-105 transition-all flex items-center justify-center shadow-lg cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                              </button>
                            </div>
                            <div className="text-[13px] font-medium text-[#ededed] truncate px-0.5">
                              {pl.title}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Section 2: Personalized / Dynamic Studio Albums */}
                  {homeAlbums.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-[16px] font-medium text-[#ededed]">
                          {hasUserPersonalHome
                            ? language === 'en'
                              ? 'Albums for your taste'
                              : 'Album tuyển chọn theo gu của bạn'
                            : t.spotifyAlbumsTitle}
                        </h2>
                        <button
                          onClick={() => navigateTo('discover')}
                          className="text-[12.5px] text-[#a1a1a6] hover:text-[#ededed] transition-colors cursor-pointer"
                        >
                          {t.viewAll}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                        {homeAlbums.slice(0, 8).map((alb) => (
                          <div
                            key={alb.id}
                            onClick={() => openAlbumDetail(alb)}
                            className="surface-card rounded-[12px] p-3 flex items-center gap-3 cursor-pointer group"
                          >
                            <div className="relative w-13 h-13 rounded-[7px] overflow-hidden shrink-0 bg-[#232325] border border-[rgba(237,237,237,0.08)]">
                              <img
                                src={alb.cover}
                                alt={alb.title}
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                title={
                                  language === 'en'
                                    ? 'Shuffle & play random'
                                    : 'Phát ngẫu nhiên trong album'
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playRandomSpotifyAlbum(alb);
                                }}
                                className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                              >
                                <Play className="w-4 h-4 text-white fill-current ml-0.5" />
                              </button>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[13px] font-medium text-[#ededed] truncate">
                                {alb.title}
                              </div>
                              <div className="text-[12px] text-[#85858b] truncate mt-0.5">
                                {alb.artist}
                              </div>
                            </div>
                            <button
                              type="button"
                              title={
                                language === 'en'
                                  ? 'Shuffle & play random'
                                  : 'Phát ngẫu nhiên trong album'
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                playRandomSpotifyAlbum(alb);
                              }}
                              className="lg:hidden w-8 h-8 rounded-full bg-white/[0.08] text-[#ededed] flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Section 3: Varied Grid Rhythm — Featured Lead Card (5 cols) + Ranked Stack (7 cols) */}
                  {filteredTrending.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-[16px] font-medium text-[#ededed]">
                          {t.trendingTitle}
                        </h2>
                        <span className="text-[12px] font-mono text-[#85858b]">
                          {t.trendingHint}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                        {filteredTrending[0] && (
                          <div
                            onMouseEnter={() => preResolveTrack(filteredTrending[0])}
                            onPointerDown={() => preResolveTrack(filteredTrending[0])}
                            onClick={() => playTrack(filteredTrending[0])}
                            className="md:col-span-5 surface-card rounded-[14px] p-3 flex flex-col justify-between gap-3 cursor-pointer group"
                          >
                            <div className="aspect-[16/10] max-h-[210px] md:max-h-none rounded-[8px] overflow-hidden relative bg-[#232325]">
                              <img
                                src={filteredTrending[0].cover}
                                alt={filteredTrending[0].title}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-[5px] bg-[#141415]/85 border border-[rgba(237,237,237,0.12)] text-[11px] font-mono text-[#ededed]">
                                01
                              </div>
                              <div className="absolute top-2.5 right-2.5">
                                <PlatformSquareBadge platform={filteredTrending[0].platform} />
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-3 px-0.5">
                              <div className="min-w-0">
                                <div className="text-[15px] font-medium text-[#ededed] truncate">
                                  {filteredTrending[0].title}
                                </div>
                                <div className="text-[13px] text-[#a1a1a6] truncate">
                                  {filteredTrending[0].artist}
                                </div>
                              </div>
                              <button
                                onClick={(e) => addToQueue(filteredTrending[0], e)}
                                className="h-8 px-2.5 rounded-[6px] surface-raised text-[12px] text-[#a1a1a6] hover:text-[#ededed] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                              >
                                <ListPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                                <span>Queue</span>
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="md:col-span-7 grid grid-cols-1 gap-2.5">
                          {filteredTrending.slice(1, 4).map((track, idx) => {
                            const active = currentTrack?.id === track.id;
                            return (
                              <div
                                key={track.id}
                                onMouseEnter={() => preResolveTrack(track)}
                                onPointerDown={() => preResolveTrack(track)}
                                onClick={() => playTrack(track)}
                                className={`surface-card rounded-[12px] p-2.5 flex items-center justify-between gap-3 cursor-pointer group ${
                                  active ? '!border-[#e5884b]/45' : ''
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="text-[12px] font-mono tabular-nums text-[#85858b] w-5 pl-1 hidden sm:inline-block">
                                    0{idx + 2}
                                  </span>
                                  <img
                                    src={track.cover}
                                    alt={track.title}
                                    className="w-12 h-12 rounded-[6px] object-cover shrink-0 border border-[rgba(237,237,237,0.08)]"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-[14px] font-medium text-[#ededed] truncate">
                                      {track.title}
                                    </div>
                                    <div className="text-[13px] text-[#85858b] truncate">
                                      {track.artist}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center justify-end gap-2 sm:gap-2.5 shrink-0">
                                  <span className="text-[12px] font-mono tabular-nums text-[#85858b] hidden sm:inline">
                                    {track.time || formatTime(track.duration)}
                                  </span>
                                  <PlatformSquareBadge platform={track.platform} size="md" />
                                  <button
                                    onClick={(e) => addToQueue(track, e)}
                                    title="Thêm vào hàng đợi"
                                    className="h-7 px-2 rounded-[6px] bg-[#232325] hover:bg-[#2c2c30] border border-[rgba(237,237,237,0.08)] text-[12px] text-[#a1a1a6] hover:text-[#ededed] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <ListPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                                    <span className="hidden xl:inline">Queue</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </section>
                  )}

                  {/* Section 4: Live Tracks Table */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[16px] font-medium text-[#ededed]">
                        {t.picksTitle}
                      </h2>
                      <span className="text-[12px] font-mono tabular-nums text-[#85858b]">
                        {filteredHomeTracks.length} tracks
                      </span>
                    </div>
                    {isHomeLoading && filteredHomeTracks.length === 0 ? (
                      <div className="surface-card rounded-[12px] py-14 px-4 flex items-center justify-center gap-2.5 text-[13px] text-[#85858b]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#e5884b]" />
                        <span>{t.loading}</span>
                      </div>
                    ) : (
                      renderTrackTable(filteredHomeTracks, null)
                    )}
                  </section>
                </div>
              )}

              {/* ============================================================ */}
              {/* VIEW 2: CENTERED SPOTLIGHT SEARCH & URL IMPORT               */}
              {/* ============================================================ */}
              {activeNav === 'search' && (
                <section className="animate-view-enter">
                  {(() => {
                    const hasSearchContent =
                      Boolean(searchQuery.trim()) ||
                      isSearching ||
                      searchResults.length > 0 ||
                      searchCollections.length > 0 ||
                      Boolean(importedBanner);
                    return (
                      <div
                        className={
                          hasSearchContent
                            ? 'space-y-6 pt-2'
                            : 'min-h-[58vh] flex flex-col items-center justify-center py-10'
                        }
                      >
                        {/* Prominent Centered Search Box + Platform Filter Pills */}
                        <div className="w-full max-w-[620px] mx-auto space-y-3.5">
                          {!hasSearchContent && (
                            <h1 className="text-center text-[24px] sm:text-[28px] font-medium tracking-[-0.02em] text-[#ededed]">
                              {language === 'en' ? 'Search' : 'Tìm kiếm'}
                            </h1>
                          )}

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              executeSearch(searchQuery, platformFilter);
                            }}
                            className="w-full h-12 sm:h-[52px] rounded-[14px] bg-[#19191d] border border-[rgba(237,237,237,0.12)] focus-within:border-[#e5884b]/65 focus-within:bg-[#1e1e23] shadow-[0_14px_38px_rgba(0,0,0,0.42)] px-4 flex items-center gap-3 transition-all"
                          >
                            {isSearching ? (
                              <Loader2 className="w-5 h-5 text-[#e5884b] animate-spin shrink-0" />
                            ) : (
                              <Search className="w-5 h-5 text-[#85858b] shrink-0" strokeWidth={1.6} />
                            )}
                            <input
                              ref={tabSearchInputRef}
                              autoFocus
                              type="text"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder={t.searchPlaceholder}
                              className="w-full bg-transparent text-[15px] text-[#ededed] placeholder-[#85858b] focus:outline-none select-text min-w-0"
                            />
                            {searchQuery ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchQuery('');
                                  setSearchResults([]);
                                  setSearchCollections([]);
                                  setImportedBanner(null);
                                  tabSearchInputRef.current?.focus();
                                }}
                                className="w-7 h-7 rounded-full hover:bg-white/[0.08] text-[#85858b] hover:text-[#ededed] flex items-center justify-center cursor-pointer shrink-0"
                              >
                                <X className="w-4 h-4" strokeWidth={1.6} />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setShowImportModal(true)}
                                title={t.importLink}
                                className="w-8 h-8 rounded-[9px] bg-white/[0.05] hover:bg-white/[0.1] text-[#a1a1a6] hover:text-[#ededed] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                              >
                                <Link2 className="w-4 h-4" strokeWidth={1.6} />
                              </button>
                            )}
                          </form>

                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            {[
                              { id: 'all', label: t.all, icon: null },
                              {
                                id: 'spotify',
                                label: 'Spotify',
                                icon: <SpotifyGlyph className="w-3.5 h-3.5 text-[#4cc38a]" />,
                              },
                              {
                                id: 'apple',
                                label: 'Apple Music',
                                icon: <AppleMusicGlyph className="w-3.5 h-3.5 text-[#fa243c]" />,
                              },
                              {
                                id: 'youtube',
                                label: 'YouTube',
                                icon: <YouTubeGlyph className="w-3.5 h-3.5 text-[#e5484d]" />,
                              },
                              {
                                id: 'soundcloud',
                                label: 'SoundCloud',
                                icon: <SoundCloudGlyph className="w-3.5 h-3.5 text-[#e5884b]" />,
                              },
                            ].map((tab) => {
                              const active = platformFilter === tab.id;
                              return (
                                <button
                                  key={tab.id}
                                  type="button"
                                  onClick={() => {
                                    setPlatformFilter(tab.id);
                                    if (searchQuery.trim()) {
                                      executeSearch(searchQuery, tab.id);
                                    }
                                  }}
                                  className={`h-8 px-3 rounded-full text-[12.5px] inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#26262b] border-[rgba(237,237,237,0.2)] text-[#ededed] font-medium'
                                      : 'bg-[#17171a] border-[rgba(237,237,237,0.08)] text-[#85858b] hover:text-[#ededed]'
                                  }`}
                                >
                                  {tab.icon}
                                  <span>{tab.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {importedBanner && (
                          <div className="surface-card rounded-[14px] p-4 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3.5 min-w-0">
                              {importedBanner.cover && (
                                <img
                                  src={importedBanner.cover}
                                  alt={importedBanner.title}
                                  className="w-14 h-14 rounded-[8px] object-cover border border-[rgba(237,237,237,0.1)] shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <h3 className="text-[16px] font-medium text-[#ededed] truncate">
                                  {importedBanner.title}
                                </h3>
                                <p className="text-[12px] font-mono tabular-nums text-[#85858b]">
                                  {importedBanner.tracks.length}{' '}
                                  {language === 'en' ? 'tracks' : 'bài'}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() =>
                                  playRandomFromTracks(importedBanner.tracks, importedBanner.title)
                                }
                                className="h-9 px-3.5 rounded-[8px] bg-[#ededed] text-[#111113] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Shuffle className="w-3.5 h-3.5" />
                                <span>{language === 'en' ? 'Shuffle' : 'Ngẫu nhiên'}</span>
                              </button>
                              {importedBanner.tracks.length > 1 && (
                                <button
                                  onClick={saveImportedBannerAsPlaylist}
                                  className="h-9 px-3.5 rounded-[8px] surface-raised text-[#ededed] text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                                  <span>{language === 'en' ? 'Save' : 'Lưu'}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {isSearching ? (
                          <div className="py-14 flex items-center justify-center gap-2.5 text-[13px] text-[#85858b]">
                            <Loader2 className="w-4 h-4 animate-spin text-[#e5884b]" />
                            <span>{t.loading}</span>
                          </div>
                        ) : searchResults.length > 0 || searchCollections.length > 0 ? (
                          <div className="space-y-6">
                            {searchCollections.length > 0 && (
                              <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <h2 className="text-[14px] font-semibold text-[#ededed]">
                                      {language === 'en'
                                        ? `Albums & Playlists (${searchCollections.length})`
                                        : `Album & Danh sách phát (${searchCollections.length})`}
                                    </h2>
                                    <span className="hidden sm:inline text-[11.5px] font-mono text-[#85858b]">
                                      Spotify · Apple Music · YouTube
                                    </span>
                                  </div>
                                  {searchCollections.length > 10 && (
                                    <button
                                      type="button"
                                      onClick={() => setShowAllSearchCollections((v) => !v)}
                                      className="h-7 px-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[11.5px] font-medium text-[#ededed] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                    >
                                      <span>
                                        {showAllSearchCollections
                                          ? language === 'en'
                                            ? 'Show less <<'
                                            : 'Thu gọn <<'
                                          : language === 'en'
                                            ? `More (${searchCollections.length - 10}) >>`
                                            : `Xem thêm (${searchCollections.length - 10}) >>`}
                                      </span>
                                    </button>
                                  )}
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                                  {(showAllSearchCollections
                                    ? searchCollections.slice(0, 20)
                                    : searchCollections.slice(0, 10)
                                  ).map((col) => (
                                    <button
                                      key={col.id}
                                      type="button"
                                      onClick={() => {
                                        if (col.type === 'yt_playlist') {
                                          openYouTubePlaylist(col);
                                        } else {
                                          openAlbumDetail(col);
                                        }
                                      }}
                                      className="group text-left surface-card rounded-[12px] p-2.5 border border-[rgba(237,237,237,0.07)] hover:border-[rgba(237,237,237,0.2)] transition-all cursor-pointer"
                                    >
                                      <div className="relative aspect-square rounded-[8px] overflow-hidden bg-[#1e1e22] mb-2">
                                        {col.cover && (
                                          <img
                                            src={col.cover}
                                            alt={col.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                          />
                                        )}
                                        <div className="absolute top-1.5 left-1.5">
                                          <PlatformSquareBadge platform={col.platform || 'spotify'} size="sm" />
                                        </div>
                                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-sm text-[10px] font-mono text-[#ededed]">
                                          {col.type === 'yt_playlist' ? 'Playlist' : 'Album'}
                                          {col.trackCount > 0 ? ` · ${col.trackCount}` : ''}
                                        </span>
                                      </div>
                                      <div className="text-[12.5px] font-medium text-[#ededed] truncate">
                                        {col.title}
                                      </div>
                                      <div className="text-[11px] text-[#85858b] truncate mt-0.5">
                                        {col.artist}
                                        {col.releaseYear ? ` · ${col.releaseYear}` : ''}
                                      </div>
                                    </button>
                                  ))}
                                </div>
                                {searchCollections.length > 10 && !showAllSearchCollections && (
                                  <div className="flex justify-center pt-1">
                                    <button
                                      type="button"
                                      onClick={() => setShowAllSearchCollections(true)}
                                      className="h-8 px-4 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[12px] font-medium text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                    >
                                      <span>
                                        {language === 'en'
                                          ? `Show all ${Math.min(20, searchCollections.length)} albums & playlists`
                                          : `Xem thêm ${Math.min(20, searchCollections.length) - 10} album nữa`}
                                      </span>
                                      <span className="font-mono text-[#e5884b]">&gt;&gt;</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}

                            {searchResults.length > 0 && (
                              <div className="space-y-2.5">
                                <h2 className="text-[14px] font-semibold text-[#ededed]">
                                  {language === 'en' ? 'Songs' : 'Bài hát'}
                                </h2>
                                {renderTrackTable(searchResults, null)}
                              </div>
                            )}
                          </div>
                        ) : searchQuery.trim() ? (
                          <div className="py-12 text-center text-[13px] text-[#85858b]">
                            {language === 'en'
                              ? 'No matching songs found'
                              : 'Chưa tìm thấy bài hát phù hợp'}
                          </div>
                        ) : null}
                      </div>
                    );
                  })()}
                </section>
              )}

              {/* ============================================================ */}
              {/* VIEW 2.5: MỌI NGƯỜI ĐANG NGHE GÌ & PHÒNG NGHE CHUNG          */}
              {/* ============================================================ */}
              {activeNav === 'community' && (
                <section className="animate-view-enter space-y-6">
                  {/* LISTEN TOGETHER ("NGHE CHUNG") STUDIO PANEL */}
                  <div className="surface-card rounded-[16px] p-5 border border-[rgba(237,237,237,0.09)] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.06em] text-[#e5884b] mb-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{language === 'en' ? 'Listen Together' : 'Phòng nghe chung'}</span>
                        </div>
                        <h2 className="text-[16px] font-semibold text-[#ededed]">
                          {language === 'en'
                            ? 'Listen together in real time'
                            : 'Nghe nhạc cùng bạn bè'}
                        </h2>
                      </div>
                      <div className="flex items-center gap-2">
                        {jamState.status === 'idle' && (
                          <button
                            type="button"
                            onClick={() => setShowJamPanel((v) => !v)}
                            className="h-8 px-3 rounded-[8px] surface-raised hover:bg-[#2a2a2e] text-[12px] font-medium text-[#ededed] cursor-pointer"
                          >
                            {showJamPanel
                              ? language === 'en'
                                ? 'Hide'
                                : 'Thu gọn'
                              : language === 'en'
                                ? 'Create / Join'
                                : 'Tạo / Vào phòng'}
                          </button>
                        )}
                        {jamState.status !== 'idle' && (
                          <button
                            onClick={handleLeaveJamRoom}
                            className="h-8 px-3 rounded-[8px] bg-[#e5484d]/15 hover:bg-[#e5484d]/25 border border-[#e5484d]/30 text-[#ff7b7f] text-[12px] font-medium cursor-pointer"
                          >
                            {jamState.isHost
                              ? language === 'en'
                                ? 'Close room'
                                : 'Đóng phòng'
                              : language === 'en'
                                ? 'Leave room'
                                : 'Rời phòng'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* STATE 1: WAITING FOR HOST APPROVAL */}
                    {jamState.status === 'pending' && (
                      <div className="rounded-[12px] p-4 bg-[#e5884b]/10 border border-[#e5884b]/30 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <Loader2 className="w-5 h-5 text-[#e5884b] animate-spin shrink-0" />
                          <div>
                            <div className="text-[13px] font-medium text-[#ededed]">
                              {language === 'en'
                                ? `Waiting for host approval for room ${jamState.code}...`
                                : `Đang chờ chủ phòng duyệt yêu cầu vào phòng ${jamState.code}...`}
                            </div>
                            <div className="text-[12px] text-[#a1a1a6]">
                              {jamState.roomSummary?.name
                                ? `${jamState.roomSummary.name} · Chủ phòng: ${jamState.roomSummary.hostName}`
                                : 'Khi chủ phòng bấm Chấp nhận, nhạc sẽ tự động phát đồng bộ ngay!'}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={handleLeaveJamRoom}
                          className="h-8 px-3 rounded-[7px] surface-raised text-[12px] text-[#ededed] cursor-pointer"
                        >
                          {language === 'en' ? 'Cancel request' : 'Hủy yêu cầu'}
                        </button>
                      </div>
                    )}

                    {/* STATE 2: ACTIVE IN JAM ROOM */}
                    {jamState.status === 'joined' && jamState.room && (
                      <div className="space-y-4">
                        <div className="rounded-[12px] p-4 bg-[#16221a]/80 border border-[#4cc38a]/30 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-[#4cc38a] animate-pulse" />
                              <span className="text-[15px] font-semibold text-[#ededed] truncate">
                                {jamState.room.name}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-black/40 border border-[#4cc38a]/35 font-mono text-[12px] text-[#8fe3b5] tracking-wider">
                                {jamState.room.code}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white/10 text-[11px] text-[#d4d4d8]">
                                {jamState.room.isPublic ? 'Public' : 'Riêng tư'}
                              </span>
                            </div>
                            <div className="text-[12px] text-[#9ecdb2]">
                              {jamState.isHost
                                ? 'Bạn là Chủ phòng — mọi bài bạn phát/tua sẽ tự đồng bộ cho tất cả thành viên'
                                : `Đang nghe đồng bộ theo chủ phòng ${jamState.room.hostName}`}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => {
                                navigator.clipboard?.writeText(jamState.room.code).catch(() => {});
                                showToast(`Đã copy mã phòng: ${jamState.room.code}`);
                              }}
                              className="h-8 px-3 rounded-[7px] surface-raised hover:bg-[#2a2a2e] text-[12px] text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy mã</span>
                            </button>
                            <button
                              onClick={() => copyRoomShareLink(jamState.room.code)}
                              className="h-8 px-3 rounded-[7px] bg-[#ededed] hover:bg-white text-[#111113] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              <span>Copy link mời</span>
                            </button>
                            {jamState.isHost && (
                              <>
                                <button
                                  onClick={() =>
                                    handleUpdateRoomPrivacy({
                                      queueMode:
                                        jamState.room.queueMode === 'approval' ? 'open' : 'approval',
                                    })
                                  }
                                  className={`h-8 px-3 rounded-[7px] text-[12px] border cursor-pointer transition-colors ${
                                    jamState.room.queueMode === 'approval'
                                      ? 'bg-[#e5884b]/18 border-[#e5884b]/45 text-[#f3a668]'
                                      : 'bg-[#4cc38a]/15 border-[#4cc38a]/35 text-[#8fe3b5]'
                                  }`}
                                >
                                  {jamState.room.queueMode === 'approval'
                                    ? 'Queue: Host duyệt'
                                    : 'Queue: Ai cũng thêm được'}
                                </button>
                                <button
                                  onClick={() =>
                                    handleUpdateRoomPrivacy({ isPublic: !jamState.room.isPublic })
                                  }
                                  className="h-8 px-3 rounded-[7px] surface-raised text-[12px] text-[#ededed] cursor-pointer"
                                >
                                  {jamState.room.isPublic ? 'Đổi sang Riêng tư' : 'Mở Public'}
                                </button>
                              </>
                            )}
                            {!jamState.isHost && (jamAutoplayBlocked || jamGuestDetached) && (
                              <button
                                onClick={() => resyncToRoomHost(false)}
                                className="h-8 px-3 rounded-[7px] bg-[#4cc38a] hover:bg-[#5ed49b] text-[#09120c] text-[12px] font-semibold inline-flex items-center gap-1.5 animate-pulse cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>
                                  {jamAutoplayBlocked
                                    ? 'Bấm để nghe đồng bộ'
                                    : 'Đồng bộ lại với chủ phòng'}
                                </span>
                              </button>
                            )}
                            <button
                              onClick={handleRoomSkip}
                              className="h-8 px-3 rounded-[7px] bg-[#b4a7f5]/18 hover:bg-[#b4a7f5]/28 border border-[#b4a7f5]/40 text-[#e0d8ff] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <SkipForward className="w-3.5 h-3.5" />
                              <span>
                                {jamState.isHost
                                  ? 'Skip bài'
                                  : (() => {
                                      const curId = jamState.room.playback?.track?.id || '';
                                      const votes =
                                        jamState.room.skipVotes?.trackId === curId
                                          ? (jamState.room.skipVotes?.voters || []).length
                                          : 0;
                                      const need = Math.max(
                                        1,
                                        Math.ceil(((jamState.room.members || []).length || 1) / 2)
                                      );
                                      return votes > 0 ? `Vote Skip (${votes}/${need})` : 'Vote Skip';
                                    })()}
                              </span>
                            </button>
                          </div>
                        </div>

                        {/* Members list */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[12px] text-[#85858b] mr-1">
                            Thành viên ({(jamState.room.members || []).length}):
                          </span>
                          {(jamState.room.members || []).map((m) => (
                            <span
                              key={m.sub}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#232325] border border-[rgba(237,237,237,0.08)] text-[12px] text-[#ededed]"
                            >
                              {m.avatar ? (
                                <img
                                  src={m.avatar}
                                  alt={m.name}
                                  className="w-4 h-4 rounded-full object-cover"
                                />
                              ) : null}
                              <span>{m.name}</span>
                              {m.isHost && (
                                <span className="text-[10px] text-[#e5884b] font-mono">HOST</span>
                              )}
                            </span>
                          ))}
                        </div>

                        {/* Collaborative Room Queue: Inline Search + Pending Approvals + Priority Queue */}
                        <div className="rounded-[12px] p-3.5 bg-[#141417]/90 border border-[rgba(237,237,237,0.08)] space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <ListMusic className="w-4 h-4 text-[#b4a7f5]" />
                              <span className="text-[13.5px] font-semibold text-[#ededed]">
                                Hàng đợi phòng ({(jamState.room.queue || []).length})
                              </span>
                              <span className="text-[11px] text-[#85858b]">
                                {jamState.room.queueMode === 'approval'
                                  ? '· Thành viên đề xuất, Host duyệt'
                                  : '· Mọi thành viên thêm trực tiếp'}
                              </span>
                            </div>
                          </div>

                          {/* Quick Search-to-Add Bar inside Room */}
                          <form onSubmit={handleRoomInlineSearch} className="flex items-center gap-2">
                            <div className="flex-1 h-9 rounded-[8px] bg-[#1c1c20] border border-[rgba(237,237,237,0.1)] focus-within:border-[#b4a7f5]/55 px-3 flex items-center gap-2">
                              {isRoomSearching ? (
                                <Loader2 className="w-3.5 h-3.5 text-[#b4a7f5] animate-spin shrink-0" />
                              ) : (
                                <Search className="w-3.5 h-3.5 text-[#85858b] shrink-0" />
                              )}
                              <input
                                type="text"
                                value={roomSearchQuery}
                                onChange={(e) => setRoomSearchQuery(e.target.value)}
                                placeholder="Tìm bài hát (Spotify, Apple Music, YouTube, SoundCloud) thêm vào phòng..."
                                className="w-full bg-transparent text-[12.5px] text-[#ededed] placeholder-[#85858b] focus:outline-none select-text"
                              />
                              {roomSearchQuery && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRoomSearchQuery('');
                                    setRoomSearchResults([]);
                                  }}
                                  className="text-[#85858b] hover:text-[#ededed] cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <button
                              type="submit"
                              disabled={isRoomSearching}
                              className="h-9 px-3.5 rounded-[8px] bg-[#ededed] hover:bg-white text-[#111113] text-[12px] font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                            >
                              Tìm
                            </button>
                          </form>

                          {/* Inline Search Results */}
                          {roomSearchResults.length > 0 && (
                            <div className="max-h-56 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
                              {roomSearchResults.map((tr) => (
                                <div
                                  key={`rsearch_${tr.id}`}
                                  className="flex items-center justify-between gap-2.5 p-2 rounded-[9px] bg-[#1a1a1f] border border-white/[0.06] hover:border-white/[0.14]"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    <img
                                      src={tr.cover}
                                      alt={tr.title}
                                      className="w-9 h-9 rounded-[6px] object-cover shrink-0 bg-[#232325]"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5">
                                        <PlatformSquareBadge platform={tr.platform} size="sm" />
                                        <span className="text-[12.5px] font-medium text-[#ededed] truncate">
                                          {tr.title}
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-[#85858b] truncate">
                                        {tr.artist}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {jamState.isHost && (
                                      <>
                                        <button
                                          type="button"
                                          title="Phát luôn cho cả phòng"
                                          onClick={() => handleRoomQueueAdd(tr, 'now')}
                                          className="h-7 px-2 rounded-[6px] bg-[#4cc38a] hover:bg-[#5ed49b] text-[#09120c] text-[11px] font-semibold cursor-pointer"
                                        >
                                          Phát luôn
                                        </button>
                                        <button
                                          type="button"
                                          title="Ưu tiên phát kế tiếp"
                                          onClick={() => handleRoomQueueAdd(tr, 'next')}
                                          className="h-7 px-2 rounded-[6px] bg-[#e5884b]/20 hover:bg-[#e5884b]/30 border border-[#e5884b]/40 text-[#f3a668] text-[11px] font-medium cursor-pointer"
                                        >
                                          Kế tiếp
                                        </button>
                                      </>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleRoomQueueAdd(tr, 'end')}
                                      className="h-7 px-2.5 rounded-[6px] surface-raised hover:bg-[#2c2c30] text-[#ededed] text-[11px] font-medium cursor-pointer"
                                    >
                                      {!jamState.isHost && jamState.room.queueMode === 'approval'
                                        ? 'Gửi duyệt'
                                        : '+ Thêm'}
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Host Pending Track Suggestions (when queueMode === 'approval') */}
                          {jamState.isHost && (jamState.room.pendingTracks || []).length > 0 && (
                            <div className="rounded-[10px] p-3 bg-[#e5884b]/10 border border-[#e5884b]/30 space-y-2">
                              <div className="text-[12px] font-semibold text-[#f3a668]">
                                Bài hát thành viên đề xuất chờ duyệt ({jamState.room.pendingTracks.length})
                              </div>
                              <div className="space-y-1.5">
                                {jamState.room.pendingTracks.map((item) => (
                                  <div
                                    key={item.queueId}
                                    className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-[8px] bg-[#141417]/90 border border-white/[0.08]"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                      <img
                                        src={item.track?.cover}
                                        alt={item.track?.title}
                                        className="w-9 h-9 rounded-[6px] object-cover shrink-0"
                                      />
                                      <div className="min-w-0">
                                        <div className="text-[12.5px] font-medium text-[#ededed] truncate">
                                          {item.track?.title}
                                        </div>
                                        <div className="text-[11px] text-[#85858b] truncate">
                                          {item.track?.artist} · Đề xuất bởi {item.addedBy?.name || 'Thành viên'}
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        onClick={() => handleRoomQueueAction('approve_track', item.queueId, 'now')}
                                        className="h-7 px-2 rounded-[6px] bg-[#4cc38a] text-[#09120c] text-[11px] font-semibold cursor-pointer"
                                      >
                                        Phát luôn
                                      </button>
                                      <button
                                        onClick={() => handleRoomQueueAction('approve_track', item.queueId, 'next')}
                                        className="h-7 px-2 rounded-[6px] bg-[#e5884b]/20 border border-[#e5884b]/40 text-[#f3a668] text-[11px] font-medium cursor-pointer"
                                      >
                                        Kế tiếp
                                      </button>
                                      <button
                                        onClick={() => handleRoomQueueAction('approve_track', item.queueId, 'end')}
                                        className="h-7 px-2 rounded-[6px] surface-raised text-[#ededed] text-[11px] cursor-pointer"
                                      >
                                        Duyệt
                                      </button>
                                      <button
                                        onClick={() => handleRoomQueueAction('reject_track', item.queueId)}
                                        className="h-7 px-2 rounded-[6px] hover:bg-[#e5484d]/20 text-[#ef5b5b] text-[11px] cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Active Room Queue Items */}
                          {(jamState.room.queue || []).length === 0 ? (
                            <div className="text-[12px] text-[#85858b] py-2">
                              Chưa có bài nào trong hàng đợi phòng — tìm bài ở trên hoặc bấm nút + Queue ở bất kỳ bài hát nào!
                            </div>
                          ) : (
                            <div className="space-y-1.5 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                              {(jamState.room.queue || []).map((item, idx) => {
                                const canRemove =
                                  jamState.isHost || item.addedBy?.sub === authState.user?.sub;
                                return (
                                  <div
                                    key={item.queueId}
                                    className="flex items-center justify-between gap-2.5 p-2 rounded-[9px] bg-[#1a1a1f]/80 border border-white/[0.06] hover:border-white/[0.12]"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                      <span className="text-[11px] font-mono text-[#85858b] w-4 text-center shrink-0">
                                        {idx + 1}
                                      </span>
                                      <img
                                        src={item.track?.cover}
                                        alt={item.track?.title}
                                        className="w-9 h-9 rounded-[6px] object-cover shrink-0 bg-[#232325]"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <div className="text-[12.5px] font-medium text-[#ededed] truncate">
                                          {item.track?.title}
                                        </div>
                                        <div className="text-[11px] text-[#85858b] truncate">
                                          {item.track?.artist} · bởi {item.addedBy?.name || 'Host'}
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      {jamState.isHost && (
                                        <>
                                          <button
                                            type="button"
                                            title="Phát luôn ngay bây giờ"
                                            onClick={() => handleRoomQueueAction('play_now', item.queueId)}
                                            className="h-7 px-2 rounded-[6px] bg-[#4cc38a]/18 hover:bg-[#4cc38a]/30 text-[#8fe3b5] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                          >
                                            <Play className="w-3 h-3 fill-current" />
                                            <span className="hidden sm:inline">Phát luôn</span>
                                          </button>
                                          {idx > 0 && (
                                            <button
                                              type="button"
                                              title="Ưu tiên lên phát kế tiếp (#1)"
                                              onClick={() => handleRoomQueueAction('play_next', item.queueId)}
                                              className="h-7 px-2 rounded-[6px] bg-[#e5884b]/18 hover:bg-[#e5884b]/30 text-[#f3a668] text-[11px] font-medium cursor-pointer"
                                            >
                                              ↑ Kế tiếp
                                            </button>
                                          )}
                                        </>
                                      )}
                                      {canRemove && (
                                        <button
                                          type="button"
                                          title="Xóa khỏi hàng đợi"
                                          onClick={() => handleRoomQueueAction('remove', item.queueId)}
                                          className="w-7 h-7 rounded-[6px] hover:bg-[#e5484d]/20 text-[#85858b] hover:text-[#ef5b5b] inline-flex items-center justify-center cursor-pointer"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Host Approval Queue */}
                        {jamState.isHost && (jamState.room.pendingRequests || []).length > 0 && (
                          <div className="rounded-[12px] p-3.5 bg-[#e5884b]/10 border border-[#e5884b]/30 space-y-2.5">
                            <div className="text-[12px] font-semibold text-[#f3a668]">
                              Yêu cầu xin tham gia ({jamState.room.pendingRequests.length})
                            </div>
                            <div className="space-y-2">
                              {jamState.room.pendingRequests.map((reqUser) => (
                                <div
                                  key={reqUser.sub}
                                  className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[9px] bg-[#141416]/85 border border-[rgba(237,237,237,0.08)]"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    {reqUser.avatar ? (
                                      <img
                                        src={reqUser.avatar}
                                        alt={reqUser.name}
                                        className="w-8 h-8 rounded-full object-cover"
                                      />
                                    ) : (
                                      <div className="w-8 h-8 rounded-full bg-[#26262a] flex items-center justify-center text-[12px] font-semibold">
                                        {(reqUser.name || 'U')[0].toUpperCase()}
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <div className="text-[13px] font-medium text-[#ededed] truncate">
                                        {reqUser.name}
                                      </div>
                                      <div className="text-[11px] text-[#85858b]">
                                        Muốn tham gia nghe chung cùng bạn
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() =>
                                        handleApproveRoomMember(reqUser.sub, true, reqUser.name)
                                      }
                                      className="h-8 px-3 rounded-[7px] bg-[#4cc38a] hover:bg-[#5ed49b] text-[#09120c] text-[12px] font-semibold cursor-pointer"
                                    >
                                      Chấp nhận
                                    </button>
                                    <button
                                      onClick={() =>
                                        handleApproveRoomMember(reqUser.sub, false, reqUser.name)
                                      }
                                      className="h-8 px-3 rounded-[7px] surface-raised hover:bg-[#e5484d]/20 text-[#ef5b5b] text-[12px] cursor-pointer"
                                    >
                                      Từ chối
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* STATE 3: IDLE — COLLAPSED BY DEFAULT FOR MINIMAL UI */}
                    {jamState.status === 'idle' && showJamPanel && (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Create Room Form */}
                        <form
                          onSubmit={handleCreateJamRoom}
                          className="rounded-[12px] p-4 bg-[#141416]/80 border border-[rgba(237,237,237,0.07)] space-y-3"
                        >
                          <div className="text-[13px] font-semibold text-[#ededed]">
                            Tạo phòng nghe chung mới
                          </div>
                          <input
                            type="text"
                            value={roomCreateForm.name}
                            onChange={(e) =>
                              setRoomCreateForm((p) => ({ ...p, name: e.target.value }))
                            }
                            placeholder="Tên phòng (vd: Chill đêm khuya cùng tao...)"
                            className="w-full h-9 px-3 rounded-[8px] bg-[#1b1b1e] border border-[rgba(237,237,237,0.1)] text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none select-text"
                          />
                          <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#a1a1a6]">
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={roomCreateForm.isPublic}
                                onChange={(e) =>
                                  setRoomCreateForm((p) => ({ ...p, isPublic: e.target.checked }))
                                }
                                className="accent-[#4cc38a]"
                              />
                              <span>Phòng Public (hiện cho mọi người)</span>
                            </label>
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={roomCreateForm.requireApproval}
                                onChange={(e) =>
                                  setRoomCreateForm((p) => ({
                                    ...p,
                                    requireApproval: e.target.checked,
                                  }))
                                }
                                className="accent-[#e5884b]"
                              />
                              <span>Chủ phòng phải duyệt mới được vào</span>
                            </label>
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={roomCreateForm.queueMode === 'approval'}
                                onChange={(e) =>
                                  setRoomCreateForm((p) => ({
                                    ...p,
                                    queueMode: e.target.checked ? 'approval' : 'open',
                                  }))
                                }
                                className="accent-[#b4a7f5]"
                              />
                              <span>Host duyệt bài đề xuất (tắt = ai cũng tự thêm bài)</span>
                            </label>
                          </div>
                          <button
                            type="submit"
                            disabled={isRoomBusy}
                            className="h-9 px-4 rounded-[8px] bg-[#ededed] hover:bg-white text-[#111113] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Tạo phòng & lấy mã chia sẻ
                          </button>
                        </form>

                        {/* Join by Code + Public Rooms */}
                        <div className="rounded-[12px] p-4 bg-[#141416]/80 border border-[rgba(237,237,237,0.07)] space-y-3">
                          <div className="text-[13px] font-semibold text-[#ededed]">
                            Tham gia bằng mã phòng
                          </div>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleJoinJamRoom(joinRoomCodeInput);
                            }}
                            className="flex gap-2"
                          >
                            <input
                              type="text"
                              value={joinRoomCodeInput}
                              onChange={(e) => setJoinRoomCodeInput(e.target.value.toUpperCase())}
                              placeholder="Nhập mã 6 ký tự (vd: AB12CD)"
                              className="flex-1 h-9 px-3 rounded-[8px] bg-[#1b1b1e] border border-[rgba(237,237,237,0.1)] font-mono text-[13px] uppercase tracking-wider text-[#ededed] placeholder-[#85858b] focus:outline-none select-text"
                            />
                            <button
                              type="submit"
                              disabled={isRoomBusy || !joinRoomCodeInput.trim()}
                              className="h-9 px-4 rounded-[8px] bg-[#4cc38a] hover:bg-[#5ed49b] text-[#09120c] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Tham gia
                            </button>
                          </form>

                          {publicRooms.length > 0 && (
                            <div className="pt-2 border-t border-[rgba(237,237,237,0.06)] space-y-2">
                              <div className="text-[11px] font-mono text-[#85858b]">
                                PHÒNG PUBLIC ĐANG MỞ ({publicRooms.length})
                              </div>
                              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                                {publicRooms.map((r) => (
                                  <div
                                    key={r.code}
                                    className="flex items-center justify-between gap-2 p-2 rounded-[8px] bg-[#1b1b1e] border border-[rgba(237,237,237,0.06)]"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-[12px] font-medium text-[#ededed] truncate">
                                        {r.name}{' '}
                                        <span className="font-mono text-[10px] text-[#4cc38a]">
                                          #{r.code}
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-[#85858b] truncate">
                                        {r.hostName} · {r.memberCount} người
                                        {r.track?.title ? ` · ${r.track.title}` : ''}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleJoinJamRoom(r.code)}
                                      className="h-7 px-2.5 rounded-[6px] bg-[#ededed] hover:bg-white text-[#111113] text-[11px] font-semibold shrink-0 cursor-pointer"
                                    >
                                      {r.requireApproval ? 'Xin vào' : 'Vào ngay'}
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <h1 className="text-[22px] font-medium tracking-[-0.015em] text-[#ededed]">
                        {language === 'en' ? 'Live Listeners' : 'Mọi người đang nghe gì'}
                      </h1>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#4cc38a]/12 border border-[#4cc38a]/25 text-[#4cc38a] text-[11.5px] font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a] animate-pulse" />
                        <span>{communityFeed.onlineCount}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => fetchCommunityFeed(true)}
                      disabled={communityFeed.loading}
                      className="h-9 px-3.5 rounded-[8px] surface-raised hover:bg-[#2a2a2e] text-[13px] text-[#ededed] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${communityFeed.loading ? 'animate-spin' : ''}`}
                      />
                      <span>{language === 'en' ? 'Refresh' : 'Làm mới'}</span>
                    </button>
                  </div>

                  {communityFeed.listeners.length === 0 ? (
                    <div className="surface-card rounded-[16px] p-10 text-center space-y-3">
                      <div className="w-12 h-12 rounded-full bg-[#232325] border border-[rgba(237,237,237,0.08)] mx-auto flex items-center justify-center">
                        <Users className="w-5 h-5 text-[#85858b]" />
                      </div>
                      <div className="text-[15px] font-medium text-[#ededed]">
                        {language === 'en'
                          ? 'No one is live right now'
                          : 'Chưa có ai đang nghe trực tuyến'}
                      </div>
                      <p className="text-[13px] text-[#85858b] max-w-md mx-auto">
                        {authState.user
                          ? language === 'en'
                            ? 'Play any song to appear live here for everyone!'
                            : 'Hãy phát một bài hát bất kỳ để xuất hiện trực tuyến tại đây cho mọi người cùng nghe!'
                          : language === 'en'
                            ? 'Sign in with Google and play a track to share what you are listening to.'
                            : 'Đăng nhập Google và phát nhạc để chia sẻ bài hát bạn đang nghe với cộng đồng.'}
                      </p>
                      {!authState.user && (
                        <button
                          onClick={handleGoogleLogin}
                          className="h-9 px-4 rounded-[8px] bg-[#ededed] hover:bg-white text-[#111113] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
                        >
                          <GoogleGLogo className="w-4 h-4" />
                          <span>{language === 'en' ? 'Sign in with Google' : 'Đăng nhập Google'}</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {[...communityFeed.listeners]
                        .sort((a, b) => {
                          const aMe = authState.user?.sub && a.id === authState.user.sub ? 1 : 0;
                          const bMe = authState.user?.sub && b.id === authState.user.sub ? 1 : 0;
                          if (aMe !== bMe) return bMe - aMe;
                          const aAdm = a.isAdmin ? 1 : 0;
                          const bAdm = b.isAdmin ? 1 : 0;
                          if (aAdm !== bAdm) return bAdm - aAdm;
                          const aSup = a.isSupporter ? 1 : 0;
                          const bSup = b.isSupporter ? 1 : 0;
                          if (aSup !== bSup) return bSup - aSup;
                          return 0;
                        })
                        .map((listener) => {
                        const isMe = Boolean(authState.user?.sub && listener.id === authState.user.sub);
                        const isListenerAdmin = Boolean(
                          listener.isAdmin || (isMe && authState.isAdmin)
                        );
                        const isListenerSupporter = Boolean(
                          !isListenerAdmin && (listener.isSupporter || (isMe && authState.isSupporter))
                        );
                        const isListenerContributor = Boolean(
                          !isListenerAdmin && (listener.isContributor || (isMe && authState.isContributor))
                        );
                        const track = listener.track;
                        const pct =
                          track && listener.duration > 0
                            ? Math.min(100, Math.max(0, (listener.currentTime / listener.duration) * 100))
                            : 0;
                        const isSameAsMine = Boolean(track && currentTrack?.id === track.id);
                        return (
                          <div
                            key={listener.id}
                            className={`relative overflow-hidden rounded-[14px] p-4 flex flex-col justify-between gap-3.5 transition-all duration-300 ${
                              isListenerAdmin
                                ? 'bg-gradient-to-br from-[#1c1917] via-[#161619] to-[#191518] border border-[#f59e0b]/30 hover:border-[#fbbf24]/50 shadow-[0_10px_30px_rgba(0,0,0,0.42),0_0_24px_rgba(245,158,11,0.07)]'
                                : isListenerSupporter
                                  ? 'bg-gradient-to-br from-[#0e1c16] via-[#131817] to-[#101a16] border border-[#22c55e]/40 hover:border-[#4ade80]/60 shadow-[0_10px_28px_rgba(0,0,0,0.42),0_0_24px_rgba(34,197,94,0.1)]'
                                  : isListenerContributor
                                    ? 'bg-gradient-to-br from-[#191124] via-[#14131a] to-[#181020] border border-[#8b5cf6]/40 hover:border-[#c084fc]/60 shadow-[0_10px_28px_rgba(0,0,0,0.42),0_0_24px_rgba(139,92,246,0.12)]'
                                    : 'surface-card border border-[rgba(237,237,237,0.07)] hover:border-[rgba(237,237,237,0.16)]'
                            }`}
                          >
                            {/* Subtle Holiday, Admin & Supporter Ambient Accents */}
                            {isListenerAdmin && (
                              <>
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-x-8 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#fbbf24]/65 to-transparent"
                                />
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute -top-10 -left-10 w-36 h-36 rounded-full bg-[#f59e0b]/[0.09] blur-2xl"
                                />
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute -bottom-12 -right-10 w-36 h-36 rounded-full bg-[#ef4444]/[0.07] blur-2xl"
                                />
                              </>
                            )}
                            {isListenerSupporter && (
                              <>
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-x-8 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#4ade80]/75 to-transparent"
                                />
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute -top-10 -left-10 w-36 h-36 rounded-full bg-[#22c55e]/[0.11] blur-2xl"
                                />
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute -bottom-12 -right-10 w-36 h-36 rounded-full bg-[#10b981]/[0.09] blur-2xl"
                                />
                              </>
                            )}

                            {/* Subtle Festive Snowflakes for ALL Users */}
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute top-2.5 right-12 flex items-center gap-2 select-none"
                            >
                              <SnowflakeVector
                                className={`w-3.5 h-3.5 ${
                                  isListenerAdmin
                                    ? 'text-[#fde68a]/25 animate-pulse'
                                    : isListenerSupporter
                                      ? 'text-[#86efac]/30 animate-pulse'
                                      : 'text-white/[0.11]'
                                }`}
                              />
                              <SnowflakeVector
                                className={`w-2.5 h-2.5 translate-y-2 ${
                                  isListenerAdmin
                                    ? 'text-[#fca5a5]/25'
                                    : isListenerSupporter
                                      ? 'text-[#4ade80]/25'
                                      : 'text-white/[0.08]'
                                }`}
                              />
                            </div>

                            {/* Listener Header */}
                            <div className="relative z-10 flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="relative shrink-0">
                                  {/* Festive Santa Hat for EVERY User! */}
                                  <SantaHatVector
                                    className={`w-[22px] h-[17px] absolute -top-[9px] -right-[5px] rotate-[15deg] z-20 pointer-events-none drop-shadow-[0_2px_5px_rgba(0,0,0,0.65)] ${
                                      isListenerAdmin || isListenerSupporter ? 'scale-105' : ''
                                    }`}
                                  />

                                  {/* Avatar Ring: Admin Gold / Supporter Emerald Green / Standard */}
                                  <div
                                    className={
                                      isListenerAdmin
                                        ? 'p-[1.5px] rounded-full bg-gradient-to-tr from-[#f59e0b] via-[#fde68a] to-[#ef4444] shadow-[0_0_14px_rgba(245,158,11,0.28)]'
                                        : isListenerSupporter
                                          ? 'p-[1.5px] rounded-full bg-gradient-to-tr from-[#059669] via-[#4ade80] to-[#22c55e] shadow-[0_0_14px_rgba(34,197,94,0.34)]'
                                          : isListenerContributor
                                            ? 'p-[1.5px] rounded-full bg-gradient-to-tr from-[#7c3aed] via-[#c084fc] to-[#e879f9] shadow-[0_0_14px_rgba(168,85,247,0.36)]'
                                            : ''
                                    }
                                  >
                                    {listener.avatar ? (
                                      <img
                                        src={listener.avatar}
                                        alt={listener.displayName}
                                        className={`w-11 h-11 rounded-full object-cover ${
                                          isListenerAdmin || isListenerSupporter
                                            ? 'border border-[#161619]'
                                            : 'border border-[rgba(237,237,237,0.14)]'
                                        }`}
                                      />
                                    ) : (
                                      <div className="w-11 h-11 rounded-full bg-[#26262a] border border-[rgba(237,237,237,0.12)] flex items-center justify-center text-[15px] font-semibold text-[#ededed]">
                                        {(listener.displayName || 'U')[0].toUpperCase()}
                                      </div>
                                    )}
                                  </div>

                                  <span
                                    title={listener.isOnline ? 'Trực tuyến' : 'Vừa hoạt động'}
                                    className={`absolute -bottom-0.5 -right-0.5 z-10 w-3.5 h-3.5 rounded-full border-2 border-[#18181a] ${
                                      listener.isOnline ? 'bg-[#4cc38a]' : 'bg-[#85858b]'
                                    }`}
                                  />
                                </div>

                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span
                                      className={`text-[14px] font-semibold truncate ${
                                        isListenerAdmin
                                          ? 'name-shimmer-admin'
                                          : isListenerSupporter
                                            ? 'name-shimmer-supporter'
                                            : isListenerContributor
                                              ? 'name-shimmer-contributor'
                                              : 'text-[#ededed]'
                                      }`}
                                    >
                                      {listener.displayName}
                                    </span>

                                    {/* Cool, Tasteful Admin Crown Badge */}
                                    {isListenerAdmin && (
                                      <span
                                        title="CrossTune Creator & Admin"
                                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-gradient-to-r from-[#f59e0b]/18 to-[#ef4444]/15 border border-[#fbbf24]/35 text-[#fcd34d] text-[10px] font-semibold tracking-[0.04em] shrink-0 shadow-[0_0_10px_rgba(245,158,11,0.14)]"
                                      >
                                        <svg
                                          viewBox="0 0 16 16"
                                          fill="currentColor"
                                          className="w-2.5 h-2.5 text-[#fbbf24]"
                                          aria-hidden="true"
                                        >
                                          <path d="M2.2 12.5h11.6l1-7.2-3.7 2.6L8 3.2 4.9 7.9 1.2 5.3l1 7.2zm.3 1.3a.5.5 0 0 0 0 1h11a.5.5 0 0 0 0-1h-11z" />
                                        </svg>
                                        <span>ADMIN</span>
                                      </span>
                                    )}

                                    {/* Emerald Supporter Badge for Donors */}
                                    {isListenerSupporter && (
                                      <span
                                        title="CrossTune Supporter"
                                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-[#22c55e]/16 border border-[#4ade80]/40 text-[#86efac] text-[10px] font-semibold tracking-[0.04em] shrink-0 shadow-[0_0_10px_rgba(34,197,94,0.18)]"
                                      >
                                        <SupporterStarIcon className="w-2.5 h-2.5 text-[#4ade80]" />
                                        <span>SUPPORTER</span>
                                      </span>
                                    )}

                                    {/* Violet Contributor Badge for Community Contributors */}
                                    {isListenerContributor && (
                                      <span
                                        title="Người đóng góp cho CrossTune"
                                        className="contributor-badge-animated inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-gradient-to-r from-[#7c3aed]/28 via-[#a855f7]/22 to-[#e879f9]/18 border border-[#c084fc]/55 text-[#f3e8ff] text-[10px] font-semibold tracking-[0.04em] shrink-0"
                                      >
                                        <Sparkles className="w-2.5 h-2.5 text-[#c4b5fd]" />
                                        <span>ĐÓNG GÓP</span>
                                      </span>
                                    )}

                                    {isMe && (
                                      <span className="px-1.5 py-0.5 rounded bg-[#e5884b]/15 text-[#e5884b] text-[10px] font-medium shrink-0">
                                        {language === 'en' ? 'You' : 'Bạn'}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[12px] text-[#85858b] truncate flex items-center gap-1">
                                    <span>
                                      {listener.bio ||
                                        (listener.isPlaying
                                          ? language === 'en'
                                            ? 'Listening live'
                                            : 'Đang nghe nhạc trực tuyến'
                                          : language === 'en'
                                            ? 'Online on CrossTune'
                                            : 'Đang trực tuyến')}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <span
                                title={
                                  listener.deviceName.includes('App')
                                    ? 'CrossTune PC App'
                                    : listener.deviceName.includes('Mobile')
                                      ? 'CrossTune Mobile'
                                      : 'CrossTune Web Browser'
                                }
                                className={`w-7 h-7 rounded-[7px] border inline-flex items-center justify-center shrink-0 ${
                                  isListenerAdmin
                                    ? 'bg-[#24201c] border-[#fbbf24]/25 text-[#fde68a]'
                                    : isListenerSupporter
                                      ? 'bg-[#12241a] border-[#4ade80]/28 text-[#86efac]'
                                      : 'bg-[#232325] border-[rgba(237,237,237,0.08)] text-[#a1a1a6]'
                                }`}
                              >
                                {listener.deviceName.includes('App') ? (
                                  <Monitor
                                    className={`w-3.5 h-3.5 ${
                                      isListenerAdmin
                                        ? 'text-[#fde68a]'
                                        : isListenerSupporter
                                          ? 'text-[#86efac]'
                                          : 'text-[#ededed]'
                                    }`}
                                    strokeWidth={1.75}
                                  />
                                ) : listener.deviceName.includes('Mobile') ? (
                                  <Smartphone className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.75} />
                                ) : (
                                  <Globe className="w-3.5 h-3.5 text-[#6ea8fe]" strokeWidth={1.75} />
                                )}
                              </span>
                            </div>

                            {/* Currently Listening Track Card (Click to Listen Along!) */}
                            {track ? (
                              <div
                                onPointerDown={() => preResolveTrack(track)}
                                onMouseEnter={() => preResolveTrack(track)}
                                onClick={() => {
                                  playTrack(track, null, 0, { forceRestart: true });
                                  showToast(
                                    language === 'en'
                                      ? `Playing ${track.title} from the start`
                                      : `Đang phát "${track.title}" từ đầu`
                                  );
                                }}
                                className={`relative z-10 group rounded-[11px] p-2.5 border transition-colors cursor-pointer space-y-2.5 ${
                                  isListenerAdmin
                                    ? 'bg-[#121215]/90 border-[#f59e0b]/22 hover:bg-[#1b191d] hover:border-[#fbbf24]/40'
                                    : isListenerSupporter
                                      ? 'bg-[#0e1713]/90 border-[#22c55e]/28 hover:bg-[#13221b] hover:border-[#4ade80]/45'
                                      : isSameAsMine
                                        ? 'bg-[#222426] border-[#e5884b]/35'
                                        : 'bg-[#141416]/90 border-[rgba(237,237,237,0.06)] hover:bg-[#1e1e22] hover:border-[rgba(237,237,237,0.14)]'
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <div className="relative w-12 h-12 rounded-[8px] overflow-hidden shrink-0 bg-[#232325]">
                                    <img
                                      src={track.cover}
                                      alt={track.title}
                                      className="w-full h-full object-cover"
                                    />
                                    <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                      <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                                    </div>
                                    <div className="absolute bottom-0.5 right-0.5">
                                      <PlatformSquareBadge platform={track.platform} size="xs" />
                                    </div>
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      {listener.isPlaying && <EqualizerMini playing={true} />}
                                      <span className="text-[13px] font-medium text-[#ededed] truncate">
                                        {track.title}
                                      </span>
                                    </div>
                                    <div className="text-[12px] text-[#85858b] truncate mt-0.5">
                                      {track.artist}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    className={`h-8 px-2.5 rounded-[7px] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                                      isListenerAdmin
                                        ? 'bg-gradient-to-r from-[#fef3c7] to-[#fde68a] group-hover:from-white group-hover:to-[#fef08a] text-[#18181b]'
                                        : isListenerSupporter
                                          ? 'bg-gradient-to-r from-[#86efac] to-[#4ade80] group-hover:from-[#bbf7d0] group-hover:to-[#86efac] text-[#052e16]'
                                          : 'bg-[#ededed] group-hover:bg-white text-[#111113]'
                                    }`}
                                  >
                                    <Play className="w-3 h-3 fill-current" />
                                    <span>{language === 'en' ? 'Listen' : 'Nghe'}</span>
                                  </button>
                                </div>

                                {listener.duration > 0 && (
                                  <div className="flex items-center gap-2 pt-0.5">
                                    <div className="relative flex-1 h-1.5 rounded-full bg-white/10">
                                      <div
                                        className={`h-full rounded-full ${
                                          isListenerAdmin
                                            ? 'bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#ef4444]'
                                            : 'bg-gradient-to-r from-[#34d399] to-[#a7f3d0]'
                                        }`}
                                        style={{ width: `${pct}%` }}
                                      />
                                      {/* Admin gets a mini Santa Sleigh gliding on the progress bar; Users get a frosty glowing snow dot */}
                                      {isListenerAdmin ? (
                                        <span
                                          aria-hidden="true"
                                          style={{ left: `clamp(10px, ${pct}%, calc(100% - 14px))` }}
                                          className="pointer-events-none absolute -top-[13px] -translate-x-1/2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]"
                                        >
                                          <SantaSleighReindeerVector className="w-7 h-3.5" />
                                        </span>
                                      ) : (
                                        <span
                                          aria-hidden="true"
                                          style={{ left: `clamp(3px, ${pct}%, calc(100% - 3px))` }}
                                          className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#ecfdf5] shadow-[0_0_8px_rgba(110,231,183,0.9)]"
                                        />
                                      )}
                                    </div>
                                    <span className="text-[10px] font-mono tabular-nums text-[#85858b]">
                                      {formatTime(listener.currentTime)} / {formatTime(listener.duration)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="relative z-10 rounded-[10px] px-3 py-2.5 bg-[#141416]/70 border border-[rgba(237,237,237,0.05)] text-[12px] text-[#85858b]">
                                {language === 'en'
                                  ? 'Browsing music...'
                                  : 'Đang duyệt nhạc trên CrossTune...'}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Live Anonymous Guest Visitors (Everyone sees cute animal name + song; ONLY Admin sees IP, location & diagnostics!) */}
                  {(authState.isAdmin || (communityFeed.guests || []).length > 0) && (
                    <div className="pt-4 border-t border-[rgba(237,237,237,0.08)] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {authState.isAdmin && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e5884b]/15 border border-[#e5884b]/35 text-[11px] font-mono text-[#f3a668]">
                              <Shield className="w-3 h-3" />
                              <span>ADMIN VIEW</span>
                            </span>
                          )}
                          <h2 className="text-[16px] font-semibold text-[#ededed]">
                            {language === 'en'
                              ? `Anonymous visitors (${(communityFeed.guests || []).length})`
                              : `Khách vãng lai đang ghé trang (${(communityFeed.guests || []).length})`}
                          </h2>
                        </div>
                        {authState.isAdmin && (
                          <span className="text-[11.5px] text-[#85858b]">
                            Chỉ Admin mới thấy IP, vị trí & chẩn đoán phát nhạc
                          </span>
                        )}
                      </div>

                      {!(communityFeed.guests || []).length ? (
                        <div className="surface-card rounded-[12px] p-4 text-[12.5px] text-[#85858b]">
                          Hiện chưa có khách vãng lai (chưa đăng nhập) nào đang truy cập trang.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                          {(communityFeed.guests || []).map((g) => {
                            const gPct =
                              g.track && g.duration > 0
                                ? Math.min(100, Math.max(0, (g.currentTime / g.duration) * 100))
                                : 0;
                            const status = authState.isAdmin
                              ? g.healthStatus || (g.track ? (g.isPlaying ? 'playing' : 'paused') : 'browsing')
                              : g.track
                                ? g.isPlaying
                                  ? 'playing'
                                  : 'paused'
                                : 'browsing';
                            const isAlert = authState.isAdmin && (status === 'stuck' || status === 'error');
                            const guestLabel = g.guestName || `Khách #${String(g.guestId).slice(-5).toUpperCase()}`;
                            const guestEmoji = g.guestEmoji || '🐾';
                            return (
                              <div
                                key={g.guestId}
                                className={`surface-card rounded-[14px] p-3.5 border space-y-2.5 transition-colors ${
                                  isAlert
                                    ? 'border-[#ef5b5b]/55 bg-[#221416]/85'
                                    : authState.isAdmin && status === 'buffering'
                                      ? 'border-[#f59e0b]/45'
                                      : 'border-white/[0.08]'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-[18px] shrink-0 select-none">
                                      {guestEmoji}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span
                                          className={`w-2 h-2 rounded-full shrink-0 ${
                                            isAlert
                                              ? 'bg-[#ef5b5b] animate-ping'
                                              : authState.isAdmin && status === 'buffering'
                                                ? 'bg-[#f59e0b] animate-pulse'
                                                : 'bg-[#4cc38a] animate-pulse'
                                          }`}
                                        />
                                        <span className="text-[13.5px] font-semibold text-[#ededed] truncate">
                                          {guestLabel}
                                        </span>
                                        <span
                                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                            isAlert
                                              ? 'bg-[#ef5b5b]/20 border border-[#ef5b5b]/45 text-[#fca5a5]'
                                              : authState.isAdmin && status === 'buffering'
                                                ? 'bg-[#f59e0b]/20 border border-[#fbbf24]/40 text-[#fde68a]'
                                                : status === 'playing'
                                                  ? 'bg-[#22c55e]/15 border border-[#4ade80]/30 text-[#86efac]'
                                                  : 'bg-white/[0.06] text-[#a1a1a6]'
                                          }`}
                                        >
                                          {authState.isAdmin && status === 'stuck'
                                            ? `⚠ Kẹt nhạc (${g.stalledSec || 6}s)`
                                            : authState.isAdmin && status === 'error'
                                              ? '✕ Lỗi phát'
                                              : authState.isAdmin && status === 'buffering'
                                                ? '◌ Đang đệm...'
                                                : status === 'playing'
                                                  ? authState.isAdmin
                                                    ? '● Đang chạy mượt'
                                                    : '● Đang nghe'
                                                  : status === 'paused'
                                                    ? '⏸ Tạm dừng'
                                                    : authState.isAdmin
                                                      ? g.activeView || 'home'
                                                      : 'Đang ghé thăm'}
                                        </span>
                                      </div>

                                      {/* STRICTLY ADMIN-ONLY: IP & Location */}
                                      {authState.isAdmin && (g.ip || g.location) && (
                                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] font-mono">
                                          {g.ip && (
                                            <span className="px-1.5 py-0.5 rounded bg-[#e5884b]/12 border border-[#e5884b]/25 text-[#f3a668]">
                                              {g.ip}
                                            </span>
                                          )}
                                          {g.location && (
                                            <span className="text-[#a1a1a6] truncate">
                                              📍 {g.location}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    {authState.isAdmin && g.engine && g.engine !== 'none' && (
                                      <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-[#a1a1a6] uppercase">
                                        {g.engine === 'youtube' ? 'YT' : 'Audio'}
                                      </span>
                                    )}
                                    <span
                                      title={g.deviceName}
                                      className="w-7 h-7 rounded-[7px] bg-[#232325] border border-white/10 inline-flex items-center justify-center"
                                    >
                                      {String(g.deviceName || '').includes('App') ? (
                                        <Monitor className="w-3.5 h-3.5 text-[#ededed]" />
                                      ) : String(g.deviceName || '').includes('Mobile') ? (
                                        <Smartphone className="w-3.5 h-3.5 text-[#4cc38a]" />
                                      ) : (
                                        <Globe className="w-3.5 h-3.5 text-[#6ea8fe]" />
                                      )}
                                    </span>
                                  </div>
                                </div>

                                {authState.isAdmin && g.lastError && (
                                  <div className="px-2.5 py-1.5 rounded-[8px] bg-[#ef5b5b]/15 border border-[#ef5b5b]/35 text-[11px] font-mono text-[#fca5a5] truncate">
                                    Lỗi: {g.lastError}
                                  </div>
                                )}

                                {g.track ? (
                                  <div
                                    onMouseEnter={() => preResolveTrack(g.track)}
                                    onPointerDown={() => preResolveTrack(g.track)}
                                    onClick={() => playTrack(g.track, null, 0, { forceRestart: true })}
                                    className="group rounded-[10px] p-2.5 bg-[#141416]/90 border border-white/[0.07] hover:border-white/[0.18] space-y-2 cursor-pointer transition-colors"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <img
                                        src={g.track.cover}
                                        alt={g.track.title}
                                        className="w-10 h-10 rounded-[7px] object-cover shrink-0 bg-[#232325]"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-1.5">
                                          {status === 'playing' && <EqualizerMini playing={true} />}
                                          <span className="text-[12.5px] font-medium text-[#ededed] truncate">
                                            {g.track.title}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-[#85858b] truncate">
                                          {g.track.artist}
                                        </div>
                                      </div>
                                      <Play className="w-3.5 h-3.5 text-[#a1a1a6] group-hover:text-white shrink-0" />
                                    </div>

                                    {/* Live Playback Clock & Health Progress Bar */}
                                    <div className="flex items-center gap-2">
                                      <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                                        <div
                                          className={`h-full rounded-full transition-[width] duration-500 ${
                                            isAlert
                                              ? 'bg-[#ef5b5b]'
                                              : authState.isAdmin && status === 'buffering'
                                                ? 'bg-[#f59e0b]'
                                                : 'bg-[#4cc38a]'
                                          }`}
                                          style={{ width: `${gPct}%` }}
                                        />
                                      </div>
                                      <span
                                        className={`text-[10.5px] font-mono tabular-nums shrink-0 ${
                                          isAlert ? 'text-[#fca5a5] font-semibold' : 'text-[#a1a1a6]'
                                        }`}
                                      >
                                        {formatTime(g.currentTime)} / {formatTime(g.duration)}
                                      </span>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="rounded-[9px] px-2.5 py-2 bg-[#141416]/65 border border-white/[0.05] text-[11.5px] text-[#85858b]">
                                    Đang lướt xem trang CrossTune...
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* ============================================================ */}
              {/* VIEW 3: DISCOVER (MINIMAL GENRE CHIPS, PLAYLISTS & ALBUMS)   */}
              {/* ============================================================ */}
              {activeNav === 'discover' && (
                <section className="animate-view-enter space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-[22px] font-medium tracking-[-0.015em] text-[#ededed]">
                      {t.discover}
                    </h1>
                    {isHomeLoading && (
                      <Loader2 className="w-4 h-4 animate-spin text-[#e5884b]" />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {homeCategories.map((cat) => {
                      const active = activeCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          onClick={() => selectSpotifyCategory(cat.id)}
                          className={`h-9 px-4 rounded-[9px] text-[13.5px] border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#ededed] border-[#ededed] text-[#111113] font-medium'
                              : 'surface-card text-[#a1a1a6] hover:text-[#ededed]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>

                  {spotifyPlaylists.length > 0 && (
                    <div className="space-y-3">
                      <h2 className="text-[16px] font-medium text-[#ededed]">
                        {t.spotifyPlaylistsTitle}
                      </h2>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        {spotifyPlaylists.map((pl) => (
                          <div
                            key={pl.id}
                            onClick={() => openSpotifyPlaylist(pl)}
                            className="surface-card rounded-[12px] p-2.5 flex flex-col gap-2 cursor-pointer group"
                          >
                            <div className="aspect-square rounded-[8px] overflow-hidden relative bg-[#232325]">
                              <img
                                src={pl.cover}
                                alt={pl.title}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playRandomSpotifyPlaylist(pl);
                                }}
                                className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-[#ededed] hover:bg-white text-[#111113] opacity-95 lg:opacity-0 lg:group-hover:opacity-100 active:scale-95 hover:scale-105 transition-all flex items-center justify-center shadow-lg cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                              </button>
                            </div>
                            <div className="text-[13px] font-medium text-[#ededed] truncate px-0.5">
                              {pl.title}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {spotifyAlbums.length > 0 && (
                    <div className="space-y-3">
                      <h2 className="text-[16px] font-medium text-[#ededed]">
                        {t.spotifyAlbumsTitle}
                      </h2>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                        {spotifyAlbums.map((alb) => (
                          <div
                            key={alb.id}
                            onClick={() => openAlbumDetail(alb)}
                            className="group surface-card rounded-[12px] p-3 space-y-2 cursor-pointer"
                          >
                            <div className="relative aspect-square rounded-[8px] overflow-hidden bg-[#232325]">
                              <img
                                src={alb.cover}
                                alt={alb.title}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playRandomSpotifyAlbum(alb);
                                }}
                                className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-[#ededed] hover:bg-white text-[#111113] opacity-95 lg:opacity-0 lg:group-hover:opacity-100 active:scale-95 hover:scale-105 transition-all flex items-center justify-center shadow-lg cursor-pointer"
                              >
                                <Play className="w-4 h-4 fill-current ml-0.5" />
                              </button>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-medium text-[#ededed] truncate">
                                {alb.title}
                              </div>
                              <div className="text-[12px] text-[#85858b] truncate">
                                {alb.artist}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* ============================================================ */}
              {/* VIEW 4: LIBRARY / LIKED / DOWNLOADS / PLAYLIST DETAIL        */}
              {/* ============================================================ */}
              {activeNav === 'library' && (
                <section className="animate-view-enter space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-[22px] font-medium tracking-[-0.015em] text-[#ededed]">
                      {t.library}
                    </h1>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setShowImportModal(true)}
                        className="h-9 px-3.5 rounded-[8px] surface-raised text-[13px] text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Link2 className="w-4 h-4 text-[#a1a1a6]" strokeWidth={1.5} />
                        <span>{t.importBtn}</span>
                      </button>
                      <button
                        onClick={() => setShowNewPlaylistModal(true)}
                        className="h-9 px-3.5 rounded-[8px] bg-[#ededed] text-[#111113] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" strokeWidth={1.5} />
                        <span>{language === 'en' ? 'New' : 'Tạo mới'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {library.playlists.map((pl) => (
                      <div
                        key={pl.id}
                        onClick={() => navigateTo(`playlist:${pl.id}`)}
                        className="group relative surface-card rounded-[14px] p-3 cursor-pointer space-y-2"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deletePlaylist(pl.id);
                          }}
                          title={language === 'en' ? 'Delete playlist' : 'Xóa danh sách phát'}
                          className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-black/70 hover:bg-[#ef5b5b] text-white/90 hover:text-white opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center cursor-pointer shadow-md"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <div className="relative aspect-square rounded-[8px] overflow-hidden bg-[#232325]">
                          <img
                            src={pl.cover}
                            alt={pl.name}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          {pl.tracks?.length > 0 && (
                            <button
                              type="button"
                              title={
                                language === 'en'
                                  ? 'Shuffle & play random'
                                  : 'Phát ngẫu nhiên trong danh sách'
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                playRandomFromTracks(pl.tracks, pl.name);
                              }}
                              className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-[#ededed] hover:bg-white text-[#111113] opacity-95 lg:opacity-0 lg:group-hover:opacity-100 active:scale-95 hover:scale-105 transition-all flex items-center justify-center shadow-lg cursor-pointer"
                            >
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            </button>
                          )}
                        </div>
                        <div className="text-[14px] font-medium text-[#ededed] truncate">
                          {pl.name}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {activeNav === 'liked' && (
                <section className="animate-view-enter space-y-5">
                  <div className="surface-card rounded-[14px] p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-[12px] font-mono text-[#85858b]">Collection</div>
                      <h1 className="text-[24px] font-medium text-[#ededed] mt-0.5">
                        Liked songs
                      </h1>
                      <p className="text-[12px] font-mono tabular-nums text-[#85858b] mt-1">
                        {library.likedTracks.length} tracks
                      </p>
                    </div>
                    {library.likedTracks.length > 0 && (
                      <button
                        onClick={() =>
                          playTrack(library.likedTracks[0], library.likedTracks.slice(1))
                        }
                        className="h-9 px-4 rounded-[8px] bg-[#ededed] text-[#111113] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" /> Play all
                      </button>
                    )}
                  </div>
                  {renderTrackTable(
                    library.likedTracks,
                    library.likedTracks,
                    'Chưa có bài hát yêu thích nào'
                  )}
                </section>
              )}

              {activeNav === 'downloads' && (
                <section className="animate-view-enter space-y-5">
                  <div className="surface-card rounded-[14px] p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-[12px] font-mono text-[#4cc38a]">
                        Offline MP3
                      </div>
                      <h1 className="text-[24px] font-medium text-[#ededed] mt-0.5">
                        {t.downloadsTitle}
                      </h1>
                      <p className="text-[13px] text-[#a1a1a6] mt-1">
                        {library.downloads.length} MP3 · {offlineInfo.offlineDir || 'OfflineMusic'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={openOfflineMusicFolder}
                        className="h-9 px-3.5 rounded-[8px] surface-raised hover:bg-[#2c2c30] text-[13px] text-[#ededed] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <FolderOpen className="w-4 h-4 text-[#a1a1a6]" strokeWidth={1.5} />
                        <span>{t.openMp3Folder}</span>
                      </button>
                      {library.downloads.length > 0 && (
                        <button
                          onClick={() =>
                            playTrack(library.downloads[0], library.downloads.slice(1))
                          }
                          className="h-9 px-4 rounded-[8px] bg-[#ededed] text-[#111113] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{t.playOffline}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {renderTrackTable(
                    library.downloads,
                    library.downloads,
                    language === 'en'
                      ? 'No offline MP3 tracks yet. Click the Download button on any Spotify, YouTube, or SoundCloud track to save it.'
                      : 'Chưa có bài MP3 offline nào. Bấm biểu tượng Tải xuống ở bất kỳ bài hát nào từ Spotify, YouTube hoặc SoundCloud để lưu về máy.'
                  )}
                </section>
              )}

              {/* ============================================================ */}
              {/* VIEW 5: APP SETTINGS (CLEAN 4-TAB FULL-WIDTH STUDIO LAYOUT)  */}
              {/* ============================================================ */}
              {activeNav === 'wrapped' && (
                <WrappedView
                  wrappedData={wrappedData}
                  playHistory={playHistory}
                  likedTracks={library.likedTracks || []}
                  authUser={authState.user}
                  onPlayTrack={(track, list) =>
                    playTrack(track, list || null, 0, { forceRestart: true })
                  }
                  showToast={showToast}
                />
              )}

              {activeNav === 'settings' && (
                <section className="animate-view-enter space-y-5 w-full">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <h1 className="text-[24px] font-medium tracking-[-0.015em] text-[#ededed]">
                        {t.settingsTitle}
                      </h1>
                      <p className="text-[13px] text-[#85858b] mt-1">{t.settingsSubtitle}</p>
                    </div>
                    <span className="text-[11px] font-mono text-[#85858b] px-2.5 py-1 rounded-[6px] bg-[#19191b] border border-[rgba(237,237,237,0.08)]">
                      CrossTune v{authState.appVersion} · CrossTune Developer
                    </span>
                  </div>

                  {/* Clean Horizontal Settings Category Tabs */}
                  <div className="flex items-center gap-1.5 p-1 rounded-[10px] bg-[#141415]/90 border border-[rgba(237,237,237,0.08)] overflow-x-auto no-scrollbar">
                    {[
                      {
                        id: 'account',
                        label: isDesktopElectron
                          ? language === 'en'
                            ? 'Account & Updates'
                            : 'Tài khoản & Cập nhật'
                          : language === 'en'
                            ? 'Account'
                            : 'Tài khoản',
                        icon: Cloud,
                      },
                      {
                        id: 'appearance',
                        label: language === 'en' ? 'Appearance' : 'Giao diện',
                        icon: Palette,
                      },
                      {
                        id: 'audio',
                        label: language === 'en' ? 'Audio & EQ' : 'Âm thanh & EQ',
                        icon: SlidersHorizontal,
                      },
                    ].map((tab) => {
                      const active = settingsTab === tab.id;
                      const TabIcon = tab.icon;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => setSettingsTab(tab.id)}
                          className={`h-9 px-3.5 rounded-[7px] text-[13px] whitespace-nowrap inline-flex items-center gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#ededed] text-[#111113] font-medium'
                              : 'text-[#a1a1a6] hover:text-[#ededed] hover:bg-white/5'
                          }`}
                        >
                          <TabIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* TAB 1: APPEARANCE (Language + Noel + 4x2 Symmetric Background Grid) */}
                  {settingsTab === 'appearance' && (
                    <div className="space-y-4">
                      <div className="surface-card rounded-[14px] divide-y divide-[rgba(237,237,237,0.06)]">
                        {/* Language Row */}
                        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-[8px] bg-[#232325] border border-[rgba(237,237,237,0.08)] flex items-center justify-center shrink-0">
                              <Globe className="w-4 h-4 text-[#e5884b]" strokeWidth={1.5} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[14px] font-medium text-[#ededed]">{t.langSection}</div>
                              <div className="text-[12px] text-[#85858b] mt-0.5">{t.langDesc}</div>
                            </div>
                          </div>
                          <div className="flex items-center p-1 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.08)] gap-1 shrink-0">
                            {[
                              { id: 'vi', label: 'Tiếng Việt' },
                              { id: 'en', label: 'English' },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                onClick={() => {
                                  setLanguage(opt.id);
                                  showToast(
                                    opt.id === 'en'
                                      ? 'Language set to English'
                                      : 'Đã chuyển sang Tiếng Việt'
                                  );
                                }}
                                className={`h-8 px-3.5 rounded-[6px] text-[13px] transition-colors cursor-pointer ${
                                  language === opt.id
                                    ? 'bg-[#ededed] text-[#111113] font-medium'
                                    : 'text-[#a1a1a6] hover:text-[#ededed]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Noel Decorations Row */}
                        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-[8px] bg-[#232325] border border-[rgba(237,237,237,0.08)] flex items-center justify-center shrink-0">
                              <Snowflake className="w-4 h-4 text-[#8ebcf8]" strokeWidth={1.5} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[14px] font-medium text-[#ededed]">{t.noelTitle}</div>
                              <div className="text-[12px] text-[#85858b] mt-0.5">{t.noelDesc}</div>
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              setNoelMode((prev) => {
                                const next = !prev;
                                if (next && bgPreset === 'graphite') setBgPreset('christmas_noel');
                                if (!next && bgPreset === 'christmas_noel') setBgPreset('graphite');
                                return next;
                              });
                            }}
                            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                              noelMode ? 'bg-[#dc3545]' : 'bg-[#2a2a2e]'
                            }`}
                          >
                            <span
                              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                                noelMode ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Background Customization (Symmetric 4x2 Grid) */}
                      <div className="surface-card rounded-[14px] p-5 space-y-4">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-[8px] bg-[#232325] border border-[rgba(237,237,237,0.08)] flex items-center justify-center shrink-0">
                            <Palette className="w-4 h-4 text-[#e5884b]" strokeWidth={1.5} />
                          </div>
                          <div>
                            <div className="text-[14px] font-medium text-[#ededed]">{t.bgSection}</div>
                            <div className="text-[12px] text-[#85858b] mt-0.5">{t.bgDesc}</div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {BG_PRESETS.map((preset) => {
                            const selected = bgPreset === preset.id;
                            return (
                              <button
                                key={preset.id}
                                onClick={() => setBgPreset(preset.id)}
                                className={`text-left rounded-[10px] p-2 border transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-[#232325] border-[#e5884b]'
                                    : 'bg-[#141415]/80 border-[rgba(237,237,237,0.08)] hover:border-[rgba(237,237,237,0.2)]'
                                }`}
                              >
                                <div
                                  className="h-12 rounded-[6px] border border-[rgba(237,237,237,0.08)] mb-2 relative overflow-hidden flex items-center justify-center"
                                  style={{ background: preset.swatch }}
                                >
                                  {preset.id === 'custom_image' && customBgUrl ? (
                                    <img
                                      src={customBgUrl}
                                      alt=""
                                      className="w-full h-full object-cover opacity-80"
                                    />
                                  ) : preset.id === 'custom_image' ? (
                                    <ImageIcon className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                                  ) : null}
                                  {selected && (
                                    <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#e5884b] text-[#111113] flex items-center justify-center">
                                      <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                                    </span>
                                  )}
                                </div>
                                <div className="text-[12px] font-medium text-[#ededed] truncate px-0.5">
                                  {language === 'en' ? preset.nameEn : preset.nameVi}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        <div className="pt-2 border-t border-[rgba(237,237,237,0.06)] space-y-3.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <label
                              className={`h-9 px-3.5 rounded-[8px] bg-[#ededed] hover:bg-white text-[#111113] text-[13px] font-medium inline-flex items-center gap-2 shrink-0 ${
                                bgUploadState.active ? 'opacity-70 pointer-events-none' : 'cursor-pointer'
                              }`}
                            >
                              {bgUploadState.active ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Upload className="w-4 h-4" strokeWidth={1.75} />
                              )}
                              <span>
                                {bgUploadState.active ? `${bgUploadState.pct}%` : t.bgUploadBtn}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={bgUploadState.active}
                                onChange={handleUploadCustomBg}
                                className="hidden"
                              />
                            </label>
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const trimmed = customBgUrlDraft.trim();
                                if (!trimmed) return;
                                setCustomBgUrl(trimmed);
                                setBgPreset('custom_image');
                                showToast(
                                  language === 'en'
                                    ? 'Applied custom background URL'
                                    : 'Đã áp dụng ảnh nền tùy chọn'
                                );
                              }}
                              className="flex-1 min-w-[220px] flex items-center gap-2"
                            >
                              <input
                                type="text"
                                value={customBgUrlDraft}
                                onChange={(e) => setCustomBgUrlDraft(e.target.value)}
                                placeholder={t.bgUrlPlaceholder}
                                className="flex-1 h-9 px-3 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.1)] text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none focus:border-[rgba(237,237,237,0.28)] select-text"
                              />
                              <button
                                type="submit"
                                className="h-9 px-3.5 rounded-[8px] surface-raised hover:bg-[#2c2c30] text-[13px] text-[#ededed] cursor-pointer shrink-0"
                              >
                                {t.bgApplyUrl}
                              </button>
                            </form>
                          </div>

                          {/* Live Image Compression & Upload Progress Bar */}
                          {bgUploadState.active && (
                            <div className="rounded-[9px] bg-[#141415] border border-[rgba(237,237,237,0.08)] p-3 space-y-2">
                              <div className="flex items-center justify-between text-[12px]">
                                <span className="text-[#d4d4d8]">{bgUploadState.label}</span>
                                <span className="font-mono tabular-nums text-[#e5884b] font-medium">
                                  {bgUploadState.pct}%
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#232325] overflow-hidden">
                                <div
                                  style={{ width: `${bgUploadState.pct}%` }}
                                  className="h-full rounded-full bg-gradient-to-r from-[#e5884b] to-[#f5b951] transition-[width] duration-200"
                                />
                              </div>
                            </div>
                          )}

                          {(bgPreset === 'custom_image' || bgPreset === 'album_ambient') && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-[12px]">
                                  <span className="text-[#a1a1a6]">{t.bgBlurLabel}</span>
                                  <span className="font-mono tabular-nums text-[#ededed]">{bgBlur}px</span>
                                </div>
                                <input
                                  type="range"
                                  min="0"
                                  max="40"
                                  step="2"
                                  value={bgBlur}
                                  onChange={(e) => setBgBlur(Number(e.target.value))}
                                  className="w-full accent-[#e5884b] h-1 bg-[#2a2a2e] rounded-full cursor-pointer"
                                />
                              </div>
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-[12px]">
                                  <span className="text-[#a1a1a6]">{t.bgDimLabel}</span>
                                  <span className="font-mono tabular-nums text-[#ededed]">{bgDim}%</span>
                                </div>
                                <input
                                  type="range"
                                  min="30"
                                  max="92"
                                  step="2"
                                  value={bgDim}
                                  onChange={(e) => setBgDim(Number(e.target.value))}
                                  className="w-full accent-[#e5884b] h-1 bg-[#2a2a2e] rounded-full cursor-pointer"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: AUDIO & 10-BAND EQUALIZER + MIXUP + AUTO RADIO */}
                  {settingsTab === 'audio' && (
                    <div className="space-y-4">
                      {/* 10-Band EQ Card */}
                      <div className="surface-card rounded-[14px] p-5 space-y-5">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-[8px] bg-[#232325] border border-[rgba(237,237,237,0.08)] flex items-center justify-center shrink-0">
                              <SlidersHorizontal className="w-4 h-4 text-[#e5884b]" strokeWidth={1.5} />
                            </div>
                            <div className="min-w-0 flex flex-col gap-1">
                              <div className="text-[14px] font-medium text-[#ededed]">{t.eqSection}</div>
                              <div className="text-[11.5px] flex items-center gap-1.5">
                                {!eqEnabled ? (
                                  <span className="text-[#85858b]">
                                    {language === 'en' ? 'Equalizer is turned off' : 'Bộ lọc EQ đang tắt'}
                                  </span>
                                ) : activeEngine === 'audio' ? (
                                  <span className="inline-flex items-center gap-1.5 text-[#4cc38a]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a] animate-pulse" />
                                    <span>
                                      {language === 'en'
                                        ? 'Live 10-Band DSP active on current audio'
                                        : 'EQ 10-Band đang xử lý âm thanh trực tiếp (Live DSP)'}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-[#f3a668]">
                                    {isDesktopElectron
                                      ? language === 'en'
                                        ? 'Switching track to Direct Audio DSP...'
                                        : 'Đang chuyển luồng sang Direct Audio DSP...'
                                      : language === 'en'
                                        ? 'Web YouTube player restricts browser EQ — use PC App or SoundCloud/Offline/Local tracks for live 10-Band EQ'
                                        : 'Trình duyệt chặn lọc EQ trên YouTube Player — dùng App PC hoặc nguồn SoundCloud / Offline / Local để nghe EQ trực tiếp'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              ensureAudioEqGraph();
                              setEqEnabled((v) => !v);
                            }}
                            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                              eqEnabled ? 'bg-[#e5884b]' : 'bg-[#2a2a2e]'
                            }`}
                          >
                            <span
                              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                                eqEnabled ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="inline-flex items-center p-1 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.08)] gap-1">
                            {[
                              { id: 'ai', label: t.eqModeAi, icon: Sparkles },
                              { id: 'preset', label: t.eqModePreset, icon: SlidersHorizontal },
                              { id: 'custom', label: t.eqModeCustom, icon: null },
                            ].map((modeOpt) => {
                              const active = eqMode === modeOpt.id;
                              const IconComp = modeOpt.icon;
                              return (
                                <button
                                  key={modeOpt.id}
                                  onClick={() => {
                                    ensureAudioEqGraph();
                                    setEqEnabled(true);
                                    setEqMode(modeOpt.id);
                                  }}
                                  className={`h-8 px-3 rounded-[6px] text-[13px] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#ededed] text-[#111113] font-medium'
                                      : 'text-[#a1a1a6] hover:text-[#ededed]'
                                  }`}
                                >
                                  {IconComp && <IconComp className="w-3.5 h-3.5" strokeWidth={1.75} />}
                                  <span>{modeOpt.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          {eqMode === 'ai' && eqEnabled && aiDetectedEq && (
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-[#e5884b]/12 border border-[#e5884b]/35 text-[12px] text-[#e5884b]">
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {t.eqAiActivePrefix}{' '}
                                <strong>
                                  {language === 'en' ? aiDetectedEq.nameEn : aiDetectedEq.nameVi}
                                </strong>
                                {currentTrack ? ` (${currentTrack.title.slice(0, 22)})` : ''}
                              </span>
                            </div>
                          )}

                          {eqMode === 'custom' && (
                            <button
                              onClick={() => {
                                ensureAudioEqGraph();
                                setEqCustomGains([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
                              }}
                              className="h-8 px-3 rounded-[7px] surface-raised hover:bg-[#2c2c30] text-[12px] text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                              <span>{t.eqReset}</span>
                            </button>
                          )}
                        </div>

                        {eqMode === 'preset' && (
                          <div className="flex flex-wrap gap-2">
                            {EQ_PRESETS.map((preset) => {
                              const selected = eqPresetId === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  onClick={() => {
                                    ensureAudioEqGraph();
                                    setEqEnabled(true);
                                    setEqPresetId(preset.id);
                                  }}
                                  className={`h-8 px-3 rounded-[7px] text-[12px] border transition-colors cursor-pointer ${
                                    selected
                                      ? 'bg-[#e5884b]/18 border-[#e5884b] text-[#ededed] font-medium'
                                      : 'bg-[#141415] border-[rgba(237,237,237,0.08)] text-[#a1a1a6] hover:text-[#ededed]'
                                  }`}
                                >
                                  {language === 'en' ? preset.nameEn : preset.nameVi}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div
                          className={`rounded-[12px] bg-[#141415] border border-[rgba(237,237,237,0.08)] p-4 transition-opacity ${
                            eqEnabled ? 'opacity-100' : 'opacity-45'
                          }`}
                        >
                          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 sm:gap-1.5 items-end">
                            {EQ_BANDS.map((band, idx) => {
                              const val = Number(activeEqGains[idx] || 0);
                              return (
                                <div key={band.freq} className="flex flex-col items-center gap-2">
                                  <span
                                    className={`text-[11px] font-mono tabular-nums ${
                                      val > 0
                                        ? 'text-[#e5884b]'
                                        : val < 0
                                          ? 'text-[#8ebcf8]'
                                          : 'text-[#85858b]'
                                    }`}
                                  >
                                    {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
                                  </span>
                                  <input
                                    type="range"
                                    min="-12"
                                    max="12"
                                    step="0.5"
                                    value={val}
                                    onChange={(e) => {
                                      ensureAudioEqGraph();
                                      const nextVal = Number(e.target.value);
                                      setEqEnabled(true);
                                      setEqMode('custom');
                                      setEqCustomGains((prev) => {
                                        const base =
                                          eqMode === 'custom' ? [...prev] : [...activeEqGains];
                                        base[idx] = nextVal;
                                        return base;
                                      });
                                    }}
                                    className="eq-slider-vertical"
                                  />
                                  <span className="text-[10px] font-mono text-[#a1a1a6]">
                                    {band.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Playback & Mixup Crossfade Card */}
                      <div className="surface-card rounded-[14px] p-5 space-y-5">
                        <div className="text-[14px] font-medium text-[#ededed]">{t.playbackSection}</div>
                        <div className="flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <div className="text-[13px] text-[#ededed]">{t.autoRadioLabel}</div>
                            <div className="text-[12px] text-[#85858b] mt-0.5">{t.autoRadioDesc}</div>
                          </div>
                          <button
                            onClick={() => setAutoRadio((v) => !v)}
                            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                              autoRadio ? 'bg-[#e5884b]' : 'bg-[#2a2a2e]'
                            }`}
                          >
                            <span
                              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                                autoRadio ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>

                        <div className="pt-4 border-t border-[rgba(237,237,237,0.06)] space-y-3">
                          <div className="flex items-center justify-between gap-4">
                            <div>
                              <div className="text-[13px] text-[#ededed]">{t.mixupLabel}</div>
                              <div className="text-[12px] text-[#85858b] mt-0.5">{t.mixupDesc}</div>
                            </div>
                            <span className="font-mono text-[13px] tabular-nums text-[#e5884b] shrink-0">
                              {mixupSeconds === 0 ? 'Off' : `${mixupSeconds}s`}
                            </span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="20"
                            step="1"
                            value={mixupSeconds}
                            onChange={(e) => setMixupSeconds(Number(e.target.value))}
                            className="w-full accent-[#e5884b] h-1 bg-[#2a2a2e] rounded-full cursor-pointer"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            {[0, 5, 10, 15, 20].map((sec) => (
                              <button
                                key={sec}
                                onClick={() => setMixupSeconds(sec)}
                                className={`h-7 px-3 rounded-[6px] text-[12px] font-mono border transition-colors cursor-pointer ${
                                  mixupSeconds === sec
                                    ? 'bg-[#ededed] border-[#ededed] text-[#111113] font-medium'
                                    : 'bg-[#232325] border-[rgba(237,237,237,0.08)] text-[#a1a1a6] hover:text-[#ededed]'
                                }`}
                              >
                                {sec === 0 ? 'Off' : `${sec}s`}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: ACCOUNT, PROFILE & AVATAR SETTINGS */}
                  {settingsTab === 'account' && (
                    <div className="space-y-4">
                      <div className="surface-card rounded-[14px] p-5 space-y-5">
                        {/* Profile Avatar + Account Row */}
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <label
                              title={language === 'en' ? 'Change avatar' : 'Đổi ảnh đại diện'}
                              className="relative w-14 h-14 rounded-full overflow-hidden border-2 border-[#e5884b]/60 bg-[#232325] flex items-center justify-center shrink-0 cursor-pointer group"
                            >
                              {profileAvatar || authState.user?.picture ? (
                                <img
                                  src={profileAvatar || authState.user.picture}
                                  alt={profileDisplayName || authState.user?.name || 'User'}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-[20px] font-semibold text-[#ededed]">
                                  {(profileDisplayName || authState.user?.name || 'C')[0].toUpperCase()}
                                </span>
                              )}
                              <span className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <Camera className="w-4 h-4 text-white" />
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleUploadProfileAvatar}
                                className="hidden"
                              />
                            </label>
                            <div className="min-w-0">
                              <div className="text-[15px] font-semibold text-[#ededed] truncate">
                                {profileDisplayName ||
                                  authState.user?.name ||
                                  (language === 'en' ? 'Guest Profile' : 'Hồ sơ của bạn')}
                              </div>
                              <div className="text-[12px] text-[#85858b] truncate mt-0.5">
                                {authState.user
                                  ? authState.user.email
                                  : language === 'en'
                                    ? 'Not signed in with Google'
                                    : 'Chưa đăng nhập Google'}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {authState.user ? (
                              <>
                                <button
                                  onClick={handleSyncCloudNow}
                                  disabled={isSyncingCloud}
                                  className="h-8 px-3 rounded-[7px] bg-[#ededed] text-[#111113] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  <RefreshCw
                                    className={`w-3.5 h-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`}
                                  />
                                  <span>{language === 'en' ? 'Sync now' : 'Đồng bộ ngay'}</span>
                                </button>
                                <button
                                  onClick={handleGoogleLogout}
                                  className="h-8 px-3 rounded-[7px] surface-raised text-[12px] text-[#ef5b5b] cursor-pointer"
                                >
                                  {language === 'en' ? 'Sign out' : 'Đăng xuất'}
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={handleGoogleLogin}
                                className="h-8 px-3.5 rounded-[7px] bg-[#ededed] hover:bg-white text-[#111113] text-[12px] font-medium inline-flex items-center gap-2 cursor-pointer"
                              >
                                <GoogleGLogo className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {language === 'en' ? 'Sign in with Google' : 'Đăng nhập Google'}
                                </span>
                              </button>
                            )}
                            {isDesktopElectron && (
                              <button
                                onClick={() => checkAppUpdates(false)}
                                disabled={isCheckingUpdate}
                                className="h-8 px-3 rounded-[7px] surface-raised text-[12px] text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <ArrowUpCircle className="w-3.5 h-3.5 text-[#e5884b]" />
                                <span>
                                  {language === 'en' ? 'Check updates' : 'Kiểm tra cập nhật'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Inline Profile Customization (Only shown when signed in so guest mode stays clean) */}
                        {authState.user ? (
                          <div className="pt-4 border-t border-[rgba(237,237,237,0.06)] space-y-3.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <label className="text-[12px] text-[#a1a1a6]">
                                  {language === 'en' ? 'Display name' : 'Tên hiển thị'}
                                </label>
                                <input
                                  type="text"
                                  value={profileDisplayName}
                                  onChange={(e) => setProfileDisplayName(e.target.value)}
                                  placeholder={authState.user?.name || 'CrossTune User'}
                                  className="w-full h-9 px-3 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.1)] text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none focus:border-[rgba(237,237,237,0.28)] select-text"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[12px] text-[#a1a1a6]">
                                  {language === 'en' ? 'Status / Bio' : 'Trạng thái nghe nhạc / Bio'}
                                </label>
                                <input
                                  type="text"
                                  value={profileBio}
                                  onChange={(e) => setProfileBio(e.target.value)}
                                  placeholder={
                                    language === 'en'
                                      ? 'e.g. Late night Lo-Fi & V-Pop'
                                      : 'vd: Chill đêm khuya cùng V-Pop & Lo-Fi'
                                  }
                                  className="w-full h-9 px-3 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.1)] text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none focus:border-[rgba(237,237,237,0.28)] select-text"
                                />
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="h-8 px-3 rounded-[7px] surface-raised hover:bg-[#2c2c30] text-[12px] text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer">
                                <Camera className="w-3.5 h-3.5 text-[#a1a1a6]" />
                                <span>
                                  {language === 'en' ? 'Change avatar photo' : 'Thay ảnh đại diện'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handleUploadProfileAvatar}
                                  className="hidden"
                                />
                              </label>
                              <button
                                onClick={() => handleSaveProfile()}
                                className="h-8 px-4 rounded-[7px] bg-[#ededed] hover:bg-white text-[#111113] text-[12px] font-medium cursor-pointer"
                              >
                                {language === 'en' ? 'Save profile' : 'Lưu hồ sơ'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="pt-3.5 border-t border-[rgba(237,237,237,0.06)] text-[12px] text-[#85858b]">
                            {language === 'en'
                              ? 'Sign in with Google to customize your display name, avatar, and sync Playlists across devices.'
                              : 'Đăng nhập Google để tùy chỉnh tên hiển thị, ảnh đại diện và đồng bộ Playlist riêng cho tài khoản của bạn.'}
                          </div>
                        )}
                      </div>

                      {/* Privacy Setting: Share Listening Activity ("Mọi người đang nghe gì") */}
                      <div className="surface-card rounded-[14px] p-4 sm:p-5 flex items-center justify-between gap-4">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-[9px] bg-[#232325] border border-[rgba(237,237,237,0.08)] flex items-center justify-center shrink-0">
                            <Users className="w-4 h-4 text-[#4cc38a]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[14px] font-medium text-[#ededed]">
                              {language === 'en'
                                ? 'Share my listening activity'
                                : 'Hiển thị bài hát tôi đang nghe cho mọi người'}
                            </div>
                            <div className="text-[12px] text-[#85858b] mt-0.5">
                              {language === 'en'
                                ? 'Allow others to see you online and listen along in Live Listeners'
                                : 'Cho phép người khác thấy bạn đang trực tuyến & bài đang nghe trong mục Mọi người nghe gì'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !shareListening;
                            setShareListening(next);
                            shareListeningRef.current = next;
                            try {
                              localStorage.setItem('crosstune_share_listening_v1', next ? '1' : '0');
                            } catch (_e) {}
                            if (!next) {
                              fetch('/api/community/offline', {
                                method: 'POST',
                                credentials: 'include',
                              }).catch(() => {});
                            }
                            pushPlaybackState({ claim: false, shareListening: next });
                            showToast(
                              next
                                ? language === 'en'
                                  ? 'Listening activity is now visible'
                                  : 'Đã bật chia sẻ bài hát đang nghe'
                                : language === 'en'
                                  ? 'Private mode enabled — hidden from Live Listeners'
                                  : 'Đã bật chế độ ẩn — không hiện trong Mọi người nghe gì'
                            );
                          }}
                          className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                            shareListening ? 'bg-[#4cc38a]' : 'bg-[#2c2c30]'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                              shareListening ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Mobile-only Quick Guide Card: Add CrossTune to iPhone Home Screen */}
                      {!isDesktopElectron && (
                        <div className="md:hidden surface-card rounded-[14px] p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-[8px] bg-[#e5884b]/15 border border-[#e5884b]/35 flex items-center justify-center shrink-0">
                              <Smartphone className="w-4 h-4 text-[#e5884b]" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium text-[#ededed] truncate">
                                {language === 'en'
                                  ? 'Add to iPhone Home Screen'
                                  : 'Thêm CrossTune ra MH chính iPhone'}
                              </div>
                              <div className="text-[11px] text-[#85858b] truncate">
                                {language === 'en'
                                  ? 'Use full-screen like a native app'
                                  : 'Mở toàn màn hình như 1 ứng dụng thật'}
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => setShowIosPwaModal(true)}
                            className="h-8 px-3 rounded-[7px] bg-[#e5884b] text-[#111113] text-[12px] font-semibold shrink-0 cursor-pointer"
                          >
                            {language === 'en' ? 'Guide' : 'Xem cách'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 4: OFFLINE MP3 STORAGE */}
                  {settingsTab === 'storage' && (
                    <div className="surface-card rounded-[14px] p-5 space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-[8px] bg-[#232325] border border-[rgba(237,237,237,0.08)] flex items-center justify-center shrink-0">
                          <FolderOpen className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] font-medium text-[#ededed]">
                            {t.storageSection}
                          </div>
                          <div className="text-[12px] text-[#85858b] mt-0.5">{t.storageDesc}</div>
                        </div>
                      </div>

                      <div className="rounded-[10px] bg-[#141415] border border-[rgba(237,237,237,0.08)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-[12px] text-[#ededed] break-all select-text">
                            {offlineInfo.offlineDir || '<Thư mục cài CrossTune>\\download'}
                          </div>
                          <div className="text-[12px] font-mono tabular-nums text-[#85858b] mt-1">
                            {offlineInfo.count || library.downloads.length} MP3 ·{' '}
                            {((offlineInfo.totalBytes || 0) / (1024 * 1024)).toFixed(1)} MB
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => {
                              const dir = offlineInfo.offlineDir || 'download';
                              if (navigator.clipboard?.writeText) {
                                navigator.clipboard.writeText(dir).catch(() => {});
                              }
                              showToast(
                                language === 'en'
                                  ? 'Copied MP3 folder path'
                                  : 'Đã sao chép đường dẫn thư mục MP3'
                              );
                            }}
                            className="h-8 px-3 rounded-[7px] surface-raised hover:bg-[#2c2c30] text-[12px] text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                            <span>{t.copyPath}</span>
                          </button>
                          <button
                            onClick={openOfflineMusicFolder}
                            className="h-8 px-3 rounded-[7px] bg-[#ededed] hover:bg-white text-[#111113] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>{t.openMp3Folder}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* ============================================================ */}
              {/* VIEW 6: USER PROFILE SETTINGS (Clicked from Sidebar Avatar)  */}
              {/* ============================================================ */}
              {activeNav === 'profile' && (
                <section className="animate-view-enter space-y-5 w-full">
                  <div className="surface-card rounded-[16px] p-6 flex flex-wrap items-center justify-between gap-5">
                    <div className="flex items-center gap-4 min-w-0">
                      {authState.user?.picture ? (
                        <img
                          src={authState.user.picture}
                          alt={profileDisplayName || authState.user.name}
                          className="w-20 h-20 rounded-full object-cover border-2 border-[#e5884b]/60 shadow-lg shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-full bg-[#232325] border border-white/15 flex items-center justify-center text-[28px] font-semibold text-[#ededed] shrink-0">
                          {(profileDisplayName || authState.user?.name || 'C')[0].toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#4cc38a] mb-1">
                          <Cloud className="w-3.5 h-3.5" />
                          <span>
                            {language === 'en' ? 'Google Profile · Synced' : 'Hồ sơ Google · Đã đồng bộ'}
                          </span>
                        </div>
                        <h1 className="text-[24px] font-semibold text-[#ededed] truncate">
                          {profileDisplayName || authState.user?.name || 'CrossTune User'}
                        </h1>
                        <p className="text-[13px] text-[#85858b] truncate">
                          {authState.user?.email || ''}
                        </p>
                        {profileBio && (
                          <p className="text-[13px] text-[#a1a1a6] mt-1">{profileBio}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        onClick={handleSyncCloudNow}
                        disabled={isSyncingCloud}
                        className="h-9 px-3.5 rounded-[8px] bg-[#ededed] hover:bg-white text-[#111113] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`} />
                        <span>{language === 'en' ? 'Sync now' : 'Đồng bộ ngay'}</span>
                      </button>
                      <button
                        onClick={() => navigateTo('settings')}
                        className="h-9 px-3.5 rounded-[8px] surface-raised hover:bg-[#2c2c30] text-[13px] text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5 text-[#a1a1a6]" />
                        <span>{t.settings}</span>
                      </button>
                      {authState.user && (
                        <button
                          onClick={handleGoogleLogout}
                          className="h-9 px-3.5 rounded-[8px] surface-raised hover:bg-[#2c2c30] text-[13px] text-[#ef5b5b] cursor-pointer"
                        >
                          {language === 'en' ? 'Sign out' : 'Đăng xuất'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Listening Stats */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="surface-card rounded-[12px] p-4">
                      <div className="text-[12px] text-[#85858b]">
                        {language === 'en' ? 'Liked songs' : 'Bài hát đã thích'}
                      </div>
                      <div className="text-[22px] font-semibold font-mono tabular-nums text-[#ededed] mt-1">
                        {library.likedTracks.length}
                      </div>
                    </div>
                    <div className="surface-card rounded-[12px] p-4">
                      <div className="text-[12px] text-[#85858b]">
                        {language === 'en' ? 'Playlists' : 'Danh sách phát'}
                      </div>
                      <div className="text-[22px] font-semibold font-mono tabular-nums text-[#ededed] mt-1">
                        {library.playlists.length}
                      </div>
                    </div>
                    <div className="surface-card rounded-[12px] p-4">
                      <div className="text-[12px] text-[#85858b]">
                        {language === 'en' ? 'Recently played' : 'Đã nghe gần đây'}
                      </div>
                      <div className="text-[22px] font-semibold font-mono tabular-nums text-[#ededed] mt-1">
                        {playHistory.length}
                      </div>
                    </div>
                  </div>

                  {/* Personal Profile Customization Form */}
                  <div className="surface-card rounded-[14px] p-5 space-y-4">
                    <div className="text-[15px] font-medium text-[#ededed]">
                      {language === 'en' ? 'Personalize profile' : 'Chỉnh sửa hồ sơ cá nhân'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <label className="text-[12px] text-[#a1a1a6]">
                          {language === 'en' ? 'Display name' : 'Tên hiển thị'}
                        </label>
                        <input
                          type="text"
                          value={profileDisplayName}
                          onChange={(e) => setProfileDisplayName(e.target.value)}
                          placeholder={authState.user?.name || 'CrossTune User'}
                          className="w-full h-9 px-3 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.1)] text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none focus:border-[rgba(237,237,237,0.28)] select-text"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[12px] text-[#a1a1a6]">
                          {language === 'en' ? 'Listening status / Bio' : 'Trạng thái nghe nhạc / Bio'}
                        </label>
                        <input
                          type="text"
                          value={profileBio}
                          onChange={(e) => setProfileBio(e.target.value)}
                          placeholder={
                            language === 'en'
                              ? 'e.g. Late night Lo-Fi & V-Pop vibes'
                              : 'vd: Chill đêm khuya cùng V-Pop & Lo-Fi'
                          }
                          className="w-full h-9 px-3 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.1)] text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none focus:border-[rgba(237,237,237,0.28)] select-text"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        onClick={() => handleSaveProfile()}
                        className="h-9 px-4 rounded-[8px] bg-[#ededed] hover:bg-white text-[#111113] text-[13px] font-medium cursor-pointer"
                      >
                        {language === 'en' ? 'Save profile' : 'Lưu hồ sơ'}
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* ============================================================ */}
              {/* VIEW 7: ADMIN DASHBOARD (Clean Compact Tabbed SaaS Console)  */}
              {/* ============================================================ */}
              {activeNav === 'admin' && authState.isAdmin && (() => {
                const chatThreads = adminData.chatThreads || [];
                const totalUnreadChats = chatThreads.reduce(
                  (sum, t) => sum + Number(t.unreadForAdmin || 0),
                  0
                );
                const feedbacksList = adminData.feedbacks || [];
                const openFeedbacksCount = feedbacksList.filter((f) => f.status !== 'resolved').length;
                const activeGuestsList = adminData.activeGuests || [];
                const guestAlertCount = activeGuestsList.filter(
                  (g) => g.healthStatus === 'stuck' || g.healthStatus === 'error'
                ).length;
                const pendingDonateCount = (adminData.users || []).filter(
                  (u) => u.pendingDonateClaim && !u.isSupporter
                ).length;
                const activeThread =
                  chatThreads.find((t) => t.threadId === selectedAdminChatId) ||
                  chatThreads[0] ||
                  null;
                const userSearchNorm = adminUserSearch.trim().toLowerCase();
                const filteredUsers = userSearchNorm
                  ? (adminData.users || []).filter(
                      (u) =>
                        String(u.name || '').toLowerCase().includes(userSearchNorm) ||
                        String(u.email || '').toLowerCase().includes(userSearchNorm) ||
                        String(u.donateCode || '').toLowerCase().includes(userSearchNorm)
                    )
                  : adminData.users || [];
                const filteredFeedbacks =
                  adminFeedbackFilter === 'open'
                    ? feedbacksList.filter((f) => f.status !== 'resolved')
                    : adminFeedbackFilter === 'resolved'
                      ? feedbacksList.filter((f) => f.status === 'resolved')
                      : feedbacksList;

                return (
                  <section className="animate-view-enter space-y-4 w-full">
                    {/* Row 1: Compact Header + Status Pills + Quick Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="w-9 h-9 rounded-[10px] bg-[#e5884b]/15 border border-[#e5884b]/30 flex items-center justify-center shrink-0">
                          <Shield className="w-4 h-4 text-[#e5884b]" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-[19px] font-semibold text-[#ededed] leading-tight">
                              Quản trị hệ thống
                            </h1>
                            <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-mono text-[#a1a1a6]">
                              v{authState.appVersion}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                                adminData.hasUpstash
                                  ? 'bg-[#4cc38a]/12 border-[#4cc38a]/30 text-[#4cc38a]'
                                  : 'bg-[#ef5b5b]/12 border-[#ef5b5b]/30 text-[#ef5b5b]'
                              }`}
                            >
                              {adminData.hasUpstash ? '● Upstash Online' : '○ Offline'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openSatisfactionFeedback('ask')}
                          className="h-8 px-3 rounded-[8px] surface-raised hover:bg-[#2c2c30] text-[12px] text-[#a1a1a6] hover:text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquareQuote className="w-3.5 h-3.5 text-[#e5884b]" />
                          <span>Test Popup Góp ý</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSupporterCelebration({
                              open: true,
                              isPreview: true,
                              variant: 'supporter',
                            })
                          }
                          className="h-8 px-3 rounded-[8px] bg-[#22c55e]/14 hover:bg-[#22c55e]/24 border border-[#4ade80]/30 text-[12px] font-medium text-[#86efac] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <SupporterStarIcon className="w-3.5 h-3.5 text-[#4ade80]" />
                          <span>Test Supporter</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSupporterCelebration({
                              open: true,
                              isPreview: true,
                              variant: 'contributor',
                            })
                          }
                          className="h-8 px-3 rounded-[8px] bg-[#8b5cf6]/16 hover:bg-[#8b5cf6]/28 border border-[#c084fc]/35 text-[12px] font-medium text-[#e9d5ff] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" />
                          <span>Test Đóng góp</span>
                        </button>
                        <button
                          onClick={loadAdminOverview}
                          disabled={adminData.loading}
                          className="h-8 px-3 rounded-[8px] surface-raised hover:bg-[#2c2c30] text-[12px] text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${adminData.loading ? 'animate-spin' : ''}`} />
                          <span>Làm mới</span>
                        </button>
                      </div>
                    </div>

                    {/* Row 2: 4 Clickable Compact KPI Cards */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setAdminTab('users')}
                        className={`text-left surface-card rounded-[12px] px-3.5 py-3 border transition-all cursor-pointer ${
                          adminTab === 'users'
                            ? 'border-[#8ebcf8]/45 bg-[#1b1f27]'
                            : 'border-[rgba(237,237,237,0.07)] hover:border-[rgba(237,237,237,0.16)]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11.5px] text-[#85858b]">
                          <span className="flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-[#8ebcf8]" /> Tài khoản
                          </span>
                          {pendingDonateCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#f59e0b]/20 text-[#fde68a] text-[10px] font-semibold">
                              {pendingDonateCount} donate
                            </span>
                          )}
                        </div>
                        <div className="text-[21px] font-semibold font-mono text-[#ededed] mt-1">
                          {adminData.totalUsers}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAdminTab('users')}
                        className={`text-left surface-card rounded-[12px] px-3.5 py-3 border transition-all cursor-pointer ${
                          guestAlertCount > 0
                            ? 'border-[#ef5b5b]/45 bg-[#231719]'
                            : 'border-[rgba(237,237,237,0.07)] hover:border-[rgba(237,237,237,0.16)]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11.5px] text-[#85858b]">
                          <span className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#4cc38a] animate-pulse" /> Khách đang nghe
                          </span>
                          {guestAlertCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#ef5b5b]/25 text-[#fca5a5] text-[10px] font-semibold">
                              {guestAlertCount} lỗi
                            </span>
                          )}
                        </div>
                        <div className="text-[21px] font-semibold font-mono text-[#4cc38a] mt-1">
                          {activeGuestsList.length}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAdminTab('chat')}
                        className={`text-left surface-card rounded-[12px] px-3.5 py-3 border transition-all cursor-pointer ${
                          adminTab === 'chat'
                            ? 'border-[#38bdf8]/45 bg-[#162028]'
                            : totalUnreadChats > 0
                              ? 'border-[#ef4444]/40'
                              : 'border-[rgba(237,237,237,0.07)] hover:border-[rgba(237,237,237,0.16)]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11.5px] text-[#85858b]">
                          <span className="flex items-center gap-1.5">
                            <MessageCircle className="w-3.5 h-3.5 text-[#7dd3fc]" /> Chat hỗ trợ
                          </span>
                          {totalUnreadChats > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white text-[10px] font-bold">
                              {totalUnreadChats} mới
                            </span>
                          )}
                        </div>
                        <div className="text-[21px] font-semibold font-mono text-[#ededed] mt-1">
                          {totalUnreadChats}
                          <span className="text-[12px] text-[#85858b] font-normal ml-1">
                            / {chatThreads.length} chat
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAdminTab('feedback')}
                        className={`text-left surface-card rounded-[12px] px-3.5 py-3 border transition-all cursor-pointer ${
                          adminTab === 'feedback'
                            ? 'border-[#e5884b]/50 bg-[#231c17]'
                            : 'border-[rgba(237,237,237,0.07)] hover:border-[rgba(237,237,237,0.16)]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11.5px] text-[#85858b]">
                          <span className="flex items-center gap-1.5">
                            <MessageSquareQuote className="w-3.5 h-3.5 text-[#e5884b]" /> Góp ý chờ fix
                          </span>
                        </div>
                        <div className="text-[21px] font-semibold font-mono text-[#e5884b] mt-1">
                          {openFeedbacksCount}
                          <span className="text-[12px] text-[#85858b] font-normal ml-1">
                            / {feedbacksList.length}
                          </span>
                        </div>
                      </button>
                    </div>

                    {/* Row 3: Clean Segmented Sub-Tab Navigation */}
                    <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-[11px] bg-[#131316] border border-[rgba(237,237,237,0.08)] w-fit">
                      {[
                        {
                          id: 'users',
                          label: 'Người dùng & Khách live',
                          icon: Users,
                          badge: pendingDonateCount > 0 ? pendingDonateCount : 0,
                          badgeColor: 'bg-[#f59e0b] text-[#111113]',
                        },
                        {
                          id: 'chat',
                          label: 'Chat trực tiếp',
                          icon: MessageCircle,
                          badge: totalUnreadChats,
                          badgeColor: 'bg-[#ef4444] text-white',
                        },
                        {
                          id: 'feedback',
                          label: 'Hộp thư Góp ý',
                          icon: MessageSquareQuote,
                          badge: openFeedbacksCount,
                          badgeColor: 'bg-[#e5884b] text-[#111113]',
                        },
                        {
                          id: 'config',
                          label: 'Thông báo & Link',
                          icon: Megaphone,
                          badge: adminData.adminConfig.announcementEnabled ? 'ON' : 0,
                          badgeColor: 'bg-[#4cc38a]/20 text-[#4cc38a]',
                        },
                        {
                          id: 'embeds',
                          label: 'Web nhúng',
                          icon: Globe,
                          badge: (adminData.embedSites || []).length,
                          badgeColor: 'bg-[#38bdf8]/20 text-[#7dd3fc]',
                        },
                      ].map((tab) => {
                        const Icon = tab.icon;
                        const active = adminTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setAdminTab(tab.id)}
                            className={`h-8 px-3 rounded-[8px] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                              active
                                ? 'bg-[#25252b] text-[#ededed] shadow-sm'
                                : 'text-[#85858b] hover:text-[#ededed]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{tab.label}</span>
                            {Boolean(tab.badge) && (
                              <span
                                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold leading-4 ${tab.badgeColor}`}
                              >
                                {tab.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* ======================================================== */}
                    {/* SUB-TAB 1: LIVE GUESTS + REGISTERED USERS (2-COL GRID)   */}
                    {/* ======================================================== */}
                    {adminTab === 'users' && (
                      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start">
                        {/* Left 5 cols: Live Guest Visitors */}
                        <div className="xl:col-span-5 surface-card rounded-[14px] overflow-hidden border border-[rgba(237,237,237,0.08)]">
                          <div className="px-4 py-3 border-b border-[rgba(237,237,237,0.08)] flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-[#4cc38a] animate-pulse" />
                              <span className="text-[13.5px] font-medium text-[#ededed]">
                                Khách vãng lai ({activeGuestsList.length})
                              </span>
                            </div>
                            <span className="text-[10.5px] font-mono text-[#85858b]">
                              Auto 10s · IP & Vị trí
                            </span>
                          </div>
                          {!activeGuestsList.length ? (
                            <div className="py-10 px-4 text-center text-[12.5px] text-[#85858b]">
                              Chưa có khách vãng lai nào đang mở trang lúc này.
                            </div>
                          ) : (
                            <div className="divide-y divide-[rgba(237,237,237,0.06)] max-h-[500px] overflow-y-auto custom-scrollbar">
                              {activeGuestsList.map((g) => {
                                const status =
                                  g.healthStatus ||
                                  (g.track ? (g.isPlaying ? 'playing' : 'paused') : 'browsing');
                                const isAlert = status === 'stuck' || status === 'error';
                                return (
                                  <div
                                    key={g.guestId}
                                    className={`px-4 py-3 space-y-1.5 hover:bg-white/[0.02] ${
                                      isAlert ? 'bg-[#ef5b5b]/[0.06]' : ''
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2 flex-wrap">
                                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                        <span className="text-[12.5px] font-semibold text-[#ededed]">
                                          {g.guestEmoji || '🐾'}{' '}
                                          {g.guestName ||
                                            `Khách #${String(g.guestId).slice(-5).toUpperCase()}`}
                                        </span>
                                        <span
                                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                            status === 'stuck' || status === 'error'
                                              ? 'bg-[#ef5b5b]/22 text-[#fca5a5]'
                                              : status === 'buffering'
                                                ? 'bg-[#f59e0b]/20 text-[#fde68a]'
                                                : status === 'playing'
                                                  ? 'bg-[#22c55e]/15 text-[#86efac]'
                                                  : 'bg-white/[0.06] text-[#a1a1a6]'
                                          }`}
                                        >
                                          {status === 'stuck'
                                            ? `⚠ Kẹt ${g.stalledSec || 6}s`
                                            : status === 'error'
                                              ? `✕ ${g.lastError || 'Lỗi'}`
                                              : status === 'buffering'
                                                ? '◌ Đang đệm'
                                                : status === 'playing'
                                                  ? '● Mượt'
                                                  : status === 'paused'
                                                    ? '⏸ Dừng'
                                                    : 'Đang xem'}
                                        </span>
                                      </div>
                                      <span className="text-[10.5px] font-mono text-[#85858b] px-1.5 py-0.5 rounded bg-white/[0.04]">
                                        {g.deviceName || 'Web'}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#a1a1a6]">
                                      <span className="px-1.5 py-0.2 rounded bg-[#e5884b]/12 border border-[#e5884b]/25 font-mono text-[#f3a668]">
                                        {g.ip}
                                      </span>
                                      <span>📍 {g.location}</span>
                                    </div>

                                    <div className="text-[11.5px] text-[#85858b] truncate flex items-center justify-between gap-2">
                                      <span className="truncate">
                                        {g.track
                                          ? `${g.isPlaying ? '▶' : '⏸'} ${g.track.title} — ${g.track.artist}`
                                          : `Đang xem tab "${g.activeView || 'home'}"`}
                                      </span>
                                      {g.track && (
                                        <span
                                          className={`font-mono text-[10.5px] tabular-nums shrink-0 ${
                                            isAlert ? 'text-[#fca5a5]' : 'text-[#4cc38a]'
                                          }`}
                                        >
                                          {formatTime(g.currentTime)}/{formatTime(g.duration)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Right 7 cols: Registered Users with Instant Search */}
                        <div className="xl:col-span-7 surface-card rounded-[14px] overflow-hidden border border-[rgba(237,237,237,0.08)]">
                          <div className="px-4 py-2.5 border-b border-[rgba(237,237,237,0.08)] flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[13.5px] font-medium text-[#ededed]">
                              Người dùng đăng nhập ({filteredUsers.length})
                            </span>
                            <div className="relative w-full sm:w-[230px]">
                              <Search className="w-3.5 h-3.5 text-[#85858b] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={adminUserSearch}
                                onChange={(e) => setAdminUserSearch(e.target.value)}
                                placeholder="Tìm tên, email, mã donate..."
                                className="w-full h-7.5 pl-8 pr-2.5 rounded-[7px] bg-[#131316] border border-[rgba(237,237,237,0.1)] text-[12px] text-[#ededed] placeholder-[#6d6d74] focus:outline-none focus:border-[rgba(237,237,237,0.25)] select-text"
                              />
                            </div>
                          </div>

                          {filteredUsers.length === 0 ? (
                            <div className="py-10 text-center text-[12.5px] text-[#85858b]">
                              Không tìm thấy người dùng phù hợp.
                            </div>
                          ) : (
                            <div className="divide-y divide-[rgba(237,237,237,0.06)] max-h-[500px] overflow-y-auto custom-scrollbar">
                              {filteredUsers.map((u) => (
                                <div
                                  key={u.sub}
                                  className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 hover:bg-white/[0.02]"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div
                                      className={
                                        u.isSupporter
                                          ? 'p-[1.5px] rounded-full bg-gradient-to-tr from-[#059669] via-[#4ade80] to-[#22c55e] shrink-0'
                                          : 'shrink-0'
                                      }
                                    >
                                      {u.picture ? (
                                        <img
                                          src={u.picture}
                                          alt={u.name}
                                          className="w-8 h-8 rounded-full object-cover border border-white/15 shrink-0"
                                        />
                                      ) : (
                                        <div className="w-8 h-8 rounded-full bg-[#232325] flex items-center justify-center text-[12px] font-medium text-[#ededed] shrink-0">
                                          {(u.name || 'U')[0].toUpperCase()}
                                        </div>
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span
                                          className={`text-[12.5px] font-semibold truncate ${
                                            u.isSupporter ? 'name-shimmer-supporter' : 'text-[#ededed]'
                                          }`}
                                        >
                                          {u.name}
                                        </span>
                                        {u.donateCode && (
                                          <span className="px-1.5 py-0.2 rounded bg-white/[0.06] border border-white/10 text-[10px] font-mono text-[#a1a1a6]">
                                            {u.donateCode}
                                          </span>
                                        )}
                                        {u.pendingDonateClaim && !u.isSupporter && (
                                          <span className="px-1.5 py-0.2 rounded-full bg-[#f59e0b]/20 border border-[#fbbf24]/45 text-[#fde68a] text-[10px] font-semibold animate-pulse">
                                            Chờ duyệt Donate
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-[#85858b] truncate">
                                        {u.email}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 text-[11px] font-mono text-[#a1a1a6]">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleAdminSupporter(u)}
                                      className={`h-7 px-2.5 rounded-[7px] text-[11px] font-sans font-semibold inline-flex items-center gap-1 transition-all cursor-pointer ${
                                        u.isSupporter
                                          ? 'bg-[#22c55e]/20 hover:bg-[#22c55e]/30 border border-[#4ade80]/45 text-[#86efac]'
                                          : 'bg-white/[0.06] hover:bg-[#22c55e]/20 border border-white/10 hover:border-[#4ade80]/40 text-[#d4d4d8] hover:text-[#86efac]'
                                      }`}
                                    >
                                      <SupporterStarIcon
                                        className={`w-3 h-3 ${
                                          u.isSupporter ? 'text-[#4ade80]' : 'text-[#85858b]'
                                        }`}
                                      />
                                      <span>{u.isSupporter ? 'Supporter' : '+ Supporter'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleAdminContributor(u)}
                                      className={`h-7 px-2.5 rounded-[7px] text-[11px] font-sans font-semibold inline-flex items-center gap-1 transition-all cursor-pointer ${
                                        u.isContributor
                                          ? 'bg-[#8b5cf6]/22 hover:bg-[#8b5cf6]/32 border border-[#a78bfa]/50 text-[#ddd6fe]'
                                          : 'bg-white/[0.06] hover:bg-[#8b5cf6]/20 border border-white/10 hover:border-[#a78bfa]/40 text-[#d4d4d8] hover:text-[#ddd6fe]'
                                      }`}
                                    >
                                      <Sparkles
                                        className={`w-3 h-3 ${
                                          u.isContributor ? 'text-[#c4b5fd]' : 'text-[#85858b]'
                                        }`}
                                      />
                                      <span>{u.isContributor ? 'Đóng góp' : '+ Đóng góp'}</span>
                                    </button>
                                    <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-[#232325] text-[10.5px]">
                                      {u.source || 'web'} · {u.loginCount || 1}x
                                    </span>
                                    <button
                                      onClick={() => handleDeleteAdminUser(u.sub, u.name || u.email)}
                                      title="Xóa dữ liệu cloud của người dùng này"
                                      className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ef5b5b] hover:bg-white/5 flex items-center justify-center cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* ======================================================== */}
                    {/* SUB-TAB 2: DIRECT LIVE CHAT CONSOLE (ZERO SCROLLBAR BUG) */}
                    {/* ======================================================== */}
                    {adminTab === 'chat' && (
                      <div className="surface-card rounded-[14px] p-4 space-y-3.5 border border-[rgba(237,237,237,0.08)]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-[14px] font-medium text-[#ededed]">
                            <MessageCircle className="w-4 h-4 text-[#7dd3fc]" />
                            <span>Hộp thư Chat trực tiếp ({chatThreads.length})</span>
                            {totalUnreadChats > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-[#ef4444]/20 border border-[#ef4444]/40 text-[11px] font-semibold text-[#fca5a5]">
                                {totalUnreadChats} tin mới
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={fetchAdminChatThreads}
                            className="h-7 px-2.5 rounded-[7px] surface-raised hover:bg-[#2c2c30] text-[11.5px] text-[#a1a1a6] hover:text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Làm mới chat</span>
                          </button>
                        </div>

                        {chatThreads.length === 0 ? (
                          <div className="rounded-[10px] bg-[#141416] border border-[rgba(237,237,237,0.06)] px-4 py-10 text-center text-[12.5px] text-[#85858b]">
                            Chưa có tin nhắn chat nào từ người dùng.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-3">
                            {/* Left Thread List */}
                            <div className="space-y-1.5 max-h-[470px] overflow-y-auto custom-scrollbar pr-1">
                              {chatThreads.map((th) => {
                                const isSel = activeThread?.threadId === th.threadId;
                                const unread = Number(th.unreadForAdmin || 0);
                                return (
                                  <button
                                    key={th.threadId}
                                    type="button"
                                    onClick={() => handleSelectAdminThread(th.threadId)}
                                    className={`w-full text-left p-2.5 rounded-[10px] border transition-colors cursor-pointer ${
                                      isSel
                                        ? 'bg-[#38bdf8]/12 border-[#38bdf8]/40'
                                        : unread > 0
                                          ? 'bg-[#1a1a1f] border-[#ef4444]/35 hover:bg-[#222228]'
                                          : 'bg-[#141416] border-[rgba(237,237,237,0.07)] hover:bg-[#1c1c20]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[12.5px] font-semibold text-[#ededed] truncate">
                                        {th.userName || 'Khách ẩn danh'}
                                      </span>
                                      {unread > 0 && (
                                        <span className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ef4444] text-white text-[10px] font-bold flex items-center justify-center">
                                          {unread}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11.5px] text-[#a1a1a6] truncate mt-0.5">
                                      {th.lastSender === 'admin' ? 'Bạn: ' : ''}
                                      {th.lastMessage || '...'}
                                    </p>
                                    <div className="flex items-center justify-between gap-1 text-[10px] text-[#6d6d74] mt-1">
                                      <span className="truncate">
                                        {th.deviceName || 'Web'}
                                        {th.location ? ` · ${th.location}` : ''}
                                      </span>
                                      <span className="shrink-0">
                                        {th.updatedAt
                                          ? new Date(th.updatedAt).toLocaleTimeString('vi-VN', {
                                              hour: '2-digit',
                                              minute: '2-digit',
                                            })
                                          : ''}
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>

                            {/* Right Conversation Panel */}
                            {activeThread && (
                              <div className="rounded-[12px] bg-[#121215] border border-[rgba(237,237,237,0.09)] flex flex-col h-[470px] overflow-hidden">
                                <div className="px-3.5 py-2.5 border-b border-[rgba(237,237,237,0.07)] flex items-center justify-between gap-2 bg-[#16161a] shrink-0">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="text-[13px] font-semibold text-[#ededed] truncate">
                                        {activeThread.userName}
                                      </span>
                                      {activeThread.userEmail && (
                                        <span className="text-[11px] text-[#85858b] font-mono truncate">
                                          {activeThread.userEmail}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10.5px] text-[#85858b] truncate">
                                      {activeThread.deviceName || 'Web'}
                                      {activeThread.location ? ` · 📍 ${activeThread.location}` : ''}
                                      {activeThread.ip ? ` · ${activeThread.ip}` : ''}
                                      {activeThread.currentTrack?.title
                                        ? ` · 🎵 ${activeThread.currentTrack.title}`
                                        : ''}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleAdminDeleteChatThread(activeThread.threadId)}
                                    className="w-7 h-7 rounded-[7px] surface-raised hover:bg-[#ef5b5b]/20 text-[#85858b] hover:text-[#ef5b5b] flex items-center justify-center shrink-0 cursor-pointer"
                                    title="Xóa cuộc trò chuyện"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <div
                                  ref={adminConsoleChatScrollRef}
                                  className="flex-1 overflow-y-auto custom-scrollbar p-3.5 space-y-2.5"
                                >
                                  {(activeThread.messages || []).map((m) => {
                                    const isAdminMsg = m.sender === 'admin';
                                    return (
                                      <div
                                        key={m.id}
                                        className={`flex flex-col ${
                                          isAdminMsg ? 'items-end' : 'items-start'
                                        }`}
                                      >
                                        <div
                                          className={`max-w-[80%] rounded-[12px] px-3 py-2 text-[12.5px] leading-relaxed whitespace-pre-wrap break-words select-text ${
                                            isAdminMsg
                                              ? 'bg-[#38bdf8]/20 border border-[#38bdf8]/35 text-[#e0f2fe] rounded-br-[4px]'
                                              : 'bg-[#1f1f24] border border-white/[0.07] text-[#ededed] rounded-bl-[4px]'
                                          }`}
                                        >
                                          {m.text}
                                        </div>
                                        <span className="text-[10px] text-[#6d6d74] mt-0.5 px-1">
                                          {isAdminMsg ? 'Admin · ' : ''}
                                          {m.createdAt
                                            ? new Date(m.createdAt).toLocaleTimeString('vi-VN', {
                                                hour: '2-digit',
                                                minute: '2-digit',
                                              })
                                            : ''}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>

                                {/* Admin Quick Replies (Wrapped cleanly — zero white scrollbar!) */}
                                <div className="px-3 py-2 border-t border-[rgba(237,237,237,0.06)] bg-[#151519] shrink-0">
                                  <div className="flex flex-wrap gap-1.5">
                                    {ADMIN_CHAT_QUICK_REPLIES.map((qr, idx) => (
                                      <button
                                        key={idx}
                                        type="button"
                                        disabled={isSendingAdminReply}
                                        onClick={() => handleAdminSendChatReply(qr)}
                                        className="px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-[#38bdf8]/20 border border-white/[0.09] hover:border-[#38bdf8]/40 text-[11px] text-[#d4d4d8] hover:text-[#e0f2fe] transition-colors cursor-pointer disabled:opacity-45"
                                      >
                                        {qr}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                {/* Admin Reply Composer */}
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    handleAdminSendChatReply(null);
                                  }}
                                  className="p-2.5 border-t border-[rgba(237,237,237,0.07)] bg-[#16161a] flex items-center gap-2 shrink-0"
                                >
                                  <input
                                    type="text"
                                    value={adminReplyInput}
                                    onChange={(e) => setAdminReplyInput(e.target.value)}
                                    placeholder="Nhập tin nhắn trả lời người dùng..."
                                    className="flex-1 h-9 px-3 rounded-[9px] bg-[#101013] border border-[rgba(237,237,237,0.12)] text-[12.5px] text-[#ededed] placeholder-[#6d6d74] focus:outline-none focus:border-[#38bdf8]/50 select-text"
                                  />
                                  <button
                                    type="submit"
                                    disabled={isSendingAdminReply || !adminReplyInput.trim()}
                                    className="h-9 px-3.5 rounded-[9px] bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0b1116] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                                  >
                                    {isSendingAdminReply ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Send className="w-3.5 h-3.5" />
                                    )}
                                    <span>Gửi</span>
                                  </button>
                                </form>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* ======================================================== */}
                    {/* SUB-TAB 3: STRUCTURED FEEDBACK & BUG REPORT INBOX        */}
                    {/* ======================================================== */}
                    {adminTab === 'feedback' && (
                      <div className="surface-card rounded-[14px] p-4 space-y-3.5 border border-[rgba(237,237,237,0.08)]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-[14px] font-medium text-[#ededed]">
                            <MessageSquareQuote className="w-4 h-4 text-[#e5884b]" />
                            <span>Hộp thư Góp ý & Báo lỗi ({filteredFeedbacks.length})</span>
                          </div>
                          <div className="inline-flex items-center gap-1 p-0.5 rounded-[8px] bg-[#131316] border border-white/[0.08]">
                            {[
                              { id: 'all', label: `Tất cả (${feedbacksList.length})` },
                              { id: 'open', label: `Chờ fix (${openFeedbacksCount})` },
                              {
                                id: 'resolved',
                                label: `Đã fix (${feedbacksList.length - openFeedbacksCount})`,
                              },
                            ].map((fTab) => (
                              <button
                                key={fTab.id}
                                type="button"
                                onClick={() => setAdminFeedbackFilter(fTab.id)}
                                className={`h-6.5 px-2.5 rounded-[6px] text-[11.5px] cursor-pointer transition-colors ${
                                  adminFeedbackFilter === fTab.id
                                    ? 'bg-[#25252b] text-[#ededed] font-medium'
                                    : 'text-[#85858b] hover:text-[#ededed]'
                                }`}
                              >
                                {fTab.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {filteredFeedbacks.length === 0 ? (
                          <div className="rounded-[10px] bg-[#141416] border border-[rgba(237,237,237,0.06)] px-4 py-10 text-center text-[12.5px] text-[#85858b]">
                            Chưa có mục góp ý nào trong bộ lọc này.
                          </div>
                        ) : (
                          <div className="space-y-2.5 max-h-[490px] overflow-y-auto custom-scrollbar pr-1">
                            {filteredFeedbacks.map((fb) => {
                              const isResolved = fb.status === 'resolved';
                              return (
                                <div
                                  key={fb.id}
                                  className={`rounded-[11px] p-3.5 border transition-colors ${
                                    isResolved
                                      ? 'bg-[#141416]/60 border-[rgba(237,237,237,0.06)] opacity-70'
                                      : 'bg-[#17171a] border-[#e5884b]/25'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0 space-y-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-[13px] font-semibold text-[#ededed]">
                                          {fb.userName || 'Người dùng ẩn danh'}
                                        </span>
                                        {fb.userEmail && (
                                          <span className="text-[11px] text-[#85858b] font-mono">
                                            {fb.userEmail}
                                          </span>
                                        )}
                                        <span
                                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                            isResolved
                                              ? 'bg-[#4cc38a]/15 text-[#4cc38a]'
                                              : 'bg-[#e5884b]/18 text-[#f3a871]'
                                          }`}
                                        >
                                          {isResolved ? '✓ Đã fix' : '● Chờ xử lý'}
                                        </span>
                                      </div>
                                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#85858b]">
                                        <span>{fb.deviceName || 'Web'}</span>
                                        {fb.appVersion && <span>· v{fb.appVersion}</span>}
                                        {fb.location && <span>· 📍 {fb.location}</span>}
                                        {fb.ip && <span className="font-mono">· {fb.ip}</span>}
                                        <span>
                                          ·{' '}
                                          {fb.createdAt
                                            ? new Date(fb.createdAt).toLocaleString('vi-VN')
                                            : ''}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleAdminFeedbackAction(
                                            fb.id,
                                            isResolved ? 'reopen' : 'resolve'
                                          )
                                        }
                                        className={`h-7 px-2.5 rounded-[7px] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                          isResolved
                                            ? 'surface-raised text-[#a1a1a6] hover:text-[#ededed]'
                                            : 'bg-[#4cc38a]/16 hover:bg-[#4cc38a]/28 border border-[#4cc38a]/35 text-[#6ee7b7]'
                                        }`}
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>{isResolved ? 'Mở lại' : 'Đã fix'}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleAdminFeedbackAction(fb.id, 'delete')}
                                        className="w-7 h-7 rounded-[7px] surface-raised hover:bg-[#ef5b5b]/20 text-[#85858b] hover:text-[#ef5b5b] inline-flex items-center justify-center cursor-pointer transition-colors"
                                        title="Xóa góp ý"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {Array.isArray(fb.categories) && fb.categories.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 mt-2.5">
                                      {fb.categories.map((cat, idx) => (
                                        <span
                                          key={idx}
                                          className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[11px] text-[#d4d4d8]"
                                        >
                                          {cat}
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  {fb.message && (
                                    <p className="mt-2.5 text-[13px] text-[#ededed] bg-[#111114] border border-white/[0.06] rounded-[8px] px-3 py-2 whitespace-pre-wrap leading-relaxed select-text">
                                      {fb.message}
                                    </p>
                                  )}

                                  {fb.currentTrack?.title && (
                                    <div className="mt-2 text-[11px] text-[#a1a1a6] flex items-center gap-1.5">
                                      <span className="text-[#85858b]">Đang phát lúc gửi:</span>
                                      <span className="text-[#ededed] font-medium truncate">
                                        {fb.currentTrack.title}
                                      </span>
                                      {fb.currentTrack.artist && (
                                        <span className="text-[#85858b] truncate">
                                          — {fb.currentTrack.artist}
                                        </span>
                                      )}
                                      {fb.currentTrack.platform && (
                                        <span className="px-1.5 py-0.2 rounded bg-white/5 uppercase text-[9.5px] font-mono">
                                          {fb.currentTrack.platform}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* ======================================================== */}
                    {/* SUB-TAB 4: GLOBAL ANNOUNCEMENT & RELEASE LINKS           */}
                    {/* ======================================================== */}
                    {adminTab === 'embeds' && (
                      <div className="surface-card rounded-[12px] p-4 border border-[rgba(237,237,237,0.08)] space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-[14px] font-semibold text-[#ededed] flex items-center gap-2">
                              <Globe className="w-4 h-4 text-[#38bdf8]" />
                              <span>Website đang nhúng CrossTune (iframe)</span>
                            </h3>
                            <p className="text-[11.5px] text-[#85858b] mt-0.5">
                              Tự động ghi nhận tên miền & lượt mở mỗi khi có website khác nhúng CrossTune.
                            </p>
                          </div>
                          <span className="text-[11.5px] font-mono text-[#7dd3fc]">
                            {(adminData.embedSites || []).length} domain
                          </span>
                        </div>

                        {(adminData.embedSites || []).length === 0 ? (
                          <div className="py-10 text-center text-[12.5px] text-[#85858b]">
                            Chưa phát hiện website bên ngoài nào đang nhúng CrossTune. Khi có người mở trang web nhúng, tên miền sẽ tự xuất hiện tại đây!
                          </div>
                        ) : (
                          <div className="divide-y divide-[rgba(237,237,237,0.06)]">
                            {(adminData.embedSites || []).map((site) => (
                              <div
                                key={site.domain}
                                className="py-3 flex flex-wrap items-center justify-between gap-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <a
                                      href={site.sampleUrl || `https://${site.domain}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-[13.5px] font-semibold text-[#7dd3fc] hover:underline truncate"
                                    >
                                      {site.domain}
                                    </a>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                        site.kind === 'referral'
                                          ? 'bg-[#f59e0b]/15 border-[#f59e0b]/35 text-[#fcd34d]'
                                          : 'bg-[#38bdf8]/15 border-[#38bdf8]/35 text-[#7dd3fc]'
                                      }`}
                                    >
                                      {site.kind === 'referral' ? 'LINK TRỎ VỀ' : 'IFRAME'}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-[10.5px] font-mono text-[#d4d4d8]">
                                      {site.hits || 1} lượt mở
                                    </span>
                                    {site.blocked && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#ef4444]/18 border border-[#ef4444]/35 text-[10px] font-semibold text-[#fca5a5]">
                                        ĐÃ CHẶN
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11.5px] text-[#85858b] truncate mt-0.5">
                                    {site.sampleUrl}
                                  </div>
                                  <div className="text-[10.5px] font-mono text-[#6d6d74] mt-0.5">
                                    Gần nhất:{' '}
                                    {site.lastSeenAt
                                      ? new Date(site.lastSeenAt).toLocaleString('vi-VN')
                                      : '—'}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAdminEmbedAction(
                                        site.domain,
                                        site.blocked ? 'unblock' : 'block'
                                      )
                                    }
                                    className={`h-7.5 px-2.5 rounded-[7px] text-[11.5px] font-medium border transition-colors cursor-pointer ${
                                      site.blocked
                                        ? 'bg-[#4cc38a]/15 hover:bg-[#4cc38a]/25 border-[#4cc38a]/35 text-[#86efac]'
                                        : 'bg-[#ef4444]/12 hover:bg-[#ef4444]/22 border-[#ef4444]/30 text-[#fca5a5]'
                                    }`}
                                  >
                                    {site.blocked ? 'Mở lại' : 'Chặn'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAdminEmbedAction(site.domain, 'delete')}
                                    className="w-7.5 h-7.5 rounded-[7px] bg-white/[0.04] hover:bg-[#ef4444]/18 text-[#85858b] hover:text-[#fca5a5] flex items-center justify-center cursor-pointer"
                                    title="Xóa"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {adminTab === 'config' && (
                      <form
                        onSubmit={handleSaveAdminConfig}
                        className="surface-card rounded-[14px] p-5 space-y-4 border border-[rgba(237,237,237,0.08)] max-w-[780px]"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 text-[14.5px] font-medium text-[#ededed]">
                              <Megaphone className="w-4 h-4 text-[#e5884b]" />
                              <span>Thông báo toàn app & Link phát hành</span>
                            </div>
                            <p className="text-[12px] text-[#85858b] mt-0.5">
                              Bật thông báo để hiển thị thanh tin tức ở đầu trang cho tất cả người dùng
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setAdminData((p) => ({
                                ...p,
                                adminConfig: {
                                  ...p.adminConfig,
                                  announcementEnabled: !p.adminConfig.announcementEnabled,
                                },
                              }))
                            }
                            className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                              adminData.adminConfig.announcementEnabled ? 'bg-[#e5884b]' : 'bg-[#2a2a2e]'
                            }`}
                          >
                            <span
                              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                                adminData.adminConfig.announcementEnabled ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>

                        <div className="space-y-3">
                          <div className="space-y-1">
                            <label className="text-[11.5px] text-[#a1a1a6]">Nội dung thông báo</label>
                            <input
                              type="text"
                              value={adminData.adminConfig.announcement || ''}
                              onChange={(e) =>
                                setAdminData((p) => ({
                                  ...p,
                                  adminConfig: { ...p.adminConfig, announcement: e.target.value },
                                }))
                              }
                              placeholder="Ví dụ: CrossTune v1.0.2 đã cập nhật Apple Music Hi-Res & Chat hỗ trợ!"
                              className="w-full h-9 px-3 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.1)] text-[13px] text-[#ededed] placeholder-[#6d6d74] focus:outline-none focus:border-[#e5884b]/50 select-text"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[11.5px] text-[#a1a1a6]">Link tải Setup .exe (GitHub)</label>
                              <input
                                type="text"
                                value={adminData.adminConfig.downloadUrl || ''}
                                onChange={(e) =>
                                  setAdminData((p) => ({
                                    ...p,
                                    adminConfig: { ...p.adminConfig, downloadUrl: e.target.value },
                                  }))
                                }
                                placeholder="https://github.com/.../CrossTune-Setup-1.0.2.exe"
                                className="w-full h-9 px-3 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.1)] text-[12px] text-[#ededed] placeholder-[#6d6d74] focus:outline-none select-text"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11.5px] text-[#a1a1a6]">Link Buy Me a Coffee</label>
                              <input
                                type="text"
                                value={adminData.adminConfig.donateUrl || ''}
                                onChange={(e) =>
                                  setAdminData((p) => ({
                                    ...p,
                                    adminConfig: { ...p.adminConfig, donateUrl: e.target.value },
                                  }))
                                }
                                placeholder="https://buymeacoffee.com/quangmanuel"
                                className="w-full h-9 px-3 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.1)] text-[12px] text-[#ededed] placeholder-[#6d6d74] focus:outline-none select-text"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-end pt-1">
                          <button
                            type="submit"
                            className="h-9 px-4 rounded-[8px] bg-[#ededed] hover:bg-white text-[#111113] text-[13px] font-semibold cursor-pointer"
                          >
                            Lưu & Áp dụng ngay
                          </button>
                        </div>
                      </form>
                    )}
                  </section>
                );
              })()}

              {activePlaylist && (
                <section key={activePlaylist.id} className="animate-view-enter space-y-5">
                  {(() => {
                    const plCover = activePlaylist.cover || activePlaylist.tracks?.[0]?.cover || '';
                    const totalSec = (activePlaylist.tracks || []).reduce((acc, tr) => {
                      if (Number(tr?.durationSec) > 0) return acc + Number(tr.durationSec);
                      const parts = String(tr?.time || '').split(':').map(Number);
                      if (parts.length === 2 && !parts.some(isNaN)) return acc + parts[0] * 60 + parts[1];
                      if (parts.length === 3 && !parts.some(isNaN)) return acc + parts[0] * 3600 + parts[1] * 60 + parts[2];
                      return acc;
                    }, 0);
                    const totalMin = Math.round(totalSec / 60);
                    const hrs = Math.floor(totalMin / 60);
                    const mins = totalMin % 60;
                    const durLabel = totalMin > 0 ? (hrs > 0 ? `${hrs} giờ ${mins} phút` : `${mins} phút`) : '';
                    return (
                      <div className="relative rounded-[16px] overflow-hidden border border-white/[0.08] bg-[#16161a] shadow-[0_16px_44px_rgba(0,0,0,0.45)]">
                        {plCover && (
                          <img
                            src={plCover}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover blur-[72px] saturate-[1.85] brightness-[0.62] scale-125 pointer-events-none select-none"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/40 to-[#121215]/95 pointer-events-none" />

                        <div className="relative z-10 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end gap-5 sm:gap-6">
                          {plCover ? (
                            <img
                              src={plCover}
                              alt={activePlaylist.name}
                              className="w-36 h-36 sm:w-44 sm:h-44 lg:w-52 lg:h-52 rounded-[8px] object-cover shadow-[0_18px_50px_rgba(0,0,0,0.65)] ring-1 ring-white/10 shrink-0"
                            />
                          ) : (
                            <div className="w-36 h-36 sm:w-44 sm:h-44 lg:w-52 lg:h-52 rounded-[8px] bg-white/[0.06] ring-1 ring-white/10 flex items-center justify-center shrink-0">
                              <ListMusic className="w-12 h-12 text-white/30" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1 pb-1">
                            <div className="text-[12px] font-semibold tracking-wide text-white/85">
                              {language === 'en' ? 'Playlist' : 'Danh sách phát'}
                            </div>
                            <h1 className="text-[28px] sm:text-[42px] lg:text-[52px] font-black tracking-[-0.03em] leading-[1.06] text-white line-clamp-2 mt-1.5 drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]">
                              {activePlaylist.name}
                            </h1>
                            <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-white/75 mt-3">
                              {authUser?.name && (
                                <>
                                  <span className="font-semibold text-white">{authUser.name}</span>
                                  <span className="opacity-60">•</span>
                                </>
                              )}
                              <span className="tabular-nums">
                                {activePlaylist.tracks.length} {language === 'en' ? 'songs' : 'bài hát'}
                                {durLabel ? `, ${durLabel}` : ''}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="relative z-10 px-5 sm:px-7 py-4 bg-black/25 backdrop-blur-md border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            {activePlaylist.tracks.length > 0 && (
                              <>
                                <button
                                  type="button"
                                  title={language === 'en' ? 'Play' : 'Phát từ đầu'}
                                  onClick={() =>
                                    playTrack(
                                      activePlaylist.tracks[0],
                                      activePlaylist.tracks.slice(1),
                                      0,
                                      { forceRestart: true }
                                    )
                                  }
                                  className="w-12 h-12 rounded-full bg-[#1ed760] hover:bg-[#3be477] hover:scale-[1.05] active:scale-[0.97] text-black flex items-center justify-center shadow-[0_8px_24px_rgba(30,215,96,0.35)] transition-all cursor-pointer shrink-0"
                                >
                                  <Play className="w-5 h-5 fill-current ml-0.5" />
                                </button>
                                <button
                                  type="button"
                                  title={language === 'en' ? 'Shuffle' : 'Phát ngẫu nhiên'}
                                  onClick={() =>
                                    playRandomFromTracks(activePlaylist.tracks, activePlaylist.name)
                                  }
                                  className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.1] text-white/85 hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                                >
                                  <Shuffle className="w-4 h-4" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                plSearchInputRef.current?.focus();
                                plSearchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              }}
                              className="h-9 px-3.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>{language === 'en' ? 'Add songs' : 'Thêm bài hát'}</span>
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => deletePlaylist(activePlaylist.id)}
                            className="h-9 px-3.5 rounded-full bg-[#ef5b5b]/15 hover:bg-[#ef5b5b]/25 border border-[#ef5b5b]/35 text-[#fca5a5] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{language === 'en' ? 'Delete' : 'Xóa'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                  {renderTrackTable(
                    activePlaylist.tracks,
                    activePlaylist.tracks,
                    'Danh sách phát này chưa có bài hát nào'
                  )}

                  {/* Inline Search & Add Tracks Directly Into This Playlist */}
                  <div className="surface-card rounded-[14px] p-4 sm:p-5 border border-[rgba(237,237,237,0.08)] space-y-3.5">
                    <div>
                      <h3 className="text-[14.5px] font-semibold text-[#ededed]">
                        {language === 'en'
                          ? `Find songs to add to "${activePlaylist.name}"`
                          : `Tìm bài hát để thêm vào "${activePlaylist.name}"`}
                      </h3>
                      <p className="text-[11.5px] text-[#85858b] mt-0.5">
                        {language === 'en'
                          ? 'Search across Spotify, Apple Music, YouTube & SoundCloud'
                          : 'Tìm trực tiếp trên Spotify, Apple Music, YouTube & SoundCloud rồi bấm + Thêm'}
                      </p>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        executePlaylistSearch(plSearchQuery);
                      }}
                      className="h-10 rounded-[10px] bg-[#131316] border border-[rgba(237,237,237,0.11)] focus-within:border-[#e5884b]/60 px-3 flex items-center gap-2.5"
                    >
                      {isPlSearching ? (
                        <Loader2 className="w-4 h-4 text-[#e5884b] animate-spin shrink-0" />
                      ) : (
                        <Search className="w-4 h-4 text-[#85858b] shrink-0" />
                      )}
                      <input
                        ref={plSearchInputRef}
                        type="text"
                        value={plSearchQuery}
                        onChange={(e) => setPlSearchQuery(e.target.value)}
                        placeholder={
                          language === 'en'
                            ? 'Search song or artist...'
                            : 'Nhập tên bài hát hoặc nghệ sĩ để thêm nhanh...'
                        }
                        className="flex-1 bg-transparent text-[13px] text-[#ededed] placeholder-[#6d6d74] focus:outline-none select-text min-w-0"
                      />
                      {plSearchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setPlSearchQuery('');
                            setPlSearchResults([]);
                            plSearchInputRef.current?.focus();
                          }}
                          className="w-6 h-6 rounded-full hover:bg-white/[0.08] text-[#85858b] hover:text-[#ededed] flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </form>

                    {plSearchResults.length > 0 && (
                      <div className="divide-y divide-[rgba(237,237,237,0.06)] max-h-[360px] overflow-y-auto custom-scrollbar rounded-[10px] bg-[#121215] border border-[rgba(237,237,237,0.06)]">
                        {plSearchResults.map((tr) => {
                          const alreadyAdded = activePlaylist.tracks.some((x) => x.id === tr.id);
                          return (
                            <div
                              key={tr.id}
                              className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-white/[0.03]"
                            >
                              <div
                                onClick={() =>
                                  playTrack(tr, plSearchResults, 0, { forceRestart: true })
                                }
                                className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                              >
                                <img
                                  src={tr.cover}
                                  alt={tr.title}
                                  className="w-9 h-9 rounded-[6px] object-cover shrink-0 bg-[#1e1e22]"
                                />
                                <div className="min-w-0">
                                  <div className="text-[12.5px] font-medium text-[#ededed] truncate">
                                    {tr.title}
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[11px] text-[#85858b] truncate">
                                    <PlatformSquareBadge platform={tr.platform} size="xs" />
                                    <span className="truncate">{tr.artist}</span>
                                    {tr.time && <span className="font-mono shrink-0">· {tr.time}</span>}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={alreadyAdded}
                                onClick={() => addTrackToPlaylist(activePlaylist.id, tr)}
                                className={`h-7.5 px-3 rounded-[7px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0 transition-colors ${
                                  alreadyAdded
                                    ? 'bg-[#4cc38a]/15 border border-[#4cc38a]/30 text-[#4cc38a] cursor-default'
                                    : 'bg-[#ededed] hover:bg-white text-[#111113] cursor-pointer'
                                }`}
                              >
                                {alreadyAdded ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{language === 'en' ? 'Added' : 'Đã có'}</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>{language === 'en' ? 'Add' : 'Thêm'}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Live Spotify Playlist, YouTube Playlist, or Dynamic Album Detail View */}
              {(activeNav.startsWith('sp_playlist:') ||
                activeNav.startsWith('album:') ||
                activeNav.startsWith('yt_playlist:')) && (
                <section key={activeNav} className="animate-view-enter space-y-5">
                  {(() => {
                    const colData = remoteCollection.data || {};
                    const colCover = colData.cover || colData.tracks?.[0]?.cover || '';
                    const colPlatform = activeNav.startsWith('yt_playlist:')
                      ? 'youtube'
                      : colData.platform || 'spotify';
                    const colTracks = colData.tracks || [];
                    const totalSec = colTracks.reduce((acc, tr) => {
                      if (Number(tr?.durationSec) > 0) return acc + Number(tr.durationSec);
                      const parts = String(tr?.time || '').split(':').map(Number);
                      if (parts.length === 2 && !parts.some(isNaN)) return acc + parts[0] * 60 + parts[1];
                      if (parts.length === 3 && !parts.some(isNaN)) return acc + parts[0] * 3600 + parts[1] * 60 + parts[2];
                      return acc;
                    }, 0);
                    const totalMin = Math.round(totalSec / 60);
                    const hrs = Math.floor(totalMin / 60);
                    const mins = totalMin % 60;
                    const durLabel = totalMin > 0 ? (hrs > 0 ? `${hrs} giờ ${mins} phút` : `${mins} phút`) : '';
                    const isAlreadySaved = Boolean(
                      colData.title &&
                        (library.playlists || []).some(
                          (p) =>
                            String(p.name || '').trim().toLowerCase() ===
                            String(colData.title || '').trim().toLowerCase()
                        )
                    );
                    return (
                      <div className="relative rounded-[16px] overflow-hidden border border-white/[0.08] bg-[#16161a] shadow-[0_16px_44px_rgba(0,0,0,0.45)]">
                        {colCover && (
                          <img
                            src={colCover}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover blur-[72px] saturate-[1.85] brightness-[0.62] scale-125 pointer-events-none select-none"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/40 to-[#121215]/95 pointer-events-none" />

                        <div className="relative z-10 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end gap-5 sm:gap-6">
                          {colCover ? (
                            <img
                              src={colCover}
                              alt={colData.title || ''}
                              className="w-36 h-36 sm:w-44 sm:h-44 lg:w-52 lg:h-52 rounded-[8px] object-cover shadow-[0_18px_50px_rgba(0,0,0,0.65)] ring-1 ring-white/10 shrink-0"
                            />
                          ) : (
                            <div className="w-36 h-36 sm:w-44 sm:h-44 lg:w-52 lg:h-52 rounded-[8px] bg-white/[0.06] ring-1 ring-white/10 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1 pb-1">
                            <div className="inline-flex items-center gap-2 text-[12px] font-semibold tracking-wide text-white/85">
                              <PlatformSquareBadge platform={colPlatform} size="sm" />
                              <span>
                                {activeNav.startsWith('yt_playlist:')
                                  ? 'YouTube Playlist'
                                  : activeNav.startsWith('album:')
                                    ? `${colData.platform === 'apple' ? 'Apple Music' : 'Spotify'} Album`
                                    : 'Public Playlist'}
                              </span>
                            </div>
                            <h1 className="text-[28px] sm:text-[42px] lg:text-[52px] font-black tracking-[-0.03em] leading-[1.06] text-white line-clamp-2 mt-1.5 drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]">
                              {colData.title || 'Đang tải...'}
                            </h1>
                            <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-white/80 mt-3">
                              <span className="font-semibold text-white">
                                {colData.artist || colData.subtitle || (colPlatform === 'youtube' ? 'YouTube' : 'Spotify')}
                              </span>
                              {colData.releaseYear && (
                                <>
                                  <span className="opacity-60">•</span>
                                  <span>{colData.releaseYear}</span>
                                </>
                              )}
                              {colTracks.length > 0 && (
                                <>
                                  <span className="opacity-60">•</span>
                                  <span className="tabular-nums">
                                    {colTracks.length} {language === 'en' ? 'songs' : 'bài hát'}
                                    {durLabel ? `, ${durLabel}` : ''}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {colTracks.length > 0 && (
                          <div className="relative z-10 px-5 sm:px-7 py-4 bg-black/25 backdrop-blur-md border-t border-white/[0.06] flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              title={language === 'en' ? 'Play' : 'Phát từ đầu'}
                              onClick={() =>
                                playTrack(colTracks[0], colTracks.slice(1), 0, {
                                  forceRestart: true,
                                })
                              }
                              className="w-12 h-12 rounded-full bg-[#1ed760] hover:bg-[#3be477] hover:scale-[1.05] active:scale-[0.97] text-black flex items-center justify-center shadow-[0_8px_24px_rgba(30,215,96,0.35)] transition-all cursor-pointer shrink-0"
                            >
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            </button>
                            <button
                              type="button"
                              title={language === 'en' ? 'Shuffle' : 'Phát ngẫu nhiên'}
                              onClick={() => playRandomFromTracks(colTracks, colData.title)}
                              className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.1] text-white/85 hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                            >
                              <Shuffle className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const item = remoteCollection.data;
                                if (!item) return;
                                if (isAlreadySaved) {
                                  showToast(`"${item.title}" đã có trong Danh sách phát`);
                                  return;
                                }
                                const newPl = {
                                  id: `pl_${Date.now()}`,
                                  name: item.title,
                                  subtitle: `${item.tracks.length} tracks`,
                                  cover: item.cover || item.tracks[0]?.cover,
                                  tracks: item.tracks,
                                };
                                persistLibrary({
                                  ...library,
                                  playlists: [newPl, ...library.playlists],
                                });
                                showToast(`Đã lưu "${newPl.name}" vào Danh sách phát`);
                              }}
                              className={`h-9 px-4 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                                isAlreadySaved
                                  ? 'bg-[#1ed760]/18 border-[#1ed760]/40 text-[#4ade80]'
                                  : 'bg-white/[0.08] hover:bg-white/[0.15] border-white/[0.12] text-white'
                              }`}
                            >
                              {isAlreadySaved ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{language === 'en' ? 'Saved' : 'Đã lưu'}</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                                  <span>{language === 'en' ? 'Save to Library' : 'Lưu vào thư viện'}</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {remoteCollection.loading ? (
                    <div className="surface-card rounded-[12px] py-14 px-4 flex items-center justify-center gap-2.5 text-[13px] text-[#85858b]">
                      <Loader2 className="w-4 h-4 animate-spin text-[#e5884b]" />
                      <span>{t.loading}</span>
                    </div>
                  ) : (
                    renderTrackTable(
                      remoteCollection.data?.tracks || [],
                      remoteCollection.data?.tracks || [],
                      'Không tải được danh sách bài hát'
                    )
                  )}
                </section>
              )}

              {/* Custom Mix / Personalized Album / Artist Radio Tracklist Detail View */}
              {activeNav.startsWith('collection:') && (
                <section key={activeNav} className="animate-view-enter space-y-5">
                  {(() => {
                    const colCover = customCollection.cover || customCollection.tracks?.[0]?.cover || '';
                    const colTracks = customCollection.tracks || [];
                    const totalSec = colTracks.reduce((acc, tr) => {
                      if (Number(tr?.durationSec) > 0) return acc + Number(tr.durationSec);
                      const parts = String(tr?.time || '').split(':').map(Number);
                      if (parts.length === 2 && !parts.some(isNaN)) return acc + parts[0] * 60 + parts[1];
                      if (parts.length === 3 && !parts.some(isNaN)) return acc + parts[0] * 3600 + parts[1] * 60 + parts[2];
                      return acc;
                    }, 0);
                    const totalMin = Math.round(totalSec / 60);
                    const hrs = Math.floor(totalMin / 60);
                    const mins = totalMin % 60;
                    const durLabel = totalMin > 0 ? (hrs > 0 ? `${hrs} giờ ${mins} phút` : `${mins} phút`) : '';
                    const isAlreadySaved = Boolean(
                      customCollection.title &&
                        (library.playlists || []).some(
                          (p) =>
                            String(p.name || '').trim().toLowerCase() ===
                            String(customCollection.title || '').trim().toLowerCase()
                        )
                    );
                    return (
                      <div className="relative rounded-[16px] overflow-hidden border border-white/[0.08] bg-[#16161a] shadow-[0_16px_44px_rgba(0,0,0,0.45)]">
                        {colCover && (
                          <img
                            src={colCover}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover blur-[72px] saturate-[1.85] brightness-[0.62] scale-125 pointer-events-none select-none"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/40 to-[#121215]/95 pointer-events-none" />

                        <div className="relative z-10 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end gap-5 sm:gap-6">
                          {colCover ? (
                            <img
                              src={colCover}
                              alt={customCollection.title || ''}
                              className="w-36 h-36 sm:w-44 sm:h-44 lg:w-52 lg:h-52 rounded-[8px] object-cover shadow-[0_18px_50px_rgba(0,0,0,0.65)] ring-1 ring-white/10 shrink-0"
                            />
                          ) : (
                            <div className="w-36 h-36 sm:w-44 sm:h-44 lg:w-52 lg:h-52 rounded-[8px] bg-white/[0.06] ring-1 ring-white/10 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1 pb-1">
                            <div className="text-[12px] font-semibold tracking-wide text-white/85">
                              {customCollection.badge || (language === 'en' ? 'Curated Mix' : 'Tuyển tập gợi ý')}
                            </div>
                            <h1 className="text-[28px] sm:text-[42px] lg:text-[52px] font-black tracking-[-0.03em] leading-[1.06] text-white line-clamp-2 mt-1.5 drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]">
                              {customCollection.title || 'Mix'}
                            </h1>
                            <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-white/80 mt-3">
                              {customCollection.subtitle && (
                                <>
                                  <span className="font-semibold text-white">{customCollection.subtitle}</span>
                                  <span className="opacity-60">•</span>
                                </>
                              )}
                              <span className="tabular-nums">
                                {colTracks.length} {language === 'en' ? 'songs' : 'bài hát'}
                                {durLabel ? `, ${durLabel}` : ''}
                              </span>
                            </div>
                          </div>
                        </div>

                        {colTracks.length > 0 && (
                          <div className="relative z-10 px-5 sm:px-7 py-4 bg-black/25 backdrop-blur-md border-t border-white/[0.06] flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              title={language === 'en' ? 'Play' : 'Phát từ đầu'}
                              onClick={() =>
                                playTrack(colTracks[0], colTracks.slice(1), 0, {
                                  forceRestart: true,
                                })
                              }
                              className="w-12 h-12 rounded-full bg-[#1ed760] hover:bg-[#3be477] hover:scale-[1.05] active:scale-[0.97] text-black flex items-center justify-center shadow-[0_8px_24px_rgba(30,215,96,0.35)] transition-all cursor-pointer shrink-0"
                            >
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            </button>
                            <button
                              type="button"
                              title={language === 'en' ? 'Shuffle' : 'Phát ngẫu nhiên'}
                              onClick={() => playRandomFromTracks(colTracks, customCollection.title)}
                              className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.1] text-white/85 hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                            >
                              <Shuffle className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (customCollection.sourceAlbum) {
                                  savePersonalizedAlbumAsPlaylist(customCollection.sourceAlbum);
                                  return;
                                }
                                if (isAlreadySaved) {
                                  showToast(`"${customCollection.title}" đã có trong Danh sách phát`);
                                  return;
                                }
                                const newPl = {
                                  id: `pl_${Date.now()}`,
                                  name: customCollection.title || 'CrossTune Mix',
                                  subtitle: `${colTracks.length} tracks`,
                                  cover: colCover,
                                  tracks: colTracks,
                                };
                                persistLibrary({
                                  ...library,
                                  playlists: [newPl, ...library.playlists],
                                });
                                showToast(`Đã lưu "${newPl.name}" vào Danh sách phát`);
                              }}
                              className={`h-9 px-4 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                                isAlreadySaved
                                  ? 'bg-[#1ed760]/18 border-[#1ed760]/40 text-[#4ade80]'
                                  : 'bg-white/[0.08] hover:bg-white/[0.15] border-white/[0.12] text-white'
                              }`}
                            >
                              {isAlreadySaved ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{language === 'en' ? 'Saved' : 'Đã lưu'}</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                                  <span>{language === 'en' ? 'Save to Library' : 'Lưu vào thư viện'}</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {customCollection.loading && customCollection.tracks.length <= 1 ? (
                    <div className="surface-card rounded-[12px] py-14 px-4 flex items-center justify-center gap-2.5 text-[13px] text-[#85858b]">
                      <Loader2 className="w-4 h-4 animate-spin text-[#e5884b]" />
                      <span>{t.loading}</span>
                    </div>
                  ) : (
                    renderTrackTable(
                      customCollection.tracks || [],
                      customCollection.tracks || [],
                      'Chưa có bài hát nào trong tuyển tập này'
                    )
                  )}
                </section>
              )}
            </div>
          </main>
        </div>

        {/* Desktop Docked Right Queue Column (>= 1280px) */}
        {showQueuePanel && (
          <aside className="hidden xl:flex w-[300px] shrink-0 bg-[#0f0f10] border-l border-[rgba(237,237,237,0.08)] flex-col">
            {renderQueueContent(false)}
          </aside>
        )}

        {/* Responsive Slide-Over Right Queue Drawer (< 1280px) */}
        {queueDrawerOpen && (
          <div className="fixed inset-0 z-40 xl:hidden flex justify-end">
            <div onClick={() => setQueueDrawerOpen(false)} className="fixed inset-0 bg-black/60" />
            <aside
              style={{
                paddingTop: 'env(safe-area-inset-top, 0px)',
                paddingBottom: 'env(safe-area-inset-bottom, 0px)',
              }}
              className="relative w-[308px] max-w-[88vw] h-full bg-[#0f0f10] border-l border-[rgba(237,237,237,0.12)] z-50 animate-popover"
            >
              {renderQueueContent(true)}
            </aside>
          </div>
        )}

        {/* Lyrics Popover (Responsive width, anchored cleanly above player bar) */}
        {showLyrics && (
          <div className="animate-popover fixed right-3 sm:right-6 bottom-24 w-[calc(100vw-24px)] sm:w-[360px] max-h-[420px] rounded-[14px] surface-popover p-4 flex flex-col z-40">
            <div className="flex items-center justify-between pb-2.5 border-b border-[rgba(237,237,237,0.08)]">
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-[#ededed]">Lyrics</div>
                <div className="text-[12px] text-[#85858b] truncate max-w-[240px]">
                  {currentTrack ? `${currentTrack.title} — ${currentTrack.artist}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {currentTrack && (
                  <button
                    type="button"
                    onClick={() => setShowLyricCardModal(true)}
                    title="Tạo ảnh Lyric Card đăng Story / Facebook"
                    className="h-7 px-2.5 rounded-[7px] bg-[#e5884b]/18 hover:bg-[#e5884b]/30 border border-[#e5884b]/35 text-[#f3a871] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Tạo ảnh</span>
                  </button>
                )}
                <button
                  onClick={() => setShowLyrics(false)}
                  className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>

            {lyricsData.synced.length > 0 && (
              <div className="flex items-center justify-between py-2 border-b border-[rgba(237,237,237,0.06)] text-[12px]">
                <span className="text-[#85858b]">Sync offset</span>
                <div className="flex items-center gap-1 font-mono">
                  <button
                    onClick={() => adjustLyricOffset(-0.5)}
                    className="px-2 py-0.5 rounded-[5px] bg-[#232325] hover:bg-[#2c2c30] text-[#ededed] cursor-pointer"
                  >
                    -0.5s
                  </button>
                  <button
                    onClick={resetLyricOffset}
                    className="px-2 py-0.5 rounded-[5px] bg-[#232325] text-[#e5884b] tabular-nums cursor-pointer"
                  >
                    {currentManualOffset >= 0
                      ? `+${currentManualOffset.toFixed(1)}s`
                      : `${currentManualOffset.toFixed(1)}s`}
                  </button>
                  <button
                    onClick={() => adjustLyricOffset(0.5)}
                    className="px-2 py-0.5 rounded-[5px] bg-[#232325] hover:bg-[#2c2c30] text-[#ededed] cursor-pointer"
                  >
                    +0.5s
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto custom-scrollbar py-3 space-y-2.5 pr-1">
              {lyricsData.loading ? (
                <div className="py-10 text-center text-[13px] text-[#85858b]">Loading lyrics</div>
              ) : lyricsData.synced.length > 0 ? (
                lyricsData.synced.map((line, i) => (
                  <div
                    key={i}
                    onClick={() => seekTo(line.time)}
                    className={`text-[14px] leading-relaxed transition-colors cursor-pointer ${
                      i === activeLyricIdx
                        ? 'text-[#ededed] font-medium'
                        : i < activeLyricIdx
                          ? 'text-[#85858b]/60'
                          : 'text-[#a1a1a6] hover:text-[#ededed]'
                    }`}
                  >
                    {line.text}
                  </div>
                ))
              ) : lyricsData.plain ? (
                <pre className="text-[13px] text-[#a1a1a6] whitespace-pre-wrap font-sans leading-relaxed">
                  {lyricsData.plain}
                </pre>
              ) : (
                <div className="py-10 text-center text-[13px] text-[#85858b]">
                  No synchronized lyrics found for this track
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mixup (0-20s Crossfade) Popover */}
        {showMixupPopover && (
          <div className="animate-popover fixed right-3 sm:right-14 bottom-24 w-[calc(100vw-24px)] sm:w-[320px] rounded-[14px] surface-popover p-4 z-40 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#ededed]">Mixup crossfade</span>
              <button
                onClick={() => setShowMixupPopover(false)}
                className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <p className="text-[12px] text-[#a1a1a6] leading-relaxed">
              {mixupSeconds === 0
                ? 'Off — tracks play to completion before switching'
                : `Blends the last ${mixupSeconds}s of the current track into the first ${mixupSeconds}s of the next track`}
            </p>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[#85858b]">Overlap</span>
                <span className="font-mono tabular-nums text-[#e5884b]">
                  {mixupSeconds === 0 ? 'Off' : `${mixupSeconds}s`}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="20"
                step="1"
                value={mixupSeconds}
                onChange={(e) => setMixupSeconds(Number(e.target.value))}
                className="w-full accent-[#e5884b] h-1 bg-[#2a2a2e] rounded-full cursor-pointer"
              />
              <div className="grid grid-cols-5 gap-1.5 pt-0.5">
                {[0, 5, 10, 15, 20].map((preset) => (
                  <button
                    key={preset}
                    onClick={() => setMixupSeconds(preset)}
                    className={`h-7 rounded-[6px] text-[12px] font-mono border transition-colors cursor-pointer ${
                      mixupSeconds === preset
                        ? 'bg-[#ededed] border-[#ededed] text-[#111113] font-medium'
                        : 'bg-[#232325] border-[rgba(237,237,237,0.08)] text-[#a1a1a6] hover:text-[#ededed]'
                    }`}
                  >
                    {preset === 0 ? 'Off' : `${preset}s`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* RESPONSIVE BOTTOM PLAYER BAR (FLUSH FULL-WIDTH DECK, 380px -> 4K)    */}
      {/* ==================================================================== */}
      <footer className="relative shrink-0 surface-player-bar z-30">
        {/* Active Listen Together Room Mini-Bar (always visible when in a room!) */}
        {jamState.status === 'joined' && jamState.room && (
          <div className="px-3 sm:px-4 py-1.5 bg-[#1b1926]/95 border-b border-[#b4a7f5]/25 flex items-center justify-between gap-2 text-[12px]">
            <button
              onClick={() => navigateTo('community')}
              className="flex items-center gap-2 min-w-0 text-[#d8d0ff] hover:text-white cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-[#4cc38a] animate-pulse shrink-0" />
              <span className="truncate">
                Nghe chung: <strong>{jamState.room.name}</strong> ({jamState.room.code}) ·{' '}
                {(jamState.room.members || []).length} người
                {(jamState.room.queue || []).length > 0
                  ? ` · ${jamState.room.queue.length} bài chờ`
                  : ''}
                {jamState.isHost && (jamState.room.pendingRequests || []).length > 0
                  ? ` · ${jamState.room.pendingRequests.length} người chờ duyệt`
                  : ''}
                {jamState.isHost && (jamState.room.pendingTracks || []).length > 0
                  ? ` · ${jamState.room.pendingTracks.length} bài chờ duyệt`
                  : ''}
              </span>
            </button>
            <div className="flex items-center gap-1.5 shrink-0">
              {!jamState.isHost && (jamAutoplayBlocked || jamGuestDetached) && (
                <button
                  onClick={() => resyncToRoomHost(false)}
                  className="px-2.5 py-0.5 rounded-full bg-[#4cc38a] hover:bg-[#5ed49b] text-[#09120c] font-semibold text-[11px] animate-pulse cursor-pointer"
                >
                  {jamAutoplayBlocked ? '🔊 Bấm nghe đồng bộ' : '↻ Đồng bộ lại'}
                </button>
              )}
              <button
                onClick={handleRoomSkip}
                title={jamState.isHost ? 'Skip sang bài tiếp theo' : 'Bình chọn Skip bài này'}
                className="px-2 py-0.5 rounded-full bg-[#b4a7f5]/25 hover:bg-[#b4a7f5]/40 text-[#ece8ff] text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <SkipForward className="w-3 h-3" />
                <span>{jamState.isHost ? 'Skip' : 'Vote Skip'}</span>
              </button>
              <button
                onClick={() => copyRoomShareLink(jamState.room.code)}
                className="px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] cursor-pointer"
              >
                Copy link
              </button>
              <button
                onClick={handleLeaveJamRoom}
                className="px-2 py-0.5 rounded-full bg-[#e5484d]/25 hover:bg-[#e5484d]/40 text-[#ff9b9e] text-[11px] cursor-pointer"
              >
                {jamState.isHost ? 'Đóng' : 'Rời'}
              </button>
            </div>
          </div>
        )}

        {/* Live Cross-Device Handoff Bar (Spotify Connect style when another device is playing) */}
        {remotePlayback && remotePlayback.isPlaying && !isPlaying && (
          <div className="px-3 sm:px-4 py-1.5 bg-[#16221a]/95 border-b border-[#4cc38a]/25 flex items-center justify-between gap-2 text-[12px]">
            <div className="flex items-center gap-2 min-w-0 text-[#8fe3b5]">
              <span className="w-2 h-2 rounded-full bg-[#4cc38a] animate-pulse shrink-0" />
              <span className="truncate">
                {language === 'en'
                  ? `Playing on ${remotePlayback.deviceName}`
                  : `Đang phát trên ${remotePlayback.deviceName}`}
                {remotePlayback.track?.title ? ` · ${remotePlayback.track.title}` : ''}
              </span>
            </div>
            <button
              onClick={() => {
                if (remotePlayback.track) {
                  lastLocalPlayAtRef.current = Date.now();
                  playTrack(
                    remotePlayback.track,
                    null,
                    Math.max(0, remotePlayback.estimatedTime || remotePlayback.currentTime || 0)
                  );
                }
              }}
              className="px-2.5 py-0.5 rounded-full bg-[#4cc38a] hover:bg-[#5ed49b] text-[#0c140f] font-medium text-[11px] shrink-0 cursor-pointer"
            >
              {language === 'en' ? 'Listen here' : 'Nghe tại đây'}
            </button>
          </div>
        )}
        {/* Compact / Narrow Top Edge Scrubber (< md) */}
        <div
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            seekTo(ratio * (duration || 1));
          }}
          className="md:hidden w-full h-2 bg-[#232325] cursor-pointer relative"
        >
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full bg-[#e5884b] transition-[width] duration-150"
          />
        </div>

        <div className="h-[68px] md:h-20 px-3 sm:px-5 grid grid-cols-[1fr_auto] md:grid-cols-[minmax(190px,1fr)_minmax(260px,1.25fr)_minmax(150px,1fr)] xl:grid-cols-[minmax(250px,1fr)_minmax(340px,1.45fr)_minmax(250px,1fr)] 2xl:grid-cols-[minmax(280px,1fr)_minmax(420px,1.65fr)_minmax(280px,1fr)] items-center gap-3 sm:gap-4">
          {/* LEFT: Track Cover & Metadata (Shared-Element Origin Box for Fullscreen Enter/Exit!) */}
          <div
            ref={playerTrackGroupRef}
            className={`flex items-center gap-3 min-w-0 ${
              isFullscreenTheater ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            {currentTrack ? (
              <>
                <div className="relative shrink-0">
                  <img
                    ref={playerCoverRef}
                    key={currentTrack.id}
                    src={currentTrack.cover}
                    alt={currentTrack.title}
                    onClick={openFullscreen}
                    title="Mở toàn màn hình"
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-[8px] object-cover border border-[rgba(237,237,237,0.1)] shrink-0 cursor-pointer"
                  />
                  <span className="absolute -bottom-1 -right-1 rounded-[6px] ring-2 ring-[#161618] shadow-md pointer-events-none scale-[0.82] origin-bottom-right">
                    <PlatformSquareBadge platform={currentTrack.platform} size="sm" />
                  </span>
                </div>
                <div onClick={openFullscreen} className="min-w-0 max-w-[calc(100%-96px)] cursor-pointer">
                  <div className="text-[14px] font-medium text-[#ededed] truncate leading-5">
                    {currentTrack.title}
                  </div>
                  <div className="text-[12px] text-[#85858b] truncate flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const cleanArtist = String(currentTrack.artist || '')
                          .replace(/\s*-\s*Topic$/i, '')
                          .trim();
                        if (!cleanArtist) return;
                        setSearchQuery(cleanArtist);
                        executeSearch(cleanArtist, 'all');
                      }}
                      title={
                        language === 'en'
                          ? `View songs by ${currentTrack.artist}`
                          : `Xem tất cả bài hát của ${currentTrack.artist}`
                      }
                      className="truncate text-left hover:text-[#ededed] hover:underline underline-offset-2 transition-colors cursor-pointer"
                    >
                      {currentTrack.artist}
                    </button>
                    <span className="hidden xl:inline">·</span>
                    <span className="hidden xl:inline font-mono text-[11px]">
                      {isDownloaded(currentTrack.id)
                        ? 'Offline'
                        : currentTrack.platform === 'local'
                          ? currentTrack.losslessLabel || 'FLAC'
                          : currentTrack.platform === 'tiktok'
                            ? 'TikTok'
                            : currentTrack.platform === 'facebook'
                              ? 'Facebook'
                              : platformDisplayName}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLosslessMode();
                      }}
                      title={
                        losslessMode
                          ? 'Đang ưu tiên chất lượng âm thanh cao nhất (bấm để chuyển về chuẩn tiết kiệm)'
                          : 'Đang dùng chất lượng tiêu chuẩn (bấm để ưu tiên chất lượng cao nhất)'
                      }
                      className={`hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] border text-[9.5px] font-semibold tracking-wide transition-colors cursor-pointer shrink-0 ${
                        currentTrack.isLosslessFile || /FLAC|WAV|ALAC|320/i.test(activeQualityLabel)
                          ? 'bg-[#f5b951]/15 border-[#f5b951]/45 text-[#f5b951]'
                          : /256|OPUS|HQ/i.test(activeQualityLabel)
                            ? 'bg-[#4cc38a]/14 border-[#4cc38a]/40 text-[#4cc38a]'
                            : 'bg-[#232325] border-[rgba(237,237,237,0.12)] text-[#b4b4bb] hover:text-[#ededed]'
                      }`}
                    >
                      <Waves className="w-2.5 h-2.5" />
                      <span>
                        {currentTrack.isLosslessFile
                          ? currentTrack.losslessLabel || 'FLAC LOSSLESS'
                          : activeQualityLabel || (losslessMode ? 'HQ AUDIO' : '128k')}
                      </span>
                    </button>
                    {isMixupBlending && (
                      <span className="font-mono text-[11px] text-[#e5884b]">· Mixup</span>
                    )}
                  </div>
                </div>
                <button
                  onClick={(e) => toggleLike(currentTrack, e)}
                  title="Yêu thích"
                  className={`hidden sm:flex w-8 h-8 rounded-[6px] hover:bg-[#232325] items-center justify-center transition-colors shrink-0 cursor-pointer ml-0.5 ${
                    isLiked(currentTrack.id)
                      ? 'text-[#e5484d]'
                      : 'text-[#85858b] hover:text-[#ededed]'
                  }`}
                >
                  <Heart
                    className="w-4 h-4"
                    strokeWidth={1.5}
                    fill={isLiked(currentTrack.id) ? 'currentColor' : 'none'}
                  />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-[8px] bg-[#232325] border border-[rgba(237,237,237,0.08)] flex items-center justify-center shrink-0">
                  <Disc className="w-5 h-5 text-[#85858b]" strokeWidth={1.5} />
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[#a1a1a6] truncate">
                    {language === 'en' ? 'No track playing' : 'Chưa phát bài nào'}
                  </div>
                  <div className="text-[12px] text-[#85858b] truncate">
                    {language === 'en' ? 'Select a song to listen' : 'Chọn một bài hát để nghe'}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* CENTER (Desktop >= md): Transport + Monospace Timeline Scrubber */}
          <div className="hidden md:flex flex-col items-center justify-center gap-1.5 min-w-0">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setIsShuffle((s) => !s)}
                title="Shuffle"
                className={`w-7 h-7 rounded-[6px] flex items-center justify-center transition-colors cursor-pointer ${
                  isShuffle ? 'text-[#e5884b]' : 'text-[#85858b] hover:text-[#ededed]'
                }`}
              >
                <Shuffle className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <button
                onClick={playPrev}
                title="Previous"
                className="w-7 h-7 rounded-[6px] text-[#a1a1a6] hover:text-[#ededed] flex items-center justify-center transition-colors cursor-pointer"
              >
                <SkipBack className="w-4 h-4 fill-current" />
              </button>
              <button
                onClick={togglePlayPause}
                title={isPlaying ? 'Pause' : 'Play'}
                className="w-9 h-9 rounded-full bg-[#ededed] hover:bg-white text-[#111113] flex items-center justify-center active:scale-[0.97] transition-[background-color,transform] cursor-pointer"
              >
                {isBuffering ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#111113]" />
                ) : isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                onClick={playNext}
                title="Next"
                className="w-7 h-7 rounded-[6px] text-[#a1a1a6] hover:text-[#ededed] flex items-center justify-center transition-colors cursor-pointer"
              >
                <SkipForward className="w-4 h-4 fill-current" />
              </button>
              <button
                onClick={() =>
                  setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
                }
                title={`Repeat: ${repeatMode}`}
                className={`w-7 h-7 rounded-[6px] flex items-center justify-center relative transition-colors cursor-pointer ${
                  repeatMode !== 'off' ? 'text-[#e5884b]' : 'text-[#85858b] hover:text-[#ededed]'
                }`}
              >
                <Repeat className="w-4 h-4" strokeWidth={1.5} />
                {repeatMode === 'one' && (
                  <span className="absolute -top-0.5 -right-0.5 text-[9px] font-mono">1</span>
                )}
              </button>
            </div>

            <div className="w-full max-w-[540px] xl:max-w-[600px] 2xl:max-w-[680px] flex items-center gap-2.5">
              <span className="text-[12px] font-mono tabular-nums text-[#85858b] w-10 text-right shrink-0">
                {formatTime(displayTime)}
              </span>
              <div
                onPointerDown={handleScrubPointerDown}
                onPointerMove={handleScrubPointerMove}
                onPointerUp={handleScrubPointerUp}
                onPointerCancel={handleScrubPointerUp}
                className="relative flex-1 h-5 flex items-center cursor-pointer group touch-none select-none"
              >
                <div
                  className={`w-full rounded-full overflow-visible transition-[height] ${
                    noelMode
                      ? 'h-1.5 bg-[#232d3a] shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)]'
                      : 'h-1 group-hover:h-1.5 bg-[#2a2a2e]'
                  }`}
                >
                  <div
                    style={{
                      width: `${progressPct}%`,
                      ...(noelMode
                        ? {
                            background:
                              'linear-gradient(90deg, #93c5fd 0%, #e0f2fe 50%, #ffffff 100%)',
                            boxShadow: '0 0 10px rgba(224, 242, 254, 0.55)',
                          }
                        : {}),
                    }}
                    className={`h-full rounded-full relative ${noelMode ? '' : 'bg-[#e5884b]'}`}
                  >
                    {noelMode ? (
                      <span className="absolute right-0 -top-[21px] translate-x-[42%] pointer-events-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
                        <SantaSleighReindeerVector className="w-[62px] h-[25px]" />
                      </span>
                    ) : (
                      <span className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#ededed] opacity-0 group-hover:opacity-100 transition-opacity" />
                    )}
                  </div>
                </div>
              </div>
              <span className="text-[12px] font-mono tabular-nums text-[#85858b] w-10 shrink-0">
                {formatTime(duration)}
              </span>
            </div>
          </div>

          {/* RIGHT: Responsive Controls (Accessible on BOTH Mobile < md and Desktop >= md!) */}
          <div className="flex items-center justify-end gap-1 sm:gap-1.5 shrink-0">
            {/* Compact Mobile Transport (< md) */}
            <div className="flex md:hidden items-center gap-1 mr-1">
              <button
                onClick={playPrev}
                className="w-8 h-8 rounded-[6px] text-[#a1a1a6] hover:text-[#ededed] flex items-center justify-center cursor-pointer"
              >
                <SkipBack className="w-4 h-4 fill-current" />
              </button>
              <button
                onClick={togglePlayPause}
                className="w-9 h-9 rounded-full bg-[#ededed] text-[#111113] flex items-center justify-center cursor-pointer"
              >
                {isBuffering ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                onClick={playNext}
                className="w-8 h-8 rounded-[6px] text-[#a1a1a6] hover:text-[#ededed] flex items-center justify-center cursor-pointer"
              >
                <SkipForward className="w-4 h-4 fill-current" />
              </button>
            </div>

            <button
              onClick={() => {
                setSettingsTab('audio');
                navigateTo('settings');
              }}
              title={t.eqSection}
              className={`hidden md:inline-flex h-7 px-2 rounded-[6px] text-[12px] font-mono items-center gap-1 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                eqEnabled
                  ? 'bg-[#262629] border-[#e5884b]/45 text-[#e5884b]'
                  : 'bg-[#19191b] border-[rgba(237,237,237,0.08)] text-[#85858b] hover:text-[#ededed]'
              }`}
            >
              {eqMode === 'ai' && eqEnabled ? (
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
              ) : (
                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
              )}
              <span className="hidden md:inline">
                {eqEnabled ? (eqMode === 'ai' ? 'AI' : 'EQ') : 'EQ'}
              </span>
            </button>

            <button
              onClick={() => setShowMixupPopover((v) => !v)}
              title="Chế độ Mixup crossfade (0-20s)"
              className={`hidden md:inline-flex h-7 px-2 rounded-[6px] text-[12px] font-mono items-center gap-1 border transition-colors cursor-pointer ${
                mixupSeconds > 0 || showMixupPopover
                  ? 'bg-[#262629] border-[#e5884b]/50 text-[#e5884b]'
                  : 'bg-[#19191b] border-[rgba(237,237,237,0.08)] text-[#85858b] hover:text-[#ededed]'
              }`}
            >
              <Waves className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">
                {mixupSeconds > 0 ? `${mixupSeconds}s` : 'Mix'}
              </span>
            </button>

            <button
              onClick={() => setShowLyrics((v) => !v)}
              title="Lyrics"
              className={`hidden md:flex w-8 h-8 rounded-[6px] items-center justify-center transition-colors cursor-pointer ${
                showLyrics
                  ? 'bg-[#262629] text-[#ededed]'
                  : 'text-[#85858b] hover:text-[#ededed] hover:bg-[#232325]'
              }`}
            >
              <MessageSquareQuote className="w-4 h-4" strokeWidth={1.5} />
            </button>

            {!isDesktopElectron && currentTrack && (
              <button
                onClick={(e) => downloadTrackOffline(currentTrack, e)}
                title={
                  isDownloaded(currentTrack.id)
                    ? 'Đã tải MP3 offline'
                    : language === 'en'
                      ? 'Download track'
                      : 'Tải nhạc xuống'
                }
                className={`hidden md:flex w-8 h-8 rounded-[6px] hover:bg-[#232325] items-center justify-center transition-colors cursor-pointer ${
                  isDownloaded(currentTrack.id)
                    ? 'text-[#4cc38a]'
                    : downloadingIds[currentTrack.id]
                      ? 'text-[#e5884b]'
                      : 'text-[#85858b] hover:text-[#ededed]'
                }`}
              >
                {downloadingIds[currentTrack.id] ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isDownloaded(currentTrack.id) ? (
                  <Check className="w-4 h-4" strokeWidth={1.8} />
                ) : (
                  <Download className="w-4 h-4" strokeWidth={1.5} />
                )}
              </button>
            )}

            <button
              onClick={() => currentTrack && setPlaylistPickerTrack(currentTrack)}
              title="Thêm vào Playlist"
              className="hidden md:flex w-8 h-8 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] items-center justify-center transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
            </button>

            {/* Volume (shown >= lg) */}
            <div className="hidden lg:flex items-center gap-1.5 px-1">
              <button
                onClick={() => setIsMuted((m) => !m)}
                className="text-[#85858b] hover:text-[#ededed] cursor-pointer"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-[#e5484d]" strokeWidth={1.5} />
                ) : (
                  <Volume2 className="w-4 h-4" strokeWidth={1.5} />
                )}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  setIsMuted(false);
                  setVolume(Number(e.target.value));
                }}
                className="w-20 accent-[#ededed] h-1 bg-[#2a2a2e] rounded-full cursor-pointer"
              />
            </div>

            {canWatchMv && (
              <button
                onClick={openMvMode}
                title={language === 'en' ? 'Watch Fullscreen MV' : 'Xem MV toàn màn hình'}
                className="w-8 h-8 rounded-[7px] bg-[#ff0033]/14 hover:bg-[#ff0033]/25 border border-[#ff0033]/35 text-[#ff5c77] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Film className="w-4 h-4" strokeWidth={1.7} />
              </button>
            )}

            <button
              onClick={openFullscreen}
              title="Toàn màn hình"
              className="hidden md:flex w-8 h-8 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] items-center justify-center transition-colors cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Minimal Icon-Only Mobile Bottom Navigation Bar (< md, iOS Home Indicator safe-area) */}
        <nav
          style={{ paddingBottom: 'calc(6px + env(safe-area-inset-bottom, 0px))' }}
          className="md:hidden grid grid-cols-5 border-t border-[rgba(237,237,237,0.08)] bg-[#0f0f10]/95 backdrop-blur-md px-2 pt-1.5"
        >
          {[
            { id: 'home', label: t.home, icon: Home },
            {
              id: 'community',
              label: language === 'en' ? 'Live' : 'Mọi người nghe gì',
              icon: Users,
              isLive: communityFeed.onlineCount > 0,
            },
            { id: 'search', label: t.search, icon: Search },
            { id: 'library', label: t.library, icon: Library },
            { id: 'settings', label: t.settings, icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeNav === tab.id;
            return (
              <button
                key={tab.id}
                title={tab.label}
                aria-label={tab.label}
                onClick={() => {
                  navigateTo(tab.id);
                  if (tab.id === 'search') {
                    setTimeout(() => tabSearchInputRef.current?.focus(), 60);
                  }
                }}
                className={`relative h-10 flex items-center justify-center rounded-[10px] transition-colors cursor-pointer ${
                  active
                    ? 'text-[#ededed] bg-white/[0.07]'
                    : 'text-[#85858b] active:text-[#ededed]'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2 : 1.55} />
                {tab.isLive && (
                  <span className="absolute top-2 right-[calc(50%-13px)] w-1.5 h-1.5 rounded-full bg-[#4cc38a] animate-pulse" />
                )}
              </button>
            );
          })}
        </nav>
      </footer>

      {/* ==================================================================== */}
      {/* MODALS (Import Link, New Playlist, Add to Playlist, Toast)           */}
      {/* ==================================================================== */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="animate-popover w-full max-w-md rounded-[14px] surface-popover p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[16px] font-semibold text-[#ededed]">
                {language === 'en' ? 'Import link or Lossless file' : 'Nhập link nhạc hoặc tệp Lossless'}
              </h3>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-[#85858b] hover:text-[#ededed] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <p className="text-[13px] text-[#a1a1a6] mb-3 leading-relaxed">
              {language === 'en'
                ? 'Paste a URL from Spotify, YouTube, SoundCloud, TikTok or Facebook — or open a local Lossless (FLAC / WAV / ALAC / MP3) file.'
                : 'Dán link từ Spotify, YouTube, SoundCloud, TikTok hoặc Facebook để phát ngay — hoặc mở file nhạc Lossless (FLAC, WAV, ALAC, MP3) từ máy.'}
            </p>
            <div className="flex flex-wrap gap-1.5 mb-3.5 text-[11px] text-[#a1a1a6]">
              {['Spotify', 'Apple Music', 'YouTube', 'SoundCloud', 'TikTok', 'Facebook', 'FLAC / WAV'].map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-md bg-[#1e1e22] border border-[rgba(237,237,237,0.08)]"
                >
                  {tag}
                </span>
              ))}
            </div>
            <form onSubmit={handleImportUrlSubmit} className="space-y-3">
              <input
                type="url"
                required
                autoFocus
                value={importUrlInput}
                onChange={(e) => setImportUrlInput(e.target.value)}
                placeholder="https://www.tiktok.com/... | https://fb.watch/... | Spotify / YouTube"
                className="w-full h-10 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.12)] px-3 text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none focus:border-[#ededed]/40 select-text"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="h-9 px-3 rounded-[8px] bg-[#f5b951]/12 hover:bg-[#f5b951]/20 border border-[#f5b951]/35 text-[12.5px] font-medium text-[#f5b951] inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Open FLAC / WAV' : 'Mở file Lossless'}</span>
                  <input
                    type="file"
                    accept=".flac,.wav,.alac,.aiff,.m4a,.mp3,.ogg,.opus,audio/*"
                    multiple
                    className="hidden"
                    onChange={(ev) => {
                      const files = Array.from(ev.target.files || []);
                      if (!files.length) return;
                      const localTracks = files.map((file, idx) => {
                        const objUrl = URL.createObjectURL(file);
                        const ext = (file.name.split('.').pop() || 'AUDIO').toUpperCase();
                        const cleanName = file.name.replace(/\.[^.]+$/, '');
                        const parts = cleanName.split(' - ');
                        const isLosslessExt = ['FLAC', 'WAV', 'ALAC', 'AIFF'].includes(ext);
                        return {
                          id: `local_${Date.now()}_${idx}`,
                          rawId: `local_${idx}`,
                          title: parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanName,
                          artist: parts.length > 1 ? parts[0].trim() : 'Local Lossless',
                          album: `${ext} Local File`,
                          platform: 'local',
                          duration: 0,
                          time: ext,
                          cover:
                            'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=400&q=80',
                          localObjectUrl: objUrl,
                          isLosslessFile: isLosslessExt,
                          losslessLabel: isLosslessExt ? `${ext} Lossless` : ext,
                        };
                      });
                      setShowImportModal(false);
                      playTrack(localTracks[0], localTracks.slice(1));
                      showToast(
                        `Đang phát ${localTracks[0].losslessLabel}: "${localTracks[0].title}"`
                      );
                      ev.target.value = '';
                    }}
                  />
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowImportModal(false)}
                    className="h-9 px-3.5 rounded-[8px] surface-raised text-[13px] text-[#a1a1a6] hover:text-[#ededed] cursor-pointer"
                  >
                    {language === 'en' ? 'Cancel' : 'Hủy'}
                  </button>
                  <button
                    type="submit"
                    disabled={isImporting}
                    className="h-9 px-4 rounded-[8px] bg-[#ededed] text-[#111113] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isImporting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {language === 'en' ? 'Import' : 'Nhập'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AUTO-UPDATE POPUP MODAL (Desktop Electron only — pops up cleanly when a newer version is available!) */}
      {isDesktopElectron &&
        updateInfo?.hasUpdate &&
        dismissedUpdateVer !== updateInfo.latestVersion && (
          <div className="fixed inset-0 z-[115] bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
            <div className="animate-popover w-full max-w-md rounded-[18px] surface-popover border border-[#e5884b]/35 p-6 space-y-5 shadow-[0_28px_80px_rgba(0,0,0,0.75)]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-[12px] bg-gradient-to-br from-[#e5884b]/25 to-[#4cc38a]/20 border border-[#e5884b]/40 flex items-center justify-center shrink-0">
                    <ArrowUpCircle className="w-6 h-6 text-[#e5884b]" />
                  </div>
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#4cc38a]">
                      <span>v{updateInfo.currentVersion}</span>
                      <span>→</span>
                      <span className="font-semibold">v{updateInfo.latestVersion}</span>
                    </div>
                    <h3 className="text-[17px] font-semibold text-[#ededed] leading-snug">
                      {language === 'en'
                        ? 'New CrossTune Update Available!'
                        : 'Đã có bản cập nhật CrossTune mới!'}
                    </h3>
                  </div>
                </div>
                {!updateInfo.forceUpdate && (
                  <button
                    onClick={() => setDismissedUpdateVer(updateInfo.latestVersion)}
                    className="w-8 h-8 rounded-[8px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="rounded-[12px] bg-[#141416]/90 border border-[rgba(237,237,237,0.07)] p-4 space-y-2.5">
                {updateInfo.title && (
                  <div className="text-[13px] font-semibold text-[#ededed]">{updateInfo.title}</div>
                )}
                {Array.isArray(updateInfo.notes) && updateInfo.notes.length > 0 && (
                  <ul className="space-y-1.5 text-[12.5px] text-[#b4b4bb] leading-relaxed">
                    {updateInfo.notes.map((note, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#4cc38a] shrink-0 mt-0.5" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Live In-App Download & Silent Install Progress */}
              {(updateJob.status === 'downloading' ||
                updateJob.status === 'installing' ||
                updateJob.status === 'error') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-[#ededed] font-medium">
                      {updateJob.status === 'installing'
                        ? language === 'en'
                          ? 'Installing & restarting CrossTune...'
                          : 'Đang cài đặt & khởi động lại CrossTune...'
                        : updateJob.status === 'error'
                          ? updateJob.error || 'Lỗi tải bản cập nhật'
                          : language === 'en'
                            ? 'Downloading update...'
                            : 'Đang tải bản cập nhật trực tiếp...'}
                    </span>
                    <span className="font-mono text-[#e5884b]">
                      {updateJob.status === 'error' ? '!' : `${updateJob.pct}%`}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        updateJob.status === 'error'
                          ? 'bg-[#e5484d]'
                          : updateJob.status === 'installing'
                            ? 'bg-[#4cc38a]'
                            : 'bg-[#e5884b]'
                      }`}
                      style={{ width: `${Math.max(4, updateJob.pct)}%` }}
                    />
                  </div>
                  {updateJob.totalBytes > 0 && updateJob.status === 'downloading' && (
                    <div className="text-[11px] font-mono text-[#85858b] text-right">
                      {(updateJob.downloadedBytes / (1024 * 1024)).toFixed(1)} MB /{' '}
                      {(updateJob.totalBytes / (1024 * 1024)).toFixed(1)} MB
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                {!updateInfo.forceUpdate &&
                  updateJob.status !== 'downloading' &&
                  updateJob.status !== 'installing' && (
                    <button
                      onClick={() => setDismissedUpdateVer(updateInfo.latestVersion)}
                      className="h-9 px-4 rounded-[9px] surface-raised hover:bg-[#2a2a2e] text-[13px] text-[#a1a1a6] hover:text-[#ededed] cursor-pointer"
                    >
                      {language === 'en' ? 'Later' : 'Để sau'}
                    </button>
                  )}
                <button
                  onClick={handleStartInAppUpdate}
                  disabled={updateJob.status === 'downloading' || updateJob.status === 'installing'}
                  className="h-9 px-5 rounded-[9px] bg-[#e5884b] hover:bg-[#f0975c] text-[#111113] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer shadow-[0_8px_24px_rgba(229,136,75,0.3)] disabled:opacity-60"
                >
                  {updateJob.status === 'downloading' || updateJob.status === 'installing' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {updateJob.status === 'installing'
                      ? language === 'en'
                        ? 'Restarting...'
                        : 'Đang khởi động lại...'
                      : updateJob.status === 'downloading'
                        ? `${updateJob.pct}%`
                        : language === 'en'
                          ? 'Update & Restart'
                          : 'Cập nhật ngay'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

      {showNewPlaylistModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="animate-popover w-full max-w-sm rounded-[14px] surface-popover p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[16px] font-medium text-[#ededed]">New playlist</h3>
              <button
                onClick={() => setShowNewPlaylistModal(false)}
                className="text-[#85858b] hover:text-[#ededed] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <form onSubmit={handleCreatePlaylist} className="space-y-3">
              <input
                type="text"
                required
                autoFocus
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                placeholder="Late night mix"
                className="w-full h-10 rounded-[8px] bg-[#141415] border border-[rgba(237,237,237,0.12)] px-3 text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none focus:border-[#ededed]/40 select-text"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowNewPlaylistModal(false)}
                  className="h-9 px-3.5 rounded-[8px] surface-raised text-[13px] text-[#a1a1a6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-[8px] bg-[#ededed] text-[#111113] text-[13px] font-medium cursor-pointer"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {playlistPickerTrack && !showNewPlaylistModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="animate-popover w-full max-w-sm rounded-[14px] surface-popover p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[15px] font-medium text-[#ededed] truncate pr-2">
                Add "{playlistPickerTrack.title}"
              </h3>
              <button
                onClick={() => setPlaylistPickerTrack(null)}
                className="text-[#85858b] hover:text-[#ededed] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <button
              onClick={(e) => {
                addToQueue(playlistPickerTrack, e);
                setPlaylistPickerTrack(null);
              }}
              className="w-full h-10 mb-2 px-3 rounded-[8px] surface-raised hover:bg-[#2c2c30] text-[13px] text-[#ededed] flex items-center justify-between cursor-pointer"
            >
              <span>Add to Up next queue</span>
              <ListPlus className="w-4 h-4 text-[#a1a1a6]" strokeWidth={1.5} />
            </button>

            {!isDesktopElectron && (
              <button
                onClick={(e) => {
                  downloadTrackOffline(playlistPickerTrack, e);
                  setPlaylistPickerTrack(null);
                }}
                className="w-full h-10 mb-3 px-3 rounded-[8px] surface-raised hover:bg-[#2c2c30] text-[13px] text-[#ededed] flex items-center justify-between cursor-pointer"
              >
                <span>
                  {isDownloaded(playlistPickerTrack.id)
                    ? 'Đã tải MP3 offline'
                    : 'Tải MP3 nghe Offline'}
                </span>
                {isDownloaded(playlistPickerTrack.id) ? (
                  <Check className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.8} />
                ) : (
                  <Download className="w-4 h-4 text-[#a1a1a6]" strokeWidth={1.5} />
                )}
              </button>
            )}

            <div className="text-[12px] font-mono text-[#85858b] mb-1.5">Playlists</div>
            <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-1">
              {library.playlists.map((pl) => (
                <button
                  key={pl.id}
                  onClick={() => addTrackToPlaylist(pl.id, playlistPickerTrack)}
                  className="w-full h-9 px-3 rounded-[8px] hover:bg-[#232325] flex items-center justify-between text-left text-[13px] text-[#ededed] cursor-pointer"
                >
                  <span className="truncate">{pl.name}</span>
                  <span className="text-[12px] font-mono tabular-nums text-[#85858b]">
                    {pl.tracks.length}
                  </span>
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowNewPlaylistModal(true)}
              className="w-full h-9 mt-3 rounded-[8px] border border-dashed border-[rgba(237,237,237,0.16)] hover:border-[rgba(237,237,237,0.32)] text-[13px] text-[#a1a1a6] hover:text-[#ededed] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} /> New playlist
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="animate-popover fixed bottom-24 right-4 sm:right-6 z-50 rounded-[10px] surface-popover px-3.5 py-2.5 flex items-center gap-2 text-[13px] text-[#ededed]">
          <Check className="w-4 h-4 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
          <span>{toast}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* FULLSCREEN LAYER 3 (z-100): SHARED-ELEMENT FLIP MORPH & IDLE STAGE   */}
      {/* ==================================================================== */}
      {isFullscreenTheater && currentTrack && (
        <div
          onMouseMove={handleFsMouseMove}
          onMouseDown={resetFsIdleTimer}
          onWheel={resetFsIdleTimer}
          onTouchStart={resetFsIdleTimer}
          className={`fixed inset-0 z-[100] overflow-hidden flex flex-col justify-between p-5 sm:p-10 select-none ${
            isFsIdle ? 'cursor-none' : 'cursor-default'
          }`}
        >
          {/* Overscanned (-inset-6) Dark Vignette Overlay (Fades smoothly during FLIP Enter/Exit) */}
          <div
            className={`fixed -inset-6 pointer-events-none bg-black/28 z-0 transition-opacity duration-450 ${
              fsPhase === 'open' ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <div
            className={`fixed -inset-6 pointer-events-none bg-radial from-black/20 via-black/48 to-black/78 z-0 transition-opacity duration-450 ${
              fsPhase === 'open' ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* Top Bar (Auto-hides on idle & fades out on exit) */}
          <div
            className={`relative z-20 flex items-center justify-between transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              fsPhase !== 'open' || isFsIdle
                ? 'opacity-0 -translate-y-6 pointer-events-none'
                : 'opacity-100 translate-y-0'
            }`}
          >
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-[10px] bg-black/35 backdrop-blur-xl border border-white/12">
              <CrossTuneLogo className="w-4 h-4 text-[#ededed]" />
              <span className="text-[13px] font-medium text-[#ededed]">CrossTune</span>
              <PlatformSquareBadge platform={currentTrack.platform} size="sm" />
              {isDownloaded(currentTrack.id) && (
                <span className="text-[11px] font-mono text-[#4cc38a]">Offline MP3</span>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <button
                type="button"
                onClick={() => setShowLyricCardModal(true)}
                title="Tạo ảnh Lyric Card đăng Story / Facebook"
                className="h-9 px-3.5 rounded-[10px] bg-black/35 hover:bg-black/55 backdrop-blur-xl border border-white/12 text-[#ededed] text-[13px] font-medium flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#f3a871]" strokeWidth={1.8} />
                <span>Lyric Card</span>
              </button>
              <button
                type="button"
                disabled={isFindingKaraokeBeat}
                onClick={toggleKaraokeMode}
                title={
                  isKaraokeMode
                    ? 'Tắt Karaoke & quay lại bản gốc có lời'
                    : 'Bật Karaoke: Tự động phát Beat gốc sạch 100% lời + chạy Lyrics'
                }
                className={`h-9 px-3.5 rounded-[10px] backdrop-blur-xl border text-[13px] font-medium flex items-center gap-2 transition-all cursor-pointer disabled:opacity-65 ${
                  isKaraokeMode
                    ? 'bg-gradient-to-r from-[#ec4899]/35 to-[#8b5cf6]/35 border-[#f472b6]/60 text-white shadow-[0_0_24px_rgba(236,72,153,0.35)]'
                    : 'bg-black/35 hover:bg-black/55 border-white/12 text-[#ededed]'
                }`}
              >
                {isFindingKaraokeBeat ? (
                  <Loader2 className="w-4 h-4 text-[#f9a8d4] animate-spin" />
                ) : (
                  <Mic className={`w-4 h-4 ${isKaraokeMode ? 'text-[#f9a8d4] animate-pulse' : 'text-[#e5884b]'}`} strokeWidth={1.8} />
                )}
                <span>
                  {isFindingKaraokeBeat
                    ? 'Đang tải Beat...'
                    : isKaraokeMode
                      ? karaokeDspActive
                        ? 'Karaoke · DSP'
                        : 'Karaoke · Beat gốc'
                      : 'Karaoke'}
                </span>
              </button>
              {isKaraokeMode && (
                <button
                  type="button"
                  onClick={() => {
                    if (karaokeDspActive) {
                      switchToKaraokeBeat();
                    } else {
                      ensureAudioEqGraph();
                      setKaraokeDspActive(true);
                      karaokeDspActiveRef.current = true;
                      showToast('Đã chuyển sang tách lời DSP trực tiếp');
                    }
                  }}
                  className="h-9 px-3 rounded-[10px] bg-white/10 hover:bg-white/18 backdrop-blur-xl border border-white/15 text-[12px] font-medium text-[#fde68a] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{karaokeDspActive ? 'Thử lại Beat gốc' : 'Chế độ DSP'}</span>
                </button>
              )}
              {canWatchMv && !isKaraokeMode && (
                <button
                  onClick={openMvMode}
                  className="h-9 px-3.5 rounded-[10px] bg-[#ff0033]/25 hover:bg-[#ff0033]/40 backdrop-blur-xl border border-[#ff4d6d]/40 text-[13px] font-medium text-white flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Film className="w-4 h-4 text-[#ff6b81]" strokeWidth={1.7} />
                  <span>{language === 'en' ? 'Watch MV' : 'Xem MV'}</span>
                </button>
              )}
              <button
                onClick={closeFullscreen}
                className="h-9 px-3.5 rounded-[10px] bg-black/35 hover:bg-black/55 backdrop-blur-xl border border-white/12 text-[13px] text-[#ededed] flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Minimize2 className="w-4 h-4" strokeWidth={1.5} /> Exit fullscreen
              </button>
            </div>
          </div>

          {/* Center 2-Column Responsive Stage (Expands to Full-Width Karaoke Lyrics Stage when Karaoke ON) */}
          <div
            className={`relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 items-center mx-auto w-full my-2 min-h-0 transition-[max-width,gap,padding] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isKaraokeMode
                ? 'max-w-4xl px-4'
                : isFsIdle && fsPhase === 'open'
                  ? 'max-w-[92vw] px-2 sm:px-6 xl:px-14 gap-8 lg:gap-14 xl:gap-24'
                  : 'max-w-6xl px-2 gap-6 lg:gap-10 xl:gap-12'
            }`}
          >
            {/* Left Column: Hidden in Karaoke Mode so entire screen focuses on Lyrics + Music */}
            {!isKaraokeMode && (
            <div
              className={`lg:col-span-5 flex flex-col items-center justify-center text-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
                isFsIdle && fsPhase === 'open'
                  ? 'lg:-translate-x-6 xl:-translate-x-12 lg:scale-[1.12] xl:scale-[1.16]'
                  : 'translate-x-0 scale-100'
              }`}
            >
              <div ref={fsMorphUnitRef} className="flex flex-col items-center will-change-transform">
                <div
                  style={{
                    animationPlayState: isPlaying && fsPhase === 'open' ? 'running' : 'paused',
                  }}
                  className="relative animate-float-cover"
                >
                  <img
                    ref={fsCoverImgRef}
                    src={currentTrack.cover}
                    alt={currentTrack.title}
                    className="relative w-48 h-48 sm:w-68 sm:h-68 xl:w-[340px] xl:h-[340px] rounded-[20px] object-cover border border-white/20 shadow-[0_28px_80px_rgba(0,0,0,0.72)]"
                  />
                </div>

                <div
                  className={`mt-5 sm:mt-6 max-w-md px-2 transition-opacity duration-300 ${
                    fsPhase === 'exiting' ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  <h2 className="text-[20px] sm:text-[26px] font-medium text-[#ededed] tracking-[-0.015em] line-clamp-2">
                    {currentTrack.title}
                  </h2>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const cleanArtist = String(currentTrack.artist || '')
                        .replace(/\s*-\s*Topic$/i, '')
                        .trim();
                      if (!cleanArtist) return;
                      closeFullscreen();
                      setSearchQuery(cleanArtist);
                      executeSearch(cleanArtist, 'all');
                    }}
                    title={
                      language === 'en'
                        ? `View songs by ${currentTrack.artist}`
                        : `Xem bài hát của ${currentTrack.artist}`
                    }
                    className="text-[14px] sm:text-[16px] text-white/70 hover:text-white hover:underline underline-offset-4 mt-1 truncate transition-colors cursor-pointer"
                  >
                    {currentTrack.artist}
                  </button>
                </div>
              </div>
            </div>
            )}

            {/* Right Column: Flowing Karaoke Lyrics (Full-width centered when Karaoke Mode is ON) */}
            <div
              className={`${
                isKaraokeMode ? 'lg:col-span-12 max-h-[72vh]' : 'lg:col-span-7'
              } h-full flex flex-col justify-center min-h-0 origin-left transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
                fsPhase !== 'open'
                  ? 'opacity-0 translate-y-4 pointer-events-none max-h-[38vh] lg:max-h-[58vh]'
                  : isKaraokeMode
                    ? 'opacity-100 translate-x-0 scale-100'
                    : isFsIdle
                      ? 'opacity-100 translate-x-0 scale-100 max-h-[46vh] lg:max-h-[78vh]'
                      : 'opacity-100 translate-x-0 scale-100 max-h-[38vh] lg:max-h-[58vh]'
              }`}
            >
              {isKaraokeMode && (
                <div className="flex flex-col items-center text-center mb-2 shrink-0">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-md text-[12px] text-white/90">
                    <Mic className="w-3.5 h-3.5 text-[#f472b6]" />
                    <span className="font-semibold truncate max-w-[260px] sm:max-w-[420px]">
                      {currentTrack.title}
                    </span>
                    <span className="text-white/50">·</span>
                    <span className="text-white/70 truncate max-w-[160px]">{currentTrack.artist}</span>
                  </div>
                </div>
              )}
              {lyricsData.loading ? (
                <div className="flex items-center justify-center lg:justify-start gap-2.5 text-white/60 text-[15px] pl-4">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading lyrics</span>
                </div>
              ) : lyricsData.synced.length > 0 ? (
                <div
                  key={`fs_lyr_rise_${fsEnterKey}_${currentTrack.id}`}
                  ref={fsLyricsContainerRef}
                  className={`animate-fs-lyrics-enter relative h-full w-full max-w-full overflow-y-auto overflow-x-hidden no-scrollbar lyrics-mask-fade py-20 sm:py-28 px-4 sm:px-8 space-y-4 sm:space-y-5 ${
                    isKaraokeMode ? 'text-center' : ''
                  }`}
                >
                  {lyricsData.synced.map((line, i) => {
                    const isCurrent = i === activeLyricIdx;
                    const delta = activeLyricIdx >= 0 ? i - activeLyricIdx : i;
                    const dist = Math.abs(delta);
                    const isPast = delta < 0;
                    const scale = isCurrent
                      ? 1
                      : dist === 1
                        ? 0.88
                        : dist === 2
                          ? 0.82
                          : 0.77;
                    const shiftY = isCurrent ? 0 : isPast ? -Math.min(dist * 3, 10) : Math.min(dist * 3, 10);
                    const blurPx = isCurrent ? 0 : dist === 1 ? 0.6 : dist === 2 ? 1.5 : 2.3;
                    const opacity = isCurrent
                      ? 1
                      : dist === 1
                        ? isPast
                          ? 0.36
                          : 0.54
                        : dist === 2
                          ? isPast
                            ? 0.2
                            : 0.34
                          : 0.15;
                    return (
                      <div
                        key={i}
                        ref={isCurrent ? fsActiveLyricRef : null}
                        onClick={() => seekTo(line.time)}
                        style={{
                          transform: `translate3d(0, ${shiftY}px, 0) scale(${scale})`,
                          opacity,
                          filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
                          transitionDelay: `${Math.min(dist, 4) * 32}ms`,
                        }}
                        className={`w-full max-w-full break-words whitespace-normal ${
                          isKaraokeMode ? 'origin-center' : 'origin-left'
                        } cursor-pointer will-change-transform transition-[transform,opacity,filter,color] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] leading-[1.3] hover:!opacity-95 hover:[filter:none] ${
                          isCurrent
                            ? isKaraokeMode
                              ? 'text-[28px] sm:text-[38px] xl:text-[46px] font-extrabold bg-gradient-to-r from-[#ff7eb3] via-[#ffd166] to-[#7dd3fc] bg-clip-text text-transparent tracking-[-0.02em] py-2'
                              : 'text-[23px] sm:text-[30px] xl:text-[34px] font-bold text-white tracking-[-0.015em] [text-shadow:0_2px_22px_rgba(255,255,255,0.22)] py-1.5'
                            : isKaraokeMode
                              ? 'text-[22px] sm:text-[28px] xl:text-[32px] font-semibold text-white/85'
                              : 'text-[20px] sm:text-[26px] xl:text-[29px] font-medium text-white/85'
                        }`}
                      >
                        {line.text}
                      </div>
                    );
                  })}
                </div>
              ) : lyricsData.plain ? (
                <div className="h-full overflow-y-auto no-scrollbar lyrics-mask-fade py-12 px-4 sm:px-6">
                  <pre className="text-[16px] sm:text-[18px] text-white/80 whitespace-pre-wrap font-sans leading-relaxed">
                    {lyricsData.plain}
                  </pre>
                </div>
              ) : (
                <div className="h-full overflow-y-auto no-scrollbar lyrics-mask-fade py-10 px-4 sm:px-6 flex flex-col justify-center space-y-2.5">
                  <div className="text-[12px] font-mono text-white/45 mb-1">Up next</div>
                  {queue.slice(0, 5).map((q, idx) => (
                    <div
                      key={`${q.id}_${idx}`}
                      onClick={() => playTrack(q)}
                      className="flex items-center justify-between p-2.5 rounded-[10px] bg-black/30 hover:bg-black/45 backdrop-blur-md border border-white/10 transition-colors cursor-pointer max-w-lg"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img src={q.cover} alt="" className="w-10 h-10 rounded-[6px] object-cover" />
                        <div className="truncate">
                          <div className="text-[14px] font-medium text-white truncate">
                            {q.title}
                          </div>
                          <div className="text-[12px] text-white/60 truncate">{q.artist}</div>
                        </div>
                      </div>
                      <PlatformSquareBadge platform={q.platform} size="md" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Controls (Auto-hides on idle & fades out on exit) */}
          <div
            className={`relative z-20 max-w-2xl mx-auto w-full rounded-[14px] bg-black/40 backdrop-blur-2xl border border-white/12 px-4 sm:px-6 py-3.5 flex flex-col items-center gap-2.5 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              fsPhase !== 'open' || isFsIdle
                ? 'opacity-0 translate-y-8 pointer-events-none'
                : 'opacity-100 translate-y-0'
            }`}
          >
            <div className="w-full flex items-center gap-3">
              <span className="text-[12px] font-mono tabular-nums text-white/75 w-10 text-right">
                {formatTime(currentTime)}
              </span>
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  seekTo(((e.clientX - rect.left) / rect.width) * (duration || 1));
                }}
                className="group relative flex-1 h-5 flex items-center cursor-pointer"
              >
                <div className="w-full h-1 group-hover:h-1.5 rounded-full bg-white/25 overflow-visible transition-[height]">
                  <div
                    style={{ width: `${progressPct}%` }}
                    className="h-full rounded-full bg-white relative"
                  />
                </div>
              </div>
              <span className="text-[12px] font-mono tabular-nums text-white/75 w-10">
                {formatTime(duration)}
              </span>
            </div>

            <div className="w-full grid grid-cols-[40px_1fr_40px] sm:flex items-center sm:justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:w-40">
                <button
                  onClick={(e) => toggleLike(currentTrack, e)}
                  className={`p-1.5 rounded-[6px] hover:bg-white/10 transition-colors cursor-pointer ${
                    isLiked(currentTrack.id) ? 'text-[#e5484d]' : 'text-white/70 hover:text-white'
                  }`}
                >
                  <Heart
                    className="w-4 h-4"
                    strokeWidth={1.5}
                    fill={isLiked(currentTrack.id) ? 'currentColor' : 'none'}
                  />
                </button>
                {lyricsData.synced.length > 0 && (
                  <div className="hidden sm:flex items-center gap-1 bg-white/10 rounded-[6px] px-1.5 py-0.5 text-[11px] font-mono">
                    <button
                      onClick={() => adjustLyricOffset(-0.5)}
                      className="px-1 text-white/75 hover:text-white cursor-pointer"
                    >
                      -0.5
                    </button>
                    <button
                      onClick={resetLyricOffset}
                      className="text-[#e5884b] tabular-nums px-1 cursor-pointer"
                    >
                      {currentManualOffset >= 0
                        ? `+${currentManualOffset.toFixed(1)}s`
                        : `${currentManualOffset.toFixed(1)}s`}
                    </button>
                    <button
                      onClick={() => adjustLyricOffset(0.5)}
                      className="px-1 text-white/75 hover:text-white cursor-pointer"
                    >
                      +0.5
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center gap-4 sm:gap-5">
                <button
                  onClick={() => setIsShuffle((s) => !s)}
                  className={`p-1 transition-colors cursor-pointer ${
                    isShuffle ? 'text-[#e5884b]' : 'text-white/55 hover:text-white'
                  }`}
                >
                  <Shuffle className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  onClick={playPrev}
                  className="text-white/85 hover:text-white transition-colors cursor-pointer"
                >
                  <SkipBack className="w-5 h-5 fill-current" />
                </button>
                <button
                  onClick={togglePlayPause}
                  className="w-11 h-11 rounded-full bg-[#ededed] hover:bg-white text-[#111113] flex items-center justify-center active:scale-[0.97] transition-[background-color,transform] cursor-pointer"
                >
                  {isBuffering ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-5 h-5 fill-current" />
                  ) : (
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  onClick={playNext}
                  className="text-white/85 hover:text-white transition-colors cursor-pointer"
                >
                  <SkipForward className="w-5 h-5 fill-current" />
                </button>
                <button
                  onClick={() =>
                    setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
                  }
                  className={`p-1 relative transition-colors cursor-pointer ${
                    repeatMode !== 'off' ? 'text-[#e5884b]' : 'text-white/55 hover:text-white'
                  }`}
                >
                  <Repeat className="w-4 h-4" strokeWidth={1.5} />
                  {repeatMode === 'one' && (
                    <span className="absolute -top-0.5 -right-0.5 text-[9px] font-mono">1</span>
                  )}
                </button>
              </div>

              <div className="sm:hidden w-10" aria-hidden="true" />
              <div className="hidden sm:flex items-center justify-end gap-2 w-40">
                <button
                  onClick={() => setIsMuted((m) => !m)}
                  className="text-white/75 hover:text-white cursor-pointer"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-[#e5484d]" strokeWidth={1.5} />
                  ) : (
                    <Volume2 className="w-4 h-4" strokeWidth={1.5} />
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    setIsMuted(false);
                    setVolume(Number(e.target.value));
                  }}
                  className="w-20 accent-white h-1 bg-white/25 rounded-full cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Smooth Mobile Web Intro Splash Overlay */}
      {mobileIntroPhase !== 'done' && (
        <div
          className={`fixed inset-0 z-[95] bg-[#0c0c0e] flex flex-col items-center justify-center gap-4 transition-opacity duration-400 pointer-events-none ${
            mobileIntroPhase === 'fade' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="relative w-16 h-16 rounded-[18px] bg-[#19191c] border border-[#e5884b]/40 shadow-[0_0_45px_rgba(229,136,75,0.28)] flex items-center justify-center animate-view-enter">
            <CrossTuneLogo className="w-8 h-8 text-[#ededed]" />
          </div>
          <div className="text-center space-y-1 animate-view-enter">
            <div className="text-[22px] font-semibold tracking-tight text-[#ededed]">
              CrossTune
            </div>
            <div className="text-[11px] font-mono text-[#85858b]">
              Spotify · YouTube · SoundCloud
            </div>
          </div>
          <div className="w-28 h-1 rounded-full bg-white/10 overflow-hidden mt-1">
            <div className="h-full w-full bg-gradient-to-r from-[#e5884b] to-[#f5b951] animate-pulse" />
          </div>
        </div>
      )}

      {/* iPhone / Mobile "Add to Home Screen as a Native App" Guide Sheet */}
      {showIosPwaModal && (
        <div
          onClick={() => {
            setShowIosPwaModal(false);
            try {
              localStorage.setItem(WEB_PROMO_SEEN_KEY, '1');
            } catch (_e) {}
          }}
          className="fixed inset-0 z-[82] flex items-end justify-center p-3 bg-black/72 backdrop-blur-sm animate-popover"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] rounded-[20px] bg-[#161619] border border-[rgba(237,237,237,0.14)] shadow-[0_24px_70px_rgba(0,0,0,0.85)] p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-[#232325] border border-[#e5884b]/40 flex items-center justify-center shrink-0">
                  <CrossTuneLogo className="w-6 h-6 text-[#ededed]" />
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold text-[#ededed]">
                    {language === 'en'
                      ? 'Install CrossTune on iPhone'
                      : 'Thêm CrossTune ra Màn hình chính'}
                  </h3>
                  <p className="text-[12px] text-[#85858b]">
                    {language === 'en'
                      ? 'Listen full-screen like a real App Store app'
                      : 'Nghe nhạc toàn màn hình mượt như 1 App thật'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowIosPwaModal(false);
                  try {
                    localStorage.setItem(WEB_PROMO_SEEN_KEY, '1');
                  } catch (_e) {}
                }}
                className="w-8 h-8 rounded-[8px] text-[#85858b] hover:text-[#ededed] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="rounded-[12px] bg-[#111113] border border-[rgba(237,237,237,0.08)] p-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-[8px] bg-[#8ebcf8]/15 text-[#8ebcf8] flex items-center justify-center shrink-0">
                  <Share className="w-4 h-4" />
                </div>
                <div className="text-[13px] text-[#e4e4e7] leading-snug">
                  <span className="font-semibold text-white">1.</span>{' '}
                  {language === 'en'
                    ? 'Tap the Share button at the bottom of Safari'
                    : 'Bấm biểu tượng Chia sẻ (Share) ở thanh dưới Safari'}
                </div>
              </div>

              <div className="rounded-[12px] bg-[#111113] border border-[rgba(237,237,237,0.08)] p-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-[8px] bg-[#e5884b]/15 text-[#e5884b] flex items-center justify-center shrink-0">
                  <PlusSquare className="w-4 h-4" />
                </div>
                <div className="text-[13px] text-[#e4e4e7] leading-snug">
                  <span className="font-semibold text-white">2.</span>{' '}
                  {language === 'en'
                    ? 'Scroll down and tap "Add to Home Screen"'
                    : 'Vuốt xuống chọn "Thêm vào MH chính" (Add to Home Screen)'}
                </div>
              </div>

              <div className="rounded-[12px] bg-[#111113] border border-[rgba(237,237,237,0.08)] p-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-[8px] bg-[#4cc38a]/15 text-[#4cc38a] flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4" />
                </div>
                <div className="text-[13px] text-[#e4e4e7] leading-snug">
                  <span className="font-semibold text-white">3.</span>{' '}
                  {language === 'en'
                    ? 'Tap "Add" — open CrossTune right from your Home Screen!'
                    : 'Bấm "Thêm" ở góc phải — mở CrossTune ngay từ màn hình chính!'}
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                setShowIosPwaModal(false);
                try {
                  localStorage.setItem(WEB_PROMO_SEEN_KEY, '1');
                } catch (_e) {}
              }}
              className="w-full h-10 rounded-[10px] bg-[#ededed] hover:bg-white text-[#111113] text-[13px] font-semibold cursor-pointer"
            >
              {language === 'en' ? 'Got it!' : 'Đã hiểu, nghe nhạc thôi!'}
            </button>
          </div>
        </div>
      )}

      {/* 3-Slide Web Download Desktop App Onboarding Popup (Desktop Web only) */}
      <DownloadAppModal
        open={showDownloadAppModal}
        onClose={() => {
          setShowDownloadAppModal(false);
          try {
            localStorage.setItem(WEB_PROMO_SEEN_KEY, '1');
          } catch (_e) {}
        }}
        downloadUrl={publicAnnouncement.downloadUrl || updateInfo?.downloadUrl || ''}
        appVersion={authState.appVersion}
        language={language}
      />

      {/* Gentle Satisfaction Check -> Interactive Feedback Form / Polite Donate Prompt */}
      {showSatisfactionModal && (
        <div
          onClick={() => setShowSatisfactionModal(false)}
          className="fixed inset-0 z-[74] flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-popover"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${
              satisfactionStep === 'feedback' ? 'max-w-[440px]' : 'max-w-[390px]'
            } rounded-[16px] bg-[#161619] border border-[rgba(237,237,237,0.14)] shadow-[0_24px_70px_rgba(0,0,0,0.75)] p-5 space-y-4 transition-all`}
          >
            {satisfactionStep === 'ask' && (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-[10px] bg-[#e5884b]/15 border border-[#e5884b]/35 flex items-center justify-center shrink-0">
                      <Heart className="w-4 h-4 text-[#e5884b]" strokeWidth={1.85} />
                    </div>
                    <div>
                      <h3 className="text-[15px] font-semibold text-[#ededed]">
                        {language === 'en'
                          ? 'Enjoying CrossTune so far?'
                          : 'Bạn thấy CrossTune thế nào?'}
                      </h3>
                      <p className="text-[12px] text-[#85858b] mt-0.5">
                        {language === 'en'
                          ? 'Your feedback goes straight to Admin to fix & improve'
                          : 'Đánh giá nhanh giúp Admin kiểm tra & fix lỗi sớm nhất'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowSatisfactionModal(false)}
                    className="w-7 h-7 rounded-[7px] text-[#85858b] hover:text-[#ededed] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => setSatisfactionStep('feedback')}
                    className="h-9.5 rounded-[9px] bg-[#e5884b]/12 hover:bg-[#e5884b]/22 border border-[#e5884b]/30 text-[13px] font-medium text-[#f3a871] cursor-pointer transition-colors"
                  >
                    {language === 'en' ? 'Send feedback' : 'Chưa ưng / Góp ý'}
                  </button>
                  <button
                    onClick={() => setSatisfactionStep('donate')}
                    className="h-9.5 rounded-[9px] bg-[#ededed] hover:bg-white text-[#111113] text-[13px] font-semibold cursor-pointer transition-colors"
                  >
                    {language === 'en' ? 'Love it! ❤️' : 'Rất ưng! ❤️'}
                  </button>
                </div>
              </>
            )}

            {satisfactionStep === 'feedback' && (
              <form onSubmit={handleSubmitFeedback} className="space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-[10px] bg-[#e5884b]/15 border border-[#e5884b]/35 flex items-center justify-center shrink-0">
                      <MessageSquareQuote className="w-4 h-4 text-[#e5884b]" strokeWidth={1.85} />
                    </div>
                    <div>
                      <h3 className="text-[15px] font-semibold text-[#ededed]">
                        {language === 'en'
                          ? 'Send Feedback / Bug Report'
                          : 'Góp ý & Báo lỗi cho Admin'}
                      </h3>
                      <p className="text-[12px] text-[#85858b] mt-0.5">
                        {language === 'en'
                          ? 'Select topics and leave your note below'
                          : 'Chọn nội dung bạn gặp phải + nhập nhận xét để Admin fix nhé'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSatisfactionModal(false)}
                    className="w-7 h-7 rounded-[7px] text-[#85858b] hover:text-[#ededed] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Selectable Topic Chips */}
                <div className="space-y-1.5">
                  <div className="text-[11.5px] font-medium text-[#a1a1a6]">
                    {language === 'en' ? 'What is it about?' : 'Chọn nội dung (có thể chọn nhiều):'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {FEEDBACK_TOPICS.map((topic) => {
                      const active = feedbackCategories.includes(topic.label);
                      return (
                        <button
                          key={topic.id}
                          type="button"
                          onClick={() => toggleFeedbackCategory(topic.label)}
                          className={`px-2.5 py-1.5 rounded-[9px] text-[12px] font-medium border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#e5884b]/20 border-[#e5884b]/60 text-[#ffd3b0]'
                              : 'bg-[#1d1d21] border-[rgba(237,237,237,0.09)] text-[#a1a1a6] hover:text-[#ededed] hover:border-[rgba(237,237,237,0.2)]'
                          }`}
                        >
                          {topic.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Comment Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11.5px] text-[#a1a1a6]">
                    <span>{language === 'en' ? 'Your note / details' : 'Nhận xét chi tiết:'}</span>
                    <span className="text-[10.5px] text-[#6d6d74] font-mono">
                      {feedbackMessage.length}/1000
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                    placeholder={
                      language === 'en'
                        ? 'Describe the bug, song name, or suggestion...'
                        : 'Ví dụ: Bài này mở bị kẹt trên điện thoại, hoặc bạn muốn thêm tính năng gì...'
                    }
                    className="w-full px-3 py-2.5 rounded-[10px] bg-[#111114] border border-[rgba(237,237,237,0.12)] text-[13px] text-[#ededed] placeholder-[#6d6d74] focus:outline-none focus:border-[#e5884b]/55 resize-none select-text"
                  />
                </div>

                {currentTrack?.title && (
                  <div className="px-2.5 py-1.5 rounded-[8px] bg-white/[0.03] border border-white/[0.06] text-[11px] text-[#85858b] truncate">
                    {language === 'en' ? 'Current track attached: ' : 'Tự đính kèm bài đang mở: '}
                    <span className="text-[#d4d4d8] font-medium">{currentTrack.title}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setSatisfactionStep('ask')}
                    className="h-9 rounded-[9px] surface-raised hover:bg-[#2c2c30] text-[13px] text-[#a1a1a6] hover:text-[#ededed] cursor-pointer"
                  >
                    {language === 'en' ? 'Back' : 'Quay lại'}
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isSubmittingFeedback ||
                      (feedbackCategories.length === 0 && feedbackMessage.trim().length < 2)
                    }
                    className="h-9 rounded-[9px] bg-[#e5884b] hover:bg-[#ee975d] text-[#111113] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                  >
                    {isSubmittingFeedback && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{language === 'en' ? 'Send to Admin' : 'Gửi cho Admin'}</span>
                  </button>
                </div>
                <div className="text-center pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSatisfactionModal(false);
                      setShowAdminChat(true);
                    }}
                    className="text-[11.5px] text-[#7dd3fc] hover:text-[#bae6fd] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>
                      {language === 'en'
                        ? 'Or chat live directly with Admin'
                        : 'Hoặc nhắn tin trực tiếp với Admin'}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {satisfactionStep === 'donate' && (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-[10px] bg-[#f5b951]/16 border border-[#f5b951]/35 flex items-center justify-center shrink-0">
                      <Coffee className="w-4 h-4 text-[#f5b951]" strokeWidth={1.9} />
                    </div>
                    <div>
                      <h3 className="text-[15px] font-semibold text-[#ededed]">
                        {language === 'en'
                          ? 'Thank you so much! ☕'
                          : 'Cảm ơn bạn rất nhiều! ☕'}
                      </h3>
                      <p className="text-[12px] text-[#85858b] mt-0.5">
                        {language === 'en'
                          ? 'Want to buy CrossTune Developer a coffee?'
                          : 'Mời CrossTune Developer 1 ly cà phê nhé?'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowSatisfactionModal(false)}
                    className="w-7 h-7 rounded-[7px] text-[#85858b] hover:text-[#ededed] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[12.5px] text-[#a1a1a6] leading-relaxed">
                  {language === 'en'
                    ? 'CrossTune is 100% free and ad-free. A small coffee helps cover server costs and keeps new updates coming!'
                    : 'CrossTune hoàn toàn miễn phí và không quảng cáo. Một ly cà phê nhỏ của bạn giúp mình duy trì server và ra thêm nhiều tính năng mới!'}
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => setShowSatisfactionModal(false)}
                    className="h-9 rounded-[9px] surface-raised hover:bg-[#2c2c30] text-[13px] text-[#ededed] cursor-pointer"
                  >
                    {language === 'en' ? 'Maybe later' : 'Để lúc khác'}
                  </button>
                  <button
                    onClick={() => {
                      setShowSatisfactionModal(false);
                      setDonateTab(language === 'en' ? 'bmc' : 'vietqr');
                      setShowDonateModal(true);
                    }}
                    className="h-9 rounded-[9px] bg-[#f5b951] hover:bg-[#f7c56b] text-[#111113] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Coffee className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>{language === 'en' ? 'Buy me a Coffee' : 'Ủng hộ ngay'}</span>
                  </button>
                </div>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setSatisfactionStep('feedback')}
                    className="text-[11.5px] text-[#85858b] hover:text-[#ededed] underline underline-offset-2 cursor-pointer"
                  >
                    {language === 'en'
                      ? 'Have a suggestion or bug to report?'
                      : 'Vẫn muốn gửi góp ý / đề xuất tính năng?'}
                  </button>
                </div>
              </>
            )}

            {satisfactionStep === 'thanks' && (
              <div className="text-center space-y-3 py-1">
                <div className="w-10 h-10 mx-auto rounded-full bg-[#4cc38a]/15 border border-[#4cc38a]/35 text-[#4cc38a] flex items-center justify-center">
                  <Check className="w-5 h-5" />
                </div>
                <p className="text-[14.5px] font-semibold text-[#ededed]">
                  {language === 'en'
                    ? 'Feedback received!'
                    : 'Đã gửi góp ý thành công!'}
                </p>
                <p className="text-[12px] text-[#85858b] leading-relaxed">
                  {language === 'en'
                    ? 'Admin has received your note and will check & fix it as soon as possible.'
                    : 'Admin đã nhận được góp ý của bạn và sẽ kiểm tra fix sớm nhất nhé!'}
                </p>
                <button
                  onClick={() => setShowSatisfactionModal(false)}
                  className="h-8.5 px-5 rounded-[8px] bg-[#ededed] hover:bg-white text-[12.5px] font-semibold text-[#111113] cursor-pointer"
                >
                  {language === 'en' ? 'Close' : 'Đóng'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Persistent User <-> Admin Direct Chat Drawer (with Quick Replies) */}
      {showAdminChat && (
        <div
          onClick={() => setShowAdminChat(false)}
          className="fixed inset-0 z-[75] flex items-end sm:items-end justify-end p-3 sm:p-5 bg-black/45 sm:bg-transparent backdrop-blur-[2px] sm:backdrop-blur-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:w-[385px] h-[76dvh] sm:h-[530px] rounded-[18px] bg-[#151519]/98 border border-[rgba(237,237,237,0.14)] shadow-[0_24px_80px_rgba(0,0,0,0.82)] flex flex-col overflow-hidden animate-popover mb-[72px] sm:mb-[84px]"
          >
            {/* Chat Header */}
            <div className="px-4 py-3 border-b border-[rgba(237,237,237,0.08)] bg-[#1a1a20] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-9 h-9 rounded-full bg-gradient-to-tr from-[#38bdf8]/25 to-[#e5884b]/25 border border-[#38bdf8]/40 flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4 text-[#7dd3fc]" />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#4cc38a] ring-2 ring-[#1a1a20]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-[#ededed] truncate">
                    {language === 'en' ? 'Chat with CrossTune Admin' : 'Chat với Admin CrossTune'}
                  </div>
                  <div className="text-[11px] text-[#85858b] truncate">
                    {language === 'en'
                      ? 'Messages saved · Quick replies available'
                      : 'Tự động lưu tin nhắn · Phản hồi sớm nhất'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminChat(false)}
                className="w-7 h-7 rounded-[8px] text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.06] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages Scroll Area */}
            <div
              ref={adminChatScrollRef}
              className="flex-1 overflow-y-auto custom-scrollbar p-3.5 space-y-2.5 bg-[#121216]"
            >
              {/* Welcome System Bubble */}
              <div className="flex flex-col items-start">
                <div className="max-w-[86%] rounded-[13px] rounded-bl-[4px] bg-[#1e1e24] border border-white/[0.08] px-3.5 py-2.5 text-[12.5px] text-[#d4d4d8] leading-relaxed">
                  <div className="text-[11px] font-semibold text-[#7dd3fc] mb-0.5 flex items-center gap-1">
                    <Shield className="w-3 h-3" />
                    <span>Admin CrossTune</span>
                  </div>
                  {language === 'en'
                    ? 'Hi there! Have a bug, song issue, or suggestion? Pick a quick reply below or type your message — your chat history is saved automatically!'
                    : 'Chào bạn 👋 Gặp lỗi phát nhạc, cần duyệt Supporter hay có góp ý gì cứ nhắn ở đây nhé! Tin nhắn được lưu lại, Admin sẽ phản hồi sớm nhất.'}
                </div>
              </div>

              {adminChatMessages.map((m) => {
                const isAdminMsg = m.sender === 'admin';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isAdminMsg ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[84%] rounded-[13px] px-3.5 py-2 text-[12.5px] leading-relaxed whitespace-pre-wrap break-words select-text ${
                        isAdminMsg
                          ? 'bg-[#1f2430] border border-[#38bdf8]/30 text-[#e0f2fe] rounded-bl-[4px]'
                          : 'bg-[#e5884b] text-[#111113] font-medium rounded-br-[4px]'
                      }`}
                    >
                      {isAdminMsg && (
                        <div className="text-[10.5px] font-semibold text-[#7dd3fc] mb-0.5 flex items-center gap-1">
                          <Shield className="w-2.5 h-2.5" />
                          <span>{m.senderName || 'Admin CrossTune'}</span>
                        </div>
                      )}
                      {m.text}
                    </div>
                    <span className="text-[10px] text-[#6d6d74] mt-0.5 px-1">
                      {m.createdAt
                        ? new Date(m.createdAt).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : ''}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* User Quick Replies */}
            <div className="px-3 pt-2 pb-1.5 border-t border-[rgba(237,237,237,0.07)] bg-[#16161b] shrink-0">
              <div className="text-[10px] text-[#85858b] mb-1">
                {language === 'en' ? 'Quick replies (tap to send):' : 'Phản hồi nhanh (bấm gửi luôn):'}
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {USER_CHAT_QUICK_REPLIES.map((qr, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSendingAdminChat}
                    onClick={() => handleSendUserAdminChat(qr)}
                    className="shrink-0 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-[#e5884b]/20 border border-white/[0.09] hover:border-[#e5884b]/45 text-[11px] text-[#d4d4d8] hover:text-[#ffd3b0] transition-colors cursor-pointer disabled:opacity-45"
                  >
                    {qr}
                  </button>
                ))}
              </div>
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendUserAdminChat(null);
              }}
              className="p-2.5 border-t border-[rgba(237,237,237,0.08)] bg-[#18181d] flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                maxLength={1000}
                value={adminChatInput}
                onChange={(e) => setAdminChatInput(e.target.value)}
                placeholder={
                  language === 'en' ? 'Type a message to Admin...' : 'Nhập tin nhắn gửi Admin...'
                }
                className="flex-1 h-9 px-3 rounded-[10px] bg-[#111114] border border-[rgba(237,237,237,0.12)] text-[12.5px] text-[#ededed] placeholder-[#6d6d74] focus:outline-none focus:border-[#38bdf8]/50 select-text"
              />
              <button
                type="submit"
                disabled={isSendingAdminChat || !adminChatInput.trim()}
                className="h-9 w-9 rounded-[10px] bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0b1116] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-45 transition-colors"
                title={language === 'en' ? 'Send' : 'Gửi tin nhắn'}
              >
                {isSendingAdminChat ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Support / Buy me a Coffee Responsive Modal */}
      {/* One-Time Discord-Nitro-Style Supporter Upgrade Celebration Modal */}
      <SupporterCelebrationModal
        open={supporterCelebration.open}
        variant={supporterCelebration.variant || 'supporter'}
        isPreview={supporterCelebration.isPreview}
        userName={profileDisplayName || authState.user?.name || 'CrossTune User'}
        avatar={profileAvatar || authState.user?.picture || ''}
        language={language}
        onComplete={handleCompleteSupporterCelebration}
      />

      {showDonateModal && (
        <div
          onClick={() => setShowDonateModal(false)}
          className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-md animate-popover"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] max-h-[92vh] overflow-y-auto custom-scrollbar rounded-[18px] bg-[#161619] border border-[rgba(237,237,237,0.14)] shadow-[0_28px_80px_rgba(0,0,0,0.8)] p-4 sm:p-5 space-y-4"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-[10px] bg-[#f5b951]/16 border border-[#f5b951]/35 flex items-center justify-center shrink-0">
                  <Coffee className="w-4 h-4 text-[#f5b951]" strokeWidth={1.9} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] sm:text-[16px] font-semibold text-[#ededed] truncate">
                    {language === 'en' ? 'Buy me a Coffee' : 'Ủng hộ CrossTune Developer'}
                  </h3>
                  <p className="text-[12px] text-[#85858b] truncate">
                    {language === 'en'
                      ? 'Support ongoing updates & servers'
                      : 'Tiếp thêm động lực phát triển app miễn phí'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowDonateModal(false)}
                className="w-8 h-8 rounded-[8px] text-[#85858b] hover:text-[#ededed] hover:bg-white/8 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Method Switcher Tabs (VietQR / Buy me a Coffee) */}
            <div className="grid grid-cols-2 p-1 rounded-[10px] bg-[#111113] border border-[rgba(237,237,237,0.08)] gap-1">
              <button
                onClick={() => setDonateTab('vietqr')}
                className={`h-8 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer ${
                  donateTab === 'vietqr'
                    ? 'bg-[#ededed] text-[#111113]'
                    : 'text-[#a1a1a6] hover:text-[#ededed]'
                }`}
              >
                VietQR (VN)
              </button>
              <button
                onClick={() => setDonateTab('bmc')}
                className={`h-8 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer ${
                  donateTab === 'bmc'
                    ? 'bg-[#f5b951] text-[#111113]'
                    : 'text-[#a1a1a6] hover:text-[#ededed]'
                }`}
              >
                Buy me a Coffee
              </button>
            </div>

            {/* Responsive QR Showcase Box */}
            <div className="rounded-[14px] bg-gradient-to-b from-[#111113] to-[#141417] border border-[rgba(237,237,237,0.08)] p-4 sm:p-5 flex flex-col items-center text-center space-y-3">
              {donateTab === 'vietqr' ? (
                <>
                  <div className="bg-white rounded-[14px] p-2 shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
                    <img
                      src={
                        authState.donateCode
                          ? `https://img.vietqr.io/image/MB-188299299-compact2.png?addInfo=${encodeURIComponent(authState.donateCode)}&accountName=PHAN%20QUOC%20DANG%20QUANG`
                          : '/donate-qr.png'
                      }
                      onError={(e) => {
                        if (!e.currentTarget.src.endsWith('/donate-qr.png')) {
                          e.currentTarget.src = '/donate-qr.png';
                        }
                      }}
                      alt="VietQR MB Bank"
                      className="w-[min(220px,62vw)] max-h-[38vh] h-auto object-contain rounded-[8px] block"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="text-[13px] font-semibold text-[#ededed]">
                      PHAN QUOC DANG QUANG
                    </div>
                    <div className="text-[12px] font-mono text-[#e5884b]">
                      MB Bank · 188299299
                    </div>
                    {authState.donateCode && (
                      <button
                        type="button"
                        onClick={() => {
                          if (navigator.clipboard?.writeText) {
                            navigator.clipboard.writeText(authState.donateCode).catch(() => {});
                          }
                          showToast(`Đã sao chép nội dung CK: ${authState.donateCode}`);
                        }}
                        className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] bg-[#22c55e]/14 hover:bg-[#22c55e]/22 border border-[#4ade80]/35 text-[11.5px] font-mono text-[#86efac] transition-colors cursor-pointer"
                      >
                        <span>Nội dung CK:</span>
                        <strong className="text-white">{authState.donateCode}</strong>
                        <Copy className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="bg-white rounded-[14px] p-3 shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
                    <img
                      src="/donate-bmc-qr.jpg"
                      alt="Buy me a Coffee QR"
                      className="w-[min(210px,60vw)] max-h-[38vh] aspect-square object-contain rounded-[6px] block"
                    />
                  </div>
                  <div className="text-[12px] font-mono text-[#f5b951]">
                    buymeacoffee.com/quangmanuel
                  </div>
                </>
              )}

              <p className="text-[12px] text-[#a1a1a6] leading-relaxed max-w-[330px]">
                {language === 'en'
                  ? 'Every donation helps keep CrossTune free and ad-free, and unlocks the exclusive ✦ SUPPORTER badge!'
                  : 'Cảm ơn bạn đã đồng hành cùng CrossTune Developer! Người ủng hộ sẽ nhận huy hiệu ✦ SUPPORTER.'}
              </p>

              {/* Supporter Claim Action */}
              {authState.user?.sub && (
                authState.isSupporter ? (
                  <div className="w-full py-2 px-3 rounded-[9px] bg-[#22c55e]/15 border border-[#4ade80]/35 text-[12px] font-medium text-[#86efac] inline-flex items-center justify-center gap-1.5">
                    <SupporterStarIcon className="w-3.5 h-3.5 text-[#4ade80]" />
                    <span>Bạn đã là CrossTune Supporter! Cảm ơn rất nhiều</span>
                  </div>
                ) : authState.hasPendingDonateClaim ? (
                  <div className="w-full py-2 px-3 rounded-[9px] bg-[#f59e0b]/15 border border-[#fbbf24]/35 text-[12px] font-medium text-[#fde68a]">
                    ✓ Đã gửi xác nhận ({authState.donateCode}) · Đang chờ Admin duyệt
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isSubmittingDonateClaim}
                    onClick={handleSubmitDonateClaim}
                    className="w-full h-9 rounded-[9px] bg-[#22c55e]/18 hover:bg-[#22c55e]/28 border border-[#4ade80]/40 text-[#86efac] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <SupporterStarIcon className="w-3.5 h-3.5 text-[#4ade80]" />
                    <span>
                      {isSubmittingDonateClaim
                        ? 'Đang gửi xác nhận...'
                        : 'Tôi đã ủng hộ — Gửi duyệt huy hiệu Supporter'}
                    </span>
                  </button>
                )
              )}
            </div>

            {/* Responsive Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {donateTab === 'vietqr' ? (
                <>
                  <button
                    onClick={() => {
                      if (navigator.clipboard?.writeText) {
                        navigator.clipboard.writeText('188299299').catch(() => {});
                      }
                      showToast('Đã sao chép STK: 188299299');
                    }}
                    className="flex-1 h-9 rounded-[9px] bg-[#ededed] hover:bg-white text-[#111113] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Sao chép STK</span>
                  </button>
                  <button
                    onClick={() => setShowDonateModal(false)}
                    className="sm:w-24 h-9 rounded-[9px] surface-raised hover:bg-[#2c2c30] text-[13px] text-[#ededed] cursor-pointer"
                  >
                    Đóng
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      const target =
                        updateInfo?.donateUrl || 'https://buymeacoffee.com/quangmanuel';
                      if (window.crosstuneDesktop?.openExternal) {
                        window.crosstuneDesktop.openExternal(target);
                      } else {
                        window.open(target, '_blank', 'noopener,noreferrer');
                      }
                    }}
                    className="flex-1 h-9 rounded-[9px] bg-[#f5b951] hover:bg-[#f7c56b] text-[#111113] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Coffee className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>Open Buy me a Coffee</span>
                  </button>
                  <button
                    onClick={() => setShowDonateModal(false)}
                    className="sm:w-24 h-9 rounded-[9px] surface-raised hover:bg-[#2c2c30] text-[13px] text-[#ededed] cursor-pointer"
                  >
                    {language === 'en' ? 'Close' : 'Đóng'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CrossTune AI Assistant Popover (anchored cleanly under topbar so it never covers Queue or Listen Here) */}
      {!isFullscreenTheater && !isMvMode && showAiChat && (
        <div className="fixed top-[62px] right-3 sm:right-5 z-[60] flex flex-col items-end">
          <div className="animate-popover w-[calc(100vw-24px)] sm:w-[370px] max-h-[72vh] rounded-[16px] surface-popover border border-[#e5884b]/30 shadow-[0_24px_70px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden">
              {/* Header */}
              <div className="px-4 py-3 border-b border-[rgba(237,237,237,0.08)] bg-[#17171a] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-[8px] bg-gradient-to-br from-[#e5884b]/30 to-[#4cc38a]/25 border border-[#e5884b]/40 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-[#f3a668]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[#ededed] leading-tight">
                      CrossTune AI
                    </div>
                    <div className="text-[11px] text-[#85858b] truncate">
                      {language === 'en' ? 'CrossTune Music Assistant' : 'Trợ lý âm nhạc CrossTune'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {aiMessages.length > 0 && (
                    <button
                      onClick={() => setAiMessages([])}
                      title={language === 'en' ? 'Clear chat' : 'Xóa cuộc trò chuyện'}
                      className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] flex items-center justify-center cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => setShowAiChat(false)}
                    className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div
                ref={aiScrollRef}
                className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-[240px] max-h-[46vh]"
              >
                {aiMessages.length === 0 ? (
                  <div className="space-y-3 py-2">
                    <div className="text-[13px] text-[#b4b4bb] leading-relaxed">
                      {language === 'en'
                        ? 'Hi! Tell me your mood, ask for similar songs, or ask anything about CrossTune.'
                        : 'Chào bạn! Nói tâm trạng hoặc thể loại muốn nghe để mình gợi ý nhạc phát ngay, hoặc hỏi bất cứ gì về CrossTune nhé.'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(language === 'en'
                        ? [
                            'Chill late night songs',
                            'Songs similar to what is playing',
                            'Workout energy mix',
                            'How to use Listen Together?',
                          ]
                        : [
                            'Gợi ý nhạc chill đêm khuya',
                            'Tìm bài giống bài đang nghe',
                            'Nhạc quẩy năng lượng',
                            'Cách tạo phòng nghe chung?',
                          ]
                      ).map((chip) => (
                        <button
                          key={chip}
                          onClick={() => handleSendAiMessage(chip)}
                          className="px-2.5 py-1.5 rounded-[8px] bg-[#202024] hover:bg-[#2a2a30] border border-[rgba(237,237,237,0.08)] text-[12px] text-[#d4d4d8] text-left transition-colors cursor-pointer"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  aiMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`flex flex-col gap-2 ${
                        msg.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[88%] rounded-[12px] px-3 py-2 text-[13px] leading-relaxed whitespace-pre-wrap ${
                          msg.role === 'user'
                            ? 'bg-[#e5884b] text-[#111113] font-medium'
                            : msg.isError
                              ? 'bg-[#e5484d]/15 border border-[#e5484d]/30 text-[#ff9b9e]'
                              : 'bg-[#202024] border border-[rgba(237,237,237,0.07)] text-[#ededed]'
                        }`}
                      >
                        {msg.content}
                      </div>

                      {/* Playable Suggested Track Cards inside AI Reply */}
                      {Array.isArray(msg.tracks) && msg.tracks.length > 0 && (
                        <div className="w-full space-y-1.5">
                          {msg.tracks.map((tr) => (
                            <div
                              key={tr.id}
                              onClick={() => playTrack(tr, msg.tracks.filter((x) => x.id !== tr.id))}
                              className="group flex items-center gap-2.5 p-2 rounded-[10px] bg-[#161619] hover:bg-[#222227] border border-[rgba(237,237,237,0.08)] transition-colors cursor-pointer"
                            >
                              <img
                                src={tr.cover}
                                alt={tr.title}
                                className="w-9 h-9 rounded-[6px] object-cover shrink-0 bg-[#232325]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-[12.5px] font-medium text-[#ededed] truncate">
                                  {tr.title}
                                </div>
                                <div className="text-[11px] text-[#85858b] truncate">
                                  {tr.artist}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addToQueue(tr);
                                }}
                                title={language === 'en' ? 'Add to queue' : 'Thêm vào hàng đợi'}
                                className="w-7 h-7 rounded-[6px] text-[#85858b] hover:text-[#ededed] hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              <div className="w-7 h-7 rounded-full bg-[#ededed] group-hover:bg-white text-[#111113] flex items-center justify-center shrink-0">
                                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}

                {isAiThinking && (
                  <div className="inline-flex items-center gap-2 px-3 py-2 rounded-[10px] bg-[#202024] text-[12px] text-[#a1a1a6]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e5884b]" />
                    <span>{language === 'en' ? 'Thinking...' : 'CrossTune AI đang suy nghĩ...'}</span>
                  </div>
                )}
              </div>

              {/* Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendAiMessage();
                }}
                className="p-2.5 border-t border-[rgba(237,237,237,0.08)] bg-[#141416] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder={
                    language === 'en' ? 'Ask for songs or help...' : 'Hỏi gợi ý nhạc hoặc hỗ trợ...'
                  }
                  className="flex-1 h-9 px-3 rounded-[9px] bg-[#1e1e22] border border-[rgba(237,237,237,0.1)] text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none focus:border-[#e5884b]/50 select-text"
                />
                <button
                  type="submit"
                  disabled={isAiThinking || !aiInput.trim()}
                  className="h-9 px-3.5 rounded-[9px] bg-[#e5884b] hover:bg-[#f0975c] text-[#111113] text-[12px] font-semibold cursor-pointer disabled:opacity-45"
                >
                  {language === 'en' ? 'Send' : 'Gửi'}
                </button>
              </form>
          </div>
        </div>
      )}

      <LyricCardModal
        open={showLyricCardModal}
        onClose={() => setShowLyricCardModal(false)}
        track={currentTrack}
        lyricsData={lyricsData}
        activeLyricIndex={activeLyricIdx}
        showToast={showToast}
      />

      {embedBlockedByAdmin && (
        <div className="fixed inset-0 z-[200] bg-[#0b0b0e]/95 backdrop-blur-xl flex items-center justify-center p-6 text-center">
          <div className="max-w-sm space-y-3">
            <h2 className="text-[18px] font-bold text-white">CrossTune</h2>
            <p className="text-[13px] text-[#a1a1a6]">
              Trang web này hiện không được phép nhúng CrossTune. Vui lòng mở trực tiếp tại trang chính thức.
            </p>
            <a
              href="https://crosstune.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center h-9 px-4 rounded-full bg-[#ededed] text-[#111113] text-[13px] font-semibold"
            >
              Mở CrossTune chính thức
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
