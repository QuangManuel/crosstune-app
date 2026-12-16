import React, { useEffect, useRef } from 'react';

export default function LiveVisualizer({
  analyserRef,
  isPlaying,
  platform = 'spotify',
  compact = false,
  className = '',
}) {
  const canvasRef = useRef(null);
  const smoothedRef = useRef(new Float32Array(48));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId;
    let phase = 0;

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
          canvas.width = Math.floor(rect.width * dpr);
          canvas.height = Math.floor(rect.height * dpr);
        }
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const barCount = compact ? 14 : 36;
      const smoothed = smoothedRef.current;
      const analyser = analyserRef?.current;

      let hasRealAudioData = false;
      let freqData = null;

      if (analyser && isPlaying) {
        freqData = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(freqData);
        // Check if non-zero (Web Audio stream active)
        for (let k = 0; k < 24; k++) {
          if (freqData[k] > 3) {
            hasRealAudioData = true;
            break;
          }
        }
      }

      phase += isPlaying ? 0.085 : 0.015;

      for (let i = 0; i < barCount; i++) {
        let target = 0.1;
        if (isPlaying) {
          if (hasRealAudioData && freqData) {
            const idx = Math.min(freqData.length - 1, Math.floor((i / barCount) * (freqData.length * 0.55)));
            target = Math.max(0.12, freqData[idx] / 255);
          } else {
            // Smooth multi-harmonic reactive spectrum when playing via YouTube IFrame engine
            const norm = i / barCount;
            const bassBoost = Math.exp(-norm * 1.8) * 0.35;
            const wave1 = Math.sin(phase * 1.9 + i * 0.45) * 0.5 + 0.5;
            const wave2 = Math.cos(phase * 2.7 - i * 0.3) * 0.5 + 0.5;
            const pulse = Math.sin(phase * 0.9) * 0.18 + 0.82;
            target = Math.min(0.96, Math.max(0.14, (wave1 * 0.45 + wave2 * 0.38 + bassBoost) * pulse));
          }
        } else {
          target = 0.1 + Math.sin(phase + i * 0.4) * 0.03;
        }

        smoothed[i] = smoothed[i] + (target - smoothed[i]) * 0.24;
      }

      const grad = ctx.createLinearGradient(0, h, w, 0);
      if (platform === 'spotify') {
        grad.addColorStop(0, '#1DB954');
        grad.addColorStop(0.5, '#38bdf8');
        grad.addColorStop(1, '#a855f7');
      } else if (platform === 'youtube') {
        grad.addColorStop(0, '#ef4444');
        grad.addColorStop(0.5, '#ec4899');
        grad.addColorStop(1, '#8b5cf6');
      } else {
        grad.addColorStop(0, '#f97316');
        grad.addColorStop(0.5, '#f43f5e');
        grad.addColorStop(1, '#a855f7');
      }

      ctx.fillStyle = grad;

      const gap = compact ? 2 * dpr : 3 * dpr;
      const totalGap = gap * (barCount - 1);
      const barWidth = Math.max(2 * dpr, (w - totalGap) / barCount);

      for (let i = 0; i < barCount; i++) {
        const val = smoothed[i];
        const barH = Math.max(3 * dpr, val * (h * 0.86));
        const x = i * (barWidth + gap);
        const y = (h - barH) / 2;
        const radius = Math.min(barWidth / 2, 4 * dpr);

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, radius);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [analyserRef, isPlaying, platform, compact]);

  return <canvas ref={canvasRef} className={`w-full h-full block ${className}`} />;
}
