import React from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';
import { mapWmoCondition } from '../../utils/weatherLogic';

interface WeatherIconProps {
  conditionCode: number;
  isDay?: boolean;
  size?: number;
  className?: string;
  accentColor?: string;
}

export const WeatherIcon: React.FC<WeatherIconProps> = ({
  conditionCode,
  isDay = true,
  size = 24,
  className = '',
  accentColor,
}) => {
  const { category } = mapWmoCondition(conditionCode);

  if (category === 'storm') {
    return <CloudLightning size={size} className={`text-amber-300 ${className}`} />;
  }
  if (category === 'rain') {
    if (conditionCode >= 51 && conditionCode <= 57) {
      return <CloudDrizzle size={size} className={`text-sky-300 ${className}`} />;
    }
    return <CloudRain size={size} className={`text-sky-400 ${className}`} />;
  }
  if (category === 'snow') {
    return <CloudSnow size={size} className={`text-cyan-100 ${className}`} />;
  }
  if (category === 'fog') {
    return <CloudFog size={size} className={`text-zinc-300 ${className}`} />;
  }
  if (category === 'cloudy') {
    return <Cloud size={size} className={`text-zinc-300 ${className}`} />;
  }
  if (category === 'partly-cloudy') {
    return isDay ? (
      <CloudSun size={size} className={`text-amber-200 ${className}`} />
    ) : (
      <CloudMoon size={size} className={`text-indigo-200 ${className}`} />
    );
  }
  return isDay ? (
    <Sun
      size={size}
      className={className}
      style={accentColor ? { color: accentColor } : { color: '#FBBF24' }}
    />
  ) : (
    <Moon size={size} className={`text-indigo-200 ${className}`} />
  );
};
