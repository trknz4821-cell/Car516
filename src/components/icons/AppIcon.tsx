import React from 'react';
import { AppShortcut, IconShape } from '../../types/driveos';

interface AppIconProps {
  iconKey: AppShortcut['iconKey'];
  accent: string;
  shape: IconShape;
  size?: 'sm' | 'md' | 'lg';
  iconDataUrl?: string;
  label?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({
  iconKey,
  accent,
  shape,
  size = 'md',
  iconDataUrl,
  label,
}) => {
  const shapeClass =
    shape === 'circle'
      ? 'rounded-full'
      : shape === 'sharp'
        ? 'rounded-lg'
        : 'rounded-2xl';

  const boxClass =
    size === 'sm' ? 'w-11 h-11' : size === 'lg' ? 'w-16 h-16' : 'w-13 h-13';

  // Prefer the real original launcher icon extracted from Android when available
  if (iconDataUrl) {
    return (
      <span
        className={`${boxClass} ${shapeClass} inline-flex items-center justify-center overflow-hidden bg-black/40 border border-white/12 shadow-md shrink-0`}
      >
        <img
          src={iconDataUrl}
          alt={label || iconKey}
          className="w-full h-full object-cover"
        />
      </span>
    );
  }

  const renderBrandLogo = () => {
    switch (iconKey) {
      case 'maps':
        // Google Maps iconic multicolor location pin
        return (
          <span className={`${boxClass} ${shapeClass} inline-flex items-center justify-center bg-white shadow-md shrink-0`}>
            <svg viewBox="0 0 48 48" className="w-[72%] h-[72%]" aria-hidden="true">
              <path fill="#1A73E8" d="M24 4c-7.73 0-14 6.27-14 14 0 2.58.71 5 1.93 7.08L24 43l12.07-17.92A13.94 13.94 0 0 0 38 18c0-7.73-6.27-14-14-14z" />
              <path fill="#34A853" d="M13.5 27.6 24 43l7.3-10.8-9.3-5.2-8.5.6z" />
              <path fill="#FBBC04" d="M10.4 20.6c.4 2.6 1.5 5 3.1 7l10.5-10.1L14.1 7.9a13.9 13.9 0 0 0-3.7 12.7z" />
              <path fill="#EA4335" d="M24 4a13.9 13.9 0 0 0-9.9 4.1L24 18l9.9-9.9A13.9 13.9 0 0 0 24 4z" />
              <circle cx="24" cy="18" r="5.5" fill="#fff" />
            </svg>
          </span>
        );

      case 'youtube':
        // Official YouTube red rounded badge + white play triangle
        return (
          <span className={`${boxClass} ${shapeClass} inline-flex items-center justify-center bg-[#FF0000] shadow-md shrink-0`}>
            <svg viewBox="0 0 48 48" className="w-[66%] h-[66%]" aria-hidden="true">
              <path fill="#FFFFFF" d="M19 15l15 9-15 9z" />
            </svg>
          </span>
        );

      case 'spotify':
        // Spotify official vibrant green circle + 3 curved soundwaves
        return (
          <span className={`${boxClass} ${shapeClass} inline-flex items-center justify-center bg-[#1DB954] shadow-md shrink-0`}>
            <svg viewBox="0 0 48 48" className="w-[74%] h-[74%]" aria-hidden="true">
              <path
                fill="none"
                stroke="#0A0D0B"
                strokeWidth="3.8"
                strokeLinecap="round"
                d="M11 18.5c9-2.8 18.5-2.1 26.5 2.1M13 26c7.4-2.1 15-1.5 21.6 1.9M15 33c5.8-1.5 11.7-1.1 17 1.5"
              />
            </svg>
          </span>
        );

      case 'chrome':
        // Chrome 4-color iconic wheel
        return (
          <span className={`${boxClass} ${shapeClass} inline-flex items-center justify-center bg-white shadow-md shrink-0`}>
            <svg viewBox="0 0 48 48" className="w-[78%] h-[78%]" aria-hidden="true">
              <path fill="#EA4335" d="M24 4a20 20 0 0 1 17.3 10H24a10 10 0 0 0-8.6 5L8.2 11.2A19.9 19.9 0 0 1 24 4z" />
              <path fill="#34A853" d="M8.2 11.2 15.4 19a10 10 0 0 0 1 11.6L16.1 42A20 20 0 0 1 8.2 11.2z" />
              <path fill="#FBBC05" d="M24 14h17.3A20 20 0 0 1 24 44a19.9 19.9 0 0 1-7.9-1.6l7.5-13A10 10 0 0 0 24 14z" />
              <circle cx="24" cy="24" r="9.2" fill="#FFFFFF" />
              <circle cx="24" cy="24" r="7.2" fill="#4285F4" />
            </svg>
          </span>
        );

      case 'waze':
        // Waze blue rounded car/ghost badge
        return (
          <span className={`${boxClass} ${shapeClass} inline-flex items-center justify-center bg-[#33CCFF] shadow-md shrink-0`}>
            <svg viewBox="0 0 48 48" className="w-[74%] h-[74%]" aria-hidden="true">
              <path
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth="2.4"
                d="M24 9c8.6 0 15 6 15 13.8 0 6.8-4.5 11.5-11 12.6a4 4 0 0 1-7.8 0H18a4 4 0 0 1-7.4-1.3C8.5 32.8 7 31.2 7 29.5c0-1.6 1.5-2.6 3.5-2.8C10.5 16.5 15.8 9 24 9z"
              />
              <circle cx="20.5" cy="21" r="2" fill="#0F172A" />
              <circle cx="28.5" cy="21" r="2" fill="#0F172A" />
              <path fill="none" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" d="M20 27c1.6 2 6.4 2 8 0" />
            </svg>
          </span>
        );

      case 'music':
        // Vibrant Music gradient icon
        return (
          <span
            className={`${boxClass} ${shapeClass} inline-flex items-center justify-center shadow-md shrink-0`}
            style={{ background: 'linear-gradient(145deg, #FA243C 0%, #9B51E0 100%)' }}
          >
            <svg viewBox="0 0 48 48" className="w-[62%] h-[62%]" aria-hidden="true">
              <path fill="#FFFFFF" d="M35 10v21.5a5.5 5.5 0 1 1-3-4.9V17.4l-13 3v14.1a5.5 5.5 0 1 1-3-4.9V15.5l19-5.5z" />
            </svg>
          </span>
        );

      case 'phone':
        // Crisp green Phone dialer icon
        return (
          <span
            className={`${boxClass} ${shapeClass} inline-flex items-center justify-center shadow-md shrink-0`}
            style={{ background: 'linear-gradient(145deg, #22C55E 0%, #15803D 100%)' }}
          >
            <svg viewBox="0 0 48 48" className="w-[58%] h-[58%]" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M14.6 9.6c1.2-1 2.9-.8 3.9.4l3.2 4a2.9 2.9 0 0 1-.4 4.1l-2 1.7a21.5 21.5 0 0 0 8.9 8.9l1.7-2a2.9 2.9 0 0 1 4.1-.4l4 3.2c1.2 1 1.4 2.7.4 3.9l-2.1 2.5c-1.5 1.8-4 2.6-6.3 1.9-7.4-2.2-15.9-10.7-18.1-18.1-.7-2.3.1-4.8 1.9-6.3l.8-.8z"
              />
            </svg>
          </span>
        );

      case 'settings':
        // Sleek Android Settings metallic gear icon
        return (
          <span
            className={`${boxClass} ${shapeClass} inline-flex items-center justify-center shadow-md shrink-0`}
            style={{ background: 'linear-gradient(145deg, #64748B 0%, #1E293B 100%)' }}
          >
            <svg viewBox="0 0 48 48" className="w-[62%] h-[62%]" aria-hidden="true">
              <path
                fill="#F1F5F9"
                d="M27.3 6h-6.6l-1 5.1a13.2 13.2 0 0 0-3.5 1.4l-4.5-2.7-4.7 4.7 2.7 4.5a13.2 13.2 0 0 0-1.4 3.5L3 23.5v6.6l5.1 1c.3 1.2.8 2.4 1.4 3.5l-2.7 4.5 4.7 4.7 4.5-2.7c1.1.6 2.3 1.1 3.5 1.4l1 5.1h6.6l1-5.1c1.2-.3 2.4-.8 3.5-1.4l4.5 2.7 4.7-4.7-2.7-4.5c.6-1.1 1.1-2.3 1.4-3.5l5.1-1v-6.6l-5.1-1a13.2 13.2 0 0 0-1.4-3.5l2.7-4.5-4.7-4.7-4.5 2.7a13.2 13.2 0 0 0-3.5-1.4L27.3 6zM24 31a7 7 0 1 1 0-14 7 7 0 0 1 0 14z"
              />
            </svg>
          </span>
        );

      case 'quran':
        // Elegant gold & emerald Quran emblem
        return (
          <span
            className={`${boxClass} ${shapeClass} inline-flex items-center justify-center shadow-md shrink-0 border border-[#D4AF37]/40`}
            style={{ background: 'linear-gradient(145deg, #14532D 0%, #052E16 100%)' }}
          >
            <svg viewBox="0 0 48 48" className="w-[62%] h-[62%]" aria-hidden="true">
              <path
                fill="#EAB308"
                d="M11 12c0-1.7 1.3-3 3-3h9.5c1.8 0 3.5 1 4.5 2.5A5.5 5.5 0 0 1 32.5 9H34c1.7 0 3 1.3 3 3v24c0 1.1-.9 2-2 2h-6.5c-2.2 0-3.7.8-4.5 2-.8-1.2-2.3-2-4.5-2H13a2 2 0 0 1-2-2V12zm13 4.5v17.2c1.2-.8 2.8-1.2 4.5-1.2H33V13h-.5c-1.8 0-3.5.9-4.5 2.3l-2 1.2-2-1.2c-1-1.4-2.7-2.3-4.5-2.3H15v19.5h4.5c1.7 0 3.3.4 4.5 1.2V16.5z"
              />
            </svg>
          </span>
        );

      case 'messages':
        return (
          <span
            className={`${boxClass} ${shapeClass} inline-flex items-center justify-center bg-[#2563EB] shadow-md shrink-0`}
          >
            <svg viewBox="0 0 48 48" className="w-[58%] h-[58%]" aria-hidden="true">
              <path fill="#FFFFFF" d="M10 11h28a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H20l-9 7v-7h-1a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3z" />
            </svg>
          </span>
        );

      case 'radio':
        return (
          <span
            className={`${boxClass} ${shapeClass} inline-flex items-center justify-center shadow-md shrink-0`}
            style={{ background: 'linear-gradient(145deg, #F97316 0%, #EA580C 100%)' }}
          >
            <svg viewBox="0 0 48 48" className="w-[60%] h-[60%]" aria-hidden="true">
              <path fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" d="M12 18a16 16 0 0 1 24 0M16 23a10 10 0 0 1 16 0" />
              <circle cx="24" cy="29" r="4" fill="#FFFFFF" />
              <path stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" d="M24 33v7" />
            </svg>
          </span>
        );

      default:
        return (
          <span
            className={`${boxClass} ${shapeClass} inline-flex items-center justify-center border border-white/15 shadow-md shrink-0 font-bold text-white text-base`}
            style={{ background: `linear-gradient(145deg, ${accent} 0%, #1E293B 100%)` }}
          >
            {(label || iconKey).slice(0, 1).toUpperCase()}
          </span>
        );
    }
  };

  return renderBrandLogo();
};
