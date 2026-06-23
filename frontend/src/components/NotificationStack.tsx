'use client';
import { useState, useEffect, useCallback } from 'react';

export interface AppNotification {
  id: string;
  type: 'event_risk' | 'news' | 'surge' | 'deploy';
  severity: 'critical' | 'high' | 'info';
  tag: string;
  title: string;
  stats?: { label: string; value: string }[];
  lines: string[];
  actionLabel?: string;
  onAction?: () => void;
  autoExpire?: number; // ms
}

const SEV = {
  critical: { color: '#F03050', bg: 'rgba(240,48,80,0.07)', border: 'rgba(240,48,80,0.28)', glow: 'rgba(240,48,80,0.2)' },
  high:     { color: '#F0A020', bg: 'rgba(240,160,32,0.07)', border: 'rgba(240,160,32,0.28)', glow: 'rgba(240,160,32,0.15)' },
  info:     { color: '#00C8F0', bg: 'rgba(0,200,240,0.07)', border: 'rgba(0,200,240,0.22)', glow: 'rgba(0,200,240,0.12)' },
};

const TYPE_ICON = { event_risk: '⚡', news: '📡', surge: '▲', deploy: '✓' };

function NotifCard({
  n, onDismiss, index,
}: { n: AppNotification; onDismiss: (id: string) => void; index: number }) {
  const [show, setShow] = useState(false);
  const [progress, setProgress] = useState(100);
  const s = SEV[n.severity];

  useEffect(() => {
    const t = setTimeout(() => setShow(true), 60 + index * 100);
    return () => clearTimeout(t);
  }, [index]);

  useEffect(() => {
    if (!n.autoExpire) return;
    const start = Date.now();
    const id = setInterval(() => {
      const pct = Math.max(0, 100 - ((Date.now() - start) / n.autoExpire!) * 100);
      setProgress(pct);
      if (pct <= 0) { clearInterval(id); onDismiss(n.id); }
    }, 120);
    return () => clearInterval(id);
  }, [n.id, n.autoExpire, onDismiss]);

  return (
    <div style={{
      background: 'rgba(8,12,18,0.97)',
      border: `1px solid ${s.border}`,
      borderLeft: `3px solid ${s.color}`,
      borderRadius: 10,
      overflow: 'hidden',
      backdropFilter: 'blur(20px)',
      boxShadow: `0 16px 56px rgba(0,0,0,0.8), 0 0 40px ${s.glow}`,
      opacity: show ? 1 : 0,
      transform: show ? 'translateX(0) scale(1)' : 'translateX(28px) scale(0.96)',
      transition: 'opacity 0.4s ease, transform 0.45s cubic-bezier(0.34,1.2,0.64,1)',
      pointerEvents: 'all',
    }}>
      {/* Expire progress bar */}
      {n.autoExpire && (
        <div style={{ height: 2, background: 'rgba(255,255,255,0.04)' }}>
          <div style={{
            height: '100%', background: s.color,
            width: `${progress}%`,
            transition: 'width 0.12s linear',
            opacity: 0.45,
          }} />
        </div>
      )}

      <div style={{ padding: '12px 14px 14px' }}>
        {/* Tag row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 12 }}>{TYPE_ICON[n.type]}</span>
            <span style={{
              fontSize: 9, fontWeight: 800, color: s.color,
              letterSpacing: '0.16em', textTransform: 'uppercase',
            }}>{n.tag}</span>
            <div style={{
              width: 4, height: 4, borderRadius: '50%',
              background: s.color, boxShadow: `0 0 6px ${s.color}`,
              animation: 'blink-dot 2s ease-in-out infinite',
            }} />
          </div>
          <button
            onClick={() => onDismiss(n.id)}
            style={{
              background: 'none', border: 'none', color: '#4A5A6A',
              cursor: 'pointer', fontSize: 14, padding: '0 2px', lineHeight: 1,
              pointerEvents: 'all',
            }}
          >✕</button>
        </div>

        {/* Title */}
        <div style={{
          fontSize: 13, fontWeight: 700, color: '#EAF2FA',
          lineHeight: 1.3, marginBottom: 9,
        }}>{n.title}</div>

        {/* Stat pills */}
        {n.stats && n.stats.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
            {n.stats.map((st, i) => (
              <div key={i} style={{
                padding: '3px 8px', borderRadius: 4,
                background: s.bg, border: `1px solid ${s.border}`,
                fontSize: 10, whiteSpace: 'nowrap',
              }}>
                <span style={{ color: '#5A6A7A' }}>{st.label} </span>
                <span style={{ color: '#C8D8E8', fontWeight: 700, fontFamily: 'JetBrains Mono, monospace' }}>{st.value}</span>
              </div>
            ))}
          </div>
        )}

        {/* Detail lines */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {n.lines.map((line, i) => (
            <div key={i} style={{
              fontSize: 11, color: '#7A8FA0', lineHeight: 1.55,
              display: 'flex', gap: 7, alignItems: 'flex-start',
            }}>
              <span style={{ color: s.color, opacity: 0.55, flexShrink: 0 }}>›</span>
              <span>{line}</span>
            </div>
          ))}
        </div>

        {/* Action button */}
        {n.actionLabel && n.onAction && (
          <button
            onClick={n.onAction}
            style={{
              marginTop: 12, width: '100%', padding: '9px 12px',
              background: `linear-gradient(90deg, ${s.bg}, rgba(0,0,0,0))`,
              border: `1px solid ${s.border}`,
              borderRadius: 6, color: s.color,
              fontSize: 11, fontWeight: 700, cursor: 'pointer',
              letterSpacing: '0.08em', fontFamily: 'Inter, sans-serif',
              transition: 'all 0.15s', pointerEvents: 'all',
            }}
          >
            {n.actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}

interface Props {
  notifications: AppNotification[];
  onDismiss: (id: string) => void;
}

export function NotificationStack({ notifications, onDismiss }: Props) {
  if (!notifications.length) return null;
  return (
    <div style={{
      position: 'absolute',
      top: 10, right: 12,
      zIndex: 2000,
      display: 'flex', flexDirection: 'column', gap: 10,
      width: 312,
      pointerEvents: 'none',
    }}>
      {notifications.slice(0, 3).map((n, i) => (
        <NotifCard key={n.id} n={n} onDismiss={onDismiss} index={i} />
      ))}
    </div>
  );
}
