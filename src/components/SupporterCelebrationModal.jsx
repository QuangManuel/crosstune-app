import React, { useEffect, useRef, useState } from 'react';
import { SantaHatVector } from './NoelDecor.jsx';

// Crisp 4-point Emerald Star Emblem for the Supporter Badge
export function SupporterStarIcon({ className = 'w-3 h-3' }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className} aria-hidden="true">
      <path d="M10 1.2L12.35 7.65L18.8 10L12.35 12.35L10 18.8L7.65 12.35L1.2 10L7.65 7.65L10 1.2Z" />
    </svg>
  );
}

// 3D Faceted Crystal Crest SVG (Emerald for Supporter, Royal Amethyst for Contributor)
function EmeraldCrestSVG({ className = 'w-14 h-14', isContributor = false }) {
  const cTop0 = isContributor ? '#faf5ff' : '#ecfdf5';
  const cTop1 = isContributor ? '#c084fc' : '#4ade80';
  const cTop2 = isContributor ? '#8b5cf6' : '#10b981';
  const cSide0 = isContributor ? '#a855f7' : '#22c55e';
  const cSide1 = isContributor ? '#7c3aed' : '#059669';
  const cSide2 = isContributor ? '#3b0764' : '#064e3b';
  const cCore1 = isContributor ? '#e9d5ff' : '#86efac';
  const cStroke = isContributor ? '#f3e8ff' : '#bbf7d0';
  const cFacet = isContributor ? '#e9d5ff' : '#a7f3d0';
  const gId = isContributor ? 'am' : 'em';
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${gId}GemTop`} x1="16" y1="6" x2="48" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={cTop0} />
          <stop offset="45%" stopColor={cTop1} />
          <stop offset="100%" stopColor={cTop2} />
        </linearGradient>
        <linearGradient id={`${gId}GemSide`} x1="10" y1="22" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={cSide0} />
          <stop offset="55%" stopColor={cSide1} />
          <stop offset="100%" stopColor={cSide2} />
        </linearGradient>
        <linearGradient id={`${gId}GemCore`} x1="32" y1="12" x2="32" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="45%" stopColor={cCore1} stopOpacity="0.85" />
          <stop offset="100%" stopColor={cTop2} stopOpacity="0.9" />
        </linearGradient>
      </defs>
      {/* Outer Diamond Silhouette */}
      <polygon
        points="32,4 54,22 32,60 10,22"
        fill={`url(#${gId}GemSide)`}
        stroke={cStroke}
        strokeWidth="1.4"
      />
      {/* Upper Facets */}
      <polygon points="32,4 54,22 42,24 32,14" fill={`url(#${gId}GemTop)`} opacity="0.92" />
      <polygon points="32,4 10,22 22,24 32,14" fill={cFacet} opacity="0.72" />
      {/* Inner Faceted Core */}
      <polygon points="32,14 42,24 32,50 22,24" fill={`url(#${gId}GemCore)`} />
      <polygon points="32,14 42,24 32,29 22,24" fill="#ffffff" opacity="0.55" />
      {/* Facet Highlight Lines */}
      <path d="M10 22 L22 24 L32 50 M54 22 L42 24 L32 50 M32 4 L32 14" stroke={cTop0} strokeWidth="0.9" opacity="0.65" />
    </svg>
  );
}

// Subtle Ethereal Emerald Rank-Up Chime (Web Audio API, zero external files, never interrupts playback)
function playCelebrationChime(type) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === 'burst') {
      // Shimmering Emerald Major-9th Chord Swell + Sub Impact
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, now);
      sub.frequency.exponentialRampToValueAtTime(42, now + 0.45);
      subGain.gain.setValueAtTime(0.14, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      sub.connect(subGain).connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.55);

      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98]; // C5 E5 G5 B5 D6 G6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.055, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 1.2);
      });
    } else if (type === 'badge') {
      // Crisp Crystal Sparkle Ping
      [1046.5, 1318.51, 2093.0].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.045, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.7);
      });
    }
    setTimeout(() => {
      try {
        ctx.close();
      } catch (_e) {}
    }, 2000);
  } catch (_e) {}
}

// ============================================================================
// CINEMATIC FULLSCREEN DISCORD-NITRO-STYLE SUPPORTER UPGRADE CELEBRATION
// - 60fps Full-Screen Canvas VFX (Vortex Convergence -> Supernova Explosion -> Floating Fireflies)
// - 3D Card Holographic Flip + Spinning Conic Neon Emerald Border
// - Plasma Light-Slash Name Transmutation (Default White -> Gleaming Supporter)
// - NO progress bar! Pure cinema -> unlocks "Đồng ý" ONLY when animation completes!
// ============================================================================
export function SupporterCelebrationModal({
  open,
  variant = 'supporter',
  userName = 'CrossTune User',
  avatar = '',
  language = 'vi',
  isPreview = false,
  onComplete,
}) {
  const isContributor = variant === 'contributor';
  // Stages:
  // 0 (0.0s): Vortex energy converges inward on default gray card
  // 1 (1.25s): SUPERNOVA DETONATION! Screen flash + micro-shake + 3D 360° card flip + emerald border ignites
  // 2 (2.45s): Plasma light-slash transmutes name default -> Supporter + Badge slams with secondary burst
  // 3 (3.65s): Grand welcome typography + holographic perks bloom in
  // 4 (5.20s): Animation complete -> "Đồng ý" button smoothly reveals!
  const [stage, setStage] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const canvasRef = useRef(null);
  const vfxTriggerRef = useRef({ burst: null, badgeBurst: null });

  const handleConfirmExit = () => {
    if (isExiting || stage < 4) return;
    setIsExiting(true);
    vfxTriggerRef.current.badgeBurst?.();
    setTimeout(() => {
      setIsExiting(false);
      onComplete?.();
    }, 430);
  };

  // Full-Screen 60fps Canvas Particle, Vortex, Shockwave & God-Ray Engine
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const cx = () => width * 0.5;
    const cy = () => height * 0.45;

    const palette = isContributor
      ? ['#c084fc', '#a855f7', '#e879f9', '#8b5cf6', '#f5d0fe', '#fde68a', '#ffffff']
      : ['#4ade80', '#22c55e', '#86efac', '#10b981', '#bbf7d0', '#fef08a', '#ffffff'];

    // 1. Inward Vortex Orbs (Phase 0)
    const vortexOrbs = Array.from({ length: 95 }, (_, i) => {
      const angle = (i / 95) * Math.PI * 2 + Math.random() * 0.4;
      const maxR = Math.max(width, height) * (0.34 + Math.random() * 0.36);
      return {
        angle,
        r: maxR,
        speed: 0.045 + Math.random() * 0.055,
        pull: 0.942 + Math.random() * 0.032,
        size: 1.5 + Math.random() * 3.2,
        color: palette[i % palette.length],
        active: true,
      };
    });

    // 2. Explosion Sparks, Diamonds & Metallic Confetti Ribbons
    const sparks = [];
    const shockwaves = [];
    const fireflies = Array.from({ length: 48 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -0.25 - Math.random() * 0.55,
      size: 1.2 + Math.random() * 2.6,
      phase: Math.random() * Math.PI * 2,
      color: palette[Math.floor(Math.random() * 5)],
    }));

    let phase = 0; // 0 = vortex, 1 = detonated
    let flashAlpha = 0;
    let rayAlpha = 0;
    let rayAngle = 0;

    const spawnBurst = (count, originX, originY, speedMul = 1) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (3.5 + Math.random() * 14.5) * speedMul;
        const kind = i % 5 === 0 ? 'ribbon' : i % 3 === 0 ? 'diamond' : 'spark';
        sparks.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (kind === 'ribbon' ? 2.4 : 0.8),
          gravity: kind === 'ribbon' ? 0.11 : 0.075,
          drag: kind === 'ribbon' ? 0.968 : 0.955,
          size: kind === 'ribbon' ? 5 + Math.random() * 6 : 2.2 + Math.random() * 4.2,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.24,
          alpha: 1,
          decay: 0.009 + Math.random() * 0.011,
          color: palette[i % palette.length],
          kind,
        });
      }
    };

    vfxTriggerRef.current.burst = () => {
      phase = 1;
      flashAlpha = 0.72;
      rayAlpha = 0.95;
      const x = cx();
      const y = cy();
      shockwaves.push(
        { x, y, r: 28, maxR: Math.max(width, height) * 0.88, speed: 24, width: 6, alpha: 0.95, color: isContributor ? '#f5d0fe' : '#bbf7d0' },
        { x, y, r: 16, maxR: Math.max(width, height) * 0.72, speed: 17, width: 3.5, alpha: 0.85, color: isContributor ? '#c084fc' : '#4ade80' },
        { x, y, r: 8, maxR: Math.max(width, height) * 0.56, speed: 12, width: 2, alpha: 0.75, color: isContributor ? '#a855f7' : '#22c55e' }
      );
      spawnBurst(170, x, y, 1.15);
    };

    vfxTriggerRef.current.badgeBurst = () => {
      const x = cx();
      const y = cy();
      shockwaves.push({
        x,
        y,
        r: 22,
        maxR: Math.max(width, height) * 0.42,
        speed: 14,
        width: 2.5,
        alpha: 0.75,
        color: '#86efac',
      });
      spawnBurst(65, x, y, 0.72);
    };

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const centerX = cx();
      const centerY = cy();

      // A. Volumetric Rotating Emerald God-Rays (Post-Detonation)
      if (rayAlpha > 0.01) {
        rayAngle += 0.0038;
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(rayAngle);
        const rayCount = 12;
        const rayLen = Math.max(width, height) * 0.78;
        for (let i = 0; i < rayCount; i++) {
          ctx.rotate((Math.PI * 2) / rayCount);
          const grad = ctx.createLinearGradient(0, 0, rayLen, 0);
          grad.addColorStop(0, `rgba(74, 222, 128, ${0.15 * rayAlpha})`);
          grad.addColorStop(0.45, `rgba(16, 185, 129, ${0.06 * rayAlpha})`);
          grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(rayLen, -36);
          ctx.lineTo(rayLen, 36);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        rayAlpha = Math.max(0.36, rayAlpha * 0.992);
      }

      // B. Phase 0: Energy Vortex Converging Inward
      if (phase === 0) {
        for (const o of vortexOrbs) {
          o.angle += o.speed;
          o.r *= o.pull;
          if (o.r < 12) {
            o.r = Math.max(width, height) * (0.35 + Math.random() * 0.25);
          }
          const x = centerX + Math.cos(o.angle) * o.r;
          const y = centerY + Math.sin(o.angle) * o.r * 0.72;
          const prevX = centerX + Math.cos(o.angle - o.speed * 2.6) * (o.r / Math.pow(o.pull, 2.2));
          const prevY = centerY + Math.sin(o.angle - o.speed * 2.6) * (o.r / Math.pow(o.pull, 2.2)) * 0.72;

          ctx.strokeStyle = o.color;
          ctx.globalAlpha = 0.7;
          ctx.lineWidth = o.size * 0.85;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(x, y);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.arc(x, y, o.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // C. Expanding Shockwave Rings
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += sw.speed;
        sw.speed *= 0.96;
        sw.alpha *= 0.935;
        if (sw.alpha < 0.015 || sw.r > sw.maxR) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = sw.alpha;
        ctx.lineWidth = sw.width;
        ctx.shadowColor = '#4ade80';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // D. Explosion Sparks, Diamonds & Ribbons
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        p.alpha -= p.decay;
        if (p.alpha <= 0.01) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, p.alpha);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.kind === 'spark' ? 10 : 6;
        if (p.kind === 'ribbon') {
          ctx.fillRect(-p.size * 0.9, -p.size * 0.35, p.size * 1.8, p.size * 0.7);
        } else if (p.kind === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.65, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.65, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // E. Ambient Floating Emerald Fireflies (Post-Detonation)
      if (phase === 1) {
        for (const f of fireflies) {
          f.x += f.vx;
          f.y += f.vy;
          f.phase += 0.04;
          if (f.y < -10) {
            f.y = height + 10;
            f.x = Math.random() * width;
          }
          if (f.x < -10) f.x = width + 10;
          if (f.x > width + 10) f.x = -10;
          const a = 0.25 + (Math.sin(f.phase) + 1) * 0.32;
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = f.color;
          ctx.shadowColor = '#4ade80';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // F. Supernova White-Emerald Screen Flash Overlay
      if (flashAlpha > 0.008) {
        const g = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(width, height) * 0.75);
        g.addColorStop(0, `rgba(236, 253, 245, ${flashAlpha})`);
        g.addColorStop(0.45, `rgba(74, 222, 128, ${flashAlpha * 0.55})`);
        g.addColorStop(1, isContributor ? 'rgba(168, 85, 247, 0)' : 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        flashAlpha *= 0.87;
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [open, isContributor]);

  // Choreographed Stage Timeline
  useEffect(() => {
    if (!open) {
      setStage(0);
      setIsExiting(false);
      return;
    }

    setStage(0);
    setIsExiting(false);

    // Block Escape while animation is playing (unlocks ONLY after stage 4)
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);

    const t1 = setTimeout(() => {
      setStage(1);
      vfxTriggerRef.current.burst?.();
      playCelebrationChime('burst');
    }, 1250);

    const t2 = setTimeout(() => {
      setStage(2);
      vfxTriggerRef.current.badgeBurst?.();
      playCelebrationChime('badge');
    }, 2450);

    const t3 = setTimeout(() => setStage(3), 3650);
    const t4 = setTimeout(() => setStage(4), 5200);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [open]);

  if (!open) return null;

  const canClose = stage >= 4;
  const detonated = stage >= 1;
  const nameMorphed = stage >= 2;
  const finaleVisible = stage >= 3;

  return (
    <div
      className={`fixed inset-0 z-[130] flex items-center justify-center p-4 bg-[#040706]/92 backdrop-blur-2xl select-none ${
        isExiting ? 'supporter-backdrop-out pointer-events-none' : 'supporter-backdrop-in'
      } ${stage === 1 && !isExiting ? 'supporter-screen-shake' : ''}`}
      role="dialog"
      aria-modal="true"
    >
      {/* FULL-SCREEN 60FPS CANVAS VFX LAYER */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10"
      />

      {/* CENTER STAGE */}
      <div
        className={`relative z-20 w-full max-w-[490px] flex flex-col items-center text-center ${
          isExiting ? 'supporter-stage-out' : 'supporter-stage-in'
        }`}
      >
        {/* 3D Emerald Faceted Crest Blooming Above Stage */}
        <div
          className={`relative mb-5 transition-all duration-700 ${
            detonated
              ? 'opacity-100 scale-100 translate-y-0'
              : 'opacity-0 scale-50 translate-y-6'
          }`}
        >
          <div className="relative flex items-center justify-center">
            <div
              aria-hidden="true"
              className={`absolute w-24 h-24 rounded-full blur-2xl animate-pulse ${
                isContributor ? 'bg-[#a855f7]/40' : 'bg-[#22c55e]/35'
              }`}
            />
            <EmeraldCrestSVG
              isContributor={isContributor}
              className={`relative w-16 h-16 supporter-crest-float ${
                isContributor
                  ? 'drop-shadow-[0_0_24px_rgba(192,132,252,0.85)]'
                  : 'drop-shadow-[0_0_24px_rgba(74,222,128,0.85)]'
              }`}
            />
          </div>
          {isPreview && (
            <span className="mt-1 inline-block px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-mono text-[#a1a1a6]">
              ADMIN PREVIEW
            </span>
          )}
        </div>

        {/* 3D HOLOGRAPHIC TRANSFORMING PROFILE CARD */}
        <div className="w-full supporter-perspective">
          <div
            className={`relative w-full rounded-[20px] p-[2px] transition-all duration-700 ${
              stage === 0 ? 'supporter-card-charge' : ''
            } ${
              detonated
                ? isContributor
                  ? 'contributor-conic-border supporter-card-flip shadow-[0_24px_80px_rgba(0,0,0,0.85),0_0_55px_rgba(168,85,247,0.42)]'
                  : 'supporter-conic-border supporter-card-flip shadow-[0_24px_80px_rgba(0,0,0,0.85),0_0_55px_rgba(34,197,94,0.38)]'
                : 'bg-white/12 shadow-[0_18px_50px_rgba(0,0,0,0.65)]'
            }`}
          >
            <div
              className={`relative w-full rounded-[18px] p-5 overflow-hidden transition-colors duration-700 ${
                detonated
                  ? isContributor
                    ? 'bg-gradient-to-br from-[#190d28] via-[#13111c] to-[#1a0d22]'
                    : 'bg-gradient-to-br from-[#0a1b13] via-[#101815] to-[#0a1612]'
                  : 'bg-[#151518]'
              }`}
            >
              {/* Diagonal Glass Specular Flash on Detonation */}
              {detonated && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 supporter-beam-sweep"
                />
              )}

              {/* Plasma Horizontal Slash Across Card on Stage 2 Name Transmutation */}
              {nameMorphed && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[3px] ${
                    isContributor ? 'contributor-plasma-slash' : 'supporter-plasma-slash'
                  }`}
                />
              )}

              <div className="relative z-10 flex items-center gap-4 text-left">
                {/* Avatar Morphing From Plain Gray -> Rotating Halo */}
                <div className="relative shrink-0">
                  <SantaHatVector className="w-[26px] h-[20px] absolute -top-[11px] -right-[6px] rotate-[15deg] z-20 pointer-events-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]" />
                  <div
                    className={`p-[2.5px] rounded-full transition-all duration-700 ${
                      detonated
                        ? isContributor
                          ? 'bg-gradient-to-tr from-[#7c3aed] via-[#c084fc] to-[#fae8ff] shadow-[0_0_26px_rgba(192,132,252,0.78)]'
                          : 'bg-gradient-to-tr from-[#059669] via-[#4ade80] to-[#ecfdf5] shadow-[0_0_26px_rgba(74,222,128,0.75)]'
                        : 'bg-white/15'
                    }`}
                  >
                    {avatar ? (
                      <img
                        src={avatar}
                        alt={userName}
                        className="w-16 h-16 rounded-full object-cover border-2 border-[#0e1512]"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-[#242428] border-2 border-[#0e1512] flex items-center justify-center text-[22px] font-bold text-[#ededed]">
                        {(userName || 'U')[0].toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span
                    className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-[#0e1512] transition-colors duration-500 ${
                      detonated
                        ? isContributor
                          ? 'bg-[#c084fc] shadow-[0_0_10px_#c084fc]'
                          : 'bg-[#4ade80] shadow-[0_0_10px_#4ade80]'
                        : 'bg-[#71717a]'
                    }`}
                  />
                </div>

                {/* Username Morphing: Default Plain White -> Gleaming Shimmering + Badge Slam */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[19px] font-bold truncate transition-all duration-500 ${
                        nameMorphed
                          ? isContributor
                            ? 'name-shimmer-contributor drop-shadow-[0_0_14px_rgba(192,132,252,0.55)]'
                            : 'name-shimmer-supporter drop-shadow-[0_0_14px_rgba(74,222,128,0.5)]'
                          : 'text-[#ededed]'
                      }`}
                    >
                      {userName}
                    </span>

                    {nameMorphed &&
                      (isContributor ? (
                        <span className="supporter-badge-slam contributor-badge-animated inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] bg-gradient-to-r from-[#7c3aed]/40 via-[#a855f7]/35 to-[#e879f9]/25 border border-[#c084fc]/75 text-[#f3e8ff] text-[10.5px] font-bold tracking-[0.07em] shadow-[0_0_20px_rgba(168,85,247,0.58)] shrink-0">
                          <SupporterStarIcon className="w-3 h-3 text-[#e879f9]" />
                          <span>ĐÓNG GÓP</span>
                        </span>
                      ) : (
                        <span className="supporter-badge-slam inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] bg-gradient-to-r from-[#059669]/35 via-[#22c55e]/30 to-[#4ade80]/25 border border-[#4ade80]/70 text-[#bbf7d0] text-[10.5px] font-bold tracking-[0.07em] shadow-[0_0_20px_rgba(74,222,128,0.55)] shrink-0">
                          <SupporterStarIcon className="w-3 h-3 text-[#4ade80]" />
                          <span>SUPPORTER</span>
                        </span>
                      ))}
                  </div>

                  <div className="text-[12.5px] text-[#9ca3af] mt-1.5 flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full transition-colors duration-500 ${
                        nameMorphed
                          ? isContributor
                            ? 'bg-[#c084fc] shadow-[0_0_8px_#c084fc]'
                            : 'bg-[#4ade80] shadow-[0_0_8px_#4ade80]'
                          : 'bg-[#71717a]'
                      }`}
                    />
                    <span
                      className={
                        nameMorphed
                          ? isContributor
                            ? 'text-[#e9d5ff]'
                            : 'text-[#a7f3d0]'
                          : 'text-[#85858b]'
                      }
                    >
                      {nameMorphed
                        ? isContributor
                          ? language === 'en'
                            ? 'CrossTune Contributor · Unlocked'
                            : 'Người đóng góp CrossTune · Đã kích hoạt'
                          : language === 'en'
                            ? 'CrossTune Supporter · Unlocked'
                            : 'CrossTune Supporter · Đã kích hoạt'
                        : language === 'en'
                          ? 'CrossTune Member'
                          : 'Thành viên CrossTune'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* GRAND FINALE WELCOME COPY (Blooms smoothly on Stage 3) */}
        <div
          className={`mt-7 space-y-2.5 max-w-[420px] transition-all duration-700 ${
            finaleVisible
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 translate-y-5 scale-95 pointer-events-none'
          }`}
        >
          <div
            className={`text-[11px] font-mono uppercase tracking-[0.22em] ${
              isContributor ? 'text-[#c084fc]' : 'text-[#4ade80]'
            }`}
          >
            {isContributor
              ? language === 'en'
                ? 'COMMUNITY CONTRIBUTOR HONOR'
                : 'VINH DANH NGƯỜI ĐÓNG GÓP'
              : language === 'en'
                ? 'EXCLUSIVE UPGRADE COMPLETE'
                : 'NÂNG CẤP ĐỘC QUYỀN THÀNH CÔNG'}
          </div>
          <h2
            className={`text-[24px] sm:text-[28px] font-bold tracking-[-0.025em] leading-tight ${
              isContributor ? 'name-shimmer-contributor' : 'name-shimmer-supporter'
            }`}
          >
            {isContributor
              ? language === 'en'
                ? 'Thank you, Contributor!'
                : 'Cảm ơn Người đóng góp!'
              : language === 'en'
                ? 'Welcome, CrossTune Supporter!'
                : 'Chào mừng CrossTune Supporter!'}
          </h2>
          <p className="text-[14px] text-[#b4bcc2] leading-relaxed">
            {isContributor
              ? language === 'en'
                ? 'Thank you for contributing ideas & helping make CrossTune better!'
                : 'Cảm ơn bạn đã đóng góp ý tưởng và giúp CrossTune ngày càng xịn hơn!'
              : language === 'en'
                ? 'Thank you for supporting CrossTune Developer!'
                : 'Cảm ơn bạn đã đồng hành và ủng hộ CrossTune Developer!'}
          </p>
        </div>

        {/* ZERO PROGRESS BAR! Clean "Đồng ý" Button Appears ONLY After Full Choreography Ends */}
        <div className="mt-7 h-12 flex items-center justify-center">
          {canClose && (
            <button
              type="button"
              disabled={isExiting}
              onClick={handleConfirmExit}
              className={`supporter-cta-reveal h-11 px-10 rounded-full hover:brightness-110 text-[14.5px] font-bold active:scale-[0.96] transition-all cursor-pointer disabled:opacity-70 ${
                isContributor
                  ? 'bg-gradient-to-r from-[#7c3aed] via-[#a855f7] to-[#e879f9] text-white shadow-[0_0_32px_rgba(168,85,247,0.6)]'
                  : 'bg-gradient-to-r from-[#10b981] via-[#22c55e] to-[#4ade80] text-[#052e16] shadow-[0_0_32px_rgba(34,197,94,0.55)]'
              }`}
            >
              {language === 'en' ? 'Confirm' : 'Đồng ý'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
