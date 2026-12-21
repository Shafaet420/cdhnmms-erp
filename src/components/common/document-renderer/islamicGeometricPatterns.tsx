import React, { useId } from 'react';

const sanitizeId = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

/**
 * 1. Authentic 8-Point Girih / Khatam Star Lattice (Interlaced Rub el Hizb Tiling)
 * Vector-crisp at 300 DPI for headers, ribbons, and subtle archival paper watermarks.
 */
export const GirihStarOverlay: React.FC<{
  stroke?: string;
  opacity?: number;
  scale?: number;
  className?: string;
}> = ({ stroke = '#ffffff', opacity = 0.14, scale = 44, className = 'absolute inset-0 w-full h-full pointer-events-none' }) => {
  const pid = `girih_${sanitizeId(useId())}`;
  return (
    <svg className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id={pid} width={scale} height={scale} patternUnits="userSpaceOnUse">
          <g fill="none" stroke={stroke} strokeWidth="0.75" strokeOpacity={opacity}>
            {/* Outer rotated square (45deg) */}
            <polygon points={`${scale / 2},2 ${scale - 2},${scale / 2} ${scale / 2},${scale - 2} 2,${scale / 2}`} />
            {/* Inner upright square forming 8-point Rub el Hizb star */}
            <rect x={scale * 0.16} y={scale * 0.16} width={scale * 0.68} height={scale * 0.68} />
            {/* Inner micro-diamond */}
            <polygon
              points={`${scale / 2},${scale * 0.28} ${scale * 0.72},${scale / 2} ${scale / 2},${scale * 0.72} ${scale * 0.28},${scale / 2}`}
            />
            {/* Interlacing corner tie lines */}
            <path d={`M0,0 L${scale * 0.16},${scale * 0.16} M${scale},0 L${scale * 0.84},${scale * 0.16} M0,${scale} L${scale * 0.16},${scale * 0.84} M${scale},${scale} L${scale * 0.84},${scale * 0.84}`} />
            {/* Center pinpoint */}
            <circle cx={scale / 2} cy={scale / 2} r="1.4" fill={stroke} fillOpacity={opacity * 1.2} stroke="none" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${pid})`} />
    </svg>
  );
};

/**
 * 2. 12-Point Ottoman / Andalusian Starburst Rosette Lattice
 * Geometric hex-star tessellation for royal lapis & heritage cards.
 */
export const OttomanStarOverlay: React.FC<{
  stroke?: string;
  opacity?: number;
  className?: string;
}> = ({ stroke = '#ffffff', opacity = 0.15, className = 'absolute inset-0 w-full h-full pointer-events-none' }) => {
  const pid = `otto_${sanitizeId(useId())}`;
  return (
    <svg className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id={pid} width="48" height="48" patternUnits="userSpaceOnUse">
          <g fill="none" stroke={stroke} strokeWidth="0.7" strokeOpacity={opacity}>
            {/* 12-point star polygon centered at (24,24) */}
            <polygon points="24,4 27.5,14 38,10 34,20.5 44,24 34,27.5 38,38 27.5,34 24,44 20.5,34 10,38 14,27.5 4,24 14,20.5 10,10 20.5,14" />
            <circle cx="24" cy="24" r="6.5" />
            <circle cx="24" cy="24" r="2.2" fill={stroke} fillOpacity={opacity} stroke="none" />
            {/* Corner quarter-stars that complete across tile seams */}
            <path d="M0,10 L6,6 L10,0 M48,10 L42,6 L38,0 M0,38 L6,42 L10,48 M48,38 L42,42 L38,48" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${pid})`} />
    </svg>
  );
};

/**
 * 3. Mashrabiya Arabesque Quatrefoil / Ogee Lattice
 * Delicate arched latticework inspired by historic Islamic stonework & wooden screens.
 */
export const MashrabiyaLatticeOverlay: React.FC<{
  stroke?: string;
  opacity?: number;
  className?: string;
}> = ({ stroke = '#ffffff', opacity = 0.16, className = 'absolute inset-0 w-full h-full pointer-events-none' }) => {
  const pid = `mash_${sanitizeId(useId())}`;
  return (
    <svg className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id={pid} width="32" height="32" patternUnits="userSpaceOnUse">
          <g fill="none" stroke={stroke} strokeWidth="0.75" strokeOpacity={opacity}>
            {/* Pointed ogee arch repeating grid */}
            <path d="M16,0 Q24,8 32,16 Q24,24 16,32 Q8,24 0,16 Q8,8 16,0 Z" />
            <path d="M16,5 Q21.5,10.5 27,16 Q21.5,21.5 16,27 Q10.5,21.5 5,16 Q10.5,10.5 16,5 Z" strokeWidth="0.5" />
            <circle cx="16" cy="16" r="2" fill={stroke} fillOpacity={opacity * 0.9} stroke="none" />
            <circle cx="0" cy="0" r="1.4" fill={stroke} fillOpacity={opacity * 0.8} stroke="none" />
            <circle cx="32" cy="0" r="1.4" fill={stroke} fillOpacity={opacity * 0.8} stroke="none" />
            <circle cx="0" cy="32" r="1.4" fill={stroke} fillOpacity={opacity * 0.8} stroke="none" />
            <circle cx="32" cy="32" r="1.4" fill={stroke} fillOpacity={opacity * 0.8} stroke="none" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${pid})`} />
    </svg>
  );
};

/**
 * 4. Rub el Hizb Sacred Medallion Watermark
 * Subtle archival seal placed behind data grids or QR verification areas.
 */
export const RubElHizbWatermark: React.FC<{
  color?: string;
  opacity?: number;
  size?: number;
  className?: string;
}> = ({ color = '#047857', opacity = 0.06, size = 160, className = 'pointer-events-none' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 120 120"
    fill="none"
    aria-hidden="true"
    className={className}
    style={{ opacity }}
  >
    <circle cx="60" cy="60" r="56" stroke={color} strokeWidth="0.9" strokeDasharray="3 2.5" />
    <circle cx="60" cy="60" r="51" stroke={color} strokeWidth="1.2" />
    <rect x="24" y="24" width="72" height="72" stroke={color} strokeWidth="1.5" />
    <rect x="24" y="24" width="72" height="72" transform="rotate(45 60 60)" stroke={color} strokeWidth="1.5" />
    <rect x="33" y="33" width="54" height="54" stroke={color} strokeWidth="0.9" />
    <rect x="33" y="33" width="54" height="54" transform="rotate(45 60 60)" stroke={color} strokeWidth="0.9" />
    <circle cx="60" cy="60" r="18" stroke={color} strokeWidth="1.2" />
    <polygon
      points="60,44 64,55 76,60 64,65 60,76 56,65 44,60 56,55"
      fill={color}
      fillOpacity="0.45"
    />
  </svg>
);

/**
 * 5. Precision Geometric Corner Flourishes (4 Corners with Khatam Knots)
 */
export const GeometricCornerFlourishes: React.FC<{
  color?: string;
  opacity?: number;
}> = ({ color = '#d97706', opacity = 0.65 }) => (
  <svg
    viewBox="0 0 260 400"
    preserveAspectRatio="none"
    className="absolute inset-0 w-full h-full pointer-events-none z-20"
    aria-hidden="true"
    style={{ opacity }}
  >
    <g fill="none" stroke={color} strokeWidth="1.15">
      {/* Top-Left */}
      <path d="M10,28 L10,10 L28,10" />
      <path d="M14,22 L14,14 L22,14" strokeWidth="0.7" />
      <polygon points="10,10 14,14 10,18 6,14" fill={color} fillOpacity="0.5" stroke="none" />
      {/* Top-Right */}
      <path d="M232,10 L250,10 L250,28" />
      <path d="M238,14 L246,14 L246,22" strokeWidth="0.7" />
      <polygon points="250,10 254,14 250,18 246,14" fill={color} fillOpacity="0.5" stroke="none" />
      {/* Bottom-Left */}
      <path d="M10,372 L10,390 L28,390" />
      <path d="M14,378 L14,386 L22,386" strokeWidth="0.7" />
      {/* Bottom-Right */}
      <path d="M232,390 L250,390 L250,372" />
      <path d="M238,386 L246,386 L246,378" strokeWidth="0.7" />
    </g>
  </svg>
);

/**
 * 6. Security Guilloche / Diamond-Star Frieze Band (Footer / Header Trim)
 */
export const SecurityFriezeBand: React.FC<{
  primary: string;
  accent: string;
  height?: number;
  className?: string;
}> = ({ primary, accent, height = 12, className = 'w-full block shrink-0' }) => {
  const pid = `frieze_${sanitizeId(useId())}`;
  return (
    <svg
      height={height}
      className={className}
      width="100%"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id={pid} width="16" height={height} patternUnits="userSpaceOnUse">
          <rect width="16" height={height} fill={primary} />
          <polygon
            points={`8,1.5 14,${height / 2} 8,${height - 1.5} 2,${height / 2}`}
            fill="none"
            stroke={accent}
            strokeWidth="0.85"
            strokeOpacity="0.85"
          />
          <circle cx="8" cy={height / 2} r="1.4" fill={accent} fillOpacity="0.95" />
          <circle cx="0" cy={height / 2} r="1" fill={accent} fillOpacity="0.65" />
          <circle cx="16" cy={height / 2} r="1" fill={accent} fillOpacity="0.65" />
        </pattern>
      </defs>
      <rect width="100%" height={height} fill={`url(#${pid})`} />
    </svg>
  );
};

/**
 * 7. Ornamental Star Hairline Divider (──── ✦ ────)
 */
export const OrnamentalDivider: React.FC<{
  color?: string;
  className?: string;
}> = ({ color = '#d97706', className = 'w-full flex items-center justify-center gap-2 my-1' }) => (
  <div className={className} aria-hidden="true">
    <span className="h-px flex-1" style={{ background: `linear-gradient(90deg, transparent, ${color}80)` }} />
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
      <polygon points="6,0.5 7.6,4.4 11.5,6 7.6,7.6 6,11.5 4.4,7.6 0.5,6 4.4,4.4" fill={color} />
    </svg>
    <span className="h-px flex-1" style={{ background: `linear-gradient(270deg, transparent, ${color}80)` }} />
  </div>
);

/**
 * 8. Pointed Mihrab Arch Divider SVG (Placed at base of header banners)
 */
export const MihrabArchWave: React.FC<{
  fill: string;
  stroke: string;
  className?: string;
}> = ({ fill, stroke, className = 'absolute bottom-0 inset-x-0 w-full h-9 pointer-events-none' }) => (
  <svg viewBox="0 0 260 40" preserveAspectRatio="none" className={className} aria-hidden="true">
    <path
      d="M0,12 Q65,12 130,36 Q195,12 260,12 L260,40 L0,40 Z"
      fill={fill}
    />
    <path
      d="M0,12 Q65,12 130,36 Q195,12 260,12"
      fill="none"
      stroke={stroke}
      strokeWidth="2"
    />
    <path
      d="M0,9 Q65,9 130,32 Q195,9 260,9"
      fill="none"
      stroke={stroke}
      strokeWidth="0.7"
      strokeOpacity="0.65"
    />
  </svg>
);
