import React from 'react';
import { User, QrCode } from 'lucide-react';
import { IdCardTemplateId } from '../../../types';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { toBengaliDigits } from '../../../services/documentEngine';
import { ModestGenderAvatarSvg } from '../EmployeeAvatar';
import { DocumentTemplateSharedProps, ISLAMIC_PATTERN_BG } from './documentRendererHelpers';
import {
  extractIdCardData,
  IdCardNormalizedData,
  IdCardPalette,
  resolveIdCardPalette,
  resolveIdCardTemplateId,
} from './idCardTemplateCatalog';

export interface IdCardTemplatesProps extends DocumentTemplateSharedProps {
  templateOverride?: IdCardTemplateId;
  useBrandColorsOverride?: boolean;
  primaryColorOverride?: string;
  secondaryColorOverride?: string;
  accentColorOverride?: string;
}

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

const QrBlock: React.FC<{ qrDataUrl: string; accentColor: string; compact?: boolean }> = ({
  qrDataUrl,
  accentColor,
  compact = false,
}) => (
  <div
    className="inline-flex flex-col items-center rounded-lg p-1 bg-white border"
    style={{ borderColor: `${accentColor}40` }}
  >
    {qrDataUrl ? (
      <img
        src={qrDataUrl}
        alt="QR Verify"
        className={compact ? 'w-12 h-12 object-contain' : 'w-14 h-14 object-contain'}
      />
    ) : (
      <QrCode className={compact ? 'w-11 h-11 text-slate-700' : 'w-12 h-12 text-slate-700'} />
    )}
    <span
      className="text-[6px] font-mono font-bold tracking-wider uppercase mt-0.5 leading-none"
      style={{ color: accentColor }}
    >
      SCAN VERIFY
    </span>
  </div>
);

const VerticalBackCard: React.FC<{
  palette: IdCardPalette;
  meta: IdCardNormalizedData;
  institution: DocumentTemplateSharedProps['institution'];
  qrDataUrl: string;
  patterned?: boolean;
}> = ({ palette, meta, institution, qrDataUrl, patterned = true }) => (
  <div className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-200 bg-white print:shadow-none mx-auto flex flex-col justify-between text-slate-800">
    <div
      className="text-white text-center py-2.5 px-3 relative"
      style={{
        background: `linear-gradient(135deg, ${palette.headerStart}, ${palette.headerEnd})`,
        backgroundImage: patterned
          ? `${ISLAMIC_PATTERN_BG}, linear-gradient(135deg, ${palette.headerStart}, ${palette.headerEnd})`
          : undefined,
      }}
    >
      <h4 className="text-[11px] font-bold tracking-wider">জরুরি নির্দেশনাবলী</h4>
      <div
        className="h-1 w-12 mx-auto mt-1 rounded-full"
        style={{ backgroundColor: palette.accent }}
      />
    </div>

    <div className="p-4 flex-1 flex flex-col">
      <ul className="text-[9.5px] text-slate-700 space-y-1.5 list-none">
        {meta.instructions.map((line, i) => (
          <li key={i} className="flex gap-1.5 leading-snug">
            <span className="font-bold shrink-0" style={{ color: palette.primary }}>
              {['১.', '২.', '৩.', '৪.'][i] || '•'}
            </span>
            <span>{line}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-3 flex flex-col items-center shrink-0">
        <QrBlock qrDataUrl={qrDataUrl} accentColor={palette.primary} />
      </div>
    </div>

    <div
      className="p-3 pt-3.5 border-t flex justify-between items-end gap-2"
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
        <p className="text-[8px] font-bold" style={{ color: palette.secondary }}>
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
  </div>
);

const HorizontalBackCard: React.FC<{
  palette: IdCardPalette;
  meta: IdCardNormalizedData;
  institution: DocumentTemplateSharedProps['institution'];
  qrDataUrl: string;
  styleVariant: 'aurora' | 'ribbon';
}> = ({ palette, meta, institution, qrDataUrl, styleVariant }) => (
  <div className="w-[340px] h-[215px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-200 bg-white print:shadow-none mx-auto flex flex-col justify-between text-slate-800">
    {styleVariant === 'ribbon' && (
      <div
        className="absolute inset-y-0 left-0 w-2.5"
        style={{ background: `linear-gradient(180deg, ${palette.headerStart}, ${palette.headerEnd})` }}
      />
    )}
    <div
      className={`text-white py-2 px-4 flex items-center justify-between ${styleVariant === 'ribbon' ? 'pl-5' : ''}`}
      style={{ background: `linear-gradient(135deg, ${palette.headerStart}, ${palette.headerEnd})` }}
    >
      <h4 className="text-[10px] font-bold tracking-wide">জরুরি নির্দেশনাবলী ও ভেরিফিকেশন</h4>
      <span
        className="text-[8px] font-bold px-2 py-0.5 rounded-full"
        style={{ backgroundColor: palette.accent, color: palette.badgeText }}
      >
        {meta.roleBadgeEn}
      </span>
    </div>

    <div className={`px-4 py-2.5 flex-1 flex items-center gap-3 ${styleVariant === 'ribbon' ? 'pl-5' : ''}`}>
      <ul className="text-[8.5px] text-slate-700 space-y-1 list-none flex-1">
        {meta.instructions.map((line, i) => (
          <li key={i} className="flex gap-1 leading-snug">
            <span className="font-bold shrink-0" style={{ color: palette.primary }}>
              {['১.', '২.', '৩.', '৪.'][i] || '•'}
            </span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
      <div className="shrink-0">
        <QrBlock qrDataUrl={qrDataUrl} accentColor={palette.primary} compact />
      </div>
    </div>

    <div
      className={`px-4 py-2 border-t flex justify-between items-end gap-2 ${styleVariant === 'ribbon' ? 'pl-5' : ''}`}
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
        <p className="text-[7.5px] font-bold" style={{ color: palette.secondary }}>
          {meta.authorityLabel}
        </p>
      </div>
      <div className="text-right min-w-0">
        <p className="text-[8px] font-bold truncate" style={{ color: palette.primary }}>
          {institution?.name_en || institution?.name_bn}
        </p>
        <p className="text-[7px] text-slate-500 truncate">
          {institution?.address_bn || institution?.website || ''}
        </p>
      </div>
    </div>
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
  const templateId = resolveIdCardTemplateId(templateOverride || institution?.id_card_template);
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

  // 1. EMERALD ARCH (Vertical Classic Vibrant)
  if (templateId === 'emerald_arch') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[540px] min-w-[540px] mx-auto">
        <div
          className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-200 text-white print:shadow-none mx-auto"
          style={{
            background: `linear-gradient(155deg, ${palette.headerStart}, ${palette.headerEnd})`,
            backgroundImage: `${ISLAMIC_PATTERN_BG}, linear-gradient(155deg, ${palette.headerStart}, ${palette.headerEnd})`,
          }}
        >
          <div className="absolute top-0 inset-x-0 h-[138px] bg-white rounded-b-[50%] shadow-sm flex flex-col items-center pt-3 z-0">
            {logoUrl && (
              <img
                src={logoUrl}
                alt="Logo"
                className="w-10 h-10 object-contain drop-shadow-xs mb-1"
                referrerPolicy="no-referrer"
                onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
              />
            )}
            <h3
              className="font-bold text-[11.5px] leading-tight text-center px-4 line-clamp-2"
              style={{ color: palette.primary }}
            >
              {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
            </h3>
          </div>

          <div className="relative z-10 pt-[112px] flex flex-col items-center">
            <div className="relative">
              <PhotoFrame
                validPhotoUrl={safePhotoUrl}
                meta={meta}
                onPhotoError={onPhotoError}
                className="w-24 h-28 p-1 rounded-t-[40px] rounded-b-xl shadow-md border-2"
                imgClassName="w-full h-full object-cover rounded-t-[34px] rounded-b-lg"
                fallbackBg="#ecfdf5"
              />
              <div className="absolute -bottom-2.5 inset-x-0 flex justify-center">
                <span
                  className="text-[9px] font-bold px-3 py-0.5 rounded-full border border-white shadow-sm uppercase"
                  style={{ backgroundColor: palette.badgeBg, color: palette.badgeText }}
                >
                  {meta.roleBadgeEn}
                </span>
              </div>
            </div>

            <div className="mt-4 text-center px-4 w-full">
              <h2 className="text-[16px] font-bold text-white mb-0.5 leading-tight truncate">{meta.nameBn}</h2>
              <p className="text-[10px] text-white/85 font-medium mb-2.5 truncate">{meta.subtitle}</p>

              <div className="bg-white/15 backdrop-blur-xs rounded-xl p-2.5 border border-white/25 text-left grid grid-cols-2 gap-y-1.5 gap-x-2 text-[9.5px]">
                <div className="col-span-2 flex items-center justify-between border-b border-white/20 pb-1">
                  <span className="text-white/80">{meta.idLabel}:</span>
                  <span className="font-bold font-mono tabular-nums" style={{ color: '#fde68a' }}>
                    {meta.idValue}
                  </span>
                </div>
                {meta.fields.map((f, idx) => (
                  <div key={idx} className="flex flex-col min-w-0">
                    <span className="text-[8px] text-white/75">{f.label}</span>
                    <span className={`font-bold truncate tabular-nums ${f.highlight ? 'text-amber-200' : 'text-white'}`}>
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <VerticalBackCard palette={palette} meta={meta} institution={institution} qrDataUrl={qrDataUrl} />
      </div>
    );
  }

  // 2. GOLDEN CRESCENT HERITAGE (Vertical Ornate Madrasa/Heritage)
  if (templateId === 'golden_crescent') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[540px] min-w-[540px] mx-auto">
        <div
          className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border-2 print:shadow-none mx-auto flex flex-col"
          style={{ backgroundColor: '#fffdf7', borderColor: palette.accent }}
        >
          {/* Ornate Dual-Tone Header */}
          <div
            className="pt-3.5 pb-10 px-3 text-center text-white relative"
            style={{
              background: `linear-gradient(135deg, ${palette.headerStart} 0%, ${palette.primary} 65%, ${palette.headerEnd} 100%)`,
              backgroundImage: `${ISLAMIC_PATTERN_BG}, linear-gradient(135deg, ${palette.headerStart} 0%, ${palette.primary} 65%, ${palette.headerEnd} 100%)`,
              clipPath: 'polygon(0 0, 100% 0, 100% 78%, 50% 100%, 0 78%)',
            }}
          >
            <div className="flex items-center justify-center gap-2 mb-1">
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="w-8 h-8 object-contain rounded-full bg-white p-0.5 shadow-xs"
                  referrerPolicy="no-referrer"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              )}
              <h3 className="text-[11px] font-bold leading-tight text-left line-clamp-2 max-w-[175px]">
                {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
              </h3>
            </div>
            <p className="text-[8px] text-amber-200 font-semibold tracking-wide">{meta.roleBadgeBn}</p>
          </div>

          {/* Photo Overlapping Wave */}
          <div className="-mt-9 relative z-10 flex flex-col items-center px-4 flex-1">
            <div
              className="p-1 rounded-full shadow-md"
              style={{ background: `linear-gradient(135deg, ${palette.accent}, ${palette.primary})` }}
            >
              <PhotoFrame
                validPhotoUrl={safePhotoUrl}
                meta={meta}
                onPhotoError={onPhotoError}
                className="w-[88px] h-[88px] p-0.5 rounded-full bg-white"
                imgClassName="w-full h-full object-cover rounded-full"
                fallbackBg="#fef3c7"
              />
            </div>

            <span
              className="-mt-2.5 text-[8.5px] font-bold px-3 py-0.5 rounded-full text-white shadow-xs uppercase tracking-wider"
              style={{ backgroundColor: palette.accent }}
            >
              {meta.roleBadgeEn}
            </span>

            <h2 className="text-[15.5px] font-bold text-slate-900 mt-2 leading-tight text-center truncate w-full">
              {meta.nameBn}
            </h2>
            <p className="text-[9.5px] font-semibold truncate w-full text-center" style={{ color: palette.primary }}>
              {meta.subtitle}
            </p>

            <div
              className="w-full mt-2.5 rounded-xl p-2.5 border text-[9.5px] space-y-1.5"
              style={{ backgroundColor: palette.surfaceTint, borderColor: palette.borderTint }}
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
                    <span className="text-[8px] text-slate-500 block">{f.label}</span>
                    <span
                      className="font-bold block truncate tabular-nums"
                      style={{ color: f.highlight ? '#be123c' : '#1e293b' }}
                    >
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div
            className="h-3 w-full mt-auto"
            style={{ background: `linear-gradient(90deg, ${palette.primary}, ${palette.accent}, ${palette.primary})` }}
          />
        </div>

        <VerticalBackCard palette={palette} meta={meta} institution={institution} qrDataUrl={qrDataUrl} />
      </div>
    );
  }

  // 3. SUNSET CORAL MODERN (Vertical Vibrant Diagonal Wave)
  if (templateId === 'sunset_coral') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[540px] min-w-[540px] mx-auto">
        <div className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-200 bg-white print:shadow-none mx-auto flex flex-col">
          {/* Colorful Wave SVG Header */}
          <div
            className="h-[132px] relative px-4 pt-3.5 text-white"
            style={{ background: `linear-gradient(125deg, ${palette.headerStart}, ${palette.headerEnd})` }}
          >
            <div className="flex items-center gap-2 relative z-10">
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="w-9 h-9 object-contain rounded-xl bg-white p-1 shadow-xs shrink-0"
                  referrerPolicy="no-referrer"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              )}
              <div className="min-w-0">
                <h3 className="text-[11px] font-bold leading-tight line-clamp-2">
                  {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
                </h3>
                <p className="text-[8px] text-white/85 truncate">{institution?.name_en || ''}</p>
              </div>
            </div>
            <svg
              viewBox="0 0 260 44"
              className="absolute bottom-0 inset-x-0 w-full h-11"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0,26 C70,48 180,2 260,24 L260,44 L0,44 Z" fill="#ffffff" />
            </svg>
          </div>

          <div className="-mt-11 relative z-10 flex flex-col items-center px-4 flex-1">
            <div
              className="p-1 rounded-2xl shadow-md"
              style={{ background: `linear-gradient(135deg, ${palette.headerStart}, ${palette.headerEnd})` }}
            >
              <PhotoFrame
                validPhotoUrl={safePhotoUrl}
                meta={meta}
                onPhotoError={onPhotoError}
                className="w-[86px] h-[94px] p-0.5 rounded-xl bg-white"
                imgClassName="w-full h-full object-cover rounded-lg"
                fallbackBg="#fff1f2"
              />
            </div>

            <div className="mt-2 text-center w-full">
              <span
                className="inline-block text-[8.5px] font-bold px-2.5 py-0.5 rounded-full text-white uppercase tracking-wide mb-1"
                style={{ backgroundColor: palette.badgeBg }}
              >
                {meta.roleBadgeBn}
              </span>
              <h2 className="text-[15.5px] font-bold text-slate-900 leading-tight truncate">{meta.nameBn}</h2>
              <p className="text-[9.5px] text-slate-500 font-medium truncate">{meta.subtitle}</p>
            </div>

            <div className="w-full mt-2.5 grid grid-cols-2 gap-1.5 text-[9px]">
              <div
                className="col-span-2 rounded-lg px-2.5 py-1.5 flex items-center justify-between text-white"
                style={{ background: `linear-gradient(90deg, ${palette.headerStart}, ${palette.headerEnd})` }}
              >
                <span className="font-medium text-white/90">{meta.idLabel}</span>
                <span className="font-bold font-mono tabular-nums">{meta.idValue}</span>
              </div>
              {meta.fields.map((f, idx) => (
                <div
                  key={idx}
                  className="rounded-lg px-2 py-1 border min-w-0"
                  style={{ backgroundColor: palette.surfaceTint, borderColor: palette.borderTint }}
                >
                  <span className="text-[7.5px] text-slate-500 block">{f.label}</span>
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

          <div
            className="h-2.5 w-full mt-auto"
            style={{ background: `linear-gradient(90deg, ${palette.headerStart}, ${palette.headerEnd})` }}
          />
        </div>

        <VerticalBackCard palette={palette} meta={meta} institution={institution} qrDataUrl={qrDataUrl} patterned={false} />
      </div>
    );
  }

  // 4. SAPPHIRE SKY DYNAMIC (Vertical Geometric School/Cadet)
  if (templateId === 'sapphire_sky') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[540px] min-w-[540px] mx-auto">
        <div className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-200 bg-white print:shadow-none mx-auto flex flex-col">
          {/* Geometric Angled Top */}
          <div
            className="h-[120px] relative px-4 pt-3.5 text-white overflow-hidden"
            style={{ background: `linear-gradient(135deg, ${palette.secondary}, ${palette.headerStart}, ${palette.headerEnd})` }}
          >
            <div
              className="absolute -right-6 -top-6 w-24 h-24 rounded-full opacity-25"
              style={{ backgroundColor: palette.accent }}
            />
            <div className="flex items-center gap-2 relative z-10">
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="w-9 h-9 object-contain rounded-lg bg-white p-0.5 shadow-xs shrink-0"
                  referrerPolicy="no-referrer"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              )}
              <div className="min-w-0">
                <h3 className="text-[11px] font-bold leading-tight line-clamp-2">
                  {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
                </h3>
                <p className="text-[8px] text-sky-100 truncate">
                  সেশন {institution?.current_session || toBengaliDigits(new Date().getFullYear())}
                </p>
              </div>
            </div>
            <div
              className="absolute bottom-0 inset-x-0 h-5 bg-white"
              style={{ clipPath: 'polygon(0 100%, 100% 0, 100% 100%)' }}
            />
          </div>

          <div className="-mt-10 relative z-10 flex flex-col items-center px-4 flex-1">
            <div className="relative">
              <PhotoFrame
                validPhotoUrl={safePhotoUrl}
                meta={meta}
                onPhotoError={onPhotoError}
                className="w-[88px] h-[94px] p-1 rounded-2xl bg-white shadow-md border-2"
                imgClassName="w-full h-full object-cover rounded-xl"
                fallbackBg="#eff6ff"
              />
              <span
                className="absolute -bottom-2 left-1/2 -translate-x-1/2 text-[8px] font-bold px-2.5 py-0.5 rounded-md text-white uppercase shadow-xs whitespace-nowrap"
                style={{ backgroundColor: palette.badgeBg }}
              >
                {meta.roleBadgeEn}
              </span>
            </div>

            <h2 className="text-[15.5px] font-bold text-slate-900 mt-3.5 leading-tight text-center truncate w-full">
              {meta.nameBn}
            </h2>
            <p className="text-[9.5px] font-semibold truncate w-full text-center" style={{ color: palette.primary }}>
              {meta.subtitle}
            </p>

            <div className="w-full mt-2.5 space-y-1.5 text-[9.5px]">
              <div
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border"
                style={{ backgroundColor: palette.surfaceTint, borderColor: palette.borderTint }}
              >
                <span className="text-slate-600 font-semibold">{meta.idLabel}</span>
                <span className="font-bold font-mono tabular-nums" style={{ color: palette.primary }}>
                  {meta.idValue}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {meta.fields.map((f, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg px-2 py-1 bg-slate-50 border border-slate-200/80 min-w-0"
                  >
                    <span className="text-[7.5px] text-slate-500 block">{f.label}</span>
                    <span
                      className="font-bold block truncate tabular-nums"
                      style={{ color: f.highlight ? '#dc2626' : '#0f172a' }}
                    >
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div
            className="mt-auto py-1.5 px-3 text-center text-[8px] font-bold text-white tracking-wider"
            style={{ background: `linear-gradient(90deg, ${palette.secondary}, ${palette.primary})` }}
          >
            {institution?.name_en || institution?.code || 'VERIFIED DIGITAL ID'}
          </div>
        </div>

        <VerticalBackCard palette={palette} meta={meta} institution={institution} qrDataUrl={qrDataUrl} patterned={false} />
      </div>
    );
  }

  // 5. AURORA LANDSCAPE PRO (Horizontal 340x215)
  if (templateId === 'aurora_landscape') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[700px] min-w-[700px] mx-auto">
        <div className="w-[340px] h-[215px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-200 bg-white print:shadow-none mx-auto flex flex-col">
          {/* Vibrant Aurora Banner */}
          <div
            className="px-3.5 py-2.5 text-white flex items-center justify-between gap-2 relative"
            style={{ background: `linear-gradient(120deg, ${palette.headerStart}, ${palette.headerEnd})` }}
          >
            <div className="flex items-center gap-2 min-w-0">
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="w-8 h-8 object-contain rounded-lg bg-white p-0.5 shadow-xs shrink-0"
                  referrerPolicy="no-referrer"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              )}
              <div className="min-w-0">
                <h3 className="text-[11px] font-bold leading-tight truncate">
                  {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
                </h3>
                <p className="text-[7.5px] text-white/85 truncate">{institution?.name_en || ''}</p>
              </div>
            </div>
            <span
              className="text-[8px] font-bold px-2 py-0.5 rounded-full uppercase shrink-0 bg-white/20 border border-white/30"
            >
              {meta.roleBadgeEn}
            </span>
          </div>

          {/* Horizontal Body */}
          <div className="flex-1 p-3 flex items-center gap-3">
            <div className="shrink-0 flex flex-col items-center">
              <div
                className="p-0.5 rounded-xl shadow-sm"
                style={{ background: `linear-gradient(135deg, ${palette.headerStart}, ${palette.headerEnd})` }}
              >
                <PhotoFrame
                  validPhotoUrl={safePhotoUrl}
                  meta={meta}
                  onPhotoError={onPhotoError}
                  className="w-[74px] h-[88px] p-0.5 rounded-[10px] bg-white"
                  imgClassName="w-full h-full object-cover rounded-lg"
                  fallbackBg="#eef2ff"
                />
              </div>
              <span
                className="mt-1.5 text-[7.5px] font-mono font-bold px-2 py-0.5 rounded-md tabular-nums"
                style={{ backgroundColor: palette.surfaceTint, color: palette.primary }}
              >
                {meta.idValue}
              </span>
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-center">
              <h2 className="text-[14px] font-bold text-slate-900 leading-tight truncate">{meta.nameBn}</h2>
              <p className="text-[9px] font-semibold truncate mb-2" style={{ color: palette.primary }}>
                {meta.subtitle}
              </p>

              <div className="grid grid-cols-2 gap-1.5 text-[8.5px]">
                {meta.fields.map((f, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg px-2 py-1 border min-w-0"
                    style={{ backgroundColor: palette.surfaceTint, borderColor: palette.borderTint }}
                  >
                    <span className="text-[7px] text-slate-500 block">{f.label}</span>
                    <span
                      className="font-bold block truncate tabular-nums"
                      style={{ color: f.highlight ? '#be123c' : '#0f172a' }}
                    >
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div
            className="h-2 w-full"
            style={{ background: `linear-gradient(90deg, ${palette.headerStart}, ${palette.accent}, ${palette.headerEnd})` }}
          />
        </div>

        <HorizontalBackCard
          palette={palette}
          meta={meta}
          institution={institution}
          qrDataUrl={qrDataUrl}
          styleVariant="aurora"
        />
      </div>
    );
  }

  // 6. SOLAR GOLD RIBBON (Horizontal 340x215)
  return (
    <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[700px] min-w-[700px] mx-auto">
      <div
        className="w-[340px] h-[215px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-200 print:shadow-none mx-auto flex"
        style={{ backgroundColor: '#fffdf9' }}
      >
        {/* Left Colorful Vertical Ribbon */}
        <div
          className="w-[96px] shrink-0 flex flex-col items-center justify-between py-3 px-2 text-white relative"
          style={{
            background: `linear-gradient(180deg, ${palette.headerStart}, ${palette.headerEnd})`,
            backgroundImage: `${ISLAMIC_PATTERN_BG}, linear-gradient(180deg, ${palette.headerStart}, ${palette.headerEnd})`,
          }}
        >
          <span className="text-[7.5px] font-bold uppercase tracking-wider bg-black/20 px-2 py-0.5 rounded-full">
            {meta.roleBadgeEn}
          </span>
          <PhotoFrame
            validPhotoUrl={safePhotoUrl}
            meta={meta}
            onPhotoError={onPhotoError}
            className="w-[72px] h-[84px] p-0.5 rounded-xl bg-white shadow-md border-2 border-amber-300"
            imgClassName="w-full h-full object-cover rounded-lg"
            fallbackBg="#fef2f2"
          />
          <span className="text-[7.5px] font-mono font-bold text-amber-100 truncate max-w-full tabular-nums">
            {meta.idValue}
          </span>
        </div>

        {/* Right Content Canvas */}
        <div className="flex-1 min-w-0 p-3 flex flex-col justify-between">
          <div className="flex items-center gap-2 pb-1.5 border-b" style={{ borderColor: palette.borderTint }}>
            {logoUrl && (
              <img
                src={logoUrl}
                alt="Logo"
                className="w-7 h-7 object-contain shrink-0"
                referrerPolicy="no-referrer"
                onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
              />
            )}
            <div className="min-w-0">
              <h3 className="text-[10.5px] font-bold leading-tight truncate" style={{ color: palette.primary }}>
                {institution?.name_bn || 'প্রতিষ্ঠানের নাম'}
              </h3>
              <p className="text-[7.5px] text-slate-500 truncate">{meta.roleBadgeBn}</p>
            </div>
          </div>

          <div className="my-1">
            <h2 className="text-[14px] font-bold text-slate-900 leading-tight truncate">{meta.nameBn}</h2>
            <p className="text-[9px] font-semibold truncate" style={{ color: palette.accent }}>
              {meta.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[8.5px]">
            {meta.fields.map((f, idx) => (
              <div
                key={idx}
                className="rounded-lg px-2 py-1 border min-w-0"
                style={{ backgroundColor: palette.surfaceTint, borderColor: palette.borderTint }}
              >
                <span className="text-[7px] text-slate-500 block">{f.label}</span>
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
      </div>

      <HorizontalBackCard
        palette={palette}
        meta={meta}
        institution={institution}
        qrDataUrl={qrDataUrl}
        styleVariant="ribbon"
      />
    </div>
  );
};
