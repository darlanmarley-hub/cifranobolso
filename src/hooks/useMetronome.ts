import { useCallback, useEffect, useRef, useState } from 'react';

export function useMetronome(bpm: number, beatsPerMeasure = 4) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const beatRef = useRef(0);

  const playClick = useCallback((isAccent: boolean) => {
    try {
      if (!audioCtxRef.current) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isAccent ? 1100 : 760, ctx.currentTime);

      gain.gain.setValueAtTime(isAccent ? 0.35 : 0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.065);
    } catch {
      // Ignore Web Audio errors on restricted devices
    }
  }, []);

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsPlaying(false);
    setCurrentBeat(0);
    beatRef.current = 0;
  }, []);

  const start = useCallback(() => {
    stop();
    const safeBpm = Math.max(40, Math.min(240, bpm || 90));
    const intervalMs = (60 / safeBpm) * 1000;

    setIsPlaying(true);
    beatRef.current = 1;
    setCurrentBeat(1);
    playClick(true);

    timerRef.current = window.setInterval(() => {
      beatRef.current = (beatRef.current % beatsPerMeasure) + 1;
      setCurrentBeat(beatRef.current);
      playClick(beatRef.current === 1);
    }, intervalMs);
  }, [bpm, beatsPerMeasure, playClick, stop]);

  const toggle = useCallback(() => {
    if (isPlaying) {
      stop();
    } else {
      start();
    }
  }, [isPlaying, start, stop]);

  useEffect(() => {
    if (isPlaying) {
      start();
    }
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bpm]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  return { isPlaying, currentBeat, toggle, stop };
}
