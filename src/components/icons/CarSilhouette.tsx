import React from 'react';
import { CarBodyType } from '../../types/driveos';

interface CarSilhouetteProps {
  bodyType: CarBodyType;
  colorHex: string;
  className?: string;
}

export const CarSilhouette: React.FC<CarSilhouetteProps> = ({
  bodyType,
  colorHex,
  className = 'w-full h-36',
}) => {
  const isLight = ['#EAECEF', '#F8FAFC', '#FFFFFF', '#D4AF37', '#B89D64'].includes(
    colorHex.toUpperCase(),
  );
  const strokeColor = isLight ? 'rgba(255,255,255,0.55)' : 'rgba(201,209,220,0.42)';

  const renderPath = () => {
    if (bodyType === 'suv') {
      return (
        <>
          <path
            d="M36 96 L48 74 L74 68 L112 42 L248 42 L268 72 L274 96 Z"
            fill={colorHex}
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M118 48 L178 48 L178 68 L88 68 Z" fill="#0B0E14" opacity="0.72" />
          <path d="M186 48 L240 48 L254 68 L186 68 Z" fill="#0B0E14" opacity="0.72" />
          <circle cx="88" cy="96" r="20" fill="#0A0C10" stroke="#717A8C" strokeWidth="3" />
          <circle cx="88" cy="96" r="9" fill="#1F2633" />
          <circle cx="232" cy="96" r="20" fill="#0A0C10" stroke="#717A8C" strokeWidth="3" />
          <circle cx="232" cy="96" r="9" fill="#1F2633" />
        </>
      );
    }
    if (bodyType === 'coupe') {
      return (
        <>
          <path
            d="M32 96 L44 76 L98 68 L142 46 L214 48 L268 72 L278 96 Z"
            fill={colorHex}
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M144 52 L206 53 L236 69 L114 69 Z" fill="#0B0E14" opacity="0.76" />
          <circle cx="92" cy="96" r="19" fill="#0A0C10" stroke="#717A8C" strokeWidth="3" />
          <circle cx="92" cy="96" r="9" fill="#1F2633" />
          <circle cx="234" cy="96" r="19" fill="#0A0C10" stroke="#717A8C" strokeWidth="3" />
          <circle cx="234" cy="96" r="9" fill="#1F2633" />
        </>
      );
    }
    if (bodyType === 'truck') {
      return (
        <>
          <path
            d="M28 96 L38 72 L86 68 L112 42 L182 42 L186 70 L276 70 L282 96 Z"
            fill={colorHex}
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M118 48 L174 48 L174 68 L98 68 Z" fill="#0B0E14" opacity="0.72" />
          <circle cx="88" cy="96" r="21" fill="#0A0C10" stroke="#717A8C" strokeWidth="3" />
          <circle cx="88" cy="96" r="9" fill="#1F2633" />
          <circle cx="236" cy="96" r="21" fill="#0A0C10" stroke="#717A8C" strokeWidth="3" />
          <circle cx="236" cy="96" r="9" fill="#1F2633" />
        </>
      );
    }
    // Sedan / electric / hatchback default
    return (
      <>
        <path
          d="M32 96 L46 74 L92 66 L128 42 L214 42 L252 68 L278 74 L280 96 Z"
          fill={colorHex}
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M132 48 L172 48 L172 67 L102 67 Z" fill="#0B0E14" opacity="0.74" />
        <path d="M180 48 L210 48 L240 67 L180 67 Z" fill="#0B0E14" opacity="0.74" />
        <circle cx="92" cy="96" r="19" fill="#0A0C10" stroke="#717A8C" strokeWidth="3" />
        <circle cx="92" cy="96" r="9" fill="#1F2633" />
        <circle cx="232" cy="96" r="19" fill="#0A0C10" stroke="#717A8C" strokeWidth="3" />
        <circle cx="232" cy="96" r="9" fill="#1F2633" />
      </>
    );
  };

  return (
    <svg viewBox="0 0 310 128" className={className} role="img" aria-label={bodyType}>
      <defs>
        <linearGradient id="groundGlow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0)" />
          <stop offset="50%" stopColor="rgba(201,209,220,0.22)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>
      <rect x="20" y="114" width="270" height="2" fill="url(#groundGlow)" rx="1" />
      {renderPath()}
    </svg>
  );
};
