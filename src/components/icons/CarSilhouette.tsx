import React from 'react';
import { CarBodyType } from '../../types/driveos';

interface CarSilhouetteProps {
  bodyType: CarBodyType;
  colorHex: string;
  className?: string;
}

/**
 * Clean straight-on REAR VIEW vector render used when a specific model lacks a
 * verified transparent rear-view photograph. Displays exact paint color, LED
 * taillights, glass, tires, and dual exhaust.
 */
export const CarSilhouette: React.FC<CarSilhouetteProps> = ({
  bodyType,
  colorHex,
  className = 'w-full h-44',
}) => {
  const paint = colorHex === '#14171D' ? '#252B36' : colorHex;
  const isSuv = bodyType === 'suv';
  const isTruck = bodyType === 'truck';
  const isCoupe = bodyType === 'coupe' || bodyType === 'electric';

  const roofY = isSuv ? 26 : isTruck ? 24 : isCoupe ? 42 : 34;
  const shoulderY = isSuv ? 66 : isTruck ? 64 : isCoupe ? 72 : 68;
  const bodyW = isSuv || isTruck ? 204 : isCoupe ? 222 : 206;
  const leftX = (320 - bodyW) / 2;
  const rightX = leftX + bodyW;

  return (
    <svg viewBox="0 0 320 156" className={className} role="img" aria-label={`${bodyType} rear view`}>
      <defs>
        <linearGradient id={`bodyGrad-${bodyType}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={paint} stopOpacity="1" />
          <stop offset="55%" stopColor={paint} stopOpacity="0.88" />
          <stop offset="100%" stopColor="#090C12" stopOpacity="1" />
        </linearGradient>
        <filter id="tailGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Rear tires */}
      <rect x={leftX + 12} y="106" width="34" height="36" rx="8" fill="#07090D" stroke="#2D3542" strokeWidth="2" />
      <rect x={rightX - 46} y="106" width="34" height="36" rx="8" fill="#07090D" stroke="#2D3542" strokeWidth="2" />

      {/* Side mirrors */}
      <path d={`M${leftX + 12} ${shoulderY - 6} h-14 a4 4 0 0 0 -4 4 v5 a3 3 0 0 0 3 3 h16 z`} fill={paint} stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
      <path d={`M${rightX - 12} ${shoulderY - 6} h14 a4 4 0 0 1 4 4 v5 a3 3 0 0 1 -3 3 h-16 z`} fill={paint} stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />

      {/* Greenhouse / roof */}
      <path
        d={`M${leftX + 18} ${shoulderY} L${leftX + (isCoupe ? 42 : 28)} ${roofY} Q160 ${roofY - 6} ${rightX - (isCoupe ? 42 : 28)} ${roofY} L${rightX - 18} ${shoulderY} Z`}
        fill={`url(#bodyGrad-${bodyType})`}
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.6"
      />
      {/* Rear windshield */}
      <path
        d={`M${leftX + 34} ${shoulderY - 6} L${leftX + (isCoupe ? 48 : 36)} ${roofY + 9} Q160 ${roofY + 4} ${rightX - (isCoupe ? 48 : 36)} ${roofY + 9} L${rightX - 34} ${shoulderY - 6} Z`}
        fill="#0A0E16"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1"
      />

      {/* Main rear body */}
      <path
        d={`M${leftX + 10} ${shoulderY} Q${leftX} ${shoulderY + 2} ${leftX} ${shoulderY + 18} L${leftX + 4} 118 Q${leftX + 6} 126 ${leftX + 20} 126 L${rightX - 20} 126 Q${rightX - 6} 126 ${rightX - 4} 118 L${rightX} ${shoulderY + 18} Q${rightX} ${shoulderY + 2} ${rightX - 10} ${shoulderY} Z`}
        fill={`url(#bodyGrad-${bodyType})`}
        stroke="rgba(255,255,255,0.3)"
        strokeWidth="1.8"
      />

      {/* LED Taillights */}
      <g filter="url(#tailGlow)">
        {isCoupe ? (
          <rect x={leftX + 14} y={shoulderY + 14} width={bodyW - 28} height="8" rx="4" fill="#EF4444" />
        ) : isTruck ? (
          <>
            <rect x={leftX + 10} y={shoulderY + 10} width="16" height="32" rx="4" fill="#EF4444" />
            <rect x={rightX - 26} y={shoulderY + 10} width="16" height="32" rx="4" fill="#EF4444" />
          </>
        ) : (
          <>
            <rect x={leftX + 14} y={shoulderY + 12} width="46" height="10" rx="4" fill="#EF4444" />
            <rect x={rightX - 60} y={shoulderY + 12} width="46" height="10" rx="4" fill="#EF4444" />
          </>
        )}
      </g>

      {/* Rear license recess */}
      <rect x="136" y={shoulderY + 24} width="48" height="16" rx="3" fill="#0B0E14" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />

      {/* Lower diffuser + dual exhaust */}
      <path d={`M${leftX + 26} 114 L${rightX - 26} 114 L${rightX - 34} 126 L${leftX + 34} 126 Z`} fill="#07090D" />
      <rect x={leftX + 38} y="117" width="22" height="6" rx="3" fill="#1F2937" stroke="#94A3B8" strokeWidth="1" />
      <rect x={rightX - 60} y="117" width="22" height="6" rx="3" fill="#1F2937" stroke="#94A3B8" strokeWidth="1" />
    </svg>
  );
};
