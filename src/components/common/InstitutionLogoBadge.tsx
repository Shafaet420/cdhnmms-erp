import React, { useState, useEffect } from 'react';
import { isSafeClientUrl } from '../../utils/urlSanitizer';

interface InstitutionLogoBadgeProps {
  logoUrl?: string;
  name?: string;
  themeColor?: string;
  sizeClass?: string;
  roundedClass?: string;
  textClass?: string;
}

export const InstitutionLogoBadge: React.FC<InstitutionLogoBadgeProps> = ({
  logoUrl,
  name,
  themeColor,
  sizeClass = 'w-12 h-12',
  roundedClass = 'rounded-xl',
  textClass = 'text-lg',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const safeUrl = logoUrl && isSafeClientUrl(logoUrl, false) ? logoUrl : '';
  const initial = (name || 'ই').trim().charAt(0) || 'ই';
  const safeColor =
    themeColor && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(themeColor.trim())
      ? themeColor.trim()
      : '#047857';

  return (
    <div
      className={`${sizeClass} ${roundedClass} shrink-0 flex items-center justify-center font-black text-white shadow-sm overflow-hidden`}
      style={{ backgroundColor: safeUrl && !imgFailed ? '#f8fafc' : safeColor }}
    >
      {safeUrl && !imgFailed ? (
        <img
          src={safeUrl}
          alt={name || 'Institution logo'}
          className="w-full h-full object-cover"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span className={textClass} aria-hidden="true">
          {initial}
        </span>
      )}
    </div>
  );
};
