'use client';
import { useState, useMemo, useEffect } from 'react';
import type { Situation } from '@/lib/types';
import type { Lang } from '@/lib/i18n';
import { t, tierLabel } from '@/lib/i18n';
import { buildSituationDispatch } from '@/lib/narrative';
import { TIER_COLOR } from '@/lib/constants';

const CHANNELS = ['Radio Ch. 1', 'Radio Ch. 2', 'WhatsApp Group', 'Walkie-Talkie'];

interface Props {
  situation: Situation;
  lang: Lang;
  onClose: () => void;
  onVoice: (text: string) => void;
}

export function DeployModal({ situation: sit, lang, onClose, onVoice }: Props) {
  const tr = t(lang);
  const [units, setUnits] = useState(sit.recommended_manpower);
  const [channel, setChannel] = useState(CHANNELS[0]);
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const color = TIER_COLOR[sit.risk_level] ?? '#4A5A6A';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const message = useMemo(() => buildSituationDispatch(sit, units, lang), [sit, units, lang]);

  const unitOptions = [
    Math.max(1, sit.recommended_manpower - 4),
    sit.recommended_manpower,
    sit.recommended_manpower + 4,
    sit.recommended_manpower + 8,
  ];

  const dispatch = () => {
    onVoice(message);
    setSent(true);
    setTimeout(onClose, 1800);
  };

  const copy = () => {
    navigator.clipboard.writeText(message).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 1500);
    });
  };

  const gap = sit.recommended_manpower - sit.deployed_manpower;
  const depPct = Math.round(sit.deployed_manpower / Math.max(sit.recommended_manpower, 1) * 100);

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 50,
        background: 'rgba(6,8,11,0.8)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end',
        padding: 16,
      }}
    >
      <div style={{
        background: '#0C1017', border: '1px solid #1A2535', borderRadius: 12,
        width: 440, maxHeight: '88vh', overflowY: 'auto',
        boxShadow: '0 24px 64px rgba(0,0,0,0.7)',
        borderTop: `3px solid ${color}`,
      }}>
        {/* Header */}
        <div style={{ padding: '14px 16px 12px', borderBottom: '1px solid #1A2535' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', color, marginBottom: 4, textTransform: 'uppercase' }}>
                {tierLabel(sit.risk_level, lang)} · {tr.deployTitle}
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#C8D8E8', lineHeight: 1.2 }}>
                {sit.name}
              </div>
              <div style={{ fontSize: 11, color: '#7A8FA0', marginTop: 2 }}>
                {sit.incident_count} incidents · {sit.total_closures} closures · Zone {sit.zone}
              </div>
            </div>
            <button onClick={onClose} style={{
              background: 'none', border: 'none', color: '#4A5A6A',
              fontSize: 18, cursor: 'pointer', padding: '0 4px', lineHeight: 1,
            }}>✕</button>
          </div>

          {/* Officer status */}
          <div style={{ marginTop: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#4A5A6A', marginBottom: 4 }}>
              <span>{tr.officersDeployed}: <span style={{ color: '#C8D8E8', fontFamily: 'JetBrains Mono, monospace' }}>{sit.deployed_manpower}/{sit.recommended_manpower}</span></span>
              {gap > 0 && <span style={{ color: '#F0A020' }}>Gap: {gap} officers</span>}
            </div>
            <div style={{ height: 4, borderRadius: 2, background: '#1A2535', overflow: 'hidden' }}>
              <div style={{
                height: '100%', borderRadius: 2, background: depPct < 50 ? '#F03050' : '#F0A020',
                width: `${Math.min(100, depPct)}%`,
              }} />
            </div>
          </div>

          {sit.hour_relevance > 1.5 && (
            <div style={{ marginTop: 8, fontSize: 10, fontWeight: 700, color: '#F0C020' }}>
              ⚡ {tr.predictedSurge} — {sit.historical_context}
            </div>
          )}
        </div>

        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Unit selector */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', color: '#4A5A6A', marginBottom: 8, textTransform: 'uppercase' }}>
              {lang === 'hi' ? 'तैनात करें' : lang === 'kn' ? 'ನಿಯೋಜಿಸಿ' : 'Officers to Deploy'}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {unitOptions.map(n => (
                <button key={n} onClick={() => setUnits(n)} style={{
                  flex: 1, padding: '8px 4px', borderRadius: 6, cursor: 'pointer',
                  border: units === n ? `1px solid ${color}` : '1px solid #1A2535',
                  background: units === n ? `${color}1A` : '#101620',
                  color: units === n ? color : '#7A8FA0',
                  fontSize: 15, fontWeight: 700,
                  fontFamily: 'JetBrains Mono, monospace',
                  transition: 'all 0.15s',
                }}>
                  {n}
                  {n === sit.recommended_manpower && (
                    <div style={{ fontSize: 8, color, opacity: 0.8, marginTop: 1, fontFamily: 'Inter, sans-serif' }}>REC</div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Channel selector */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', color: '#4A5A6A', marginBottom: 8, textTransform: 'uppercase' }}>
              {lang === 'hi' ? 'संचार चैनल' : lang === 'kn' ? 'ಸಂವಹನ ಚಾನಲ್' : 'Dispatch Channel'}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {CHANNELS.map(ch => (
                <button key={ch} onClick={() => setChannel(ch)} style={{
                  padding: '5px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11,
                  border: channel === ch ? `1px solid ${color}` : '1px solid #1A2535',
                  background: channel === ch ? `${color}1A` : 'transparent',
                  color: channel === ch ? color : '#7A8FA0',
                  transition: 'all 0.15s',
                }}>
                  {ch}
                </button>
              ))}
            </div>
          </div>

          {/* Nearest stations */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', color: '#4A5A6A', marginBottom: 10, textTransform: 'uppercase' }}>
              {tr.nearestUnits}
            </div>
            {sit.nearest_stations.map((s, i) => (
              <div key={i} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '8px 0',
                borderBottom: i < sit.nearest_stations.length - 1 ? '1px solid #1A2535' : 'none',
              }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500, color: '#C8D8E8' }}>{s.name}</div>
                  <div style={{ fontSize: 11, color: '#4A5A6A', marginTop: 1 }}>{s.zone} Zone · {s.dist} km</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#7A8FA0', fontFamily: 'JetBrains Mono, monospace' }}>~{s.eta}min</div>
                  <div style={{ fontSize: 10, color: '#4A5A6A' }}>response</div>
                </div>
              </div>
            ))}
          </div>

          {/* Dispatch message */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', color: '#4A5A6A', marginBottom: 8, textTransform: 'uppercase' }}>
              {tr.dispatchMsg}
            </div>
            <div style={{
              background: '#06080B', border: '1px solid #1A2535', borderRadius: 6,
              padding: '10px 12px', fontSize: 12, color: '#C8D8E8', lineHeight: 1.75,
            }}>
              {message}
            </div>
            <button onClick={copy} style={{
              marginTop: 6, width: '100%', padding: '7px',
              background: 'transparent', border: '1px solid #1A2535',
              borderRadius: 6, color: '#4A5A6A', fontSize: 11, cursor: 'pointer',
              fontFamily: 'Inter, sans-serif', transition: 'all 0.15s',
            }}>
              {copied ? '✓ Copied to clipboard' : tr.copyMsg}
            </button>
          </div>

          {/* CTA */}
          {sent ? (
            <div style={{
              padding: '12px', borderRadius: 8, textAlign: 'center',
              background: 'rgba(24,200,122,0.08)', border: '1px solid rgba(24,200,122,0.25)',
              fontSize: 13, fontWeight: 600, color: '#18C87A',
            }}>
              {lang === 'hi' ? `✓ ${channel} से भेजा गया — वॉयस पुष्टि` : lang === 'kn' ? `✓ ${channel} ಮೂಲಕ ಕಳುಹಿಸಲಾಗಿದೆ — ವಾಯ್ಸ್ ದೃಢ` : `✓ Dispatched via ${channel} — Voice confirmed`}
            </div>
          ) : (
            <button
              onClick={dispatch}
              style={{
                width: '100%', padding: '12px', borderRadius: 8, border: 'none',
                background: color, color: '#06080B', fontSize: 13, fontWeight: 700,
                cursor: 'pointer', fontFamily: 'Inter, sans-serif',
                letterSpacing: '0.02em', minHeight: 44,
              }}
            >
              {tr.confirmDispatch} — {units} officers
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
