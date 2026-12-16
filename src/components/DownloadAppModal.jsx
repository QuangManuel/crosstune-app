import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Cloud,
  MonitorDown,
  Waves,
  CheckCircle2,
} from 'lucide-react';
import {
  CrossTuneLogo,
  SpotifyGlyph,
  YouTubeGlyph,
  SoundCloudGlyph,
} from './PlatformIcons.jsx';

export function DownloadAppModal({
  open,
  onClose,
  downloadUrl = '',
  appVersion = '1.0.0',
  language = 'vi',
}) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [slideDir, setSlideDir] = useState('next'); // 'next' | 'prev'
  const [isClosing, setIsClosing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const handleAnimatedClose = () => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 310);
  };

  const goNextSlide = () => {
    setSlideDir('next');
    setSlideIdx((s) => (s + 1) % 3);
  };

  const goPrevSlide = () => {
    setSlideDir('prev');
    setSlideIdx((s) => (s + 2) % 3);
  };

  const goToSlide = (targetIdx) => {
    if (targetIdx === slideIdx) return;
    setSlideDir(targetIdx > slideIdx ? 'next' : 'prev');
    setSlideIdx(targetIdx);
  };

  useEffect(() => {
    if (!open) return;
    setIsClosing(false);
    // Preload all 3 lightweight WebP showcase images immediately so slide transitions are 0ms instant
    ['/showcase/slide-home.webp', '/showcase/slide-eq.webp', '/showcase/slide-radio.webp'].forEach(
      (src) => {
        const img = new Image();
        img.src = src;
      }
    );
    const onKey = (e) => {
      if (e.key === 'Escape') handleAnimatedClose();
      if (e.key === 'ArrowRight') goNextSlide();
      if (e.key === 'ArrowLeft') goPrevSlide();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, slideIdx]);

  if (!open) return null;

  const isEn = language === 'en';
  const slides = [
    {
      badge: isEn ? '01 · Unified Desktop Engine' : '01 · Trải nghiệm trọn vẹn nhất',
      accent: 'from-[#1db954]/20 via-[#e5884b]/12 to-transparent',
      title: isEn
        ? 'Spotify, YouTube & SoundCloud in one native app'
        : 'Nghe nhạc 3 nền tảng trọn vẹn không giới hạn',
      desc: isEn
        ? 'Stream full-length YouTube, Spotify, and SoundCloud tracks seamlessly with instant related radio and zero browser tab clutter.'
        : 'Phát trọn bài tốc độ cao từ Spotify, YouTube và SoundCloud trong một hàng đợi duy nhất, tự động gợi ý nhạc & nghệ sĩ liên quan.',
      bullets: isEn
        ? [
            'Full YouTube & Spotify high-speed native audio engine',
            'Auto Radio weaving related artists across all 3 platforms',
            'Lightweight Windows app — zero browser memory overhead',
          ]
        : [
            'Phát full nhạc YouTube, Spotify & SoundCloud siêu mượt',
            'Thuật toán Auto Radio tự trộn nhạc & nghệ sĩ liên quan',
            'Ứng dụng Windows nhẹ, mở phát nghe ngay không tốn tab trình duyệt',
          ],
      image: '/showcase/slide-home.webp',
      imageAlt: 'CrossTune Desktop Home',
      pills: (
        <>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-black/75 border border-[#1db954]/50 backdrop-blur-md text-[12px] text-[#4cc38a]">
            <SpotifyGlyph className="w-3.5 h-3.5" /> Spotify
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-black/75 border border-[#e5484d]/50 backdrop-blur-md text-[12px] text-[#e5484d]">
            <YouTubeGlyph className="w-3.5 h-3.5" /> YouTube
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-black/75 border border-[#e5884b]/50 backdrop-blur-md text-[12px] text-[#e5884b]">
            <SoundCloudGlyph className="w-3.5 h-3.5" /> SoundCloud
          </span>
        </>
      ),
    },
    {
      badge: isEn ? '02 · Studio Audio & Visuals' : '02 · Âm thanh phòng thu & Hình ảnh',
      accent: 'from-[#e5884b]/22 via-[#8ebcf8]/12 to-transparent',
      title: isEn
        ? '10-Band AI Equalizer, Mixup 0–20s & MV Theater'
        : '10-Band AI EQ, Mixup chuyển bài & Toàn màn hình MV',
      desc: isEn
        ? 'AI automatically tunes your 10-band EQ for every genre, blends tracks smoothly like a DJ, and plays synced lyrics over blurred MV backgrounds.'
        : 'AI tự động tối ưu 10 dải tần EQ theo từng thể loại, hòa trộn chuyển bài 0–20s mượt như DJ cùng chế độ toàn màn hình lời bài hát & MV mờ.',
      bullets: isEn
        ? [
            'Real 10-band EQ with AI Auto-Tune & custom genre curves',
            'Smooth 0–20s Mixup crossfade between consecutive tracks',
            'Synced lyrics + blurred MV loop & festive Noel theme',
          ]
        : [
            'Chỉnh EQ 10 dải tần thật với chế độ AI Tự động theo bài',
            'Hòa trộn chuyển bài Mixup 0–20 giây cực mượt như DJ',
            'Toàn màn hình lời bài hát chạy khớp nhịp + nền MV mờ',
          ],
      image: '/showcase/slide-eq.webp',
      imageAlt: 'CrossTune 10-Band AI EQ',
      pills: (
        <>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-black/75 border border-[#e5884b]/50 backdrop-blur-md text-[12px] font-mono text-[#e5884b]">
            <Sparkles className="w-3.5 h-3.5" /> 10-Band AI EQ
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-black/75 border border-white/15 backdrop-blur-md text-[12px] font-mono text-[#ededed]">
            <Waves className="w-3.5 h-3.5 text-[#8ebcf8]" /> Mixup 0–20s
          </span>
        </>
      ),
    },
    {
      badge: isEn ? '03 · Offline MP3 & Cloud Sync' : '03 · Tải MP3 Offline & Đồng bộ Cloud',
      accent: 'from-[#4cc38a]/20 via-[#8ebcf8]/14 to-transparent',
      title: isEn
        ? 'Download MP3s offline & sync across devices'
        : 'Tải nhạc MP3 nghe Offline & Đồng bộ tài khoản Google',
      desc: isEn
        ? 'Save tracks directly as standard .mp3 files in your app download folder for offline playback, and sync playlists across devices with Google.'
        : 'Tải nhạc trực tiếp thành file .mp3 vào thư mục download của ứng dụng để nghe không cần mạng, đăng nhập Google giữ nguyên Playlist mọi nơi.',
      bullets: isEn
        ? [
            'One-click MP3 download saved right inside app/download',
            'Google sign-in with cloud library, EQ & theme sync',
            'Instant update alerts whenever new features arrive',
          ]
        : [
            'Tải nhạc .mp3 1 chạm lưu thẳng vào thư mục download',
            'Đăng nhập Google đồng bộ Playlist, Liked & EQ đa thiết bị',
            'Tự động thông báo khi có bản cập nhật giao diện mới',
          ],
      image: '/showcase/slide-radio.webp',
      imageAlt: 'CrossTune Artist Radio & Offline MP3',
      pills: (
        <>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-black/75 border border-[#4cc38a]/50 backdrop-blur-md text-[12px] font-mono text-[#4cc38a]">
            <MonitorDown className="w-3.5 h-3.5" /> Offline MP3
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-black/75 border border-[#8ebcf8]/50 backdrop-blur-md text-[12px] font-mono text-[#8ebcf8]">
            <Cloud className="w-3.5 h-3.5" /> Google Sync
          </span>
        </>
      ),
    },
  ];

  const current = slides[slideIdx] || slides[0];

  const handleDownloadClick = () => {
    setIsDownloading(true);
    // Silent background download via hidden iframe -> starts .exe download immediately
    // WITHOUT opening a new browser tab or exposing the GitHub release URL in the address bar!
    const endpoint = downloadUrl
      ? `/api/download/windows?url=${encodeURIComponent(downloadUrl)}`
      : '/api/download/windows';
    try {
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.setAttribute('aria-hidden', 'true');
      iframe.src = endpoint;
      document.body.appendChild(iframe);
      setTimeout(() => {
        try {
          iframe.remove();
        } catch (_e) {}
      }, 60000);
    } catch (_e) {
      window.location.href = endpoint;
    }
    setTimeout(() => setIsDownloading(false), 4000);
  };

  return (
    <div
      className={`fixed inset-0 z-[80] bg-[#0c0c0e]/96 backdrop-blur-xl flex flex-col overflow-y-auto custom-scrollbar ${
        isClosing ? 'vip-modal-exit pointer-events-none' : 'vip-modal-enter'
      }`}
    >
      {/* Ambient Spotlight Glow */}
      <div
        className={`pointer-events-none fixed inset-0 bg-gradient-to-br ${current.accent} transition-all duration-700`}
        aria-hidden="true"
      />

      {/* Top Navigation Bar */}
      <div className="relative z-10 w-full max-w-[1360px] mx-auto px-5 sm:px-10 pt-5 pb-3 flex items-center justify-between gap-4 shrink-0 vip-stagger-1">
        <div className="inline-flex items-center gap-2.5">
          <CrossTuneLogo className="w-6 h-6 text-[#ededed]" />
          <span className="text-[17px] font-semibold tracking-tight text-[#ededed]">CrossTune</span>
          <span className="hidden sm:inline-block text-[11px] font-mono text-[#e5884b] px-2 py-0.5 rounded-full bg-[#e5884b]/12 border border-[#e5884b]/35">
            Desktop v{appVersion} · CrossTune Developer
          </span>
        </div>

        <button
          onClick={handleAnimatedClose}
          className="h-9 px-3.5 rounded-[10px] bg-white/6 hover:bg-white/12 border border-white/10 text-[13px] text-[#d4d4d8] hover:text-white inline-flex items-center gap-1.5 active:scale-[0.97] transition-all cursor-pointer"
        >
          <span>{isEn ? 'Continue on Web' : 'Vào bản Web'}</span>
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Center VIP 2-Column Fullscreen Stage */}
      <div className="relative z-10 flex-1 flex items-center justify-center w-full max-w-[1360px] mx-auto px-5 sm:px-10 py-6 overflow-x-hidden">
        <div
          key={`${slideIdx}_${slideDir}`}
          className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
        >
          {/* Left Copy & Download CTA (5 cols, directional slide + staggered reveal) */}
          <div
            className={`lg:col-span-5 space-y-5 order-2 lg:order-1 ${
              slideDir === 'next' ? 'vip-slide-next' : 'vip-slide-prev'
            }`}
          >
            <div className="vip-stagger-1 inline-flex items-center gap-2 text-[12px] font-mono text-[#e5884b] px-3 py-1 rounded-full bg-[#e5884b]/10 border border-[#e5884b]/30">
              <span>{current.badge}</span>
            </div>

            <h1 className="vip-stagger-2 text-[28px] sm:text-[38px] font-semibold tracking-[-0.025em] text-[#ededed] leading-[1.14]">
              {current.title}
            </h1>

            <p className="vip-stagger-2 text-[14px] sm:text-[15px] text-[#a1a1a6] leading-[24px]">
              {current.desc}
            </p>

            <ul className="vip-stagger-3 space-y-2.5 pt-1">
              {current.bullets.map((line, i) => (
                <li key={i} className="flex items-start gap-2.5 text-[14px] text-[#e4e4e7]">
                  <CheckCircle2
                    className="w-4 h-4 text-[#4cc38a] shrink-0 mt-0.5"
                    strokeWidth={1.85}
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            {/* Primary Download CTA + Secondary Web Button */}
            <div className="vip-stagger-4 pt-3 flex flex-wrap items-center gap-3">
              <button
                onClick={handleDownloadClick}
                className="h-12 px-6 rounded-[11px] bg-[#ededed] hover:bg-white text-[#111113] text-[14px] font-semibold inline-flex items-center gap-2.5 shadow-[0_12px_32px_rgba(237,237,237,0.18)] active:scale-[0.97] transition-[background-color,transform] cursor-pointer"
              >
                <Download className="w-4 h-4" strokeWidth={2.2} />
                <span>
                  {isDownloading
                    ? isEn
                      ? 'Downloading CrossTune Setup...'
                      : 'Đang tải xuống CrossTune Setup...'
                    : isEn
                      ? 'Download CrossTune for Windows (.exe)'
                      : 'Tải CrossTune cho Windows (.exe)'}
                </span>
              </button>
              <button
                onClick={handleAnimatedClose}
                className="h-12 px-4 rounded-[11px] bg-white/5 hover:bg-white/10 border border-white/10 text-[13px] text-[#d4d4d8] hover:text-white active:scale-[0.97] transition-all cursor-pointer"
              >
                {isEn ? 'Continue on Web' : 'Dùng tạm bản Web'}
              </button>
            </div>
          </div>

          {/* Right Large High-Res App Screenshot Showcase (7 cols, parallax scale-in) */}
          <div
            className={`lg:col-span-7 order-1 lg:order-2 ${
              slideDir === 'next' ? 'vip-media-next' : 'vip-media-prev'
            }`}
          >
            <div className="relative rounded-[18px] p-2 bg-gradient-to-b from-white/12 to-white/4 border border-white/14 shadow-[0_32px_90px_rgba(0,0,0,0.8)]">
              <div className="relative aspect-[16/10] rounded-[12px] overflow-hidden bg-[#0f0f10] group">
                <img
                  src={current.image}
                  alt={current.imageAlt}
                  decoding="async"
                  className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/10 pointer-events-none" />
                <div className="absolute bottom-3.5 left-4 flex flex-wrap items-center gap-2">
                  {current.pills}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Slide Switcher Bar */}
      <div className="relative z-10 w-full max-w-[1360px] mx-auto px-5 sm:px-10 pb-6 pt-2 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => goToSlide(i)}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                i === slideIdx ? 'w-10 bg-[#e5884b]' : 'w-2.5 bg-white/20 hover:bg-white/45'
              }`}
            />
          ))}
          <span className="ml-2 text-[12px] font-mono text-[#85858b]">
            0{slideIdx + 1} / 0{slides.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={goPrevSlide}
            className="w-10 h-10 rounded-[10px] bg-white/6 hover:bg-white/14 border border-white/10 text-[#ededed] active:scale-[0.94] flex items-center justify-center transition-all cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={goNextSlide}
            className="w-10 h-10 rounded-[10px] bg-white/6 hover:bg-white/14 border border-white/10 text-[#ededed] active:scale-[0.94] flex items-center justify-center transition-all cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
