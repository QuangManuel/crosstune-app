import React from 'react';

// Crisp centered vector Santa Hat (sits symmetrically on top of logos & covers)
export function SantaHatVector({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 40 30" fill="none" className={className} aria-hidden="true">
      {/* Main red velvet body */}
      <path
        d="M7 22C8.5 11 16 4 25.5 5.5C30 6.2 33 9.5 34.2 13.5C30 11.8 25.5 12.6 24 16C22.8 18.8 24.5 21 26 22H7Z"
        fill="url(#santaRed)"
      />
      {/* Subtle highlight fold */}
      <path
        d="M11.5 19.5C13 12 18.5 7.5 25 8"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Fluffy white fur brim */}
      <rect x="4.5" y="20.5" width="24" height="6" rx="3" fill="#f8fafc" />
      <rect x="4.5" y="24.2" width="24" height="2.3" rx="1.15" fill="#cbd5e1" opacity="0.65" />
      {/* Pom-pom */}
      <circle cx="34.2" cy="14" r="3.6" fill="#f8fafc" />
      <circle cx="35" cy="14.8" r="1.4" fill="#cbd5e1" opacity="0.55" />
      <defs>
        <linearGradient id="santaRed" x1="8" y1="5" x2="32" y2="23" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ef4444" />
          <stop offset="1" stopColor="#b91c1c" />
        </linearGradient>
      </defs>
    </svg>
  );
}

// Detailed 6-pointed crystalline snowflake SVG
export function SnowflakeVector({ className = 'w-3 h-3' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <line x1="12" y1="2" x2="12" y2="22" />
        <line x1="3.34" y1="7" x2="20.66" y2="17" />
        <line x1="20.66" y1="7" x2="3.34" y2="17" />
        <polyline points="9.5,4.5 12,7 14.5,4.5" />
        <polyline points="9.5,19.5 12,17 14.5,19.5" />
        <polyline points="5.5,11 7.8,9.5 6.8,6.8" />
        <polyline points="18.5,13 16.2,14.5 17.2,17.2" />
        <polyline points="17.2,6.8 16.2,9.5 18.5,11" />
        <polyline points="6.8,17.2 7.8,14.5 5.5,13" />
      </g>
    </svg>
  );
}

// Luxury Seamless Evergreen Pine Garland + Frosted Snow + Glowing Fairy Lights + 3D Glass Ornaments
export function NoelGarlandVector({ className = 'w-full h-[38px]' }) {
  return (
    <div className={`flex items-start overflow-hidden select-none ${className}`} aria-hidden="true">
      {Array.from({ length: 16 }, (_, idx) => {
        const even = idx % 2 === 0;
        const uid = `ng_${idx}`;
        return (
          <svg
            key={idx}
            width="240"
            height="38"
            viewBox="0 0 240 38"
            fill="none"
            className="shrink-0 w-[240px] h-[38px]"
          >
            <defs>
              {/* 3D Ruby Bauble Gradient */}
              <radialGradient id={`${uid}_ruby`} cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#fda4af" />
                <stop offset="35%" stopColor="#ef4444" />
                <stop offset="80%" stopColor="#991b1b" />
                <stop offset="100%" stopColor="#450a0a" />
              </radialGradient>
              {/* 3D Champagne Gold Bauble Gradient */}
              <radialGradient id={`${uid}_gold`} cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="38%" stopColor="#f59e0b" />
                <stop offset="82%" stopColor="#b45309" />
                <stop offset="100%" stopColor="#451a03" />
              </radialGradient>
              {/* 3D Frosted Silver/Ice Bauble Gradient */}
              <radialGradient id={`${uid}_ice`} cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="45%" stopColor="#cbd5e1" />
                <stop offset="85%" stopColor="#64748b" />
                <stop offset="100%" stopColor="#1e293b" />
              </radialGradient>
              {/* Soft Fairy Light Halos */}
              <radialGradient id={`${uid}_glowAmber`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fde68a" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#f59e0b" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${uid}_glowRose`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fecdd3" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#fb7185" stopOpacity="0.36" />
                <stop offset="100%" stopColor="#e11d48" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${uid}_glowMint`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#d1fae5" stopOpacity="0.88" />
                <stop offset="45%" stopColor="#34d399" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* ===== 1. SEAMLESS MULTI-LAYERED LUSH PINE BOUGH SWAGS (0->120 & 120->240) ===== */}
            {/* Deep Evergreen Shadow Core */}
            <path
              d="M-4 2 Q 60 19, 120 4 Q 180 19, 244 2"
              stroke="#082616"
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            {/* Rich Forest Fir Mid-Bough */}
            <path
              d="M-4 1.8 Q 60 18.2, 120 3.8 Q 180 18.2, 244 1.8"
              stroke="#124a28"
              strokeWidth="6.2"
              strokeLinecap="round"
            />
            {/* Textured Feathery Pine Clusters Along Left & Right Swags */}
            <path
              d="M12 5 L6 10 M24 8 L19 14 M38 11 L35 17.5 M52 12.5 L51 19 M68 12.5 L69 19 M82 11 L85 17.5 M96 8 L101 14 M108 5 L114 10
                 M132 5 L126 10 M144 8 L139 14 M158 11 L155 17.5 M172 12.5 L171 19 M188 12.5 L189 19 M202 11 L205 17.5 M216 8 L221 14 M228 5 L234 10"
              stroke="#156736"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            {/* Bright Emerald Spruce Needle Tips */}
            <path
              d="M18 6.5 L14 11.5 M31 9.5 L28 15 M45 11.8 L44 17 M60 13 L60 18.8 M75 11.8 L76 17 M89 9.5 L92 15 M102 6.5 L106 11.5
                 M138 6.5 L134 11.5 M151 9.5 L148 15 M165 11.8 L164 17 M180 13 L180 18.8 M195 11.8 L196 17 M209 9.5 L212 15 M222 6.5 L226 11.5"
              stroke="#22c55e"
              strokeWidth="1.25"
              strokeLinecap="round"
              opacity="0.62"
            />
            {/* Soft Frosted Snow Dusting Along Upper Bough Edge */}
            <path
              d="M8 2.8 Q 60 15.2, 112 3.2 M128 3.2 Q 180 15.2, 232 2.8"
              stroke="#f8fafc"
              strokeWidth="1.3"
              strokeDasharray="5 7 3 9"
              strokeLinecap="round"
              opacity="0.38"
            />

            {/* ===== 2. DELICATE DRAPED FAIRY-LIGHT CORD ===== */}
            <path
              d="M0 3 Q 30 13, 60 12.5 Q 90 12, 120 4.5 Q 150 12, 180 12.5 Q 210 13, 240 3"
              stroke="#451a03"
              strokeWidth="0.95"
              opacity="0.85"
            />

            {/* ===== 3. HANGING 3D GLASS ORNAMENTS & STAR CHARM ===== */}
            {/* Valley 1 (x = 60): 3D Glass Bauble */}
            <line x1="60" y1="13" x2="60" y2="21.5" stroke="#eab308" strokeWidth="0.9" opacity="0.85" />
            <rect x="58.3" y="20.8" width="3.4" height="1.9" rx="0.5" fill="#fbbf24" />
            <circle
              cx="60"
              cy="27.2"
              r="5.1"
              fill={`url(#${uid}_${even ? 'ruby' : 'gold'})`}
            />
            <ellipse
              cx="58.2"
              cy="25.2"
              rx="1.5"
              ry="1"
              transform="rotate(-28 58.2 25.2)"
              fill="#ffffff"
              opacity="0.72"
            />

            {/* Center Crest (x = 120): Hanging Golden 4-Point Star Charm + Holly & Berries */}
            <line x1="120" y1="6" x2="120" y2="17" stroke="#fbbf24" strokeWidth="0.85" opacity="0.8" />
            <path
              d="M120 16.5 L121.3 19.7 L124.5 21 L121.3 22.3 L120 25.5 L118.7 22.3 L115.5 21 L118.7 19.7 Z"
              fill="#fde047"
            />
            {/* Holly Leaves & Glossy Berries at Center Crest (x=120) */}
            <ellipse cx="115.5" cy="4.8" rx="4.6" ry="2.1" transform="rotate(-22 115.5 4.8)" fill="#15803d" />
            <ellipse cx="124.5" cy="4.8" rx="4.6" ry="2.1" transform="rotate(22 124.5 4.8)" fill="#166534" />
            <circle cx="120" cy="4.2" r="1.9" fill="#ef4444" />
            <circle cx="118.1" cy="6" r="1.65" fill="#dc2626" />
            <circle cx="121.9" cy="6" r="1.65" fill="#dc2626" />
            <circle cx="119.5" cy="3.7" r="0.55" fill="#fecaca" />

            {/* Seam Crest (x = 0 & x = 240): Matching Holly Berries so Tile Seams Disappear Completely */}
            <circle cx="0" cy="3.2" r="1.8" fill="#ef4444" />
            <circle cx="240" cy="3.2" r="1.8" fill="#ef4444" />

            {/* Valley 2 (x = 180): Alternating 3D Gold / Ice Silver Glass Bauble */}
            <line x1="180" y1="13" x2="180" y2="20" stroke="#eab308" strokeWidth="0.9" opacity="0.85" />
            <rect x="178.4" y="19.4" width="3.2" height="1.8" rx="0.5" fill="#fbbf24" />
            <circle
              cx="180"
              cy="25.2"
              r="4.5"
              fill={`url(#${uid}_${even ? 'gold' : 'ice'})`}
            />
            <ellipse
              cx="178.4"
              cy="23.5"
              rx="1.35"
              ry="0.9"
              transform="rotate(-28 178.4 23.5)"
              fill="#ffffff"
              opacity="0.75"
            />

            {/* ===== 4. WARM GLOWING FAIRY-LIGHT BULBS (SOFT BREATHING HALOS) ===== */}
            {/* Bulb 1 (x = 28, Warm Champagne Gold) */}
            <circle
              cx="28"
              cy="10.5"
              r="7.5"
              fill={`url(#${uid}_glowAmber)`}
              className="noel-halo-pulse"
              style={{ '--bulb-dur': '2.9s', '--bulb-delay': even ? '0.1s' : '1.1s' }}
            />
            <rect x="27" y="7.5" width="2" height="1.5" rx="0.4" fill="#d97706" />
            <ellipse cx="28" cy="10.6" rx="1.75" ry="2.3" fill="#fef08a" />

            {/* Bulb 2 (x = 88, Ruby Rose) */}
            <circle
              cx="88"
              cy="11.2"
              r="7.5"
              fill={`url(#${uid}_glowRose)`}
              className="noel-halo-pulse"
              style={{ '--bulb-dur': '3.3s', '--bulb-delay': even ? '0.9s' : '0.3s' }}
            />
            <rect x="87" y="8.2" width="2" height="1.5" rx="0.4" fill="#d97706" />
            <ellipse cx="88" cy="11.3" rx="1.75" ry="2.3" fill="#fda4af" />

            {/* Bulb 3 (x = 150, Emerald Ice Mint) */}
            <circle
              cx="150"
              cy="11.2"
              r="7.2"
              fill={`url(#${uid}_glowMint)`}
              className="noel-halo-pulse"
              style={{ '--bulb-dur': '3.1s', '--bulb-delay': even ? '1.6s' : '0.6s' }}
            />
            <rect x="149" y="8.2" width="2" height="1.5" rx="0.4" fill="#d97706" />
            <ellipse cx="150" cy="11.3" rx="1.7" ry="2.25" fill="#a7f3d0" />

            {/* Bulb 4 (x = 212, Warm Amber Gold) */}
            <circle
              cx="212"
              cy="10.5"
              r="7.5"
              fill={`url(#${uid}_glowAmber)`}
              className="noel-halo-pulse"
              style={{ '--bulb-dur': '2.7s', '--bulb-delay': even ? '0.5s' : '1.8s' }}
            />
            <rect x="211" y="7.5" width="2" height="1.5" rx="0.4" fill="#d97706" />
            <ellipse cx="212" cy="10.6" rx="1.75" ry="2.3" fill="#fde68a" />
          </svg>
        );
      })}
    </div>
  );
}

// Vector Reindeer Pulling Santa's Sleigh (rides on top of the snowy playback scrubber!)
export function SantaSleighReindeerVector({ className = 'w-16 h-7' }) {
  return (
    <svg viewBox="0 0 118 46" fill="none" className={className} aria-hidden="true">
      {/* Reins connecting Santa to Rudolph */}
      <path d="M48 24 C60 27, 74 26, 86 21" stroke="#f59e0b" strokeWidth="1.2" opacity="0.85" />
      <path d="M49 26 C62 29, 75 28, 86 23" stroke="#fde68a" strokeWidth="0.9" opacity="0.7" />

      {/* ===== SANTA'S SLEIGH (LEFT) ===== */}
      {/* Sleigh Runner */}
      <path
        d="M6 39 H47 C52 39, 55 35, 53 31"
        stroke="#fbbf24"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <line x1="15" y1="34" x2="15" y2="39" stroke="#d97706" strokeWidth="2" />
      <line x1="38" y1="34" x2="38" y2="39" stroke="#d97706" strokeWidth="2" />

      {/* Gift Sack */}
      <path
        d="M11 26 C9 19, 14 14, 21 15 C26 16, 28 21, 27 27 Z"
        fill="#16a34a"
      />
      <path d="M16 15 L20 12 L23 15" stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round" />

      {/* Santa sitting in sleigh */}
      <circle cx="34" cy="18" r="4.2" fill="#fed7aa" />
      {/* Santa beard */}
      <path d="M33 20 C34 24, 38 24, 39 20 Z" fill="#ffffff" />
      {/* Santa coat */}
      <path d="M27 28 C27 22, 31 20, 36 21 C40 22, 41 26, 40 29 Z" fill="#dc2626" />
      {/* Santa hat */}
      <path d="M30 16 C31 11, 36 10, 39 14 H30 Z" fill="#dc2626" />
      <rect x="29.5" y="14.5" width="9.5" height="2.2" rx="1.1" fill="#ffffff" />
      <circle cx="29" cy="13.5" r="1.6" fill="#ffffff" />

      {/* Sleigh Red Body */}
      <path
        d="M8 24 C10 34, 15 35, 25 35 H43 C47 35, 49 31, 47 26 C44 26, 42 29, 38 29 H17 C14 29, 12 26, 12 23 Z"
        fill="#dc2626"
      />
      <path d="M12 27 H44" stroke="#fbbf24" strokeWidth="1.3" strokeLinecap="round" opacity="0.9" />

      {/* ===== RUDOLPH REINDEER (RIGHT, GALLOPING FORWARD) ===== */}
      {/* Antlers */}
      <path
        d="M92 15 L90 8 M90 11 L86 9 M95 15 L97 7 M96 10 L101 8"
        stroke="#d6b48e"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Back legs (galloping) */}
      <path d="M74 28 L66 36 L63 39" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M78 28 L74 37" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
      {/* Front legs (leaping) */}
      <path d="M90 28 L97 34 L103 33" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M88 28 L92 37" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
      {/* Reindeer Body & Neck */}
      <ellipse cx="82" cy="26" rx="11" ry="5.5" fill="#b45309" />
      <path d="M88 24 L93 16 L98 18 L94 26 Z" fill="#b45309" />
      {/* Tail */}
      <path d="M71 25 L68 22" stroke="#fde68a" strokeWidth="2.2" strokeLinecap="round" />
      {/* Reindeer Head */}
      <ellipse cx="98" cy="18.5" rx="6" ry="3.8" fill="#b45309" />
      {/* Festive Collar */}
      <path d="M90 21 L95 23" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="94" cy="23.5" r="1.4" fill="#fbbf24" />
      {/* Eye */}
      <circle cx="98" cy="17.5" r="0.9" fill="#111113" />
      {/* Glowing Red Rudolph Nose */}
      <circle cx="104.5" cy="19" r="2.2" fill="#ef4444" />
      <circle cx="104.5" cy="19" r="4" fill="#ef4444" opacity="0.32" />
    </svg>
  );
}
