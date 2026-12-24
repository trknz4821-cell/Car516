import React from 'react';
import { SpeedometerStyle, WidgetSize } from '../../types/driveos';

interface SpeedometerGaugeProps {
  style: SpeedometerStyle;
  speedKmh: number | null;
  accuracyMeters: number | null;
  gpsStatus: 'idle' | 'active' | 'denied' | 'unavailable';
  accentColor: string;
  secondaryAccent: string;
  size: WidgetSize;
  lang: 'ar' | 'en';
  onRequestGps?: () => void;
}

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
  const numericSpeed = speedKmh !== null && Number.isFinite(speedKmh) ? Math.max(0, Math.round(speedKmh)) : null;
  const pct = numericSpeed !== null ? Math.min(1, numericSpeed / maxSpeed) : 0;
  const displayValue = numericSpeed !== null ? String(numericSpeed) : '—';

  const statusText =
    gpsStatus === 'active'
      ? lang === 'ar'
        ? `GPS نشط${accuracyMeters ? ` (±${Math.round(accuracyMeters)}م)` : ''}`
        : `GPS active${accuracyMeters ? ` (±${Math.round(accuracyMeters)}m)` : ''}`
      : gpsStatus === 'denied'
        ? lang === 'ar'
          ? 'تم رفض إذن الموقع'
          : 'GPS permission denied'
        : gpsStatus === 'unavailable'
          ? lang === 'ar'
            ? 'GPS غير متاح على هذا المتصفح'
            : 'GPS unavailable'
          : lang === 'ar'
            ? 'اضغط لتفعيل GPS'
            : 'Tap to enable GPS';

  const dim = size === 'sm' ? 132 : size === 'lg' ? 186 : 164;

  if (style === 'digital') {
    return (
      <div className="flex flex-col items-center justify-center p-5 glass-subtle rounded-2xl">
        <div className="font-display-num font-bold tracking-tight leading-none text-white" style={{ fontSize: size === 'lg' ? '4.75rem' : size === 'sm' ? '3rem' : '3.75rem' }}>
          {displayValue}
        </div>
        <div className="mt-1 text-xs tracking-wider text-zinc-400">KM/H</div>
        <div className="mt-4 w-full max-w-[190px] h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div className="h-full transition-all duration-200" style={{ width: `${pct * 100}%`, backgroundColor: accentColor }} />
        </div>
        <button
          type="button"
          onClick={onRequestGps}
          className="mt-3 text-[11px] text-zinc-400 hover:text-white transition-colors"
        >
          {statusText}
        </button>
      </div>
    );
  }

  if (style === 'sport') {
    const segments = 16;
    const activeSegs = Math.round(pct * segments);
    return (
      <div className="flex flex-col items-center justify-center p-5 glass-subtle rounded-2xl">
        <div className="flex items-end gap-1.5 h-10 mb-3" aria-hidden="true">
          {Array.from({ length: segments }).map((_, i) => {
            const lit = i < activeSegs;
            const segColor = i > 12 ? '#EF4444' : i > 9 ? '#F59E0B' : accentColor;
            return (
              <span
                key={i}
                className="w-2 rounded-sm transition-colors duration-150"
                style={{
                  height: `${38 + (i / segments) * 62}%`,
                  backgroundColor: lit ? segColor : 'rgba(255,255,255,0.1)',
                }}
              />
            );
          })}
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-display-num font-bold leading-none text-white" style={{ fontSize: size === 'lg' ? '4.5rem' : size === 'sm' ? '2.75rem' : '3.5rem' }}>
            {displayValue}
          </span>
          <span className="text-xs font-medium text-zinc-400">KM/H</span>
        </div>
        <button type="button" onClick={onRequestGps} className="mt-3 text-[11px] text-zinc-400 hover:text-white transition-colors">
          {statusText}
        </button>
      </div>
    );
  }

  if (style === 'futuristic') {
    const r = 74;
    const circ = 2 * Math.PI * r;
    const dashOffset = circ * (1 - pct * 0.72);
    return (
      <div className="flex flex-col items-center justify-center p-3">
        <div className="relative" style={{ width: dim, height: dim }}>
          <svg viewBox="0 0 200 200" className="w-full h-full -rotate-[220deg]">
            <circle cx="100" cy="100" r={r + 10} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" strokeDasharray="4 6" />
            <circle cx="100" cy="100" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8" strokeDasharray={`${circ * 0.72} ${circ}`} strokeLinecap="round" />
            <circle
              cx="100"
              cy="100"
              r={r}
              fill="none"
              stroke={accentColor}
              strokeWidth="8"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              style={{ transition: 'stroke-dashoffset 220ms ease', filter: `drop-shadow(0 0 8px ${accentColor}88)` }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display-num font-bold text-white leading-none" style={{ fontSize: size === 'lg' ? '3.5rem' : size === 'sm' ? '2.25rem' : '2.9rem' }}>
              {displayValue}
            </span>
            <span className="mt-1 text-[11px] tracking-widest text-zinc-400">KM/H</span>
          </div>
        </div>
        <button type="button" onClick={onRequestGps} className="text-[11px] text-zinc-400 hover:text-white transition-colors -mt-3">
          {statusText}
        </button>
      </div>
    );
  }

  // Radial & Luxury SVG arc gauges
  const r = 78;
  const startAngle = -215;
  const endAngle = 35;
  const totalAngle = endAngle - startAngle;
  const needleAngle = startAngle + pct * totalAngle;
  const circ = 2 * Math.PI * r;
  const arcLen = circ * (totalAngle / 360);
  const progressLen = arcLen * pct;
  const isLuxury = style === 'luxury';

  return (
    <div className="flex flex-col items-center justify-center p-2">
      <div className="relative" style={{ width: dim, height: dim }}>
        <svg viewBox="0 0 200 200" className="w-full h-full">
          {isLuxury && (
            <circle cx="100" cy="100" r="90" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          )}
          <g transform={`rotate(${startAngle + 90} 100 100)`}>
            <circle
              cx="100"
              cy="100"
              r={r}
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth={isLuxury ? '5' : '9'}
              strokeDasharray={`${arcLen} ${circ}`}
              strokeLinecap="round"
            />
            {progressLen > 0.5 && (
              <circle
                cx="100"
                cy="100"
                r={r}
                fill="none"
                stroke={accentColor}
                strokeWidth={isLuxury ? '5' : '9'}
                strokeDasharray={`${progressLen} ${circ}`}
                strokeLinecap="round"
                style={{ transition: 'stroke-dasharray 220ms ease' }}
              />
            )}
          </g>
          {/* Tick marks */}
          {Array.from({ length: 13 }).map((_, idx) => {
            const ang = ((startAngle + (idx / 12) * totalAngle) * Math.PI) / 180;
            const x1 = 100 + Math.cos(ang) * 62;
            const y1 = 100 + Math.sin(ang) * 62;
            const x2 = 100 + Math.cos(ang) * 69;
            const y2 = 100 + Math.sin(ang) * 69;
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={idx % 3 === 0 ? secondaryAccent : 'rgba(255,255,255,0.22)'}
                strokeWidth={idx % 3 === 0 ? '2' : '1'}
              />
            );
          })}
          {/* Needle */}
          {numericSpeed !== null && (
            <g transform={`rotate(${needleAngle} 100 100)`} style={{ transition: 'transform 220ms ease' }}>
              <line x1="100" y1="100" x2="152" y2="100" stroke={isLuxury ? secondaryAccent : accentColor} strokeWidth="2.5" strokeLinecap="round" />
            </g>
          )}
          <circle cx="100" cy="100" r="4" fill={secondaryAccent} opacity="0.6" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
          <span
            className={`font-display-num font-bold leading-none ${
              numericSpeed === null ? 'text-zinc-400 font-light' : 'text-white'
            }`}
            style={{ fontSize: size === 'lg' ? '2.75rem' : size === 'sm' ? '2rem' : '2.35rem' }}
          >
            {displayValue}
          </span>
          <span className="mt-1 text-[11px] tracking-widest text-zinc-400">KM/H</span>
        </div>
      </div>
      <button
        type="button"
        onClick={onRequestGps}
        className="-mt-3 text-[11px] text-zinc-400 hover:text-white transition-colors"
      >
        {statusText}
      </button>
    </div>
  );
};
