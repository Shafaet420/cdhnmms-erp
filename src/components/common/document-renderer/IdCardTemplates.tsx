import React, { useEffect, useState } from 'react';
import { User, QrCode } from 'lucide-react';
import { IdCardTemplateId } from '../../../types';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { toBengaliDigits } from '../../../services/documentEngine';
import { ModestGenderAvatarSvg } from '../EmployeeAvatar';
import { DocumentTemplateSharedProps } from './documentRendererHelpers';
import {
  extractIdCardData,
  getIdCardTemplateMeta,
  IdCardNormalizedData,
  IdCardPalette,
  IslamicPatternKind,
  resolveIdCardPalette,
  resolveRoleIdCardTemplateId,
} from './idCardTemplateCatalog';
import {
  GeometricCornerFlourishes,
  GirihStarOverlay,
  MashrabiyaLatticeOverlay,
  MihrabArchWave,
  OrnamentalDivider,
  OttomanStarOverlay,
  RubElHizbWatermark,
  SecurityFriezeBand,
} from './islamicGeometricPatterns';

export interface IdCardTemplatesProps extends DocumentTemplateSharedProps {
  templateOverride?: IdCardTemplateId;
  useBrandColorsOverride?: boolean;
  primaryColorOverride?: string;
  secondaryColorOverride?: string;
  accentColorOverride?: string;
}

const PatternLayer: React.FC<{
  kind: IslamicPatternKind;
  stroke: string;
  opacity?: number;
}> = ({ kind, stroke, opacity = 0.16 }) => {
  if (kind === 'ottoman') return <OttomanStarOverlay stroke={stroke} opacity={opacity} />;
  if (kind === 'mashrabiya') return <MashrabiyaLatticeOverlay stroke={stroke} opacity={opacity} />;
  return <GirihStarOverlay stroke={stroke} opacity={opacity} />;
};

const IdCardLogoBadge: React.FC<{
  logoUrl: string;
  institutionName?: string;
  palette: IdCardPalette;
  sizeClass?: string;
  roundedClass?: string;
  onDark?: boolean;
  className?: string;
}> = ({
  logoUrl,
  institutionName,
  palette,
  sizeClass = 'w-8 h-8',
  roundedClass = 'rounded-full',
  onDark = false,
  className = '',
}) => {
  const [logoBroken, setLogoBroken] = useState(false);

  useEffect(() => {
    setLogoBroken(false);
  }, [logoUrl]);

  const initialChar = Array.from((institutionName || 'ম').trim())[0] || 'ম';
  const showImage = Boolean(logoUrl) && !logoBroken;

  return (
    <div
      className={`${sizeClass} ${roundedClass} shrink-0 flex items-center justify-center overflow-hidden shadow-xs border ${className}`}
      style={{
        backgroundColor: showImage
          ? '#ffffff'
          : onDark
          ? 'rgba(255,255,255,0.94)'
          : palette.primary,
        borderColor: palette.goldFoil,
      }}
    >
      {showImage ? (
        <img
          src={logoUrl}
          alt="Logo"
          className="w-full h-full object-contain p-0.5"
          referrerPolicy="no-referrer"
          onError={() => setLogoBroken(true)}
        />
      ) : (
        <span
          className="font-extrabold text-[11px] leading-none select-none"
          style={{ color: onDark ? palette.primary : '#ffffff' }}
        >
          {initialChar}
        </span>
      )}
    </div>
  );
};

const PhotoFrame: React.FC<{
  validPhotoUrl: string;
  meta: IdCardNormalizedData;
  onPhotoError: () => void;
  className: string;
  imgClassName: string;
  fallbackBg?: string;
}> = ({ validPhotoUrl, meta, onPhotoError, className, imgClassName, fallbackBg = '#f8fafc' }) => (
  <div className={className} style={{ backgroundColor: validPhotoUrl ? '#ffffff' : fallbackBg }}>
    {validPhotoUrl ? (
      <img
        src={validPhotoUrl}
        alt={meta.nameBn}
        className={imgClassName}
        referrerPolicy="no-referrer"
        onError={onPhotoError}
      />
    ) : meta.roleKind === 'student' ? (
      <div className={`w-full h-full flex flex-col items-center justify-center text-slate-500 ${imgClassName}`}>
        <User className="w-8 h-8 opacity-75" />
        <span className="text-[7.5px] font-bold mt-0.5">ছবি নেই</span>
      </div>
    ) : (
      <div className={`w-full h-full overflow-hidden ${imgClassName}`}>
        <ModestGenderAvatarSvg gender={meta.gender} className="w-full h-full" />
      </div>
    )}
  </div>
);

const QrBlock: React.FC<{
  qrDataUrl: string;
  accentColor: string;
  goldColor: string;
  compact?: boolean;
}> = ({ qrDataUrl, accentColor, goldColor, compact = false }) => (
  <div
    className="inline-flex flex-col items-center rounded-lg p-1.5 bg-white border relative shadow-2xs"
    style={{ borderColor: `${goldColor}90` }}
  >
    {/* Subtle corner hairline ticks */}
    <span className="absolute -top-0.5 -left-0.5 w-2 h-2 border-t-2 border-l-2 rounded-tl-xs" style={{ borderColor: accentColor }} />
    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 border-t-2 border-r-2 rounded-tr-xs" style={{ borderColor: accentColor }} />
    <span className="absolute -bottom-0.5 -left-0.5 w-2 h-2 border-b-2 border-l-2 rounded-bl-xs" style={{ borderColor: accentColor }} />
    <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 border-b-2 border-r-2 rounded-br-xs" style={{ borderColor: accentColor }} />
    {qrDataUrl ? (
      <img
        src={qrDataUrl}
        alt="QR Verify"
        className={compact ? 'w-11 h-11 object-contain' : 'w-14 h-14 object-contain'}
      />
    ) : (
      <QrCode className={compact ? 'w-10 h-10 text-slate-700' : 'w-12 h-12 text-slate-700'} />
    )}
    <span
      className="text-[5.5px] font-mono font-bold tracking-widest uppercase mt-0.5 leading-none"
      style={{ color: accentColor }}
    >
      SCAN VERIFY
    </span>
  </div>
);

const VerticalBackCard: React.FC<{
  palette: IdCardPalette;
  patternKind: IslamicPatternKind;
  meta: IdCardNormalizedData;
  institution: DocumentTemplateSharedProps['institution'];
  qrDataUrl: string;
}> = ({ palette, patternKind, meta, institution, qrDataUrl }) => (
  <div
    className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border print:shadow-none mx-auto flex flex-col justify-between text-slate-800 select-none"
    style={{ backgroundColor: palette.paperBg, borderColor: `${palette.goldFoil}70` }}
  >
    {/* Inner museum hairline frame */}
    <div
      className="absolute inset-1.5 rounded-xl border pointer-events-none z-20"
      style={{ borderColor: `${palette.goldFoil}45` }}
    />

    {/* Patterned Islamic Header */}
    <div
      className="text-white text-center pt-3 pb-3 px-4 relative overflow-hidden shrink-0"
      style={{ background: `linear-gradient(135deg, ${palette.headerStart}, ${palette.headerEnd})` }}
    >
      <PatternLayer kind={patternKind} stroke={palette.goldFoil} opacity={0.2} />
      <div className="relative z-10">
        <p className="text-[7.5px] uppercase tracking-[0.2em] font-semibold" style={{ color: palette.goldFoil }}>
          OFFICIAL VERIFICATION
        </p>
        <h4 className="text-[11.5px] font-bold tracking-wide mt-0.5">জরুরি নির্দেশনাবলী</h4>
      </div>
      <div
        className="absolute bottom-0 inset-x-0 h-[2px]"
        style={{ background: `linear-gradient(90deg, transparent, ${palette.goldFoil}, transparent)` }}
      />
    </div>

    {/* Body with centered Rub el Hizb watermark */}
    <div className="p-4 flex-1 flex flex-col relative">
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <RubElHizbWatermark color={palette.primary} opacity={0.055} size={156} />
      </div>

      <ul className="text-[9.2px] text-slate-700 space-y-1.5 list-none relative z-10">
        {meta.instructions.map((line, i) => (
          <li key={i} className="flex gap-1.5 leading-snug">
            <span className="font-bold shrink-0 tabular-nums" style={{ color: palette.primary }}>
              {['১.', '২.', '৩.', '৪.'][i] || '✦'}
            </span>
            <span>{line}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-3 flex flex-col items-center shrink-0 relative z-10">
        <OrnamentalDivider color={palette.goldFoil} className="w-3/4 flex items-center gap-2 mb-2" />
        <QrBlock qrDataUrl={qrDataUrl} accentColor={palette.primary} goldColor={palette.goldFoil} />
      </div>
    </div>

    {/* Signature & Institution Footer */}
    <div
      className="px-3.5 py-2.5 border-t flex justify-between items-end gap-2 relative z-10"
      style={{ backgroundColor: palette.surfaceTint, borderColor: palette.borderTint }}
    >
      <div className="text-left shrink-0">
        <div
          className="w-16 border-b mb-1 h-4 flex items-end justify-center"
          style={{ borderColor: palette.primary }}
        >
          {meta.signatureUrl && isSafeClientUrl(meta.signatureUrl, true) && (
            <img
              src={meta.signatureUrl}
              className="h-full object-contain"
              alt="Signature"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          )}
        </div>
        <p className="text-[7.5px] font-bold" style={{ color: palette.secondary }}>
          {meta.authorityLabel}
        </p>
      </div>
      <div className="text-right min-w-0">
        <p className="text-[8px] font-bold truncate" style={{ color: palette.primary }}>
          {institution?.name_en || institution?.name_bn}
        </p>
        <p className="text-[7px] text-slate-500 truncate">{institution?.website || institution?.email || ''}</p>
      </div>
    </div>

    <SecurityFriezeBand primary={palette.headerStart} accent={palette.goldFoil} height={9} />
  </div>
);

const HorizontalBackCard: React.FC<{
  palette: IdCardPalette;
  patternKind: IslamicPatternKind;
  meta: IdCardNormalizedData;
  institution: DocumentTemplateSharedProps['institution'];
  qrDataUrl: string;
  styleVariant: 'samarkand' | 'ribbon';
}> = ({ palette, patternKind, meta, institution, qrDataUrl, styleVariant }) => (
  <div
    className="w-[340px] h-[215px] rounded-2xl relative overflow-hidden shadow-lg border print:shadow-none mx-auto flex flex-col justify-between text-slate-800 select-none"
    style={{ backgroundColor: palette.paperBg, borderColor: `${palette.goldFoil}70` }}
  >
    <div
      className="absolute inset-1 rounded-xl border pointer-events-none z-20"
      style={{ borderColor: `${palette.goldFoil}40` }}
    />

    {styleVariant === 'ribbon' && (
      <div
        className="absolute inset-y-0 left-0 w-3 overflow-hidden"
        style={{ background: `linear-gradient(180deg, ${palette.headerStart}, ${palette.headerEnd})` }}
      >
        <MashrabiyaLatticeOverlay stroke={palette.goldFoil} opacity={0.3} />
        <div className="absolute inset-y-0 right-0 w-[1.5px]" style={{ backgroundColor: palette.goldFoil }} />
      </div>
    )}

    <div
      className={`text-white py-2 px-4 flex items-center justify-between relative overflow-hidden shrink-0 ${
        styleVariant === 'ribbon' ? 'pl-5' : ''
      }`}
      style={{ background: `linear-gradient(125deg, ${palette.headerStart}, ${palette.headerEnd})` }}
    >
      <PatternLayer kind={patternKind} stroke={palette.goldFoil} opacity={0.2} />
      <h4 className="text-[10px] font-bold tracking-wide relative z-10">জরুরি নির্দেশনাবলী ও ভেরিফিকেশন</h4>
      <span
        className="text-[7.5px] font-bold px-2 py-0.5 rounded-xs uppercase tracking-wider relative z-10 border"
        style={{
          backgroundColor: palette.badgeBg,
          color: palette.badgeText,
          borderColor: `${palette.goldFoil}90`,
        }}
      >
        {meta.roleBadgeEn}
      </span>
      <div
        className="absolute bottom-0 inset-x-0 h-[1.5px]"
        style={{ background: `linear-gradient(90deg, transparent, ${palette.goldFoil}, transparent)` }}
      />
    </div>

    <div
      className={`px-4 py-2 flex-1 flex items-center gap-3 relative ${
        styleVariant === 'ribbon' ? 'pl-5' : ''
      }`}
    >
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <RubElHizbWatermark color={palette.primary} opacity={0.05} size={112} />
      </div>
      <ul className="text-[8.3px] text-slate-700 space-y-1 list-none flex-1 relative z-10">
        {meta.instructions.map((line, i) => (
          <li key={i} className="flex gap-1 leading-snug">
            <span className="font-bold shrink-0 tabular-nums" style={{ color: palette.primary }}>
              {['১.', '২.', '৩.', '৪.'][i] || '✦'}
            </span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
      <div className="shrink-0 relative z-10">
        <QrBlock qrDataUrl={qrDataUrl} accentColor={palette.primary} goldColor={palette.goldFoil} compact />
      </div>
    </div>

    <div
      className={`px-4 py-1.5 border-t flex justify-between items-end gap-2 relative z-10 ${
        styleVariant === 'ribbon' ? 'pl-5' : ''
      }`}
      style={{ backgroundColor: palette.surfaceTint, borderColor: palette.borderTint }}
    >
      <div className="text-left shrink-0">
        <div
          className="w-16 border-b mb-0.5 h-3.5 flex items-end justify-center"
          style={{ borderColor: palette.primary }}
        >
          {meta.signatureUrl && isSafeClientUrl(meta.signatureUrl, true) && (
            <img
              src={meta.signatureUrl}
              className="h-full object-contain"
              alt="Signature"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          )}
        </div>
        <p className="text-[7px] font-bold" style={{ color: palette.secondary }}>
          {meta.authorityLabel}
        </p>
      </div>
      <div className="text-right min-w-0">
        <p className="text-[7.8px] font-bold truncate" style={{ color: palette.primary }}>
          {institution?.name_en || institution?.name_bn}
        </p>
        <p className="text-[6.8px] text-slate-500 truncate">
          {institution?.address_bn || institution?.website || ''}
        </p>
      </div>
    </div>

    <SecurityFriezeBand primary={palette.headerStart} accent={palette.goldFoil} height={7} />
  </div>
);

export const IdCardTemplates: React.FC<IdCardTemplatesProps> = ({
  documentType,
  data,
  institution,
  isMadrasa,
  qrDataUrl,
  validPhotoUrl,
  onPhotoError,
  templateOverride,
  useBrandColorsOverride,
  primaryColorOverride,
  secondaryColorOverride,
  accentColorOverride,
}) => {
  const templateId = resolveRoleIdCardTemplateId(documentType, institution, templateOverride);
  const templateMeta = getIdCardTemplateMeta(templateId);
  const palette = resolveIdCardPalette(templateId, institution, {
    useBrandColors: useBrandColorsOverride,
    primaryColor: primaryColorOverride,
    secondaryColor: secondaryColorOverride,
    accentColor: accentColorOverride,
  });
  const meta = extractIdCardData(documentType, data, institution, isMadrasa);
  const rawLogo = institution?.logo_url || '';
  const logoUrl = rawLogo && isSafeClientUrl(rawLogo, true) ? rawLogo : '';
  const safePhotoUrl = validPhotoUrl && isSafeClientUrl(validPhotoUrl, true) ? validPhotoUrl : '';

  // 1. ROYAL EMERALD MIHRAB (Vertical Deep Emerald + Gold Girih + Double Mihrab Crest)
  if (templateId === 'emerald_arch') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[540px] min-w-[540px] mx-auto select-none">
        <div
          className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border text-white print:shadow-none mx-auto flex flex-col"
          style={{
            background: `linear-gradient(160deg, ${palette.headerStart} 0%, ${palette.headerEnd} 100%)`,
            borderColor: `${palette.goldFoil}80`,
          }}
        >
          <GirihStarOverlay stroke={palette.goldFoil} opacity={0.17} scale={42} />

          {/* Inner Gold-Foil Hairline Frame */}
          <div
            className="absolute inset-1.5 rounded-xl border pointer-events-none z-20"
            style={{ borderColor: `${palette.goldFoil}55` }}
          />

          {/* Top Ivory Arch Crest with Double Gold Rim */}
          <div
            className="relative z-10 pt-2.5 pb-6 px-3.5 text-center shadow-xs overflow-hidden shrink-0"
            style={{
              backgroundColor: palette.paperBg,
              borderBottomLeftRadius: '52% 26px',
              borderBottomRightRadius: '52% 26px',
              borderBottom: `2.5px solid ${palette.goldFoil}`,
            }}
          >
            <GirihStarOverlay stroke={palette.primary} opacity={0.055} scale={34} />
            <div className="relative z-10 flex flex-col items-center text-center">
              <IdCardLogoBadge
                logoUrl={logoUrl}
                institutionName={institution?.name_bn}
                palette={palette}
                sizeClass="w-8 h-8"
                roundedClass="rounded-full"
                className="mb-1"
              />
              <h3
                className="font-bold text-[10.8px] leading-tight text-center w-full px-1 line-clamp-2"
                style={{ color: palette.primary }}
              >
                {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
              </h3>
              <p className="text-[7px] uppercase tracking-[0.16em] font-semibold mt-0.5 text-center" style={{ color: palette.accent }}>
                {meta.roleBadgeBn}
              </p>
            </div>
          </div>

          {/* Mihrab Photo Frame & Identity Block */}
          <div className="relative z-10 -mt-5 flex flex-col items-center px-4 flex-1">
            <div className="relative">
              <div
                className="p-[2.5px] rounded-t-[44px] rounded-b-xl shadow-md"
                style={{
                  background: `linear-gradient(155deg, ${palette.goldFoil}, #fff7d6, ${palette.accent})`,
                }}
              >
                <PhotoFrame
                  validPhotoUrl={safePhotoUrl}
                  meta={meta}
                  onPhotoError={onPhotoError}
                  className="w-[84px] h-[94px] p-0.5 rounded-t-[41px] rounded-b-[10px] bg-white"
                  imgClassName="w-full h-full object-cover rounded-t-[38px] rounded-b-lg"
                  fallbackBg="#ecfdf5"
                />
              </div>
              <div className="absolute -bottom-2.5 inset-x-0 flex justify-center">
                <span
                  className="text-[8px] font-bold px-3 py-0.5 rounded-xs border shadow-xs uppercase tracking-widest"
                  style={{
                    backgroundColor: palette.badgeBg,
                    color: palette.badgeText,
                    borderColor: '#ffffff',
                  }}
                >
                  {meta.roleBadgeEn}
                </span>
              </div>
            </div>

            <div className="mt-3.5 text-center w-full">
              <h2 className="text-[15.5px] font-bold text-white leading-tight truncate">{meta.nameBn}</h2>
              <p className="text-[9.5px] font-medium truncate mt-0.5" style={{ color: palette.goldFoil }}>
                {meta.subtitle}
              </p>
              <OrnamentalDivider color={palette.goldFoil} className="w-4/5 mx-auto flex items-center gap-2 my-1.5" />

              <div
                className="rounded-xl p-2.5 border text-left grid grid-cols-2 gap-y-1.5 gap-x-2 text-[9px]"
                style={{
                  backgroundColor: 'rgba(2, 24, 18, 0.36)',
                  borderColor: `${palette.goldFoil}45`,
                }}
              >
                <div
                  className="col-span-2 flex items-center justify-between border-b pb-1"
                  style={{ borderColor: `${palette.goldFoil}35` }}
                >
                  <span className="text-white/75 text-[8.5px]">{meta.idLabel}</span>
                  <span className="font-bold font-mono tabular-nums tracking-wide" style={{ color: palette.goldFoil }}>
                    {meta.idValue}
                  </span>
                </div>
                {meta.fields.map((f, idx) => (
                  <div key={idx} className="flex flex-col min-w-0">
                    <span className="text-[7.5px] text-white/70">{f.label}</span>
                    <span
                      className="font-bold truncate tabular-nums"
                      style={{ color: f.highlight ? palette.goldFoil : '#ffffff' }}
                    >
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <SecurityFriezeBand primary={palette.secondary} accent={palette.goldFoil} height={10} />
        </div>

        <VerticalBackCard
          palette={palette}
          patternKind={templateMeta.patternKind}
          meta={meta}
          institution={institution}
          qrDataUrl={qrDataUrl}
        />
      </div>
    );
  }

  // 2. AL-ANDALUS GOLDEN GIRIH (Vertical Archival Ivory + Ottoman Star Header + Mihrab Arch Wave + Corner Flourishes)
  if (templateId === 'golden_crescent') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[540px] min-w-[540px] mx-auto select-none">
        <div
          className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border print:shadow-none mx-auto flex flex-col"
          style={{ backgroundColor: palette.paperBg, borderColor: palette.goldFoil }}
        >
          <GirihStarOverlay stroke={palette.accent} opacity={0.055} scale={38} />
          <GeometricCornerFlourishes color={palette.accent} opacity={0.55} />

          {/* Archival Emerald-Bronze Header with 12-Point Ottoman Lattice & Pointed Mihrab Wave */}
          <div
            className="pt-2.5 pb-9 px-3.5 text-center text-white relative overflow-hidden shrink-0"
            style={{
              background: `linear-gradient(135deg, ${palette.headerStart} 0%, ${palette.primary} 55%, ${palette.headerEnd} 100%)`,
            }}
          >
            <OttomanStarOverlay stroke={palette.goldFoil} opacity={0.22} />
            <div className="relative z-10 flex flex-col items-center text-center">
              <IdCardLogoBadge
                logoUrl={logoUrl}
                institutionName={institution?.name_bn}
                palette={palette}
                sizeClass="w-7 h-7"
                roundedClass="rounded-full"
                onDark
              />
              <h3 className="text-[10.5px] font-bold leading-tight text-center w-full line-clamp-2 mt-1">
                {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
              </h3>
              <p className="text-[7px] font-semibold tracking-widest uppercase mt-0.5 text-center" style={{ color: palette.goldFoil }}>
                {meta.roleBadgeBn}
              </p>
            </div>
            <MihrabArchWave fill={palette.paperBg} stroke={palette.goldFoil} />
          </div>

          {/* Centered Medallion Portrait & Structured Archival Grid */}
          <div className="-mt-8 relative z-10 flex flex-col items-center px-4 flex-1">
            <div className="absolute top-16 inset-x-0 flex justify-center pointer-events-none">
              <RubElHizbWatermark color={palette.accent} opacity={0.07} size={148} />
            </div>

            <div
              className="p-[2.5px] rounded-full shadow-md relative z-10"
              style={{ background: `linear-gradient(135deg, ${palette.goldFoil}, ${palette.primary}, ${palette.goldFoil})` }}
            >
              <PhotoFrame
                validPhotoUrl={safePhotoUrl}
                meta={meta}
                onPhotoError={onPhotoError}
                className="w-[86px] h-[86px] p-0.5 rounded-full bg-white"
                imgClassName="w-full h-full object-cover rounded-full"
                fallbackBg="#fef3c7"
              />
            </div>

            <span
              className="-mt-2.5 relative z-20 text-[8px] font-bold px-3 py-0.5 rounded-xs text-white shadow-xs uppercase tracking-widest border border-white/80"
              style={{ backgroundColor: palette.badgeBg, color: palette.badgeText }}
            >
              {meta.roleBadgeEn}
            </span>

            <h2 className="text-[15px] font-bold text-slate-900 mt-2 leading-tight text-center truncate w-full relative z-10">
              {meta.nameBn}
            </h2>
            <p
              className="text-[9px] font-semibold truncate w-full text-center relative z-10"
              style={{ color: palette.primary }}
            >
              {meta.subtitle}
            </p>
            <OrnamentalDivider color={palette.accent} className="w-3/4 flex items-center gap-2 my-1 relative z-10" />

            <div
              className="w-full mt-1 rounded-xl p-2.5 border text-[9px] space-y-1.5 relative z-10"
              style={{ backgroundColor: `${palette.surfaceTint}eb`, borderColor: palette.borderTint }}
            >
              <div className="flex justify-between items-center pb-1 border-b" style={{ borderColor: palette.borderTint }}>
                <span className="text-slate-500 font-semibold">{meta.idLabel}</span>
                <span className="font-bold font-mono tabular-nums" style={{ color: palette.primary }}>
                  {meta.idValue}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                {meta.fields.map((f, idx) => (
                  <div key={idx} className="min-w-0">
                    <span className="text-[7.5px] text-slate-500 block">{f.label}</span>
                    <span
                      className="font-bold block truncate tabular-nums"
                      style={{ color: f.highlight ? '#9f1239' : '#0f172a' }}
                    >
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <SecurityFriezeBand primary={palette.primary} accent={palette.goldFoil} height={11} />
        </div>

        <VerticalBackCard
          palette={palette}
          patternKind={templateMeta.patternKind}
          meta={meta}
          institution={institution}
          qrDataUrl={qrDataUrl}
        />
      </div>
    );
  }

  // 3. CORDOBA RUBY & GOLD ARCH (Vertical Burgundy-Ruby Mashrabiya Lattice + Mihrab Photo Frame)
  if (templateId === 'sunset_coral') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[540px] min-w-[540px] mx-auto select-none">
        <div
          className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border print:shadow-none mx-auto flex flex-col"
          style={{ backgroundColor: palette.paperBg, borderColor: `${palette.goldFoil}80` }}
        >
          <div
            className="absolute inset-1.5 rounded-xl border pointer-events-none z-20"
            style={{ borderColor: `${palette.goldFoil}45` }}
          />

          {/* Cordoba Ruby Header with Mashrabiya Lattice & Mihrab Arch Wave */}
          <div
            className="min-h-[124px] relative px-3.5 pt-2.5 pb-9 text-center text-white overflow-hidden shrink-0"
            style={{ background: `linear-gradient(135deg, ${palette.headerStart}, ${palette.headerEnd})` }}
          >
            <MashrabiyaLatticeOverlay stroke={palette.goldFoil} opacity={0.22} />
            <div className="flex flex-col items-center text-center relative z-10">
              <IdCardLogoBadge
                logoUrl={logoUrl}
                institutionName={institution?.name_bn}
                palette={palette}
                sizeClass="w-7 h-7"
                roundedClass="rounded-lg"
                onDark
              />
              <h3 className="text-[10.5px] font-bold leading-tight text-center w-full line-clamp-2 mt-1">
                {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
              </h3>
              <p className="text-[7px] truncate max-w-full text-center mt-0.5" style={{ color: palette.goldFoil }}>
                {institution?.name_en || meta.roleBadgeBn}
              </p>
            </div>
            <MihrabArchWave fill={palette.paperBg} stroke={palette.goldFoil} />
          </div>

          <div className="-mt-9 relative z-10 flex flex-col items-center px-4 flex-1">
            <div className="absolute top-16 inset-x-0 flex justify-center pointer-events-none">
              <RubElHizbWatermark color={palette.primary} opacity={0.055} size={145} />
            </div>

            <div
              className="p-[2.5px] rounded-t-[34px] rounded-b-xl shadow-md relative z-10"
              style={{ background: `linear-gradient(140deg, ${palette.goldFoil}, ${palette.primary})` }}
            >
              <PhotoFrame
                validPhotoUrl={safePhotoUrl}
                meta={meta}
                onPhotoError={onPhotoError}
                className="w-[82px] h-[92px] p-0.5 rounded-t-[31px] rounded-b-[10px] bg-white"
                imgClassName="w-full h-full object-cover rounded-t-[29px] rounded-b-lg"
                fallbackBg="#fdf2f4"
              />
            </div>

            <div className="mt-2 text-center w-full relative z-10">
              <span
                className="inline-block text-[7.5px] font-bold px-2.5 py-0.5 rounded-xs uppercase tracking-widest mb-1"
                style={{ backgroundColor: palette.badgeBg, color: palette.badgeText }}
              >
                {meta.roleBadgeBn}
              </span>
              <h2 className="text-[15px] font-bold text-slate-900 leading-tight truncate">{meta.nameBn}</h2>
              <p className="text-[9px] text-slate-500 font-medium truncate">{meta.subtitle}</p>
            </div>

            <div className="w-full mt-2 grid grid-cols-2 gap-1.5 text-[8.8px] relative z-10">
              <div
                className="col-span-2 rounded-lg px-2.5 py-1.5 flex items-center justify-between text-white border"
                style={{
                  background: `linear-gradient(90deg, ${palette.headerStart}, ${palette.headerEnd})`,
                  borderColor: `${palette.goldFoil}60`,
                }}
              >
                <span className="font-medium text-white/90 text-[8.5px]">{meta.idLabel}</span>
                <span className="font-bold font-mono tabular-nums" style={{ color: palette.goldFoil }}>
                  {meta.idValue}
                </span>
              </div>
              {meta.fields.map((f, idx) => (
                <div
                  key={idx}
                  className="rounded-lg px-2 py-1 border min-w-0"
                  style={{ backgroundColor: palette.surfaceTint, borderColor: palette.borderTint }}
                >
                  <span className="text-[7.2px] text-slate-500 block">{f.label}</span>
                  <span
                    className="font-bold block truncate tabular-nums"
                    style={{ color: f.highlight ? palette.primary : '#0f172a' }}
                  >
                    {f.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <SecurityFriezeBand primary={palette.headerEnd} accent={palette.goldFoil} height={10} />
        </div>

        <VerticalBackCard
          palette={palette}
          patternKind={templateMeta.patternKind}
          meta={meta}
          institution={institution}
          qrDataUrl={qrDataUrl}
        />
      </div>
    );
  }

  // 4. OTTOMAN LAPIS & GOLD (Vertical Deep Lapis Navy + 12-Point Starburst + Architectural Gold Frame)
  if (templateId === 'sapphire_sky') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[540px] min-w-[540px] mx-auto select-none">
        <div
          className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border print:shadow-none mx-auto flex flex-col"
          style={{ backgroundColor: palette.paperBg, borderColor: `${palette.goldFoil}75` }}
        >
          <OttomanStarOverlay stroke={palette.primary} opacity={0.04} />
          <div
            className="absolute inset-1.5 rounded-xl border pointer-events-none z-20"
            style={{ borderColor: `${palette.goldFoil}45` }}
          />

          {/* Ottoman Lapis Geometric Header */}
          <div
            className="min-h-[122px] relative px-3.5 pt-2.5 pb-9 text-center text-white overflow-hidden shrink-0"
            style={{ background: `linear-gradient(145deg, ${palette.headerStart}, ${palette.headerEnd})` }}
          >
            <OttomanStarOverlay stroke={palette.goldFoil} opacity={0.22} />
            <div className="flex flex-col items-center text-center relative z-10">
              <IdCardLogoBadge
                logoUrl={logoUrl}
                institutionName={institution?.name_bn}
                palette={palette}
                sizeClass="w-7 h-7"
                roundedClass="rounded-lg"
                onDark
              />
              <h3 className="text-[10.5px] font-bold leading-tight text-center w-full line-clamp-2 mt-1">
                {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
              </h3>
              <p className="text-[7px] font-semibold tracking-wider text-center mt-0.5" style={{ color: palette.goldFoil }}>
                সেশন {institution?.current_session || toBengaliDigits(new Date().getFullYear())}
              </p>
            </div>
            {/* Pointed Ottoman Arch Cutout */}
            <svg
              viewBox="0 0 260 32"
              preserveAspectRatio="none"
              className="absolute bottom-0 inset-x-0 w-full h-8 pointer-events-none"
              aria-hidden="true"
            >
              <polygon points="0,32 0,14 130,30 260,14 260,32" fill={palette.paperBg} />
              <polyline points="0,14 130,30 260,14" fill="none" stroke={palette.goldFoil} strokeWidth="2" />
            </svg>
          </div>

          <div className="-mt-8 relative z-10 flex flex-col items-center px-4 flex-1">
            <div className="relative">
              <div
                className="p-[2.5px] rounded-xl shadow-md"
                style={{ background: `linear-gradient(135deg, ${palette.goldFoil}, ${palette.primary}, ${palette.goldFoil})` }}
              >
                <PhotoFrame
                  validPhotoUrl={safePhotoUrl}
                  meta={meta}
                  onPhotoError={onPhotoError}
                  className="w-[84px] h-[92px] p-0.5 rounded-[10px] bg-white"
                  imgClassName="w-full h-full object-cover rounded-lg"
                  fallbackBg="#eff4fc"
                />
              </div>
              <span
                className="absolute -bottom-2 left-1/2 -translate-x-1/2 text-[7.5px] font-bold px-2.5 py-0.5 rounded-xs uppercase tracking-widest shadow-xs whitespace-nowrap border"
                style={{
                  backgroundColor: palette.badgeBg,
                  color: palette.badgeText,
                  borderColor: palette.goldFoil,
                }}
              >
                {meta.roleBadgeEn}
              </span>
            </div>

            <h2 className="text-[15px] font-bold text-slate-900 mt-3.5 leading-tight text-center truncate w-full">
              {meta.nameBn}
            </h2>
            <p className="text-[9px] font-semibold truncate w-full text-center" style={{ color: palette.primary }}>
              {meta.subtitle}
            </p>
            <OrnamentalDivider color={palette.goldFoil} className="w-3/4 flex items-center gap-2 my-1" />

            <div className="w-full mt-1 space-y-1.5 text-[9px]">
              <div
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border"
                style={{ backgroundColor: palette.surfaceTint, borderColor: palette.borderTint }}
              >
                <span className="text-slate-600 font-semibold text-[8.5px]">{meta.idLabel}</span>
                <span className="font-bold font-mono tabular-nums" style={{ color: palette.primary }}>
                  {meta.idValue}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {meta.fields.map((f, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg px-2 py-1 bg-white border min-w-0"
                    style={{ borderColor: palette.borderTint }}
                  >
                    <span className="text-[7.2px] text-slate-500 block">{f.label}</span>
                    <span
                      className="font-bold block truncate tabular-nums"
                      style={{ color: f.highlight ? '#b91c1c' : '#0f172a' }}
                    >
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <SecurityFriezeBand primary={palette.secondary} accent={palette.goldFoil} height={10} />
        </div>

        <VerticalBackCard
          palette={palette}
          patternKind={templateMeta.patternKind}
          meta={meta}
          institution={institution}
          qrDataUrl={qrDataUrl}
        />
      </div>
    );
  }

  // 5. SAMARKAND TURQUOISE LANDSCAPE (Horizontal 340x215 + Girih Banner + Mihrab Portrait + Frieze)
  if (templateId === 'aurora_landscape') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[700px] min-w-[700px] mx-auto select-none">
        <div
          className="w-[340px] h-[215px] rounded-2xl relative overflow-hidden shadow-lg border print:shadow-none mx-auto flex flex-col"
          style={{ backgroundColor: palette.paperBg, borderColor: `${palette.goldFoil}75` }}
        >
          <div
            className="absolute inset-1 rounded-xl border pointer-events-none z-20"
            style={{ borderColor: `${palette.goldFoil}40` }}
          />

          {/* Samarkand Girih Top Banner */}
          <div
            className="px-2.5 py-2 text-white grid grid-cols-[58px_1fr_58px] items-center gap-1 relative overflow-hidden shrink-0"
            style={{ background: `linear-gradient(120deg, ${palette.headerStart}, ${palette.headerEnd})` }}
          >
            <GirihStarOverlay stroke={palette.goldFoil} opacity={0.22} scale={36} />
            <div className="flex items-center justify-start relative z-10">
              <IdCardLogoBadge
                logoUrl={logoUrl}
                institutionName={institution?.name_bn}
                palette={palette}
                sizeClass="w-8 h-8"
                roundedClass="rounded-lg"
                onDark
              />
            </div>
            <div className="min-w-0 text-center relative z-10 px-0.5">
              <h3 className="text-[10.2px] font-bold leading-tight line-clamp-2 text-center">
                {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
              </h3>
              <p className="text-[6.8px] truncate text-center" style={{ color: palette.goldFoil }}>
                {institution?.name_en || meta.roleBadgeBn}
              </p>
            </div>
            <div className="flex items-center justify-end relative z-10">
              <span
                className="text-[6.8px] font-bold px-1.5 py-0.5 rounded-xs uppercase tracking-wider whitespace-nowrap border"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  borderColor: `${palette.goldFoil}90`,
                  color: '#ffffff',
                }}
              >
                {meta.roleBadgeEn}
              </span>
            </div>
            <div
              className="absolute bottom-0 inset-x-0 h-[2px]"
              style={{ background: `linear-gradient(90deg, transparent, ${palette.goldFoil}, transparent)` }}
            />
          </div>

          {/* Horizontal Body with Rub el Hizb Watermark */}
          <div className="flex-1 px-3.5 py-2.5 flex items-center gap-3 relative">
            <div className="absolute right-2 bottom-1 pointer-events-none">
              <RubElHizbWatermark color={palette.primary} opacity={0.06} size={110} />
            </div>

            <div className="shrink-0 flex flex-col items-center relative z-10">
              <div
                className="p-[2px] rounded-t-[28px] rounded-b-lg shadow-sm"
                style={{ background: `linear-gradient(145deg, ${palette.goldFoil}, ${palette.primary})` }}
              >
                <PhotoFrame
                  validPhotoUrl={safePhotoUrl}
                  meta={meta}
                  onPhotoError={onPhotoError}
                  className="w-[72px] h-[86px] p-0.5 rounded-t-[26px] rounded-b-md bg-white"
                  imgClassName="w-full h-full object-cover rounded-t-[24px] rounded-b-sm"
                  fallbackBg="#eef8f7"
                />
              </div>
              <span
                className="mt-1.5 text-[7.5px] font-mono font-bold px-2 py-0.5 rounded-xs tabular-nums border"
                style={{
                  backgroundColor: palette.surfaceTint,
                  color: palette.primary,
                  borderColor: palette.borderTint,
                }}
              >
                {meta.idValue}
              </span>
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-center relative z-10">
              <h2 className="text-[14px] font-bold text-slate-900 leading-tight truncate">{meta.nameBn}</h2>
              <p className="text-[8.8px] font-semibold truncate" style={{ color: palette.primary }}>
                {meta.subtitle}
              </p>
              <OrnamentalDivider color={palette.goldFoil} className="w-full flex items-center gap-1.5 my-1" />

              <div className="grid grid-cols-2 gap-1.5 text-[8.3px]">
                {meta.fields.map((f, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg px-2 py-1 border min-w-0"
                    style={{ backgroundColor: `${palette.surfaceTint}e0`, borderColor: palette.borderTint }}
                  >
                    <span className="text-[6.8px] text-slate-500 block">{f.label}</span>
                    <span
                      className="font-bold block truncate tabular-nums"
                      style={{ color: f.highlight ? '#b91c1c' : '#0f172a' }}
                    >
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <SecurityFriezeBand primary={palette.headerStart} accent={palette.goldFoil} height={8} />
        </div>

        <HorizontalBackCard
          palette={palette}
          patternKind={templateMeta.patternKind}
          meta={meta}
          institution={institution}
          qrDataUrl={qrDataUrl}
          styleVariant="samarkand"
        />
      </div>
    );
  }

  // 6. MADINA GOLDEN RIBBON (Horizontal 340x215 + Gold Mashrabiya Left Ribbon + Ivory Archival Canvas)
  return (
    <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[700px] min-w-[700px] mx-auto select-none">
      <div
        className="w-[340px] h-[215px] rounded-2xl relative overflow-hidden shadow-lg border print:shadow-none mx-auto flex flex-col"
        style={{ backgroundColor: palette.paperBg, borderColor: `${palette.goldFoil}80` }}
      >
        <div className="flex-1 flex min-h-0 relative">
          {/* Left Gold-Embossed Mashrabiya Vertical Ribbon */}
          <div
            className="w-[100px] shrink-0 flex flex-col items-center justify-between py-2.5 px-2 text-white relative overflow-hidden"
            style={{ background: `linear-gradient(180deg, ${palette.headerStart}, ${palette.headerEnd})` }}
          >
            <MashrabiyaLatticeOverlay stroke={palette.goldFoil} opacity={0.26} />
            <div className="absolute inset-y-0 right-0 w-[2px]" style={{ backgroundColor: palette.goldFoil }} />

            <span
              className="relative z-10 text-[7.2px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-xs border"
              style={{
                backgroundColor: 'rgba(0,0,0,0.25)',
                borderColor: `${palette.goldFoil}85`,
                color: palette.goldFoil,
              }}
            >
              {meta.roleBadgeEn}
            </span>

            <div
              className="relative z-10 p-[2px] rounded-t-[26px] rounded-b-lg shadow-md"
              style={{ background: `linear-gradient(145deg, ${palette.goldFoil}, #fff7d6, ${palette.accent})` }}
            >
              <PhotoFrame
                validPhotoUrl={safePhotoUrl}
                meta={meta}
                onPhotoError={onPhotoError}
                className="w-[70px] h-[82px] p-0.5 rounded-t-[24px] rounded-b-md bg-white"
                imgClassName="w-full h-full object-cover rounded-t-[22px] rounded-b-sm"
                fallbackBg="#faf6ec"
              />
            </div>

            <span
              className="relative z-10 text-[7.2px] font-mono font-bold truncate max-w-full tabular-nums"
              style={{ color: palette.goldFoil }}
            >
              {meta.idValue}
            </span>
          </div>

          {/* Right Ivory Archival Canvas */}
          <div className="flex-1 min-w-0 p-2.5 flex flex-col justify-between relative">
            <div className="absolute right-1.5 bottom-1 pointer-events-none">
              <RubElHizbWatermark color={palette.accent} opacity={0.07} size={104} />
            </div>

            <div
              className="flex items-center justify-center gap-2 pb-1.5 border-b relative z-10"
              style={{ borderColor: palette.borderTint }}
            >
              <IdCardLogoBadge
                logoUrl={logoUrl}
                institutionName={institution?.name_bn}
                palette={palette}
                sizeClass="w-7 h-7"
                roundedClass="rounded-full"
              />
              <div className="min-w-0 text-center">
                <h3 className="text-[10px] font-bold leading-tight line-clamp-2 text-center" style={{ color: palette.primary }}>
                  {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
                </h3>
                <p className="text-[7px] font-semibold truncate text-center" style={{ color: palette.accent }}>
                  {meta.roleBadgeBn}
                </p>
              </div>
            </div>

            <div className="my-0.5 relative z-10">
              <h2 className="text-[14px] font-bold text-slate-900 leading-tight truncate">{meta.nameBn}</h2>
              <p className="text-[8.8px] font-semibold truncate" style={{ color: palette.accent }}>
                {meta.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[8.2px] relative z-10">
              {meta.fields.map((f, idx) => (
                <div
                  key={idx}
                  className="rounded-lg px-2 py-1 border min-w-0"
                  style={{ backgroundColor: `${palette.surfaceTint}e5`, borderColor: palette.borderTint }}
                >
                  <span className="text-[6.8px] text-slate-500 block">{f.label}</span>
                  <span
                    className="font-bold block truncate tabular-nums"
                    style={{ color: f.highlight ? '#9f1239' : '#0f172a' }}
                  >
                    {f.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <SecurityFriezeBand primary={palette.headerStart} accent={palette.goldFoil} height={8} />
      </div>

      <HorizontalBackCard
        palette={palette}
        patternKind={templateMeta.patternKind}
        meta={meta}
        institution={institution}
        qrDataUrl={qrDataUrl}
        styleVariant="ribbon"
      />
    </div>
  );
};
