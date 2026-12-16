import React, { useState, useMemo, useRef, useCallback } from 'react';
import {
  Sparkles,
  Play,
  Download,
  Copy,
  Check,
  Clock,
  Disc,
  Users,
  Smartphone,
  Square,
  Flame,
} from 'lucide-react';
import { PlatformSquareBadge } from './PlatformIcons.jsx';

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadCorsImage(rawUrl) {
  return new Promise((resolve) => {
    if (!rawUrl) return resolve(null);
    const trySrc = (src, next) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => (next ? next() : resolve(null));
      img.src = src;
    };
    if (/^https?:\/\//i.test(rawUrl)) {
      trySrc(`/api/image-proxy?url=${encodeURIComponent(rawUrl)}`, () => trySrc(rawUrl, null));
    } else {
      trySrc(rawUrl, null);
    }
  });
}

function getPersonaFromHours(hourBuckets, totalMinutes) {
  const morning = (hourBuckets[5] || 0) + (hourBuckets[6] || 0) + (hourBuckets[7] || 0) + (hourBuckets[8] || 0) + (hourBuckets[9] || 0) + (hourBuckets[10] || 0);
  const afternoon = (hourBuckets[11] || 0) + (hourBuckets[12] || 0) + (hourBuckets[13] || 0) + (hourBuckets[14] || 0) + (hourBuckets[15] || 0) + (hourBuckets[16] || 0);
  const evening = (hourBuckets[17] || 0) + (hourBuckets[18] || 0) + (hourBuckets[19] || 0) + (hourBuckets[20] || 0) + (hourBuckets[21] || 0);
  const night = (hourBuckets[22] || 0) + (hourBuckets[23] || 0) + (hourBuckets[0] || 0) + (hourBuckets[1] || 0) + (hourBuckets[2] || 0) + (hourBuckets[3] || 0) + (hourBuckets[4] || 0);

  const maxSlot = Math.max(morning, afternoon, evening, night);
  if (maxSlot === 0) {
    return {
      badge: '🎵 Khởi hành âm nhạc',
      desc: 'Nghe thêm vài bài để CrossTune mở khóa tính cách âm nhạc của bạn nhé!',
      slots: [
        { label: 'Sáng (5h–11h)', value: 25 },
        { label: 'Trưa (11h–17h)', value: 25 },
        { label: 'Chiều tối (17h–22h)', value: 25 },
        { label: 'Đêm khuya (22h–5h)', value: 25 },
      ],
    };
  }
  let badge = '🌇 Chill Hoàng Hôn';
  let desc = 'Nhạc của bạn vang lên nhiều nhất vào khung giờ tan tầm & thư giãn buổi tối.';
  if (night === maxSlot) {
    badge = '🌙 Cú Đêm Sâu Lắng';
    desc = 'Khi cả thành phố đi ngủ là lúc playlist của bạn mới thật sự lên ngôi.';
  } else if (morning === maxSlot) {
    badge = '🌅 Năng Lượng Buổi Sáng';
    desc = 'Bạn khởi đầu ngày mới bằng những giai điệu đầy cảm hứng.';
  } else if (afternoon === maxSlot) {
    badge = '⚡ Chiến Thần Focus';
    desc = 'Âm nhạc đồng hành cùng bạn xuyên suốt giờ học & làm việc ban ngày.';
  }
  if (totalMinutes >= 600 && night === maxSlot) {
    badge = '🌌 Linh Hồn Đêm Muộn';
  }
  const sum = Math.max(1, morning + afternoon + evening + night);
  return {
    badge,
    desc,
    slots: [
      { label: 'Sáng', value: Math.round((morning / sum) * 100) },
      { label: 'Trưa', value: Math.round((afternoon / sum) * 100) },
      { label: 'Tối', value: Math.round((evening / sum) * 100) },
      { label: 'Đêm', value: Math.round((night / sum) * 100) },
    ],
  };
}

const PLATFORM_META = {
  spotify: { name: 'Spotify', color: '#1ed760' },
  apple: { name: 'Apple Music', color: '#fc3c44' },
  youtube: { name: 'YouTube', color: '#ff3b30' },
  soundcloud: { name: 'SoundCloud', color: '#ff7700' },
  local: { name: 'Nhạc máy', color: '#a78bfa' },
};

export default function WrappedView({
  wrappedData,
  playHistory = [],
  likedTracks = [],
  authUser,
  onPlayTrack,
  showToast,
}) {
  const [range, setRange] = useState('all'); // 'week' | 'month' | 'all'
  const [posterFormat, setPosterFormat] = useState('story'); // 'story' | 'square'
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const hiddenCanvasRef = useRef(null);

  const stats = useMemo(() => {
    const now = Date.now();
    const cutoff =
      range === 'week'
        ? now - 7 * 24 * 60 * 60 * 1000
        : range === 'month'
          ? now - 30 * 24 * 60 * 60 * 1000
          : 0;

    const events = Array.isArray(wrappedData?.events) ? wrappedData.events : [];
    const filteredEvents = cutoff > 0 ? events.filter((e) => Number(e.at || 0) >= cutoff) : events;

    const trackMap = new Map();
    const artistMap = new Map();
    const platformMap = new Map();
    const hourBuckets = {};

    const addEntry = (t, weight = 1, sec = 180, hour = null) => {
      if (!t?.title) return;
      const id = String(t.id || `${t.artist}__${t.title}`).toLowerCase();
      const prev = trackMap.get(id) || {
        track: t,
        plays: 0,
        seconds: 0,
      };
      prev.plays += weight;
      prev.seconds += sec;
      if (t.cover && !prev.track.cover) prev.track = { ...prev.track, cover: t.cover };
      trackMap.set(id, prev);

      const primaryArtist = String(t.artist || 'Nghệ sĩ ẩn danh')
        .split(/[,&]|ft\.|feat\./i)[0]
        .trim();
      if (primaryArtist) {
        const aKey = primaryArtist.toLowerCase();
        const aPrev = artistMap.get(aKey) || {
          name: primaryArtist,
          plays: 0,
          cover: t.cover || '',
        };
        aPrev.plays += weight;
        if (t.cover && !aPrev.cover) aPrev.cover = t.cover;
        artistMap.set(aKey, aPrev);
      }

      const plat = PLATFORM_META[t.platform] ? t.platform : 'spotify';
      platformMap.set(plat, (platformMap.get(plat) || 0) + weight);

      if (typeof hour === 'number' && hour >= 0 && hour <= 23) {
        hourBuckets[hour] = (hourBuckets[hour] || 0) + weight;
      }
    };

    if (filteredEvents.length > 0) {
      for (const ev of filteredEvents) {
        addEntry(ev.track, 1, Number(ev.sec || 180), Number(ev.hour));
      }
    } else if (range === 'all' || events.length === 0) {
      // Smart seed from existing playHistory + likedTracks so Wrapped is rich even on first open
      const seedList = [...playHistory, ...likedTracks.slice(0, 15)];
      seedList.forEach((tr, idx) => {
        const defaultHour = new Date().getHours();
        addEntry(tr, Math.max(1, idx < 5 ? 2 : 1), Number(tr.duration || 200), defaultHour);
      });
    }

    const topTracks = [...trackMap.values()]
      .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
      .slice(0, 5);
    const topArtists = [...artistMap.values()]
      .sort((a, b) => b.plays - a.plays)
      .slice(0, 5);

    const totalPlays = [...trackMap.values()].reduce((s, x) => s + x.plays, 0);
    const trackedListeningSec =
      range === 'all'
        ? Math.max(
            Number(wrappedData?.totalSeconds || 0),
            Number(authUser?.listeningMinutes || 0) * 60,
            [...trackMap.values()].reduce((s, x) => s + x.seconds, 0)
          )
        : [...trackMap.values()].reduce((s, x) => s + x.seconds, 0);
    const totalMinutes = Math.max(0, Math.round(trackedListeningSec / 60));

    const platformBreakdown = [...platformMap.entries()]
      .map(([id, count]) => ({
        id,
        name: PLATFORM_META[id]?.name || id,
        color: PLATFORM_META[id]?.color || '#e5884b',
        count,
        pct: totalPlays > 0 ? Math.round((count / totalPlays) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const persona = getPersonaFromHours(hourBuckets, totalMinutes);

    return {
      topTracks,
      topArtists,
      totalPlays,
      totalMinutes,
      platformBreakdown,
      persona,
      hasData: topTracks.length > 0,
    };
  }, [wrappedData, playHistory, likedTracks, authUser?.listeningMinutes, range]);

  const buildWrappedPosterBlob = useCallback(async () => {
    const canvas = hiddenCanvasRef.current || document.createElement('canvas');
    const W = 1080;
    const H = posterFormat === 'story' ? 1920 : 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const heroCover = await loadCorsImage(stats.topTracks[0]?.track?.cover || '');

    // 1. Vibrant dark gradient + blurred #1 track cover
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#1e132c');
    grad.addColorStop(0.5, '#111116');
    grad.addColorStop(1, '#1c120d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    if (heroCover) {
      ctx.save();
      ctx.filter = 'blur(90px) saturate(1.8) brightness(0.5)';
      const s = Math.max(W / heroCover.width, H / heroCover.height) * 1.25;
      ctx.drawImage(heroCover, (W - heroCover.width * s) / 2, (H - heroCover.height * s) / 2, heroCover.width * s, heroCover.height * s);
      ctx.restore();

      const ov = ctx.createLinearGradient(0, 0, 0, H);
      ov.addColorStop(0, 'rgba(10,10,14,0.35)');
      ov.addColorStop(0.5, 'rgba(10,10,14,0.68)');
      ov.addColorStop(1, 'rgba(10,10,14,0.92)');
      ctx.fillStyle = ov;
      ctx.fillRect(0, 0, W, H);
    }

    const pad = 74;
    const isStory = posterFormat === 'story';

    // 2. Top Brand & Year Badge
    ctx.fillStyle = '#f3a871';
    ctx.font = '800 26px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'top';
    const rangeLabel = range === 'week' ? 'TUẦN NÀY' : range === 'month' ? 'THÁNG NÀY' : String(new Date().getFullYear());
    ctx.fillText(`CROSSTUNE WRAPPED · ${rangeLabel}`, pad, isStory ? 96 : 64);

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${isStory ? 66 : 52}px "Inter", "Segoe UI", system-ui, sans-serif`;
    const userTitle = authUser?.name ? `Gu nhạc của ${authUser.name}` : 'Gu nhạc của tôi';
    let ut = userTitle;
    while (ut.length > 6 && ctx.measureText(ut).width > W - pad * 2) ut = `${ut.slice(0, -2)}…`;
    ctx.fillText(ut, pad, isStory ? 142 : 104);

    // Persona pill
    const pillY = isStory ? 236 : 176;
    ctx.font = '700 26px "Inter", "Segoe UI", system-ui, sans-serif';
    const pillText = stats.persona.badge;
    const pillW = ctx.measureText(pillText).width + 48;
    drawRoundedRect(ctx, pad, pillY, pillW, 54, 27);
    ctx.fillStyle = 'rgba(229, 136, 75, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(229, 136, 75, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.fillText(pillText, pad + 24, pillY + 13);

    // 3. Stats Row (Minutes + Plays)
    const statY = isStory ? 330 : 258;
    const boxW = (W - pad * 2 - 24) / 2;
    const boxH = isStory ? 154 : 118;
    const drawStatBox = (x, label, val, accent) => {
      drawRoundedRect(ctx, x, statY, boxW, boxH, 24);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = '600 22px "Inter", "Segoe UI", system-ui, sans-serif';
      ctx.fillText(label, x + 28, statY + 22);
      ctx.fillStyle = accent;
      ctx.font = `900 ${isStory ? 54 : 42}px "Inter", "Segoe UI", system-ui, sans-serif`;
      ctx.fillText(val, x + 28, statY + (isStory ? 62 : 52));
    };
    const timeStr =
      stats.totalMinutes >= 60
        ? `${Math.floor(stats.totalMinutes / 60)}h ${stats.totalMinutes % 60}m`
        : `${stats.totalMinutes} phút`;
    drawStatBox(pad, 'THỜI GIAN NGHE', timeStr, '#4ade80');
    drawStatBox(pad + boxW + 24, 'LƯỢT PHÁT', `${stats.totalPlays} bài`, '#f3a871');

    // 4. Top 5 Songs & Top 5 Artists
    if (isStory) {
      // Stacked on 9:16 Story
      let y = 532;
      drawRoundedRect(ctx, pad, y, W - pad * 2, 540, 28);
      ctx.fillStyle = 'rgba(18, 18, 22, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.stroke();

      ctx.fillStyle = '#f3a871';
      ctx.font = '800 24px "Inter", "Segoe UI", system-ui, sans-serif';
      ctx.fillText('TOP 5 BÀI HÁT CÀY NHIỀU NHẤT', pad + 32, y + 30);

      stats.topTracks.slice(0, 5).forEach((item, idx) => {
        const rowY = y + 84 + idx * 86;
        ctx.fillStyle = idx === 0 ? '#4ade80' : 'rgba(255,255,255,0.45)';
        ctx.font = '900 32px "Inter", "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`0${idx + 1}`, pad + 32, rowY + 6);

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 30px "Inter", "Segoe UI", system-ui, sans-serif';
        let tName = String(item.track.title || '');
        while (tName.length > 5 && ctx.measureText(tName).width > W - pad * 2 - 150) {
          tName = `${tName.slice(0, -2)}…`;
        }
        ctx.fillText(tName, pad + 104, rowY);

        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '500 22px "Inter", "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`${item.track.artist} · ${item.plays} lần`, pad + 104, rowY + 38);
      });

      y = 1110;
      drawRoundedRect(ctx, pad, y, W - pad * 2, 480, 28);
      ctx.fillStyle = 'rgba(18, 18, 22, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.stroke();

      ctx.fillStyle = '#c084fc';
      ctx.font = '800 24px "Inter", "Segoe UI", system-ui, sans-serif';
      ctx.fillText('TOP 5 NGHỆ SĨ YÊU THÍCH', pad + 32, y + 30);

      stats.topArtists.slice(0, 5).forEach((art, idx) => {
        const rowY = y + 86 + idx * 74;
        ctx.fillStyle = idx === 0 ? '#c084fc' : 'rgba(255,255,255,0.45)';
        ctx.font = '900 28px "Inter", "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`0${idx + 1}`, pad + 32, rowY + 2);

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 30px "Inter", "Segoe UI", system-ui, sans-serif';
        let aName = String(art.name || '');
        while (aName.length > 5 && ctx.measureText(aName).width > W - pad * 2 - 240) {
          aName = `${aName.slice(0, -2)}…`;
        }
        ctx.fillText(aName, pad + 104, rowY);

        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = '600 22px "Inter", "Segoe UI", system-ui, sans-serif';
        const cntLabel = `${art.plays} lượt`;
        ctx.fillText(cntLabel, W - pad - 32 - ctx.measureText(cntLabel).width, rowY + 6);
      });
    } else {
      // Side-by-side on 1:1 Square
      const colY = 408;
      const colH = 528;
      const drawCol = (x, title, color, list, isTrack) => {
        drawRoundedRect(ctx, x, colY, boxW, colH, 24);
        ctx.fillStyle = 'rgba(18, 18, 22, 0.74)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.font = '800 21px "Inter", "Segoe UI", system-ui, sans-serif';
        ctx.fillText(title, x + 26, colY + 26);

        list.slice(0, 5).forEach((item, idx) => {
          const rowY = colY + 78 + idx * 86;
          ctx.fillStyle = idx === 0 ? color : 'rgba(255,255,255,0.45)';
          ctx.font = '900 24px "Inter", "Segoe UI", system-ui, sans-serif';
          ctx.fillText(`0${idx + 1}`, x + 26, rowY + 4);

          ctx.fillStyle = '#ffffff';
          ctx.font = '700 24px "Inter", "Segoe UI", system-ui, sans-serif';
          let main = isTrack ? String(item.track.title || '') : String(item.name || '');
          while (main.length > 4 && ctx.measureText(main).width > boxW - 104) {
            main = `${main.slice(0, -2)}…`;
          }
          ctx.fillText(main, x + 78, rowY);

          ctx.fillStyle = 'rgba(255,255,255,0.58)';
          ctx.font = '500 19px "Inter", "Segoe UI", system-ui, sans-serif';
          let sub = isTrack ? String(item.track.artist || '') : `${item.plays} lượt phát`;
          while (sub.length > 4 && ctx.measureText(sub).width > boxW - 104) {
            sub = `${sub.slice(0, -2)}…`;
          }
          ctx.fillText(sub, x + 78, rowY + 32);
        });
      };
      drawCol(pad, 'TOP 5 BÀI HÁT', '#4ade80', stats.topTracks, true);
      drawCol(pad + boxW + 24, 'TOP 5 NGHỆ SĨ', '#c084fc', stats.topArtists, false);
    }

    // 5. Footer Brand
    const fy = H - (isStory ? 116 : 86);
    ctx.fillStyle = '#e5884b';
    ctx.beginPath();
    ctx.arc(pad + 10, fy + 14, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('CrossTune', pad + 30, fy);

    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '600 24px "Inter", "Segoe UI", system-ui, sans-serif';
    const footUrl = 'crosstune.vercel.app';
    ctx.fillText(footUrl, W - pad - ctx.measureText(footUrl).width, fy + 3);

    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 1));
  }, [posterFormat, range, stats, authUser?.name]);

  const handleDownloadPoster = async () => {
    setExporting(true);
    try {
      const blob = await buildWrappedPosterBlob();
      if (!blob) throw new Error('Failed');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CrossTune-Wrapped-${posterFormat}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast?.('Đã tải ảnh CrossTune Wrapped 1080p!');
    } catch (_e) {
      showToast?.('Không xuất được ảnh Wrapped, thử lại nhé!');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyPoster = async () => {
    setExporting(true);
    try {
      const blob = await buildWrappedPosterBlob();
      if (!blob) throw new Error('Failed');
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        showToast?.('Đã copy ảnh Wrapped — dán thẳng lên Story / Facebook nhé!');
        setTimeout(() => setCopied(false), 2200);
      } else {
        await handleDownloadPoster();
      }
    } catch (_e) {
      await handleDownloadPoster();
    } finally {
      setExporting(false);
    }
  };

  const timeFormatted =
    stats.totalMinutes >= 60
      ? `${Math.floor(stats.totalMinutes / 60)} giờ ${stats.totalMinutes % 60} phút`
      : `${stats.totalMinutes} phút`;

  return (
    <section className="animate-view-enter space-y-6 pb-8">
      <canvas ref={hiddenCanvasRef} className="hidden" />

      {/* Hero Wrapped Banner */}
      <div className="relative rounded-[18px] overflow-hidden border border-white/[0.09] bg-[#16151c] shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
        {stats.topTracks[0]?.track?.cover && (
          <img
            src={stats.topTracks[0].track.cover}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover blur-[80px] saturate-[1.8] brightness-[0.55] scale-125 pointer-events-none select-none"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-br from-[#2b1846]/70 via-[#131318]/80 to-[#1e120d]/90 pointer-events-none" />

        <div className="relative z-10 p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#e5884b]/20 border border-[#e5884b]/40 text-[#f3a871] text-[11px] font-bold tracking-wider uppercase">
                <Sparkles className="w-3.5 h-3.5" />
                <span>CrossTune Wrapped</span>
              </div>
              <h1 className="text-[26px] sm:text-[36px] font-black tracking-[-0.03em] text-white leading-tight">
                {authUser?.name ? `Gu nhạc của ${authUser.name}` : 'Thống kê gu nhạc của bạn'}
              </h1>
              <p className="text-[13px] text-white/75 max-w-xl">{stats.persona.desc}</p>
            </div>

            {/* Range Switcher */}
            <div className="inline-flex p-1 rounded-[10px] bg-black/35 border border-white/[0.1] backdrop-blur-md">
              {[
                { id: 'week', label: '7 ngày' },
                { id: 'month', label: '30 ngày' },
                { id: 'all', label: 'Tất cả' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`h-8 px-3 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer ${
                    range === opt.id
                      ? 'bg-[#ededed] text-[#111113]'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-[13px] bg-black/30 backdrop-blur-md border border-white/[0.08] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-white/60 uppercase tracking-wider font-semibold">
                <Clock className="w-3.5 h-3.5 text-[#4ade80]" />
                <span>Thời gian nghe</span>
              </div>
              <div className="text-[20px] sm:text-[23px] font-black text-white mt-1.5 tabular-nums">
                {timeFormatted}
              </div>
            </div>
            <div className="rounded-[13px] bg-black/30 backdrop-blur-md border border-white/[0.08] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-white/60 uppercase tracking-wider font-semibold">
                <Disc className="w-3.5 h-3.5 text-[#f3a871]" />
                <span>Tổng lượt phát</span>
              </div>
              <div className="text-[20px] sm:text-[23px] font-black text-white mt-1.5 tabular-nums">
                {stats.totalPlays} bài
              </div>
            </div>
            <div className="rounded-[13px] bg-black/30 backdrop-blur-md border border-white/[0.08] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-white/60 uppercase tracking-wider font-semibold">
                <Users className="w-3.5 h-3.5 text-[#c084fc]" />
                <span>Nghệ sĩ top 1</span>
              </div>
              <div className="text-[17px] sm:text-[19px] font-extrabold text-white mt-1.5 truncate">
                {stats.topArtists[0]?.name || 'Chưa có'}
              </div>
            </div>
            <div className="rounded-[13px] bg-black/30 backdrop-blur-md border border-white/[0.08] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-white/60 uppercase tracking-wider font-semibold">
                <Flame className="w-3.5 h-3.5 text-[#fbbf24]" />
                <span>Tính cách</span>
              </div>
              <div className="text-[15px] sm:text-[16px] font-extrabold text-[#fde68a] mt-1.5 truncate">
                {stats.persona.badge}
              </div>
            </div>
          </div>

          {/* Export Flex Poster Bar */}
          <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-white/70 font-medium">Khổ ảnh flex:</span>
              <button
                type="button"
                onClick={() => setPosterFormat('story')}
                className={`h-8 px-2.5 rounded-[8px] text-[12px] inline-flex items-center gap-1.5 border cursor-pointer ${
                  posterFormat === 'story'
                    ? 'bg-white/15 border-white/30 text-white font-semibold'
                    : 'bg-white/[0.04] border-white/[0.08] text-white/65 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Story 9:16</span>
              </button>
              <button
                type="button"
                onClick={() => setPosterFormat('square')}
                className={`h-8 px-2.5 rounded-[8px] text-[12px] inline-flex items-center gap-1.5 border cursor-pointer ${
                  posterFormat === 'square'
                    ? 'bg-white/15 border-white/30 text-white font-semibold'
                    : 'bg-white/[0.04] border-white/[0.08] text-white/65 hover:text-white'
                }`}
              >
                <Square className="w-3.5 h-3.5" />
                <span>Vuông 1:1</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={exporting || !stats.hasData}
                onClick={handleCopyPoster}
                className="h-9 px-3.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#4ade80]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Đã copy ảnh' : 'Copy ảnh'}</span>
              </button>
              <button
                type="button"
                disabled={exporting || !stats.hasData}
                onClick={handleDownloadPoster}
                className="h-9 px-4 rounded-full bg-[#1ed760] hover:bg-[#3be477] text-black text-[12.5px] font-bold inline-flex items-center gap-1.5 shadow-[0_6px_20px_rgba(30,215,96,0.3)] cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải ảnh Wrapped</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Top 5 Songs & Top 5 Artists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top 5 Tracks */}
        <div className="surface-card rounded-[16px] p-4 sm:p-5 border border-white/[0.07] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-white">Top 5 bài hát cày nhiều nhất</h2>
            <span className="text-[11px] font-mono text-[#85858b]">Bấm để phát</span>
          </div>
          {stats.topTracks.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#85858b]">
              Nghe vài bài nhạc để mở khóa bảng xếp hạng của bạn nhé!
            </div>
          ) : (
            <div className="space-y-2">
              {stats.topTracks.map((item, idx) => {
                const maxPlays = stats.topTracks[0]?.plays || 1;
                const pct = Math.max(12, Math.round((item.plays / maxPlays) * 100));
                return (
                  <button
                    key={item.track.id || idx}
                    type="button"
                    onClick={() =>
                      onPlayTrack?.(
                        item.track,
                        stats.topTracks.map((x) => x.track)
                      )
                    }
                    className="w-full p-2.5 rounded-[11px] bg-white/[0.025] hover:bg-white/[0.06] border border-white/[0.05] flex items-center gap-3 text-left transition-colors group cursor-pointer"
                  >
                    <span
                      className={`w-6 text-center text-[14px] font-black tabular-nums shrink-0 ${
                        idx === 0 ? 'text-[#4ade80]' : 'text-[#85858b]'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <div className="relative w-11 h-11 rounded-[7px] overflow-hidden bg-[#1e1e22] shrink-0">
                      {item.track.cover && (
                        <img
                          src={item.track.cover}
                          alt={item.track.title}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Play className="w-4 h-4 text-white fill-current ml-0.5" />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-semibold text-white truncate">
                        {item.track.title}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11.5px] text-[#85858b] truncate">
                        <PlatformSquareBadge platform={item.track.platform} size="xs" />
                        <span className="truncate">{item.track.artist}</span>
                      </div>
                      <div className="mt-1.5 h-1 rounded-full bg-white/[0.07] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#4ade80] to-[#1ed760]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-[12px] font-mono text-[#a1a1a6] shrink-0">
                      {item.plays}x
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Top 5 Artists + Listening Time & Platforms */}
        <div className="space-y-4">
          <div className="surface-card rounded-[16px] p-4 sm:p-5 border border-white/[0.07] space-y-3">
            <h2 className="text-[15px] font-bold text-white">Top 5 nghệ sĩ yêu thích</h2>
            {stats.topArtists.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[#85858b]">Chưa có dữ liệu</div>
            ) : (
              <div className="space-y-2.5">
                {stats.topArtists.map((art, idx) => {
                  const maxA = stats.topArtists[0]?.plays || 1;
                  const pct = Math.max(12, Math.round((art.plays / maxA) * 100));
                  return (
                    <div key={art.name} className="flex items-center gap-3">
                      <span
                        className={`w-6 text-center text-[13px] font-black tabular-nums shrink-0 ${
                          idx === 0 ? 'text-[#c084fc]' : 'text-[#85858b]'
                        }`}
                      >
                        0{idx + 1}
                      </span>
                      {art.cover ? (
                        <img
                          src={art.cover}
                          alt={art.name}
                          className="w-9 h-9 rounded-full object-cover border border-white/10 shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-white/[0.08] shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-white truncate">
                            {art.name}
                          </span>
                          <span className="text-[11.5px] font-mono text-[#85858b] shrink-0">
                            {art.plays} lượt
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#a855f7] to-[#ec4899]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Time of Day + Platforms */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="surface-card rounded-[16px] p-4 border border-white/[0.07] space-y-2.5">
              <h3 className="text-[13px] font-bold text-white">Khung giờ hay nghe</h3>
              <div className="space-y-2">
                {stats.persona.slots.map((slot) => (
                  <div key={slot.label} className="space-y-1">
                    <div className="flex justify-between text-[11.5px] text-[#a1a1a6]">
                      <span>{slot.label}</span>
                      <span className="font-mono">{slot.value}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#e5884b]"
                        style={{ width: `${Math.max(4, slot.value)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="surface-card rounded-[16px] p-4 border border-white/[0.07] space-y-2.5">
              <h3 className="text-[13px] font-bold text-white">Nền tảng yêu thích</h3>
              {stats.platformBreakdown.length === 0 ? (
                <div className="text-[12px] text-[#85858b]">Chưa có dữ liệu</div>
              ) : (
                <div className="space-y-2">
                  {stats.platformBreakdown.map((pl) => (
                    <div key={pl.id} className="space-y-1">
                      <div className="flex justify-between text-[11.5px] text-[#a1a1a6]">
                        <span>{pl.name}</span>
                        <span className="font-mono">{pl.pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(6, pl.pct)}%`,
                            backgroundColor: pl.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
