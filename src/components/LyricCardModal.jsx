import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { X, Download, Copy, Check, Sparkles, Camera, Type, Smartphone, Square } from 'lucide-react';

const CARD_THEMES = [
  {
    id: 'ambient',
    name: 'Ảnh bìa',
    dot: 'linear-gradient(135deg, #e5884b, #8b5cf6)',
    bgStops: ['#1e1b2e', '#111115'],
    cardBg: 'rgba(14, 14, 18, 0.56)',
    cardBorder: 'rgba(255, 255, 255, 0.16)',
    textColor: '#ffffff',
    subColor: 'rgba(255, 255, 255, 0.72)',
    accentColor: '#f3a871',
    useCoverBackdrop: true,
  },
  {
    id: 'midnight',
    name: 'Midnight',
    dot: 'linear-gradient(135deg, #18181b, #e5884b)',
    bgStops: ['#1b1512', '#09090b'],
    cardBg: 'rgba(24, 24, 28, 0.82)',
    cardBorder: 'rgba(229, 136, 75, 0.28)',
    textColor: '#fafafa',
    subColor: 'rgba(237, 237, 237, 0.68)',
    accentColor: '#e5884b',
    useCoverBackdrop: false,
  },
  {
    id: 'emerald',
    name: 'Spotify',
    dot: 'linear-gradient(135deg, #10b981, #064e3b)',
    bgStops: ['#0d5c3b', '#071c14'],
    cardBg: 'rgba(6, 26, 18, 0.62)',
    cardBorder: 'rgba(74, 222, 128, 0.24)',
    textColor: '#ffffff',
    subColor: 'rgba(209, 250, 229, 0.78)',
    accentColor: '#4ade80',
    useCoverBackdrop: true,
  },
  {
    id: 'sunset',
    name: 'Hoàng hôn',
    dot: 'linear-gradient(135deg, #ec4899, #6366f1)',
    bgStops: ['#7c2d6e', '#1e1b4b'],
    cardBg: 'rgba(20, 14, 38, 0.52)',
    cardBorder: 'rgba(244, 114, 182, 0.28)',
    textColor: '#ffffff',
    subColor: 'rgba(252, 231, 243, 0.78)',
    accentColor: '#f472b6',
    useCoverBackdrop: true,
  },
  {
    id: 'paper',
    name: 'Tối giản',
    dot: 'linear-gradient(135deg, #f5f0e6, #d6cfc2)',
    bgStops: ['#f6f2ea', '#e7dfd1'],
    cardBg: 'rgba(255, 255, 255, 0.85)',
    cardBorder: 'rgba(24, 24, 27, 0.1)',
    textColor: '#18181b',
    subColor: 'rgba(24, 24, 27, 0.62)',
    accentColor: '#c2632b',
    useCoverBackdrop: false,
  },
];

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

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function loadCorsImage(rawUrl) {
  return new Promise((resolve) => {
    if (!rawUrl) return resolve(null);
    const trySrc = (src, fallbackNext) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => {
        if (fallbackNext) fallbackNext();
        else resolve(null);
      };
      img.src = src;
    };
    const isRemote = /^https?:\/\//i.test(rawUrl);
    if (isRemote) {
      trySrc(`/api/image-proxy?url=${encodeURIComponent(rawUrl)}`, () => trySrc(rawUrl, null));
    } else {
      trySrc(rawUrl, null);
    }
  });
}

export default function LyricCardModal({
  open,
  onClose,
  track,
  lyricsData,
  activeLyricIndex = -1,
  showToast,
}) {
  const [format, setFormat] = useState('story'); // 'story' (9:16) | 'square' (1:1)
  const [themeId, setThemeId] = useState('ambient');
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [customMode, setCustomMode] = useState(false);
  const [customText, setCustomText] = useState('');
  const [coverImg, setCoverImg] = useState(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const canvasRef = useRef(null);

  const allLines = useMemo(() => {
    if (Array.isArray(lyricsData?.synced) && lyricsData.synced.length > 0) {
      return lyricsData.synced
        .map((item) => String(item?.text || '').trim())
        .filter((line) => line.length > 0 && !/^[♪♫\s•·-]+$/.test(line));
    }
    if (lyricsData?.plain) {
      return String(lyricsData.plain)
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter((line) => line.length > 0 && !/^\[.*\]$/.test(line));
    }
    return [];
  }, [lyricsData]);

  // Pre-select 3 lines around the currently playing line when modal opens
  useEffect(() => {
    if (!open) return;
    if (allLines.length > 0) {
      setCustomMode(false);
      const base =
        activeLyricIndex >= 0 && activeLyricIndex < allLines.length
          ? Math.max(0, Math.min(activeLyricIndex, Math.max(0, allLines.length - 3)))
          : 0;
      const initial = [];
      for (let i = base; i < Math.min(allLines.length, base + 3); i++) {
        initial.push(i);
      }
      setSelectedIndices(initial);
    } else {
      setCustomMode(true);
      setCustomText(
        track?.title
          ? `"${track.title}"\n— ${track.artist || 'CrossTune'}`
          : 'Nhập câu lyrics yêu thích của bạn...'
      );
    }
  }, [open, allLines, activeLyricIndex, track?.title, track?.artist]);

  // Load album cover safely via CORS proxy for clean canvas export
  useEffect(() => {
    if (!open || !track?.cover) {
      setCoverImg(null);
      return;
    }
    let alive = true;
    loadCorsImage(track.cover).then((img) => {
      if (alive) setCoverImg(img);
    });
    return () => {
      alive = false;
    };
  }, [open, track?.cover]);

  const selectedLines = useMemo(() => {
    if (customMode) {
      return String(customText || '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);
    }
    return [...selectedIndices]
      .sort((a, b) => a - b)
      .map((idx) => allLines[idx])
      .filter(Boolean);
  }, [customMode, customText, selectedIndices, allLines]);

  const toggleLine = (idx) => {
    setCustomMode(false);
    setSelectedIndices((prev) => {
      if (prev.includes(idx)) {
        if (prev.length <= 1) return prev;
        return prev.filter((i) => i !== idx);
      }
      if (prev.length >= 6) {
        showToast?.('Chọn tối đa 6 dòng để ảnh đẹp và dễ đọc nhất');
        return prev;
      }
      return [...prev, idx].sort((a, b) => a - b);
    });
  };

  const renderCardToCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !track) return;
    const theme = CARD_THEMES.find((t) => t.id === themeId) || CARD_THEMES[0];
    const W = 1080;
    const H = format === 'story' ? 1920 : 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Base Gradient Background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, theme.bgStops[0]);
    bgGrad.addColorStop(1, theme.bgStops[1]);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Ambient Blurred Album Cover Backdrop
    if (theme.useCoverBackdrop && coverImg) {
      ctx.save();
      ctx.filter = 'blur(88px) saturate(1.75) brightness(0.68)';
      const scale = Math.max(W / coverImg.width, H / coverImg.height) * 1.25;
      const dw = coverImg.width * scale;
      const dh = coverImg.height * scale;
      ctx.drawImage(coverImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.restore();

      const overlay = ctx.createLinearGradient(0, 0, 0, H);
      overlay.addColorStop(0, 'rgba(0,0,0,0.18)');
      overlay.addColorStop(0.55, 'rgba(0,0,0,0.34)');
      overlay.addColorStop(1, 'rgba(0,0,0,0.68)');
      ctx.fillStyle = overlay;
      ctx.fillRect(0, 0, W, H);
    } else {
      // Soft radial accent glow
      const glow = ctx.createRadialGradient(W * 0.2, H * 0.18, 40, W * 0.2, H * 0.18, W * 0.85);
      glow.addColorStop(0, `${theme.accentColor}33`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    }

    // 3. Elevated Frosted Lyric Card
    const padX = format === 'story' ? 76 : 68;
    const cardW = W - padX * 2;
    const cardH = format === 'story' ? 1180 : 880;
    const cardX = padX;
    const cardY = Math.round((H - cardH) / 2);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 64;
    ctx.shadowOffsetY = 24;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = theme.cardBorder;
    ctx.stroke();

    // 4. Card Header: Album Cover + Track Title + Artist
    const innerPad = 60;
    const coverSize = format === 'story' ? 136 : 116;
    const headerX = cardX + innerPad;
    const headerY = cardY + innerPad;

    ctx.save();
    drawRoundedRect(ctx, headerX, headerY, coverSize, coverSize, 22);
    ctx.clip();
    if (coverImg) {
      const s = Math.max(coverSize / coverImg.width, coverSize / coverImg.height);
      const cw = coverImg.width * s;
      const ch = coverImg.height * s;
      ctx.drawImage(coverImg, headerX + (coverSize - cw) / 2, headerY + (coverSize - ch) / 2, cw, ch);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(headerX, headerY, coverSize, coverSize);
    }
    ctx.restore();

    // Track Title & Artist
    const metaX = headerX + coverSize + 30;
    const metaMaxW = cardX + cardW - innerPad - metaX;
    ctx.fillStyle = theme.textColor;
    ctx.font = `700 ${format === 'story' ? 38 : 34}px "Inter", "Segoe UI", system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    let titleStr = String(track.title || 'CrossTune');
    while (titleStr.length > 4 && ctx.measureText(titleStr).width > metaMaxW) {
      titleStr = `${titleStr.slice(0, -2)}…`;
    }
    ctx.fillText(titleStr, metaX, headerY + (format === 'story' ? 22 : 16));

    ctx.fillStyle = theme.subColor;
    ctx.font = `500 ${format === 'story' ? 28 : 25}px "Inter", "Segoe UI", system-ui, sans-serif`;
    let artistStr = String(track.artist || '');
    while (artistStr.length > 4 && ctx.measureText(artistStr).width > metaMaxW) {
      artistStr = `${artistStr.slice(0, -2)}…`;
    }
    ctx.fillText(artistStr, metaX, headerY + (format === 'story' ? 76 : 64));

    // 5. Lyric Lines (Auto-scaled for crisp readability)
    const lyricsTop = headerY + coverSize + (format === 'story' ? 76 : 56);
    const lyricsBottom = cardY + cardH - 120;
    const availH = lyricsBottom - lyricsTop;
    const textMaxW = cardW - innerPad * 2;
    const displayLines = selectedLines.length > 0 ? selectedLines : ['Chọn lời bài hát để tạo ảnh'];

    const totalChars = displayLines.join(' ').length;
    let fontSize = format === 'story' ? 56 : 46;
    if (displayLines.length >= 5 || totalChars > 180) fontSize = format === 'story' ? 42 : 34;
    else if (displayLines.length >= 4 || totalChars > 120) fontSize = format === 'story' ? 48 : 39;

    let wrappedBlocks = [];
    while (fontSize >= 26) {
      ctx.font = `800 ${fontSize}px "Inter", "Segoe UI", system-ui, sans-serif`;
      wrappedBlocks = displayLines.map((line) => wrapCanvasText(ctx, line, textMaxW));
      const lineH = fontSize * 1.32;
      const paraGap = fontSize * 0.42;
      const totalH =
        wrappedBlocks.reduce((sum, blk) => sum + blk.length * lineH, 0) +
        Math.max(0, wrappedBlocks.length - 1) * paraGap;
      if (totalH <= availH) break;
      fontSize -= 3;
    }

    const lineH = fontSize * 1.32;
    const paraGap = fontSize * 0.42;
    const totalTextH =
      wrappedBlocks.reduce((sum, blk) => sum + blk.length * lineH, 0) +
      Math.max(0, wrappedBlocks.length - 1) * paraGap;
    let curY = lyricsTop + Math.max(0, (availH - totalTextH) / 2);

    // Subtle quote accent mark
    ctx.fillStyle = theme.accentColor;
    ctx.font = `900 ${Math.round(fontSize * 1.6)}px Georgia, serif`;
    ctx.globalAlpha = 0.35;
    ctx.fillText('“', headerX - 6, Math.max(lyricsTop - 26, curY - fontSize * 0.9));
    ctx.globalAlpha = 1;

    ctx.fillStyle = theme.textColor;
    ctx.font = `800 ${fontSize}px "Inter", "Segoe UI", system-ui, sans-serif`;
    for (const blk of wrappedBlocks) {
      for (const l of blk) {
        ctx.fillText(l, headerX, curY);
        curY += lineH;
      }
      curY += paraGap;
    }

    // 6. Card Footer Brand Watermark
    const footY = cardY + cardH - 72;
    ctx.strokeStyle = theme.cardBorder;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(headerX, footY - 24);
    ctx.lineTo(cardX + cardW - innerPad, footY - 24);
    ctx.stroke();

    // Accent dot + CrossTune Brand
    ctx.fillStyle = theme.accentColor;
    ctx.beginPath();
    ctx.arc(headerX + 10, footY + 13, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.textColor;
    ctx.font = `700 26px "Inter", "Segoe UI", system-ui, sans-serif`;
    ctx.fillText('CrossTune', headerX + 28, footY);

    ctx.fillStyle = theme.subColor;
    ctx.font = `500 22px "Inter", "Segoe UI", system-ui, sans-serif`;
    const urlLabel = 'crosstune.vercel.app';
    const urlW = ctx.measureText(urlLabel).width;
    ctx.fillText(urlLabel, cardX + cardW - innerPad - urlW, footY + 3);
  }, [track, themeId, format, coverImg, selectedLines]);

  useEffect(() => {
    if (!open) return;
    renderCardToCanvas();
  }, [open, renderCardToCanvas]);

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setDownloading(true);
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 1));
      if (!blob) throw new Error('Canvas export failed');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeTitle = String(track?.title || 'lyric')
        .replace(/[^a-zA-Z0-9\u00C0-\u024F\u1E00-\u1EFF_-]+/g, '-')
        .slice(0, 40);
      a.href = url;
      a.download = `CrossTune-Lyric-${safeTitle || 'card'}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast?.('Đã tải ảnh Lyric Card sắc nét (1080p)!');
    } catch (_err) {
      showToast?.('Không thể xuất ảnh, thử lại nhé!');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 1));
      if (!blob) throw new Error('Blob failed');
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        showToast?.('Đã copy ảnh Lyric Card — dán thẳng vào Story / Facebook nhé!');
        setTimeout(() => setCopied(false), 2200);
      } else {
        handleDownload();
      }
    } catch (_err) {
      handleDownload();
    }
  };

  if (!open || !track) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[940px] max-h-[92vh] rounded-[18px] bg-[#141418] border border-white/[0.1] shadow-[0_24px_80px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[9px] bg-[#e5884b]/18 border border-[#e5884b]/35 flex items-center justify-center text-[#f3a871] shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-white truncate">
                Tạo ảnh Lyric Card
              </h2>
              <p className="text-[11.5px] text-[#85858b] truncate">
                Chọn 1–6 dòng tâm đắc rồi tải hoặc dán thẳng lên Story / Facebook
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-white/[0.08] text-[#85858b] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[1fr_340px] lg:grid-cols-[1fr_380px] overflow-y-auto">
          {/* Left: Lyric Line Picker */}
          <div className="p-4 sm:p-5 border-b md:border-b-0 md:border-r border-white/[0.07] flex flex-col min-h-[260px] max-h-[42vh] md:max-h-[72vh]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[12px] font-medium text-[#a1a1a6]">
                {customMode
                  ? 'Tự chỉnh nội dung'
                  : `Đã chọn ${selectedIndices.length}/6 dòng`}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!customMode) {
                    setCustomText(selectedLines.join('\n'));
                    setCustomMode(true);
                  } else if (allLines.length > 0) {
                    setCustomMode(false);
                  }
                }}
                className="h-7 px-2.5 rounded-[7px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[11.5px] text-[#ededed] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Type className="w-3 h-3" />
                <span>{customMode && allLines.length > 0 ? 'Chọn từ lời bài hát' : 'Tự sửa chữ'}</span>
              </button>
            </div>

            {customMode ? (
              <textarea
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                rows={7}
                placeholder="Nhập từng dòng lời bài hát..."
                className="flex-1 w-full rounded-[12px] bg-[#101014] border border-white/[0.1] focus:border-[#e5884b]/60 p-3.5 text-[14px] text-white placeholder-[#6d6d74] leading-relaxed focus:outline-none resize-none select-text"
              />
            ) : (
              <div className="flex-1 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
                {allLines.map((line, idx) => {
                  const isSel = selectedIndices.includes(idx);
                  return (
                    <button
                      key={`${idx}-${line.slice(0, 12)}`}
                      type="button"
                      onClick={() => toggleLine(idx)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-[10px] text-[13.5px] leading-snug transition-all border cursor-pointer flex items-start gap-2.5 ${
                        isSel
                          ? 'bg-[#e5884b]/18 border-[#e5884b]/50 text-white font-semibold'
                          : 'bg-white/[0.025] hover:bg-white/[0.06] border-transparent text-[#b8b8c0]'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 mt-0.5 rounded-[4px] border flex items-center justify-center shrink-0 ${
                          isSel
                            ? 'bg-[#e5884b] border-[#e5884b] text-[#111113]'
                            : 'border-white/20'
                        }`}
                      >
                        {isSel && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span className="flex-1">{line}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Live Canvas Preview & Controls */}
          <div className="p-4 sm:p-5 flex flex-col items-center justify-between gap-4 bg-[#101013]">
            {/* Format + Theme Bar */}
            <div className="w-full space-y-3">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[10px] bg-white/[0.04] border border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => setFormat('story')}
                  className={`h-8 rounded-[7px] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    format === 'story'
                      ? 'bg-[#ededed] text-[#111113]'
                      : 'text-[#9e9ea6] hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Story 9:16</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('square')}
                  className={`h-8 rounded-[7px] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    format === 'square'
                      ? 'bg-[#ededed] text-[#111113]'
                      : 'text-[#9e9ea6] hover:text-white'
                  }`}
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Vuông 1:1</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-1.5">
                {CARD_THEMES.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setThemeId(th.id)}
                    className={`flex-1 py-1.5 px-1 rounded-[8px] border text-[11px] flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      themeId === th.id
                        ? 'bg-white/[0.1] border-[#e5884b]/60 text-white font-medium'
                        : 'bg-white/[0.02] border-white/[0.06] text-[#85858b] hover:text-white'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-white/25"
                      style={{ background: th.dot }}
                    />
                    <span className="truncate max-w-full">{th.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Live High-Res Canvas Preview */}
            <div className="flex-1 w-full flex items-center justify-center min-h-[240px]">
              <canvas
                ref={canvasRef}
                className={`rounded-[14px] shadow-[0_14px_40px_rgba(0,0,0,0.6)] border border-white/[0.1] transition-all ${
                  format === 'story' ? 'h-[310px] sm:h-[340px] w-auto' : 'w-[260px] sm:w-[290px] h-auto'
                }`}
              />
            </div>

            {/* Action Buttons */}
            <div className="w-full grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopy}
                className="h-10 rounded-[10px] bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-[#4ade80]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Đã copy!' : 'Copy ảnh'}</span>
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownload}
                className="h-10 rounded-[10px] bg-gradient-to-r from-[#e5884b] to-[#f59e0b] hover:brightness-110 text-[#111113] text-[13px] font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>Tải ảnh PNG</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
