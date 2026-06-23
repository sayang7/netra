'use client';
import type { Weather } from '@/lib/types';

interface Props {
  weather: Weather | null;
}

export function WeatherBadge({ weather }: Props) {
  // Hide entirely when weather fetch failed (temp_c = 0 is the error sentinel)
  if (!weather || weather.temp_c <= 0) return null;

  const isRain = weather.rain_mm > 0;
  const isHeavy = weather.rain_mm >= 5;
  const color = isHeavy ? '#F03050' : isRain ? '#F0A020' : '#18C87A';
  const bg = isHeavy ? 'rgba(240,48,80,0.1)' : isRain ? 'rgba(240,160,32,0.1)' : 'rgba(24,200,122,0.08)';
  const border = isHeavy ? 'rgba(240,48,80,0.3)' : isRain ? 'rgba(240,160,32,0.3)' : 'rgba(24,200,122,0.2)';

  return (
    <div
      title={weather.condition + (weather.alert ? ' · ' + weather.alert : '')}
      style={{
        display: 'flex', alignItems: 'center', gap: 5,
        padding: '3px 9px', borderRadius: 10,
        background: bg, border: `1px solid ${border}`,
        cursor: 'default',
      }}
    >
      <span style={{ fontSize: 13 }}>{weather.icon}</span>
      <span style={{ fontSize: 11, fontWeight: 600, color, fontFamily: 'JetBrains Mono, monospace' }}>
        {Math.round(weather.temp_c)}°C
      </span>
      {isRain && (
        <span style={{ fontSize: 9, fontWeight: 700, color, letterSpacing: '0.06em' }}>
          +{Math.round((weather.rain_impact_multiplier - 1) * 100)}% risk
        </span>
      )}
    </div>
  );
}
