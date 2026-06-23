'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export function useVoice() {
  const [speaking, setSpeaking] = useState(false);
  const [transcript, setTranscript] = useState<string>('');
  const queue = useRef<string[]>([]);
  const busy = useRef(false);

  // Chrome 66+ suspends speechSynthesis after ~14s silence — keepalive via pause/resume
  useEffect(() => {
    const id = setInterval(() => {
      if (typeof window === 'undefined') return;
      const synth = window.speechSynthesis;
      if (synth?.speaking && !synth.paused) {
        synth.pause();
        synth.resume();
      }
    }, 12000);
    return () => clearInterval(id);
  }, []);

  const drain = useCallback(() => {
    if (busy.current || queue.current.length === 0 || typeof window === 'undefined') return;
    const synth = window.speechSynthesis;
    if (!synth) return;

    // Recover from paused state (Chrome bug)
    if (synth.paused) synth.resume();

    const text = queue.current.shift()!;
    busy.current = true;
    setSpeaking(true);

    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'en-IN';   // Indian English — better pronunciation of Bengaluru place names
    utt.rate = 0.91;
    utt.pitch = 0.88;
    utt.volume = 1;

    utt.onend = () => { busy.current = false; setSpeaking(false); drain(); };
    utt.onerror = (e) => {
      // 'interrupted' is expected on cancel — not a real error
      if (e.error !== 'interrupted') console.warn('[TTS]', e.error);
      busy.current = false;
      setSpeaking(false);
      drain();
    };

    synth.speak(utt);
  }, []);

  const speak = useCallback((text: string) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    setTranscript(text);
    queue.current.push(text);
    drain();
  }, [drain]);

  const stop = useCallback(() => {
    queue.current = [];
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    busy.current = false;
    setSpeaking(false);
  }, []);

  const cancelAndSpeak = useCallback((text: string) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    queue.current = [];
    window.speechSynthesis.cancel();
    busy.current = false;
    setSpeaking(false);
    setTranscript(text);
    queue.current.push(text);
    // 150ms gives Chrome time to fully settle after cancel()
    setTimeout(drain, 150);
  }, [drain]);

  return { speak, stop, speaking, transcript, cancelAndSpeak };
}
