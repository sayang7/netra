'use client';
import { useEffect, useRef } from 'react';
import type { Situation } from '@/lib/types';
import type { Lang } from '@/lib/i18n';
import { t, tierLabel } from '@/lib/i18n';
import { TIER_COLOR } from '@/lib/constants';

interface Props {
  situations: Situation[];
  selected: string | null;
  lang: Lang;
  onSelect: (id: string) => void;
  onDeploy: (sit: Situation) => void;
}

export function SituationBar({ situations, selected, lang, onSelect, onDeploy }: Props) {
  const tr = t(lang);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedRef.current) {
      selectedRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [selected]);

  if (!situations.length) {
    return (
      <div style={{
        height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center',
        borderTop: '1px solid #1A2535', background: '#0A0E16',
        fontSize: 10, color: '#3A4A5A', letterSpacing: '0.1em',
        fontFamily: 'JetBrains Mono, monospace',
      }}>
        LOADING SITUATION DATA…
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex', gap: 8, padding: '8px 12px',
        overflowX: 'auto', flexShrink: 0,
        borderTop: '1px solid #1A2535',
        background: 'rgba(8,12,20,0.98)',
        scrollSnapType: 'x mandatory',
        scrollbarWidth: 'none',
        height: 144,
        alignItems: 'stretch',
        backdropFilter: 'blur(12px)',
      }}
    >
      {situations.map(sit => {
        const color = TIER_COLOR[sit.risk_level] ?? '#4A5A6A';
        const isSelected = sit.id === selected;
        const depPct = Math.round(sit.deployed_manpower / Math.max(sit.recommended_manpower, 1) * 100);
        const gap = sit.recommended_manpower - sit.deployed_manpower;
        const barColor = depPct < 50 ? '#F03050' : depPct < 75 ? '#F0A020' : '#18C87A';
        const surge = sit.hour_relevance > 1.5;

        const truncName = sit.name.length > 17 ? sit.name.slice(0, 17) + '…' : sit.name;

        return (
          <div
            key={sit.id}
            ref={isSelected ? selectedRef : undefined}
            onClick={() => onSelect(sit.id)}
            style={{
              flexShrink: 0,
              width: 212,
              scrollSnapAlign: 'start',
              borderRadius: 9,
              background: isSelected
                ? `rgba(${color === '#F03050' ? '240,48,80' : color === '#F0A020' ? '240,160,32' : color === '#00C8F0' ? '0,200,240' : '24,200,122'},0.07)`
                : 'rgba(12,18,28,0.9)',
              border: `1px solid ${isSelected ? color + '60' : '#1A2535'}`,
              borderLeft: `3px solid ${color}`,
              boxShadow: isSelected ? `0 0 24px ${color}20, inset 0 0 12px ${color}06` : 'none',
              padding: '9px 11px 8px',
              cursor: 'pointer',
              display: 'flex', flexDirection: 'column', gap: 6,
              transform: isSelected ? 'scale(1.018)' : 'scale(1)',
              transition: 'all 0.18s cubic-bezier(0.4,0,0.2,1)',
              backdropFilter: 'blur(8px)',
            }}
          >
            {/* Name + tier */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#DCE8F4', lineHeight: 1, flex: 1, minWidth: 0 }}>
                <span style={{ color, marginRight: 4, fontSize: 8 }}>●</span>
                {truncName}
              </div>
              <span style={{
                fontSize: 8, fontWeight: 800, color, letterSpacing: '0.1em',
                background: `${color}18`, border: `1px solid ${color}35`,
                padding: '2px 5px', borderRadius: 3, whiteSpace: 'nowrap',
                textTransform: 'uppercase',
              }}>
                {tierLabel(sit.risk_level, lang)}
              </span>
            </div>

            {/* Incident + closure counts */}
            <div style={{ fontSize: 10, color: '#5A6A7A', fontFamily: 'JetBrains Mono, monospace' }}>
              <span style={{ color: '#8A9AAA' }}>{sit.incident_count}</span> inc &nbsp;·&nbsp;
              <span style={{ color: sit.total_closures > 0 ? '#F0A020' : '#5A6A7A' }}>{sit.total_closures}</span> closed
            </div>

            {/* Officer bar */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, marginBottom: 4 }}>
                <span style={{ fontFamily: 'JetBrains Mono, monospace', color: barColor, fontWeight: 600 }}>
                  {sit.deployed_manpower}/{sit.recommended_manpower}
                </span>
                <span style={{ color: gap > 0 ? '#F0A020' : '#18C87A', fontWeight: 600 }}>
                  {gap > 0 ? `−${gap} gap` : '✓ ok'}
                </span>
              </div>
              <div style={{ height: 3, borderRadius: 2, background: '#1A2535', overflow: 'hidden' }}>
                <div style={{
                  height: '100%', borderRadius: 2,
                  width: `${Math.min(100, depPct)}%`,
                  background: barColor,
                  boxShadow: `0 0 6px ${barColor}60`,
                  transition: 'width 0.4s ease',
                }} />
              </div>
            </div>

            {/* Surge badge */}
            {surge && (
              <div style={{ fontSize: 9, fontWeight: 700, color: '#F0C020', letterSpacing: '0.07em' }}>
                ⚡ {tr.predictedSurge}
              </div>
            )}

            {/* Deploy button */}
            <button
              onClick={e => { e.stopPropagation(); onDeploy(sit); }}
              style={{
                marginTop: 'auto', width: '100%', padding: '5px 0',
                borderRadius: 5, border: `1px solid ${color}50`,
                cursor: 'pointer',
                background: `linear-gradient(90deg, ${color}20, ${color}08)`,
                color,
                fontSize: 10, fontWeight: 700, letterSpacing: '0.06em',
                minHeight: 26, transition: 'all 0.15s',
                fontFamily: 'Inter, sans-serif',
              }}
            >
              ▶ {tr.deployBtn}
            </button>
          </div>
        );
      })}
    </div>
  );
}
