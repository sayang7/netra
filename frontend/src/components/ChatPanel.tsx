'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import type { Lang } from '@/lib/i18n';

interface Message {
  role: 'user' | 'ai';
  text: string;
}

const SUGGESTIONS: Record<string, string[]> = {
  en: [
    'Which situations need more officers?',
    'Brief me on the deployment gap',
    'What\'s the peak risk window today?',
    'Which corridor has the most closures?',
  ],
  hi: [
    'किन स्थानों पर अधिक अधिकारी चाहिए?',
    'तैनाती की कमी के बारे में बताएं',
    'आज उच्च जोखिम का समय क्या है?',
    'किस कॉरिडोर पर सबसे ज्यादा बंदी है?',
  ],
  kn: [
    'ಯಾವ ಸ್ಥಳಗಳಿಗೆ ಹೆಚ್ಚು ಅಧಿಕಾರಿಗಳು ಬೇಕು?',
    'ನಿಯೋಜನೆ ಅಂತರದ ಬಗ್ಗೆ ತಿಳಿಸಿ',
    'ಇಂದು ಗರಿಷ್ಠ ಅಪಾಯದ ಸಮಯ ಯಾವುದು?',
    'ಯಾವ ಕಾರಿಡಾರ್‌ನಲ್ಲಿ ಹೆಚ್ಚು ಮುಚ್ಚಿದ ರಸ್ತೆಗಳಿವೆ?',
  ],
};

interface Props {
  lang: Lang;
  onSpeak?: (text: string) => void;
}

export function ChatPanel({ lang, onSpeak }: Props) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && inputRef.current) inputRef.current.focus();
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages(m => [...m, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);
    setError('');

    try {
      const res = await api.chat(trimmed, lang);
      setMessages(m => [...m, { role: 'ai', text: res.response }]);
      onSpeak?.(res.response);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Connection failed';
      setError(msg.includes('503') ? 'AI assistant offline — set ANTHROPIC_API_KEY on server' : 'Failed to reach AI. Is the backend running?');
    } finally {
      setLoading(false);
    }
  }, [loading, lang, onSpeak]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); }
    if (e.key === 'Escape') setOpen(false);
  };

  return (
    <>
      {/* Floating trigger button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          style={{
            position: 'fixed', bottom: 206, right: 16, zIndex: 200,
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '8px 14px', borderRadius: 20,
            background: '#0C1017', border: '1px solid #243040',
            color: '#00C8F0', fontSize: 12, fontWeight: 600,
            cursor: 'pointer', boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
            letterSpacing: '0.04em',
          }}
        >
          <span style={{ fontSize: 14 }}>◈</span> NETRA AI
          {messages.length > 0 && (
            <span style={{
              background: '#F03050', color: '#fff',
              borderRadius: 10, padding: '1px 5px', fontSize: 9, fontWeight: 700,
            }}>{messages.filter(m => m.role === 'ai').length}</span>
          )}
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div style={{
          position: 'fixed', bottom: 206, right: 16, zIndex: 200,
          width: 380, maxHeight: 480,
          background: '#0C1017', border: '1px solid #1A2535',
          borderRadius: 12, boxShadow: '0 16px 48px rgba(0,0,0,0.7)',
          display: 'flex', flexDirection: 'column',
          overflow: 'hidden',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '12px 16px', borderBottom: '1px solid #1A2535',
            background: '#101620',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 16, color: '#00C8F0' }}>◈</span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#C8D8E8', letterSpacing: '0.06em' }}>
                  NETRA AI
                </div>
                <div style={{ fontSize: 9, color: '#4A5A6A' }}>Command Intelligence Assistant</div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} style={{
              background: 'none', border: 'none', color: '#4A5A6A',
              fontSize: 16, cursor: 'pointer', padding: '2px 4px', lineHeight: 1,
            }}>✕</button>
          </div>

          {/* Messages */}
          <div style={{
            flex: 1, overflowY: 'auto', padding: 14,
            display: 'flex', flexDirection: 'column', gap: 12,
            minHeight: 200,
          }}>
            {messages.length === 0 && !loading && (
              <div>
                <div style={{ fontSize: 11, color: '#4A5A6A', marginBottom: 10, lineHeight: 1.6 }}>
                  Ask me anything about the current traffic situation, deployments, or incident patterns.
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(SUGGESTIONS[lang] ?? SUGGESTIONS.en).map((s, i) => (
                    <button
                      key={i}
                      onClick={() => send(s)}
                      style={{
                        textAlign: 'left', padding: '7px 10px', borderRadius: 6,
                        background: '#06080B', border: '1px solid #1A2535',
                        color: '#7A8FA0', fontSize: 11, cursor: 'pointer',
                        lineHeight: 1.4,
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start',
                }}
              >
                <div style={{
                  maxWidth: '85%',
                  padding: '8px 12px',
                  borderRadius: m.role === 'user' ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
                  background: m.role === 'user'
                    ? 'rgba(0,200,240,0.12)'
                    : '#06080B',
                  border: m.role === 'user'
                    ? '1px solid rgba(0,200,240,0.25)'
                    : '1px solid #1A2535',
                  fontSize: 12,
                  color: m.role === 'user' ? '#C8D8E8' : '#7A8FA0',
                  lineHeight: 1.55,
                }}>
                  {m.text}
                </div>
              </div>
            ))}

            {loading && (
              <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <div style={{
                  padding: '8px 14px', borderRadius: '12px 12px 12px 4px',
                  background: '#06080B', border: '1px solid #1A2535',
                  fontSize: 11, color: '#4A5A6A',
                  display: 'flex', gap: 3, alignItems: 'center',
                }}>
                  <span style={{ animation: 'blink-dot 1s infinite 0s' }}>●</span>
                  <span style={{ animation: 'blink-dot 1s infinite 0.3s' }}>●</span>
                  <span style={{ animation: 'blink-dot 1s infinite 0.6s' }}>●</span>
                </div>
              </div>
            )}

            {error && (
              <div style={{
                padding: '8px 12px', borderRadius: 6,
                background: 'rgba(240,48,80,0.08)', border: '1px solid rgba(240,48,80,0.2)',
                fontSize: 11, color: '#F03050',
              }}>
                {error}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div style={{
            padding: '10px 12px',
            borderTop: '1px solid #1A2535',
            display: 'flex', gap: 8,
          }}>
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value.slice(0, 500))}
              onKeyDown={onKeyDown}
              placeholder={
                lang === 'hi' ? 'पूछें...' :
                lang === 'kn' ? 'ಕೇಳಿ...' :
                'Ask NETRA anything...'
              }
              disabled={loading}
              style={{
                flex: 1, background: '#06080B', border: '1px solid #1A2535',
                borderRadius: 8, padding: '8px 10px', color: '#C8D8E8',
                fontSize: 12, fontFamily: 'Inter, sans-serif', outline: 'none',
              }}
            />
            <button
              onClick={() => send(input)}
              disabled={loading || !input.trim()}
              style={{
                padding: '8px 12px', borderRadius: 8, border: 'none',
                background: input.trim() ? '#00C8F0' : '#1A2535',
                color: input.trim() ? '#06080B' : '#4A5A6A',
                fontSize: 13, fontWeight: 700, cursor: input.trim() ? 'pointer' : 'default',
                transition: 'all 0.15s',
              }}
            >
              ▶
            </button>
          </div>
        </div>
      )}
    </>
  );
}
