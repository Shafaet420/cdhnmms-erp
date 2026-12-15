import React, { useEffect, useState } from 'react';
import { isSafeClientUrl } from '../../utils/urlSanitizer.ts';

interface ModestGenderAvatarSvgProps {
  gender?: string | null;
  className?: string;
}

/**
 * Modest faceless Islamic avatar SVG:
 * - Female: Dignified hijab & abaya silhouette with strictly NO eyes, NO nose, NO mouth.
 * - Male: Dignified modest tupi & panjabi silhouette with strictly NO eyes, NO nose, NO mouth.
 */
export const ModestGenderAvatarSvg: React.FC<ModestGenderAvatarSvgProps> = ({
  gender,
  className = 'w-full h-full',
}) => {
  const isFemale = String(gender ?? '').trim().toLowerCase() === 'female';

  if (isFemale) {
    return (
      <svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        role="img"
        aria-label="মহিলা শিক্ষক/স্টাফ প্রোফাইল আইকন"
      >
        <rect width="120" height="120" fill="#ecfdf5" />
        {/* Soft ornamental Islamic arch backdrop */}
        <path
          d="M22 120V60C22 36 42 18 60 12C78 18 98 36 98 60V120H22Z"
          fill="#d1fae5"
          opacity="0.7"
        />
        {/* Outer hijab & modest abaya shoulders */}
        <path
          d="M16 120C18 94 31 82 60 82C89 82 102 94 104 120H16Z"
          fill="#065f46"
        />
        {/* Flowing hijab hood & side drape */}
        <path
          d="M60 22C38 22 25 38 25 60C25 76 31 89 40 97C47 102 53 105 60 105C67 105 73 102 80 97C89 89 95 76 95 60C95 38 82 22 60 22Z"
          fill="#047857"
        />
        {/* Inner hijab fold highlight */}
        <path
          d="M34 86C42 93 51 96 60 96C69 96 78 93 86 86C82 95 72 103 60 103C48 103 38 95 34 86Z"
          fill="#0f766e"
        />
        {/* Under-scarf rim */}
        <ellipse cx="60" cy="54" rx="22" ry="25" fill="#065f46" />
        {/* Faceless blank smooth oval (strictly no eyes, nose, or mouth) */}
        <ellipse cx="60" cy="56" rx="18" ry="21.5" fill="#f8fafc" />
        {/* Subtle hijab chin wrap */}
        <path
          d="M42 63C46 74 52 79 60 79C68 79 74 74 78 63C76 76 69 83 60 83C51 83 44 76 42 63Z"
          fill="#059669"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="পুরুষ শিক্ষক/স্টাফ প্রোফাইল আইকন"
    >
      <rect width="120" height="120" fill="#f0fdf4" />
      {/* Soft arch backdrop */}
      <path
        d="M22 120V60C22 36 42 18 60 12C78 18 98 36 98 60V120H22Z"
        fill="#dcfce7"
        opacity="0.7"
      />
      {/* Modest panjabi shoulders & torso */}
      <path
        d="M16 120C19 94 33 82 60 82C87 82 101 94 104 120H16Z"
        fill="#065f46"
      />
      {/* Panjabi collar placket */}
      <path
        d="M50 82L60 94L70 82H64L60 88L56 82H50Z"
        fill="#ecfdf5"
      />
      <rect x="58.5" y="92" width="3" height="16" rx="1.5" fill="#a7f3d0" opacity="0.85" />
      {/* Neck */}
      <rect x="52" y="72" width="16" height="13" rx="6" fill="#e2e8f0" />
      {/* Faceless blank smooth head oval (strictly no eyes, nose, or mouth) */}
      <ellipse cx="60" cy="54" rx="19" ry="22" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
      {/* Modest Islamic cap (Tupi) */}
      <path
        d="M40 44C40 31 48 24 60 24C72 24 80 31 80 44H40Z"
        fill="#ffffff"
        stroke="#047857"
        strokeWidth="2"
      />
      {/* Cap decorative band */}
      <path d="M40.5 40H79.5" stroke="#10b981" strokeWidth="2.5" />
    </svg>
  );
};

interface EmployeeAvatarProps {
  photoUrl?: string | null;
  gender?: string | null;
  name?: string;
  className?: string;
  imgClassName?: string;
  variant?: 'square' | 'circle' | 'card';
}

export const EmployeeAvatar: React.FC<EmployeeAvatarProps> = ({
  photoUrl,
  gender,
  name = 'শিক্ষক/স্টাফ',
  className = 'w-12 h-12',
  imgClassName = 'w-full h-full object-cover',
  variant = 'square',
}) => {
  const [imgError, setImgError] = useState(false);

  const normalizedUrl = typeof photoUrl === 'string' ? photoUrl.trim() : '';
  const hasValidPhoto = Boolean(normalizedUrl) && isSafeClientUrl(normalizedUrl, false) && !imgError;

  useEffect(() => {
    setImgError(false);
  }, [normalizedUrl]);

  const shapeClass =
    variant === 'circle'
      ? 'rounded-full'
      : variant === 'card'
        ? 'rounded-none'
        : 'rounded-xl';

  return (
    <div
      className={`overflow-hidden shrink-0 bg-emerald-50 border border-slate-200 flex items-center justify-center ${shapeClass} ${className}`}
    >
      {hasValidPhoto ? (
        <img
          src={normalizedUrl}
          alt={name}
          className={imgClassName}
          onError={() => setImgError(true)}
        />
      ) : (
        <ModestGenderAvatarSvg gender={gender} className="w-full h-full" />
      )}
    </div>
  );
};
