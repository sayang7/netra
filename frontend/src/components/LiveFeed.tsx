'use client';
import type { LiveFeedItem } from '@/lib/types';

const SEV_COLOR: Record<string, string> = {
  high: '#F03050',
  moderate: '#F0A020',
  low: '#3A4A5A',
};

interface Props {
  items: LiveFeedItem[];
}

export function LiveFeed({ items }: Props) {
  if (!items.length) return null;

  return (
    <div style={{
      position: 'absolute', bottom: 12, left: 12, zIndex: 900,
      width: 268,
      background: 'rgba(6,8,12,0.92)',
      border: '1px solid rgba(26,37,53,0.8)',
      borderRadius: 8,
      backdropFilter: 'blur(16px)',
      overflow: 'hidden',
      boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
    }}>
      {/* Header */}
      <div style={{
        padding: '5px 10px',
        borderBottom: '1px solid rgba(26,37,53,0.6)',
        display: 'flex', alignItems: 'center', gap: 6,
      }}>
        <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#18C87A', boxShadow: '0 0 5px #18C87A', flexShrink: 0 }} />
        <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.14em', color: '#3A4A5A' }}>
          LIVE INCIDENTS
        </span>
      </div>

      {/* Feed items */}
      <div style={{ maxHeight: 120, overflowY: 'auto' }}>
        {items.slice(0, 6).map((item, i) => (
          <div key={i} style={{
            display: 'flex', gap: 8, padding: '6px 10px',
            borderBottom: i < Math.min(items.length, 6) - 1 ? '1px solid rgba(26,37,53,0.35)' : 'none',
            alignItems: 'flex-start',
          }}>
            <div style={{
              width: 5, height: 5, borderRadius: '50%',
              background: SEV_COLOR[item.severity] ?? '#3A4A5A',
              flexShrink: 0, marginTop: 4,
            }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 10, color: '#A8B8C8', lineHeight: 1.4 }}>
                {item.description.length > 48 ? item.description.slice(0, 48) + '…' : item.description}
              </div>
              <div style={{ fontSize: 9, color: '#3A4A5A', marginTop: 2, fontFamily: 'JetBrains Mono, monospace' }}>
                {item.timestamp}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
