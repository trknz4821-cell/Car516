import React from 'react';
import { ClockStyle, WidgetSize } from '../../types/driveos';
import { formatGregorianDate, formatHijriDate } from '../../utils/prayerTimes';

interface ClockDisplayProps {
  now: Date;
  style: ClockStyle;
  size: WidgetSize;
  showDate: boolean;
  showHijri: boolean;
  accentColor: string;
  lang: 'ar' | 'en';
  clockFormat?: '12h' | '24h';
}

export const ClockDisplay: React.FC<ClockDisplayProps> = ({
  now,
  style,
  size,
  showDate,
  showHijri,
  accentColor,
  lang,
  clockFormat = '12h',
}) => {
  const rawHour = now.getHours();
  const is12h = clockFormat === '12h';
  const hours = String(is12h ? (rawHour % 12 === 0 ? 12 : rawHour % 12) : rawHour).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const period = is12h ? (lang === 'ar' ? (rawHour >= 12 ? 'م' : 'ص') : rawHour >= 12 ? 'PM' : 'AM') : '';
  const greg = formatGregorianDate(now, lang);
  const hijri = formatHijriDate(now, lang);

  const fontSizeClass =
    size === 'sm'
      ? 'text-3xl md:text-4xl'
      : size === 'lg'
        ? 'text-5xl md:text-6xl'
        : 'text-4xl md:text-5xl';

  return (
    <div className="flex flex-col items-center text-center w-full">
      {style === 'split' ? (
        <div className="flex items-center gap-2 font-display-num leading-none" style={{ color: 'var(--drive-clock)' }}>
          <span className={`${fontSizeClass} font-semibold bg-white/6 px-3 py-1.5 rounded-xl border border-white/10`}>
            {hours}
          </span>
          <span className="text-3xl font-light" style={{ color: accentColor }}>:</span>
          <span className={`${fontSizeClass} font-semibold bg-white/6 px-3 py-1.5 rounded-xl border border-white/10`}>
            {minutes}
          </span>
          <span className="text-sm self-end pb-1" style={{ color: 'var(--drive-text-secondary)' }}>
            {seconds}{period ? ` ${period}` : ''}
          </span>
        </div>
      ) : style === 'digital-bold' ? (
        <div
          className={`font-display-num font-bold tracking-tight leading-none ${fontSizeClass}`}
          style={{ color: 'var(--drive-clock)' }}
        >
          {hours}
          <span style={{ color: accentColor }}>:</span>
          {minutes}
          <span className="text-lg font-medium ms-1.5" style={{ color: 'var(--drive-text-secondary)' }}>
            {seconds}{period ? ` ${period}` : ''}
          </span>
        </div>
      ) : style === 'editorial' ? (
        <div className="flex items-baseline gap-2.5 leading-none" style={{ color: 'var(--drive-clock)' }}>
          <span className={`font-display-num font-normal tracking-tight ${fontSizeClass}`}>
            {hours}:{minutes}
          </span>
          <span className="font-display-num text-base font-medium" style={{ color: accentColor }}>
            {seconds}{period ? ` ${period}` : ''}
          </span>
        </div>
      ) : (
        <div
          className={`font-display-num font-semibold tracking-tight leading-none ${fontSizeClass}`}
          style={{ color: 'var(--drive-clock)' }}
        >
          {hours}:{minutes}
          {period && (
            <span className="text-base font-semibold ms-2" style={{ color: accentColor }}>
              {period}
            </span>
          )}
        </div>
      )}

      {(showDate || showHijri) && (
        <div
          className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs md:text-sm"
          style={{ color: 'var(--drive-text-secondary)' }}
        >
          {showHijri && <span>{hijri}</span>}
          {showHijri && showDate && <span className="opacity-50" aria-hidden="true">·</span>}
          {showDate && <span>{greg}</span>}
        </div>
      )}
    </div>
  );
};
