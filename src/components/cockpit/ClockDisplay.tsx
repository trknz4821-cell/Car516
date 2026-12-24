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
}

export const ClockDisplay: React.FC<ClockDisplayProps> = ({
  now,
  style,
  size,
  showDate,
  showHijri,
  accentColor,
  lang,
}) => {
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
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
        <div className="flex items-center gap-2 font-display-num leading-none">
          <span className={`${fontSizeClass} font-semibold text-white bg-white/6 px-3 py-1.5 rounded-xl border border-white/10`}>
            {hours}
          </span>
          <span className="text-3xl font-light" style={{ color: accentColor }}>:</span>
          <span className={`${fontSizeClass} font-semibold text-white bg-white/6 px-3 py-1.5 rounded-xl border border-white/10`}>
            {minutes}
          </span>
          <span className="text-sm text-zinc-400 self-end pb-1">{seconds}</span>
        </div>
      ) : style === 'digital-bold' ? (
        <div className={`font-display-num font-bold tracking-tight leading-none text-white ${fontSizeClass}`}>
          {hours}
          <span style={{ color: accentColor }}>:</span>
          {minutes}
          <span className="text-lg font-medium text-zinc-400 ms-1.5">{seconds}</span>
        </div>
      ) : style === 'editorial' ? (
        <div className="flex items-baseline gap-2.5 leading-none">
          <span className={`font-display-num font-normal tracking-tight text-white ${fontSizeClass}`}>
            {hours}:{minutes}
          </span>
          <span className="font-display-num text-base font-medium" style={{ color: accentColor }}>
            {seconds}
          </span>
        </div>
      ) : (
        <div className={`font-display-num font-semibold tracking-tight leading-none text-white ${fontSizeClass}`}>
          {hours}:{minutes}
        </div>
      )}

      {(showDate || showHijri) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs md:text-sm text-zinc-300">
          {showHijri && <span>{hijri}</span>}
          {showHijri && showDate && <span className="text-zinc-500" aria-hidden="true">·</span>}
          {showDate && <span className="text-zinc-400">{greg}</span>}
        </div>
      )}
    </div>
  );
};
