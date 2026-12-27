import React from 'react';
import { SpeedometerStyle, WidgetSize } from '../../types/driveos';

interface SpeedometerGaugeProps {
  style: SpeedometerStyle;
  speedKmh: number | null;
  accuracyMeters: number | null;
  gpsStatus: 'idle' | 'searching' | 'active' | 'lost' | 'denied' | 'disabled' | 'unavailable';
  accentColor: string;
  secondaryAccent: string;
  size: WidgetSize | 'xl';
  lang: 'ar' | 'en';
  onRequestGps?: () => void;
}

const MAJOR_LABELS = [0, 40, 80, 120, 160, 200, 240];

export const SpeedometerGauge: React.FC<SpeedometerGaugeProps> = ({
  style,
  speedKmh,
  accuracyMeters,
  gpsStatus,
  accentColor,
  secondaryAccent,
  size,
  lang,
  onRequestGps,
}) => {
  const maxSpeed = 240;
  const numericSpeed =
    speedKmh !== null && Number.isFinite(speedKmh) ? Math.max(0, Math.round(speedKmh)) : null;
  const pct = numericSpeed !== null ? Math.min(1, numericSpeed / maxSpeed) : 0;
  const displayValue = numericSpeed !== null ? String(numericSpeed) : '—';

  const statusLabel =
    gpsStatus === 'active'
      ? {
          prefix: lang === 'ar' ? 'يعمل' : 'Active',
          suffix: accuracyMeters ? `±${Math.round(accuracyMeters)}${lang === 'ar' ? 'م' : 'm'}` : '',
        }
      : gpsStatus === 'searching'
        ? { prefix: lang === 'ar' ? 'جاري البحث عن إشارة' : 'Searching', suffix: '' }
        : gpsStatus === 'lost'
          ? { prefix: lang === 'ar' ? 'فُقدت الإشارة' : 'Signal Lost', suffix: '' }
          : gpsStatus === 'disabled'
            ? { prefix: lang === 'ar' ? 'مغلق من إعدادات الجهاز' : 'Disabled in Settings', suffix: '' }
            : gpsStatus === 'denied'
              ? { prefix: lang === 'ar' ? 'الإذن مرفوض' : 'Permission Denied', suffix: '' }
              : gpsStatus === 'unavailable'
                ? { prefix: lang === 'ar' ? 'غير متاح حالياً' : 'Unavailable', suffix: '' }
                : { prefix: lang === 'ar' ? 'اضغط لتفعيل' : 'Tap to Enable', suffix: '' };

  const statusDotColor =
    gpsStatus === 'active'
      ? '#10B981'
      : gpsStatus === 'searching'
        ? '#F59E0B'
        : gpsStatus === 'denied' || gpsStatus === 'lost' || gpsStatus === 'disabled'
          ? '#EF4444'
          : accentColor;

  const isXl = size === 'xl';
  const dim =
    size === 'xl' ? 276 : size === 'lg' ? 228 : size === 'sm' ? 148 : 186;

  if (style === 'digital') {
    return (
      <div className="flex flex-col items-center justify-center w-full py-2">
        <div
          className="font-display-num font-bold tracking-tight leading-none"
          style={{
            color: 'var(--drive-speed)',
            fontSize: size === 'xl' ? '6.2rem' : size === 'lg' ? '4.8rem' : size === 'sm' ? '3.1rem' : '4rem',
            textShadow: '0 0 38px var(--drive-speed-glow)',
          }}
        >
          {displayValue}
        </div>
        <div
          className="mt-1 text-xs font-semibold tracking-[0.26em]"
          style={{ color: 'var(--drive-text-secondary)' }}
        >
          KM/H
        </div>
        <div
          className="mt-5 w-full max-w-[230px] h-2.5 rounded-full overflow-hidden p-0.5"
          style={{ backgroundColor: 'var(--drive-divider)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{
              width: `${Math.max(pct * 100, numericSpeed !== null ? 3 : 0)}%`,
              backgroundColor: 'var(--drive-speed)',
              boxShadow: '0 0 14px var(--drive-speed-glow)',
            }}
          />
        </div>
        <button
          type="button"
          onClick={onRequestGps}
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-[11px] font-medium transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--drive-btn-bg)',
            borderColor: 'var(--drive-btn-border)',
            color: 'var(--drive-btn-text)',
          }}
        >
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: statusDotColor }} />
          <span>
            {statusLabel.prefix} <bdi dir="ltr">GPS</bdi>
            {statusLabel.suffix ? ` (${statusLabel.suffix})` : ''}
          </span>
        </button>
      </div>
    );
  }

  if (style === 'sport') {
    const segments = 20;
    const activeSegs = Math.round(pct * segments);
    return (
      <div className="flex flex-col items-center justify-center w-full py-2">
        <div className="flex items-end gap-1.5 h-16 mb-4" aria-hidden="true">
          {Array.from({ length: segments }).map((_, i) => {
            const lit = i < activeSegs;
            const segColor = i > 15 ? '#EF4444' : i > 11 ? '#F59E0B' : accentColor;
            return (
              <span
                key={i}
                className="w-2.5 rounded-sm transition-all duration-150"
                style={{
                  height: `${32 + (i / segments) * 68}%`,
                  backgroundColor: lit ? segColor : 'var(--drive-divider)',
                  boxShadow: lit ? `0 0 10px ${segColor}88` : 'none',
                }}
              />
            );
          })}
        </div>
        <div className="flex items-baseline gap-2.5">
          <span
            className="font-display-num font-bold leading-none"
            style={{
              color: 'var(--drive-speed)',
              fontSize: size === 'xl' ? '5.6rem' : size === 'lg' ? '4.4rem' : size === 'sm' ? '2.8rem' : '3.6rem',
              textShadow: '0 0 34px var(--drive-speed-glow)',
            }}
          >
            {displayValue}
          </span>
          <span
            className="text-xs font-semibold tracking-widest"
            style={{ color: 'var(--drive-text-secondary)' }}
          >
            KM/H
          </span>
        </div>
        <button
          type="button"
          onClick={onRequestGps}
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-[11px] font-medium transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--drive-btn-bg)',
            borderColor: 'var(--drive-btn-border)',
            color: 'var(--drive-btn-text)',
          }}
        >
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: statusDotColor }} />
          <span>
            {statusLabel.prefix} <bdi dir="ltr">GPS</bdi>
            {statusLabel.suffix ? ` (${statusLabel.suffix})` : ''}
          </span>
        </button>
      </div>
    );
  }

  // Flagship Circular Luminous Cluster (luxury / radial / futuristic)
  const r = 82;
  const startAngle = -220;
  const endAngle = 40;
  const totalAngle = endAngle - startAngle;
  const needleAngle = startAngle + pct * totalAngle;
  const circ = 2 * Math.PI * r;
  const arcLen = circ * (totalAngle / 360);
  const progressLen = arcLen * pct;
  const isFuturistic = style === 'futuristic';
  const isLuxury = style === 'luxury';
  const gradId = `driveos-gauge-grad-${size}-${style}`;

  return (
    <div className="flex flex-col items-center justify-center w-full">
      <div
        className={`relative ${isXl ? 'w-full max-w-[268px] xl:max-w-[308px] 2xl:max-w-[356px] aspect-square' : ''}`}
        style={isXl ? undefined : { width: dim, height: dim }}
      >
        {/* Soft luminous ambient halo behind dial */}
        <div
          className="absolute inset-6 rounded-full blur-2xl pointer-events-none"
          style={{
            background: `radial-gradient(circle, ${accentColor}30 0%, transparent 72%)`,
          }}
        />
        <svg viewBox="0 0 220 220" className="w-full h-full relative">
          <defs>
            <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={accentColor} />
              <stop offset="70%" stopColor={secondaryAccent} />
              <stop offset="100%" stopColor="#FFFFFF" />
            </linearGradient>
          </defs>

          {/* Outer precision bezel rings */}
          <circle
            cx="110"
            cy="110"
            r="104"
            fill="var(--drive-card-bg)"
            stroke="var(--drive-divider)"
            strokeWidth="1"
          />
          <circle
            cx="110"
            cy="110"
            r="96"
            fill="none"
            stroke={isFuturistic ? 'var(--drive-speed)' : 'var(--drive-border)'}
            strokeOpacity={isFuturistic ? 0.45 : 0.6}
            strokeWidth="1"
            strokeDasharray={isFuturistic ? '4 6' : undefined}
          />

          {/* Main track & active luminous arc */}
          <g transform={`rotate(${startAngle + 90} 110 110)`}>
            <circle
              cx="110"
              cy="110"
              r={r}
              fill="none"
              stroke="var(--drive-divider)"
              strokeWidth={isLuxury ? '6' : '9'}
              strokeDasharray={`${arcLen} ${circ}`}
              strokeLinecap="round"
            />
            {progressLen > 0.5 && (
              <circle
                cx="110"
                cy="110"
                r={r}
                fill="none"
                stroke={`url(#${gradId})`}
                strokeWidth={isLuxury ? '6' : '9'}
                strokeDasharray={`${progressLen} ${circ}`}
                strokeLinecap="round"
                style={{
                  transition: 'stroke-dasharray 240ms cubic-bezier(0.16, 1, 0.3, 1)',
                  filter: `drop-shadow(0 0 8px ${accentColor}AA)`,
                }}
              />
            )}
          </g>

          {/* 25 precision ticks + major speed labels */}
          {Array.from({ length: 25 }).map((_, idx) => {
            const angDeg = startAngle + (idx / 24) * totalAngle;
            const ang = (angDeg * Math.PI) / 180;
            const isMajor = idx % 4 === 0;
            const rInner = isMajor ? 66 : 71;
            const rOuter = 75;
            const x1 = 110 + Math.cos(ang) * rInner;
            const y1 = 110 + Math.sin(ang) * rInner;
            const x2 = 110 + Math.cos(ang) * rOuter;
            const y2 = 110 + Math.sin(ang) * rOuter;
            const litTick = numericSpeed !== null && idx / 24 <= pct;
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={
                  litTick
                    ? 'var(--drive-speed)'
                    : isMajor
                      ? 'var(--drive-text-secondary)'
                      : 'var(--drive-divider)'
                }
                strokeWidth={isMajor ? '2' : '1'}
                strokeLinecap="round"
              />
            );
          })}

          {size !== 'sm' &&
            MAJOR_LABELS.map((val, i) => {
              const ang = ((startAngle + (i / (MAJOR_LABELS.length - 1)) * totalAngle) * Math.PI) / 180;
              const lx = 110 + Math.cos(ang) * 53;
              const ly = 110 + Math.sin(ang) * 53 + 3;
              return (
                <text
                  key={val}
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  fill="var(--drive-text-secondary)"
                  fontSize="9"
                  fontFamily="JetBrains Mono, Outfit, monospace"
                >
                  {val}
                </text>
              );
            })}

          {/* Needle (only displayed when real GPS speed is active) */}
          {numericSpeed !== null && (
            <g
              transform={`rotate(${needleAngle} 110 110)`}
              style={{ transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            >
              <line
                x1="110"
                y1="110"
                x2="176"
                y2="110"
                stroke={accentColor}
                strokeWidth="2.5"
                strokeLinecap="round"
                style={{ filter: `drop-shadow(0 0 6px ${accentColor})` }}
              />
            </g>
          )}
        </svg>

        {/* Center digital readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-2 pointer-events-none">
          <span
            className={`font-display-num leading-none tracking-tight ${
              numericSpeed === null ? 'font-light opacity-80' : 'font-bold'
            }`}
            style={{
              color: numericSpeed !== null ? 'var(--drive-speed)' : 'var(--drive-number)',
              fontSize:
                size === 'xl'
                  ? '3.9rem'
                  : size === 'lg'
                    ? '3.2rem'
                    : size === 'sm'
                      ? '2.1rem'
                      : '2.65rem',
              textShadow: numericSpeed !== null ? '0 0 28px var(--drive-speed-glow)' : 'none',
            }}
          >
            {displayValue}
          </span>
          <span
            className="mt-1 text-[10px] font-semibold tracking-[0.26em]"
            style={{ color: 'var(--drive-text-secondary)' }}
          >
            KM/H
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onRequestGps}
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="mt-1 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-[11px] font-medium transition-opacity hover:opacity-90"
        style={{
          backgroundColor: 'var(--drive-btn-bg)',
          borderColor: 'var(--drive-btn-border)',
          color: 'var(--drive-btn-text)',
        }}
      >
        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: statusDotColor }} />
        <span>
          {statusLabel.prefix} <bdi dir="ltr">GPS</bdi>
          {statusLabel.suffix ? ` (${statusLabel.suffix})` : ''}
        </span>
      </button>
    </div>
  );
};
