import React from 'react';

// Flat solid-color geometric glyph mark (unslop Pass 3 & Pass 7: no gradient wordmark or rainbow logo)
export function CrossTuneLogo({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="12" cy="12" r="3.25" stroke="currentColor" strokeWidth="1.75" />
      <path d="M12 2.75v3.5M12 17.75v3.5" stroke="#e5884b" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function SpotifyGlyph({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12S6.2 22.5 12 22.5 22.5 17.8 22.5 12 17.8 1.5 12 1.5zm4.82 15.14a.65.65 0 01-.9.22c-2.46-1.5-5.56-1.84-9.2-.99a.66.66 0 01-.3-1.28c3.99-.92 7.42-.53 10.18 1.15.31.19.41.6.22.9zm1.28-2.86a.82.82 0 01-1.13.27c-2.82-1.73-7.12-2.24-10.45-1.23a.82.82 0 11-.48-1.57c3.81-1.15 8.55-.59 11.79 1.4.39.24.51.74.27 1.13zm.11-2.98C14.83 8.8 9.25 8.61 6.02 9.59a.98.98 0 11-.57-1.88c3.71-1.13 9.88-.91 13.78 1.41a.98.98 0 01-1.02 1.68z" />
    </svg>
  );
}

export function YouTubeGlyph({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M22.54 6.42a2.78 2.78 0 00-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 00-1.94 2A29 29 0 001 11.75a29 29 0 00.46 5.33A2.78 2.78 0 003.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 001.94-2 29 29 0 00.46-5.25 29 29 0 00-.46-5.33zM9.75 15.02V8.48l5.75 3.27-5.75 3.27z" />
    </svg>
  );
}

export function SoundCloudGlyph({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M11.56 8.87V17h8.76a2.68 2.68 0 00.2-5.35 4.18 4.18 0 00-4.1-3.68c-.68 0-1.32.16-1.89.45a4.96 4.96 0 00-2.97.45zM9.4 9.6v7.4h1.15V9.25c-.39.08-.78.2-1.15.35zm-2.15 1.54V17H8.4v-6.15c-.4.07-.79.17-1.15.29zm-2.15 1.7V17h1.15v-4.26a3.9 3.9 0 00-1.15.1zm-2.1 1.38V17H4.1v-2.9c-.4.02-.77.06-1.1.12z" />
    </svg>
  );
}

export function AppleMusicGlyph({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M18.65 3.1a.9.9 0 00-.78-.18l-8.4 1.68a.92.92 0 00-.74.9v9.52a3.35 3.35 0 00-1.45-.32c-1.82 0-3.28 1.24-3.28 2.8s1.46 2.8 3.28 2.8c1.79 0 3.23-1.2 3.27-2.72V9.34l6.85-1.37v5.28a3.35 3.35 0 00-1.45-.32c-1.82 0-3.28 1.24-3.28 2.8s1.46 2.8 3.28 2.8c1.8 0 3.26-1.23 3.27-2.77V3.82a.9.9 0 00-.27-.72z" />
    </svg>
  );
}

// Quiet, crisp platform logo badge without colored drop-shadow glows
export function PlatformSquareBadge({ platform, size = 'md' }) {
  const dims =
    size === 'sm'
      ? 'w-5 h-5 rounded-[5px]'
      : size === 'lg'
        ? 'w-7 h-7 rounded-[7px]'
        : 'w-6 h-6 rounded-[6px]';
  const iconSize = size === 'sm' ? 'w-3 h-3' : size === 'lg' ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5';

  if (platform === 'spotify') {
    return (
      <span
        className={`${dims} bg-[#1db954]/15 text-[#1ed760] border border-[#1db954]/25 inline-flex items-center justify-center shrink-0`}
      >
        <SpotifyGlyph className={iconSize} />
      </span>
    );
  }
  if (platform === 'apple') {
    return (
      <span
        className={`${dims} bg-[#fa243c]/16 text-[#ff4d63] border border-[#fa243c]/30 inline-flex items-center justify-center shrink-0`}
      >
        <AppleMusicGlyph className={iconSize} />
      </span>
    );
  }
  if (platform === 'youtube') {
    return (
      <span
        className={`${dims} bg-[#e5484d]/15 text-[#f2555a] border border-[#e5484d]/25 inline-flex items-center justify-center shrink-0`}
      >
        <YouTubeGlyph className={iconSize} />
      </span>
    );
  }
  return (
    <span
      className={`${dims} bg-[#e5884b]/15 text-[#f09456] border border-[#e5884b]/25 inline-flex items-center justify-center shrink-0`}
    >
      <SoundCloudGlyph className={iconSize} />
    </span>
  );
}

export function EqualizerMini({ playing = true }) {
  return (
    <span className="inline-flex items-end gap-[2px] h-3.5 w-3.5 justify-center">
      <span
        className={`w-[2px] rounded-full bg-[#e5884b] ${playing ? 'animate-eq-1' : 'h-1.5'}`}
      />
      <span
        className={`w-[2px] rounded-full bg-[#e5884b] ${playing ? 'animate-eq-2' : 'h-2.5'}`}
      />
      <span
        className={`w-[2px] rounded-full bg-[#e5884b] ${playing ? 'animate-eq-3' : 'h-1'}`}
      />
    </span>
  );
}
