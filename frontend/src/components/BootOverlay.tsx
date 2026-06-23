'use client';
import { useEffect, useState, useCallback, useRef } from 'react';

const LINES = [
  'Analyzing 8,204 historical incidents...',
  'Identifying situations across Bengaluru...',
  'Computing corridor congestion levels...',
  'Calculating deployment recommendations...',
  'Weather intelligence online.',
  'NETRA Intelligence online.',
];

export function BootOverlay({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<'eye' | 'boot' | 'title' | 'gone'>('eye');
  const [lines, setLines] = useState<string[]>([]);
  const [eyeOpen, setEyeOpen] = useState(false);
  const doneRef = useRef(onDone);
  useEffect(() => { doneRef.current = onDone; });

  const finish = useCallback(() => {
    setPhase('gone');
    doneRef.current();
  }, []);

  useEffect(() => {
    const t1 = setTimeout(() => setEyeOpen(true), 300);
    const t2 = setTimeout(() => setPhase('boot'), 900);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  useEffect(() => {
    if (phase !== 'boot') return;
    let i = 0;
    let cancelled = false;
    const add = () => {
      if (cancelled) return;
      if (i < LINES.length) {
        setLines(p => [...p, LINES[i++]]);
        setTimeout(add, 420 + Math.random() * 180);
      } else {
        setTimeout(() => { if (!cancelled) setPhase('title'); }, 400);
      }
    };
    const t = setTimeout(add, 80);
    return () => { cancelled = true; clearTimeout(t); };
  }, [phase]);

  // Separate effect: once title shows, finish after a beat
  useEffect(() => {
    if (phase !== 'title') return;
    const t = setTimeout(finish, 1400);
    return () => clearTimeout(t);
  }, [phase, finish]);

  if (phase === 'gone') return null;

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: '#06080B',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        transition: phase === 'title' ? 'opacity 0.5s' : undefined,
      }}
    >
      {/* Skip button */}
      <button
        onClick={finish}
        style={{
          position: 'absolute', top: 16, right: 16,
          background: 'transparent', border: '1px solid #1A2535',
          color: '#4A5A6A', fontSize: 11, padding: '4px 10px',
          borderRadius: 5, cursor: 'pointer', letterSpacing: '0.06em',
        }}
      >
        Skip
      </button>

      {/* Eye SVG */}
      {(phase === 'eye' || phase === 'boot') && (
        <svg width="80" height="40" viewBox="0 0 80 40" fill="none" style={{ marginBottom: 32 }}>
          <path d="M8,20 Q40,34 72,20" stroke="#00C8F0" strokeWidth="1.5" opacity="0.5" />
          <path
            d={eyeOpen ? "M8,20 Q40,4 72,20" : "M8,20 Q40,18 72,20"}
            stroke="#00C8F0" strokeWidth="1.5"
            style={{ transition: 'all 0.9s cubic-bezier(0.4,0,0.2,1)' }}
          />
          <circle
            cx="40" cy="20" r={eyeOpen ? 10 : 0} fill="none"
            stroke="#00C8F0" strokeWidth="1"
            style={{ transition: 'r 0.5s 0.4s' }}
          />
          <circle
            cx="40" cy="20" r={eyeOpen ? 4 : 0} fill="#00C8F0"
            style={{ transition: 'r 0.4s 0.6s', filter: 'drop-shadow(0 0 6px #00C8F0)' }}
          />
          {eyeOpen && <>
            <line x1="8" y1="20" x2="28" y2="20" stroke="#00C8F0" strokeWidth="0.5" opacity="0.3" />
            <line x1="52" y1="20" x2="72" y2="20" stroke="#00C8F0" strokeWidth="0.5" opacity="0.3" />
          </>}
        </svg>
      )}

      {phase === 'boot' && (
        <div style={{ maxWidth: 480, width: '100%', padding: '0 32px' }}>
          {lines.map((line, i) => (
            <div key={i} style={{
              fontSize: 12, color: '#7A8FA0', lineHeight: '1.8',
              fontFamily: 'JetBrains Mono, monospace',
              animation: 'fadeIn 0.2s',
            }}>
              <span style={{ color: '#00C8F0', marginRight: 8 }}>›</span>{line}
            </div>
          ))}
        </div>
      )}

      {phase === 'title' && (
        <div style={{ textAlign: 'center' }}>
          <div style={{
            fontSize: 56, fontWeight: 700, letterSpacing: '0.25em',
            color: '#00C8F0', fontFamily: 'Inter, sans-serif',
            textShadow: '0 0 40px rgba(0,200,240,0.5)',
          }}>
            NETRA
          </div>
          <div style={{
            marginTop: 12, fontSize: 11, letterSpacing: '0.35em',
            color: '#4A5A6A', fontFamily: 'Inter, sans-serif',
          }}>
            THE EYE IS ONLINE
          </div>
          <div style={{
            height: 1, width: 200,
            background: 'linear-gradient(90deg, transparent, #00C8F0, transparent)',
            margin: '20px auto 0',
          }} />
        </div>
      )}

      <style>{`@keyframes fadeIn { from { opacity:0; transform:translateX(-4px); } to { opacity:1; transform:none; } }`}</style>
    </div>
  );
}
