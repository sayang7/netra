'use client';
import type { Lang } from '@/lib/i18n';
import { t } from '@/lib/i18n';

interface Props {
  speaking: boolean;
  transcript: string;
  liveActive: boolean;
  lang: Lang;
  onToggleLive: () => void;
  onStop: () => void;
  onBriefMe: () => void;
}

export function VoiceBar({ speaking, transcript, liveActive, lang, onToggleLive, onStop, onBriefMe }: Props) {
  const tr = t(lang);

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '0 14px', height: 44, flexShrink: 0,
      background: '#0C1017', borderTop: '1px solid #1A2535',
    }}>
      {/* CSS-only waveform */}
      <div className="voicebar-wave" data-active={speaking ? 'true' : 'false'} style={{ display: 'flex', alignItems: 'flex-end', gap: 2, width: 36, height: 18 }}>
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <div
            key={i}
            className={speaking ? `voicebar-bar voicebar-bar-${i}` : 'voicebar-bar'}
            style={{
              flex: 1, borderRadius: 1,
              background: speaking ? '#00C8F0' : '#1A2535',
              height: speaking ? undefined : '20%',
            }}
          />
        ))}
      </div>

      {/* Transcript */}
      <div style={{
        flex: 1, fontSize: 11, color: speaking ? '#C8D8E8' : '#4A5A6A',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      }}>
        {transcript || tr.voiceReady}
      </div>

      {/* Brief Me */}
      <button
        onClick={onBriefMe}
        style={{
          padding: '5px 12px', borderRadius: 6, border: '1px solid rgba(0,200,240,0.3)',
          fontSize: 11, fontWeight: 600, cursor: 'pointer',
          background: 'rgba(0,200,240,0.08)', color: '#00C8F0',
          letterSpacing: '0.04em',
        }}
      >
        ◈ {tr.briefMe}
      </button>

      {/* Go Live / Stop */}
      <button
        onClick={onToggleLive}
        style={{
          padding: '5px 14px', borderRadius: 6, border: 'none',
          fontSize: 11, fontWeight: 600, cursor: 'pointer',
          background: liveActive ? 'rgba(240,48,80,0.15)' : 'rgba(0,200,240,0.1)',
          color: liveActive ? '#F03050' : '#00C8F0',
          letterSpacing: '0.04em',
        }}
      >
        {liveActive ? `■ ${tr.stop}` : `▶ ${tr.goLive}`}
      </button>

      {speaking && (
        <button
          onClick={onStop}
          style={{
            padding: '5px 10px', borderRadius: 6, border: '1px solid rgba(240,48,80,0.3)',
            fontSize: 11, fontWeight: 600, cursor: 'pointer',
            background: 'rgba(240,48,80,0.1)', color: '#F03050',
          }}
        >
          ■ {tr.stop}
        </button>
      )}
    </div>
  );
}
