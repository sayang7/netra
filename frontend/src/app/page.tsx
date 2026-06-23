'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useNetraData } from '@/hooks/useNetraData';
import { useVoice } from '@/hooks/useVoice';
import { BootOverlay } from '@/components/BootOverlay';
import { DeployModal } from '@/components/DeployModal';
import { VoiceBar } from '@/components/VoiceBar';
import { ChatPanel } from '@/components/ChatPanel';
import { SituationBar } from '@/components/SituationBar';
import { WeatherBadge } from '@/components/WeatherBadge';
import { LiveFeed } from '@/components/LiveFeed';
import { NotificationStack, type AppNotification } from '@/components/NotificationStack';
import type { Situation } from '@/lib/types';
import type { Lang } from '@/lib/i18n';
import { t, LANG_LABELS } from '@/lib/i18n';
import { situationHeadline, situationDetail } from '@/lib/narrative';

const SituationMap = dynamic(() => import('@/components/SituationMap'), {
  ssr: false,
  loading: () => (
    <div style={{
      width: '100%', height: '100%',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#3A4A5A', fontSize: 11, letterSpacing: '0.12em',
      fontFamily: 'JetBrains Mono, monospace',
    }}>
      INITIALIZING MAP…
    </div>
  ),
});

function EyeLogo() {
  return (
    <svg width="26" height="13" viewBox="0 0 32 16" fill="none" style={{ flexShrink: 0 }}>
      <path d="M3,8 Q16,1 29,8" stroke="#00C8F0" strokeWidth="1.2" />
      <path d="M3,8 Q16,15 29,8" stroke="#00C8F0" strokeWidth="1.2" />
      <circle cx="16" cy="8" r="4" fill="none" stroke="#00C8F0" strokeWidth="1" />
      <circle cx="16" cy="8" r="1.5" fill="#00C8F0" />
    </svg>
  );
}

export default function Home() {
  const { data, source, loading } = useNetraData();
  const { speak, stop, speaking, transcript, cancelAndSpeak } = useVoice();

  const [booted, setBooted] = useState(false);
  const [selectedSituation, setSelectedSituation] = useState<string | null>(null);
  const [deployTarget, setDeployTarget] = useState<Situation | null>(null);
  const [lang, setLang] = useState<Lang>('en');
  const [liveActive, setLiveActive] = useState(false);
  const [clockStr, setClockStr] = useState('');
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const liveActiveRef = useRef(false);
  const timeoutIdsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const demoRun = useRef(false);

  const tr = t(lang);

  // ── IST clock ────────────────────────────────────────────────────────────────
  useEffect(() => {
    const tick = () => {
      const ist = new Date(Date.now() + 5.5 * 3600_000);
      setClockStr(ist.toISOString().slice(11, 19));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // ── Auto-select top situation ────────────────────────────────────────────────
  useEffect(() => {
    if (data?.situations?.length && !selectedSituation) {
      setSelectedSituation(data.situations[0]?.id ?? null);
    }
  }, [data, selectedSituation]);

  // ── Cleanup on unmount ───────────────────────────────────────────────────────
  useEffect(() => {
    return () => { timeoutIdsRef.current.forEach(clearTimeout); stop(); };
  }, [stop]);

  // ── Notification helpers ─────────────────────────────────────────────────────
  const dismissNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const addNotification = useCallback((n: AppNotification) => {
    setNotifications(prev => prev.find(x => x.id === n.id) ? prev : [...prev, n]);
  }, []);

  // ── Demo Orchestration ───────────────────────────────────────────────────────
  // Auto-plays 3.5s after boot: RCB stadium alert → news feed → surge prediction
  useEffect(() => {
    if (!booted || !data || demoRun.current) return;
    demoRun.current = true;

    // Find the Cubbon Park situation (near Chinnaswamy Stadium)
    const cubbonSit = data.situations.find(s =>
      ['cubbon', 'sheshadripuram', 'sadashiv', 'vasanthnagar'].some(k =>
        s.name.toLowerCase().includes(k)
      )
    ) ?? data.situations[Math.floor(data.situations.length * 0.4)];

    // ── T+3.5s: Flash Alert — Chinnaswamy Stadium event risk ─────────────────
    const t1 = setTimeout(() => {
      addNotification({
        id: 'demo-stadium',
        type: 'event_risk',
        severity: 'critical',
        tag: 'FLASH ALERT — EVENT RISK',
        title: 'RCB vs CSK Tonight · M. Chinnaswamy Stadium',
        stats: [
          { label: 'Expected crowd', value: '35,000+' },
          { label: 'Buffer zone',    value: '2km radius' },
          { label: 'Risk mult.',     value: '3.2×' },
          { label: 'Risk window',    value: '18:00–23:00' },
        ],
        lines: [
          'Historical: 3× incident rate during IPL home matches',
          'Cubbon Park PS — 14 officers available — 0.8km ETA',
          'Indiranagar PS — 8 officers available — 3.2km ETA',
          'Pre-deployment recommended by 17:30 IST',
        ],
        actionLabel: '▶ ASSESS & DEPLOY UNITS',
        onAction: () => {
          dismissNotification('demo-stadium');
          if (cubbonSit) {
            setSelectedSituation(cubbonSit.id);
            setDeployTarget(cubbonSit);
          }
          cancelAndSpeak(
            'Event risk alert. RCB versus CSK tonight at M. Chinnaswamy Stadium. ' +
            '35 thousand spectators expected. Historical data shows 3 times the incident rate ' +
            'within the 2 kilometre buffer zone. Cubbon Park station has 14 officers available. ' +
            'Pre-deployment by 17:30 is recommended.'
          );
        },
        autoExpire: 22000,
      });
      // Auto-zoom map to Cubbon Park area
      if (cubbonSit) setSelectedSituation(cubbonSit.id);
    }, 3500);

    // ── T+10s: Live news — crowd surge at Queens Road ─────────────────────────
    const t2 = setTimeout(() => {
      addNotification({
        id: 'demo-news',
        type: 'news',
        severity: 'high',
        tag: 'LIVE NEWS FEED',
        title: 'Crowd surge — Queens Road & MG Road Metro',
        stats: [
          { label: 'Source', value: 'BangaloreMirror' },
          { label: 'Time',   value: '3 min ago' },
        ],
        lines: [
          '"BTP deploys extra units at Cubbon Park junction"',
          '"45-min delays expected on Cubbon Road corridor"',
          '"RCB fans arriving at metro stations since 16:00 IST"',
        ],
        actionLabel: '◈ BRIEF THIS AREA',
        onAction: () => {
          dismissNotification('demo-news');
          cancelAndSpeak(
            'Live news update. Crowd surge near Queens Road and MG Road metro. ' +
            'BTP has deployed additional units at Cubbon Park junction. ' +
            '45 minute delays expected. RCB fans arriving since 16:00 IST.'
          );
        },
        autoExpire: 17000,
      });
    }, 10000);

    // ── T+17s: Predicted traffic surge — Cubbon Park zone ────────────────────
    const t3 = setTimeout(() => {
      const dep = cubbonSit?.deployed_manpower ?? 61;
      const rec = cubbonSit?.recommended_manpower ?? 92;
      addNotification({
        id: 'demo-surge',
        type: 'surge',
        severity: 'high',
        tag: 'PREDICTED SURGE — CUBBON PARK',
        title: 'Traffic density +180% vs 7-day baseline',
        stats: [
          { label: 'Model confidence', value: '87%' },
          { label: 'Officers',         value: `${dep}/${rec}` },
          { label: 'Gap',              value: `−${rec - dep}` },
        ],
        lines: [
          'Surge window: 16:30–20:30 IST (next 4 hours)',
          'Yeshwanthpur PS — 6 officers available — 12min ETA',
          'Suggested: divert MG Road traffic via Brigade Road',
        ],
        actionLabel: '▶ DEPLOY REINFORCEMENTS',
        onAction: () => {
          if (cubbonSit) setDeployTarget(cubbonSit);
          dismissNotification('demo-surge');
        },
        autoExpire: 20000,
      });
    }, 17000);

    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [booted, data, addNotification, dismissNotification, cancelAndSpeak]);

  // ── Situation select ─────────────────────────────────────────────────────────
  const handleSelectSituation = useCallback((id: string) => {
    setSelectedSituation(id);
    if (!data) return;
    const sit = data.situations.find(s => s.id === id);
    if (sit) cancelAndSpeak(situationHeadline(sit, lang) + '. ' + situationDetail(sit, lang));
  }, [data, lang, cancelAndSpeak]);

  // ── Brief Me ─────────────────────────────────────────────────────────────────
  const handleBriefMe = useCallback(() => {
    if (data?.city_brief?.voice_brief) cancelAndSpeak(data.city_brief.voice_brief);
  }, [data, cancelAndSpeak]);

  // ── Go Live ──────────────────────────────────────────────────────────────────
  const toggleLive = useCallback(() => {
    if (liveActiveRef.current) {
      timeoutIdsRef.current.forEach(clearTimeout);
      timeoutIdsRef.current = [];
      stop();
      liveActiveRef.current = false;
      setLiveActive(false);
      return;
    }
    if (!data?.situations?.length) return;
    liveActiveRef.current = true;
    setLiveActive(true);
    const count = Math.min(5, data.situations.length);
    const intro = lang === 'hi'
      ? `लाइव ब्रीफ — शीर्ष ${count} स्थितियां।`
      : lang === 'kn'
      ? `ಲೈವ್ ಬ್ರೀಫ್ — ಮೊದಲ ${count} ಪರಿಸ್ಥಿತಿಗಳು.`
      : `Live brief — top ${count} situations.`;
    cancelAndSpeak(intro);
    data.situations.slice(0, count).forEach((sit, i) => {
      const id = setTimeout(() => {
        if (!liveActiveRef.current) return;
        speak(situationHeadline(sit, lang) + '. ' + situationDetail(sit, lang));
      }, 1800 + i * 4200);
      timeoutIdsRef.current.push(id);
    });
    const finalId = setTimeout(() => {
      liveActiveRef.current = false;
      setLiveActive(false);
    }, 1800 + count * 4200 + 600);
    timeoutIdsRef.current.push(finalId);
  }, [data, lang, speak, cancelAndSpeak, stop]);

  const handleStop = useCallback(() => {
    timeoutIdsRef.current.forEach(clearTimeout);
    timeoutIdsRef.current = [];
    stop();
    liveActiveRef.current = false;
    setLiveActive(false);
  }, [stop]);

  // ── Derived state ────────────────────────────────────────────────────────────
  const cityBrief   = data?.city_brief;
  const totalRec    = cityBrief?.total_officers_recommended ?? 0;
  const totalDep    = cityBrief?.total_officers_deployed ?? 0;
  const statusColor = cityBrief?.status_color ?? '#4A5A6A';
  const critCount   = cityBrief?.critical_situations ?? 0;

  if (!booted) return <BootOverlay onDone={() => setBooted(true)} />;

  // Heights: header 52 + situationBar 144 + voiceBar 44 = 240px; map gets the rest
  // ChatPanel fixed bottom: 44 + 144 + 12 = 200px from viewport bottom

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100vh', background: '#06080B', overflow: 'hidden',
    }}>

      {/* ━━ HEADER ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <header style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '0 14px', height: 52, flexShrink: 0,
        background: 'rgba(8,12,20,0.98)',
        borderBottom: '1px solid #1A2535',
        boxShadow: '0 1px 0 rgba(0,200,240,0.05)',
      }}>
        {/* Brand */}
        <EyeLogo />
        <div style={{ flexShrink: 0 }}>
          <div style={{
            fontSize: 15, fontWeight: 800, letterSpacing: '0.14em',
            color: '#00C8F0', lineHeight: 1,
            textShadow: '0 0 20px rgba(0,200,240,0.45)',
          }}>NETRA</div>
          <div style={{ fontSize: 8, color: '#2A3A4A', letterSpacing: '0.18em', marginTop: 1 }}>
            {tr.appSub}
          </div>
        </div>

        <div style={{ width: 1, height: 20, background: '#1A2535', margin: '0 2px', flexShrink: 0 }} />

        {/* City status badge */}
        {cityBrief && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0,
            padding: '3px 9px', borderRadius: 5,
            background: `${statusColor}12`,
            border: `1px solid ${statusColor}38`,
          }}>
            <div style={{
              width: 5, height: 5, borderRadius: '50%',
              background: statusColor,
              boxShadow: `0 0 7px ${statusColor}`,
              animation: critCount >= 3 ? 'blink-dot 1.4s ease-in-out infinite' : 'none',
            }} />
            <span style={{ fontSize: 10, fontWeight: 800, color: statusColor, letterSpacing: '0.1em' }}>
              {cityBrief.status}
            </span>
            {critCount > 0 && (
              <span style={{ fontSize: 9, color: statusColor, opacity: 0.65 }}>
                {critCount} {lang === 'hi' ? 'गंभीर' : lang === 'kn' ? 'ತೀವ್ರ' : 'critical'}
              </span>
            )}
          </div>
        )}

        {/* Weather */}
        <WeatherBadge weather={data?.weather ?? null} />

        {/* Officers deployed / needed */}
        {cityBrief && totalRec > 0 && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0,
            padding: '3px 9px', borderRadius: 5,
            background: 'rgba(255,255,255,0.025)', border: '1px solid #1A2535',
          }}>
            <span style={{ fontSize: 9, color: '#3A4A5A', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              {lang === 'hi' ? 'अधिकारी' : lang === 'kn' ? 'ಅಧಿಕಾರಿಗಳು' : 'Officers'}
            </span>
            <span style={{
              fontFamily: 'JetBrains Mono, monospace', fontSize: 12, fontWeight: 700,
              color: totalDep / totalRec < 0.7 ? '#F0A020' : '#C8D8E8',
            }}>
              {totalDep}<span style={{ color: '#2A3A4A' }}>/{totalRec}</span>
            </span>
          </div>
        )}

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* IST clock */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0,
          padding: '3px 9px', borderRadius: 5,
          background: 'rgba(0,200,240,0.04)', border: '1px solid rgba(0,200,240,0.1)',
        }}>
          <div style={{ width: 4, height: 4, borderRadius: '50%', background: '#00C8F0', boxShadow: '0 0 4px #00C8F0', flexShrink: 0 }} />
          <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: '#00C8F0', letterSpacing: '0.05em' }}>
            {clockStr}
          </span>
          <span style={{ fontSize: 8, color: '#2A3A4A', letterSpacing: '0.1em' }}>IST</span>
        </div>

        {/* Offline badge */}
        {source === 'fallback' && (
          <span style={{
            fontSize: 9, fontWeight: 700, padding: '3px 7px', borderRadius: 4, flexShrink: 0,
            background: 'rgba(240,160,32,0.1)', color: '#F0A020',
            border: '1px solid rgba(240,160,32,0.28)', letterSpacing: '0.08em',
          }}>{tr.offline}</span>
        )}

        {/* Language switcher */}
        <div style={{
          display: 'flex', gap: 1, padding: '2px',
          borderRadius: 6, background: '#0C1017', border: '1px solid #1A2535', flexShrink: 0,
        }}>
          {(['en', 'hi', 'kn'] as Lang[]).map(l => (
            <button key={l} onClick={() => setLang(l)} style={{
              padding: '3px 8px', borderRadius: 4, border: 'none', cursor: 'pointer',
              fontSize: 10, fontWeight: l === lang ? 700 : 400,
              background: l === lang ? 'rgba(0,200,240,0.14)' : 'transparent',
              color: l === lang ? '#00C8F0' : '#4A5A6A',
              transition: 'all 0.15s',
            }}>
              {LANG_LABELS[l]}
            </button>
          ))}
        </div>
      </header>

      {/* ━━ MAP ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>

        {/* Map tile */}
        {data ? (
          <SituationMap
            situations={data.situations ?? []}
            corridorCongestion={data.corridor_congestion ?? []}
            incidents={data.incidents}
            selected={selectedSituation}
            lang={lang}
            onSelect={handleSelectSituation}
            bounds={data.bounds}
          />
        ) : (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            height: '100%', color: '#3A4A5A', fontSize: 11,
            fontFamily: 'JetBrains Mono, monospace', letterSpacing: '0.12em',
          }}>
            {loading ? '● CONNECTING TO COMMAND FEED…' : 'NO DATA — CHECK BACKEND'}
          </div>
        )}

        {/* Top-left: city label */}
        <div style={{
          position: 'absolute', top: 10, left: 10, zIndex: 800,
          background: 'rgba(6,8,11,0.88)', border: '1px solid #1A2535',
          padding: '4px 10px', borderRadius: 5,
          fontSize: 9, color: '#3A4A5A', letterSpacing: '0.14em', fontWeight: 700,
          backdropFilter: 'blur(8px)', pointerEvents: 'none',
        }}>
          {lang === 'hi' ? 'बेंगलुरु' : lang === 'kn' ? 'ಬೆಂಗಳೂರು' : 'BENGALURU'} ·{' '}
          {data?.situations?.length ?? '—'} {tr.situations.toUpperCase()}
        </div>

        {/* Top-right: notification stack (no other overlays here) */}
        <NotificationStack notifications={notifications} onDismiss={dismissNotification} />

        {/* Bottom-left: live feed */}
        {data?.live_feed && <LiveFeed items={data.live_feed} />}
      </div>

      {/* ━━ SITUATION BAR ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {data && (
        <SituationBar
          situations={data.situations ?? []}
          selected={selectedSituation}
          lang={lang}
          onSelect={handleSelectSituation}
          onDeploy={setDeployTarget}
        />
      )}

      {/* ━━ VOICE BAR ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <VoiceBar
        speaking={speaking}
        transcript={transcript}
        liveActive={liveActive}
        lang={lang}
        onToggleLive={toggleLive}
        onStop={handleStop}
        onBriefMe={handleBriefMe}
      />

      {/* ━━ CHAT (fixed, clears above voicebar + situationbar) ━━━━━━━━━━━━━ */}
      {data && <ChatPanel lang={lang} onSpeak={cancelAndSpeak} />}

      {/* ━━ DEPLOY MODAL ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {deployTarget && (
        <DeployModal
          situation={deployTarget}
          lang={lang}
          onClose={() => setDeployTarget(null)}
          onVoice={cancelAndSpeak}
        />
      )}
    </div>
  );
}
