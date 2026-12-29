import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
} from 'lucide-react';
import { getWeatherKind } from '../lib/weather';

interface WeatherIconProps {
  code: number;
  className?: string;
  strokeWidth?: number;
}

export default function WeatherIcon({
  code,
  className = 'w-6 h-6',
  strokeWidth = 1.75,
}: WeatherIconProps) {
  const kind = getWeatherKind(code);

  switch (kind) {
    case 'clear':
      return <Sun className={`${className} text-[#FBBF24]`} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'partly-cloudy':
      return <CloudSun className={`${className} text-[#FCD34D]`} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'cloudy':
      return <Cloud className={`${className} text-[#CBD5E1]`} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'fog':
      return <CloudFog className={`${className} text-[#94A3B8]`} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-[#7DD3FC]`} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'rain':
      return <CloudRain className={`${className} text-[#60A5FA]`} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'snow':
      return <CloudSnow className={`${className} text-[#E2E8F0]`} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'thunder':
      return <CloudLightning className={`${className} text-[#FDE047]`} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
}
