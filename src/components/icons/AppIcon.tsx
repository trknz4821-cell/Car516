import React from 'react';
import {
  BookOpen,
  Calendar,
  Compass,
  Globe,
  MessageSquare,
  Music,
  Navigation,
  Phone,
  Play,
  Radio,
  Settings,
} from 'lucide-react';
import { AppShortcut, IconShape } from '../../types/driveos';

interface AppIconProps {
  iconKey: AppShortcut['iconKey'];
  accent: string;
  shape: IconShape;
  size?: 'sm' | 'md' | 'lg';
}

export const AppIcon: React.FC<AppIconProps> = ({ iconKey, accent, shape, size = 'md' }) => {
  const shapeClass =
    shape === 'circle'
      ? 'rounded-full'
      : shape === 'sharp'
        ? 'rounded-md'
        : 'rounded-2xl';

  const boxClass =
    size === 'sm' ? 'w-10 h-10' : size === 'lg' ? 'w-16 h-16' : 'w-12 h-12';
  const iconSize = size === 'sm' ? 18 : size === 'lg' ? 28 : 22;

  const renderGlyph = () => {
    switch (iconKey) {
      case 'youtube':
        return <Play size={iconSize} fill="currentColor" strokeWidth={1.8} />;
      case 'maps':
        return <Navigation size={iconSize} strokeWidth={2} />;
      case 'waze':
        return <Compass size={iconSize} strokeWidth={2} />;
      case 'spotify':
      case 'music':
        return <Music size={iconSize} strokeWidth={2} />;
      case 'settings':
        return <Settings size={iconSize} strokeWidth={2} />;
      case 'chrome':
        return <Globe size={iconSize} strokeWidth={2} />;
      case 'phone':
        return <Phone size={iconSize} strokeWidth={2} />;
      case 'quran':
        return <BookOpen size={iconSize} strokeWidth={2} />;
      case 'calendar':
        return <Calendar size={iconSize} strokeWidth={2} />;
      case 'radio':
        return <Radio size={iconSize} strokeWidth={2} />;
      case 'messages':
        return <MessageSquare size={iconSize} strokeWidth={2} />;
      default:
        return <Globe size={iconSize} strokeWidth={2} />;
    }
  };

  return (
    <span
      className={`${boxClass} ${shapeClass} inline-flex items-center justify-center border border-white/12 transition-transform duration-150`}
      style={{
        background: `linear-gradient(145deg, ${accent}33 0%, rgba(16,19,25,0.92) 100%)`,
        color: accent,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.12)`,
      }}
      aria-hidden="true"
    >
      {renderGlyph()}
    </span>
  );
};
