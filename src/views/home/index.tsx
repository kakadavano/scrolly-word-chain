// Next, React
import { FC, useState, useEffect, useMemo, useRef } from 'react';
import pkg from '../../../package.json';

// ❌ DO NOT EDIT ANYTHING ABOVE THIS LINE

export const HomeView: FC = () => {
  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      {/* HEADER – fake Scrolly feed tabs */}
      <header className="flex items-center justify-center border-b border-white/10 py-3">
        <div className="flex items-center gap-2 rounded-full bg-white/5 px-2 py-1 text-[11px]">
          <button className="rounded-full bg-slate-900 px-3 py-1 font-semibold text-white">
            Feed
          </button>
          <button className="rounded-full px-3 py-1 text-slate-400">
            Casino
          </button>
          <button className="rounded-full px-3 py-1 text-slate-400">
            Kids
          </button>
        </div>
      </header>

      {/* MAIN – central game area (phone frame) */}
      <main className="flex flex-1 items-center justify-center px-4 py-3">
        <div className="relative aspect-[9/16] w-[min(420px,92vw)] overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 shadow-[0_0_40px_rgba(56,189,248,0.35)]">
          {/* Fake “feed card” top bar inside the phone */}
          <div className="flex items-center justify-between px-3 py-2 text-[10px] text-slate-400">
            <span className="rounded-full bg-white/5 px-2 py-1 text-[9px] uppercase tracking-wide">
              Scrolly Game
            </span>
            <span className="text-[9px] opacity-70">#NoCodeJam</span>
          </div>

          {/* The game lives INSIDE this phone frame */}
          <div className="flex h-[calc(100%-26px)] flex-col items-center justify-start px-3 pb-3 pt-1">
            <GameSandbox />
          </div>
        </div>
      </main>

      {/* FOOTER – tiny version text */}
      <footer className="flex h-5 items-center justify-center border-t border-white/10 px-2 text-[9px] text-slate-500">
        <span>Scrolly · v{pkg.version}</span>
      </footer>
    </div>
  );
};

// ✅ THIS IS THE ONLY PART YOU EDIT FOR THE JAM
// Replace this entire GameSandbox component with the one AI generates.
// Keep the name `GameSandbox` and the `FC` type.

const GameSandbox: FC = () => {
  // Small built-in dictionary (lowercase). Expand or replace as needed.
  // fallback in-file four-letter words (used until the external filtered list loads)
  const INITIAL_FOUR = [
    'able','acid','area','army','baby','back','ball','band','bank','base','bath','bear','beat','been','beer','bell','belt','best','bill','bird',
    'blow','blue','boat','body','bond','book','boom','boot','born','boss','both','bowl','bulk','burn','bush','busy','calm','came','camp','card',
    'care','case','cash','cast','cell','chat','chip','club','coal','coat','code','cold','come','cook','cool','copy','cost','crew','crop','dawn',
    'days','dead','deal','dear','deep','deer','desk','dial','diet','done','door','dose','down','draw','drop','drum','dual','duty','earn','east'
  ];

  const [DICTIONARY, setDICTIONARY] = useState<string[]>(INITIAL_FOUR);
  const DICT_SET = useMemo(() => new Set(DICTIONARY), [DICTIONARY]);
  // loading state for external dictionary
  const [dictLoading, setDictLoading] = useState(true);
  const [dictLoaded, setDictLoaded] = useState(false);

  // load filtered 4-letter list from public/words-4.json if available
  useEffect(() => {
    let canceled = false;
    setDictLoading(true);
    fetch('/words-4.json')
      .then(res => {
        if (!res.ok) throw new Error('fetch failed');
        return res.json();
      })
      .then((words: string[]) => {
        if (canceled) return;
        const fours = Array.from(new Set(words.map(w => String(w).toLowerCase().trim()).filter(w => w.length === 4)));
        if (fours.length) setDICTIONARY(fours);
      })
      .catch(() => {
        // keep INITIAL_FOUR if fetch fails
      })
      .finally(() => {
        if (canceled) return;
        setDictLoading(false);
        setDictLoaded(true);
      });
    return () => {
      canceled = true;
    };
  }, []);

  type Tile = { id: number; ch: string; used: boolean };
  const POOL_SIZE = 12;
  const WIN_ROUNDS = 8; // after this many successful words player wins (display counts from 1..8)

  // Per-slot micro-adjustments (viewBox units). These are added on top of the
  // default left/right ±100px base shift so slots can be labeled and tuned.
  const SLOT_OFFSETS = useMemo(() => {
    const m: Record<number, { dx: number; dy: number }> = {};
    // label WIN_ROUNDS-1 .. -4 adjustments (already tuned)
    m[WIN_ROUNDS - 1] = { dx: -40, dy: 8 };
    m[WIN_ROUNDS - 2] = { dx: 15, dy: 0 };
    m[WIN_ROUNDS - 3] = { dx: -10, dy: 0 };
    m[WIN_ROUNDS - 4] = { dx: 5, dy: 0 };
    // label WIN_ROUNDS-5, -6, -7 as explicit ±100px path anchors (no extra dx/dy)
    if (WIN_ROUNDS - 5 >= 0) m[WIN_ROUNDS - 5] = { dx: 0, dy: 0 };
    if (WIN_ROUNDS - 6 >= 0) m[WIN_ROUNDS - 6] = { dx: 0, dy: 0 };
    if (WIN_ROUNDS - 7 >= 0) m[WIN_ROUNDS - 7] = { dx: 0, dy: 0 };
    // starting slot tweaks (slot 0)
    m[0] = { dx: -50, dy: -10 };
    return m;
  }, [WIN_ROUNDS]);

  // Helper to compute the authoritative per-slot point in SVG viewBox coordinates
  const slotVbPoint = (slot: number) => {
    const vw = 360, vh = 240;
    const pct = 96 - (slot * 90) / Math.max(1, WIN_ROUNDS - 1);
    const leftSide = slot % 2 === 0;
    const left = leftSide ? 12 : 88;
    let shiftPx = leftSide ? 100 : -100;
    const so = SLOT_OFFSETS[slot];
    if (so) shiftPx += so.dx;
    const x = (left / 100) * vw + shiftPx;
    const y = (pct / 100) * vh + (so ? so.dy : 0);
    return { x, y };
  };

  // Catmull-Rom -> Bezier helper (pure, hoisted so it's not re-created on every render)
  const catmullRom2bezier = (points: { x: number; y: number }[], tension = 0.5) => {
    if (points.length < 2) return '';
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = i === 0 ? points[0] : points[i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = i + 2 < points.length ? points[i + 2] : p2;

      const t = tension;
      const cp1x = p1.x + (p2.x - p0.x) / 6 * t * 2;
      const cp1y = p1.y + (p2.y - p0.y) / 6 * t * 2;
      const cp2x = p2.x - (p3.x - p1.x) / 6 * t * 2;
      const cp2y = p2.y - (p3.y - p1.y) / 6 * t * 2;

      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    return d;
  };

  // Memoize the computed SVG path D string so we don't recreate it every render
  const pathD = useMemo(() => {
    const pts = Array.from({ length: WIN_ROUNDS }).map((_, s) => slotVbPoint(s));
    return catmullRom2bezier(pts, 0.9);
  }, [WIN_ROUNDS, SLOT_OFFSETS]);

  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [rounds, setRounds] = useState(1);
  const [streak, setStreak] = useState(0);
  const [streakPulse, setStreakPulse] = useState(false);
  const [milestoneEffect, setMilestoneEffect] = useState<number | null>(null);
  const [audioOn, setAudioOn] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [savedGame, setSavedGame] = useState<any>(null);
  const [showContinueOption, setShowContinueOption] = useState(false);
  type SfxKey = 'press' | 'delete' | 'pass' | 'accept' | 'reject' | 'win' | 'lose' | 'transition';
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [starter, setStarter] = useState<string | null>(null); // previous word
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [guess, setGuess] = useState<{ letters: string[]; tileIds: number[] }>({ letters: [], tileIds: [] });
  const [message, setMessage] = useState<string | null>(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [gameOver, setGameOver] = useState<string | null>(null);
  const [usedWords, setUsedWords] = useState<string[]>([]);
  const [nextId, setNextId] = useState(1);
  const [introPlaying, setIntroPlaying] = useState(true); // show intro/loading tiles for a fixed duration
  const [pendingStart, setPendingStart] = useState(false); // request to start while intro plays

  // Parallax and journey enhancements
  const journeyRef = useRef<HTMLDivElement | null>(null);
  const progressPathRef = useRef<SVGPathElement | null>(null);
  const basePathRef = useRef<SVGPathElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const travelerRef = useRef<HTMLDivElement | null>(null);
  const prevTravelerIndexRef = useRef<number | null>(null);
  const [parallaxX, setParallaxX] = useState(0);
  const [parallaxY, setParallaxY] = useState(0);
  const [recentBursts, setRecentBursts] = useState<number[]>([]); // slots that recently burst
  // Accessibility / perf flags
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [journeyLoaded, setJourneyLoaded] = useState(false); // lazy-load background when visible
  const particleCount = prefersReducedMotion ? 0 : (isTouchDevice ? 4 : 8);
  const confettiCount = prefersReducedMotion ? 0 : (isTouchDevice ? 12 : 30);

  const isValidWord = useMemo(() => {
    const word = guess.letters.join('').toLowerCase().trim();
    return word.length === 4 && 
           DICT_SET.has(word) && 
           !usedWords.includes(word) &&
           (!starter || word[0] === starter[starter.length - 1]);
  }, [guess.letters, DICT_SET, usedWords, starter]);
    const [tick, setTick] = useState(0);
    useEffect(() => {
      if (!gameStarted && !introPlaying) return;
      const id = setInterval(() => setTick(t => t + 1), 60);
      return () => clearInterval(id);
    }, [gameStarted, introPlaying]);

  // Parallax: mouse move (desktop) and device tilt (mobile) -> gentle background moves
  useEffect(() => {
    const el = journeyRef.current;
    if (!el) return;

    const onMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = (e.clientX - cx) / rect.width;
      const dy = (e.clientY - cy) / rect.height;
      setParallaxX(dx * 12); // smaller px translation
      setParallaxY(dy * 8);
    };

    const onDevice = (ev: DeviceOrientationEvent) => {
      if (ev.gamma == null || ev.beta == null) return;
      setParallaxX((ev.gamma / 90) * 12);
      setParallaxY((ev.beta / 90) * 8);
    };

    el.addEventListener('mousemove', onMove);
    window.addEventListener('deviceorientation', onDevice as any, true);
    return () => {
      el.removeEventListener('mousemove', onMove);
      window.removeEventListener('deviceorientation', onDevice as any, true);
    };
  }, []);

  // Detect reduced-motion preference and touch devices
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    const handle = () => setPrefersReducedMotion(!!(mq && mq.matches));
    handle();
    try {
      if (mq && mq.addEventListener) mq.addEventListener('change', handle);
      else if (mq && mq.addListener) mq.addListener(handle);
    } catch (e) {}
    const touch = 'ontouchstart' in window || (navigator && (navigator.maxTouchPoints || 0) > 0);
    setIsTouchDevice(!!touch || window.innerWidth < 640);
    return () => {
      try {
        if (mq && mq.removeEventListener) mq.removeEventListener('change', handle);
        else if (mq && mq.removeListener) mq.removeListener(handle);
      } catch (e) {}
    };
  }, []);

  // Lazy-load the journey background when the container enters viewport
  useEffect(() => {
    if (typeof window === 'undefined') {
      setJourneyLoaded(true);
      return;
    }
    const el = journeyRef.current;
    if (!el) return;
    if (journeyLoaded) return;
    const obs = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          setJourneyLoaded(true);
          try { obs.disconnect(); } catch (e) {}
        }
      });
    }, { root: null, threshold: 0.08 });
    obs.observe(el);
    return () => { try { obs.disconnect(); } catch (e) {} };
  }, [journeyRef, journeyLoaded]);

  // Trigger a small burst when a new word is added to usedWords
  const prevUsedLenRef = useRef(usedWords.length);
  useEffect(() => {
    if (usedWords.length > prevUsedLenRef.current) {
      const slot = usedWords.length - 1; // newly added slot index
      setRecentBursts(b => [...b, slot]);
      // play a subtle reveal cue unless reduced-motion requested
      if (!prefersReducedMotion) playSfx('accept');
      // clear burst after animation
      const id = setTimeout(() => setRecentBursts(b => b.filter(x => x !== slot)), 900);
      prevUsedLenRef.current = usedWords.length;
      return () => clearTimeout(id);
    }
    prevUsedLenRef.current = usedWords.length;
  }, [usedWords]);

  // Update progress path strokeDashoffset based on progress using measured path length
  useEffect(() => {
    if (!progressPathRef.current) return;
    try {
      const path = progressPathRef.current;
      const len = (path.getTotalLength && path.getTotalLength()) || 9999;
      const maxSegs = Math.max(1, WIN_ROUNDS - 1);
      const drawnIndex = usedWords.length > 0 ? Math.min(usedWords.length - 1, WIN_ROUNDS - 1) : 0;
      const progress = drawnIndex / maxSegs;
      const offset = Math.max(0, Math.round(len * (1 - progress)));
      path.style.strokeDasharray = `${len}`;
      // animate from current to new offset for smooth reveal
      path.style.transition = 'stroke-dashoffset 1200ms cubic-bezier(.2,.9,.2,1)';
      path.style.strokeDashoffset = `${offset}`;
    } catch (e) {}
  }, [usedWords, WIN_ROUNDS]);

  // Position traveler exactly over the island base center for the current (last filled) slot.
  useEffect(() => {
    const placeTraveler = () => {
      const container = journeyRef.current;
      const trav = travelerRef.current;
      if (!container || !trav) return;
      const slotIndex = usedWords.length > 0 ? Math.min(usedWords.length - 1, WIN_ROUNDS - 1) : 0;
      // Compute the same per-slot viewBox point used to generate the SVG path
      try {
        const svgEl = svgRef.current;
        const vw = 360, vh = 240;
        const { x: xVb, y: yVb } = slotVbPoint(slotIndex);
        const svgRect = svgEl ? svgEl.getBoundingClientRect() : container.getBoundingClientRect();
        const crect = container.getBoundingClientRect();
        const xClient = svgRect.left + (xVb / vw) * svgRect.width;
        const yClient = svgRect.top + (yVb / vh) * svgRect.height;
        const leftPx = xClient - crect.left;
        const topPx = yClient - crect.top;
        trav.style.left = `${Math.round(leftPx)}px`;
        trav.style.top = `${Math.round(topPx)}px`;
        return;
      } catch (e) {}

      const slotEl = container.querySelector(`[data-slot="${slotIndex}"]`) as HTMLElement | null;
      if (slotEl) {
        // Prefer the island base element for precise landing
        const baseEl = slotEl.querySelector('.islandBase') as HTMLElement | null;
        const target = baseEl || slotEl;
        const crect = container.getBoundingClientRect();
        const trect = target.getBoundingClientRect();
        let centerX = trect.left + trect.width / 2 - crect.left;
        let centerY = trect.top + trect.height / 2 - crect.top;
        // shift left-side snaps 100px right, right-side snaps 100px left so traveler lands on adjusted snaps
        if (slotIndex % 2 === 0) centerX += 100;
        else {
          centerX -= 100;
          // for final right-side slot, nudge an extra 35px left to match the path tweak
          if (slotIndex === WIN_ROUNDS - 1) {
            centerX -= 40;
            // move final slot 10px down to match path
            centerY += 8;
          }
        }
        // if this is the second-from-top slot, nudge it 15px to the right
        if (slotIndex === WIN_ROUNDS - 2) centerX += 15;
        // if this is the third-from-top slot, nudge it 10px to the left
        if (slotIndex === WIN_ROUNDS - 3) centerX -= 10;
        // if this is the fourth-from-top slot, nudge it 5px to the right
        if (slotIndex === WIN_ROUNDS - 4) centerX += 5;
        // apply same micro-adjust for starting slot (slot 0): 80px left, 10px up
        if (slotIndex === 0) {
          centerX -= 50;
          centerY -= 10;
        }
        trav.style.left = `${Math.round(centerX)}px`;
        trav.style.top = `${Math.round(centerY)}px`;
      } else {
        // fallback: align by percent
        const pct = 96 - (slotIndex * 90) / Math.max(1, WIN_ROUNDS - 1);
        const left = slotIndex % 2 === 0 ? 12 : 88;
        trav.style.left = `${left}%`;
        trav.style.top = `${pct}%`;
      }
    };

    placeTraveler();
    window.addEventListener('resize', placeTraveler);
    return () => window.removeEventListener('resize', placeTraveler);
  }, [journeyLoaded, WIN_ROUNDS]);

  

  // Animate traveler along the SVG path when progress changes, stopping at each slot
  useEffect(() => {
    const trav = travelerRef.current;
    const path = basePathRef.current;
    const svgEl = svgRef.current;
    const container = journeyRef.current;
    if (!trav || !container) return;
    const vw = 360, vh = 240;
    const maxSegs = Math.max(1, WIN_ROUNDS - 1);
    const targetIndex = usedWords.length > 0 ? Math.min(usedWords.length - 1, WIN_ROUNDS - 1) : 0;
    const prevIndex = prevTravelerIndexRef.current == null ? targetIndex : prevTravelerIndexRef.current;
    if (prevIndex === targetIndex) {
      prevTravelerIndexRef.current = targetIndex;
      return;
    }

    // Build explicit target points from the authoritative slotVbPoint helper
    const ptsVb: { x: number; y: number }[] = [];
    for (let s = 0; s < WIN_ROUNDS; s++) {
      ptsVb.push(slotVbPoint(s));
    }

    const seq: number[] = [];
    if (targetIndex > prevIndex) for (let i = prevIndex + 1; i <= targetIndex; i++) seq.push(i);
    else for (let i = prevIndex - 1; i >= targetIndex; i--) seq.push(i);

    const timers: number[] = [];
    const stepDuration = 600;
    const pause = 150;

    seq.forEach((slot, idx) => {
      const delay = idx * (stepDuration + pause);
      const id = window.setTimeout(() => {
        try {
          const pt = ptsVb[slot];
          const svgRect = svgEl ? svgEl.getBoundingClientRect() : container.getBoundingClientRect();
          const crect = container.getBoundingClientRect();
          const xClient = svgRect.left + (pt.x / vw) * svgRect.width;
          const yClient = svgRect.top + (pt.y / vh) * svgRect.height;
          const left = xClient - crect.left;
          const top = yClient - crect.top;
          trav.style.left = `${Math.round(left)}px`;
          trav.style.top = `${Math.round(top)}px`;
          // Also update the progress path so it trails the traveler
          try {
            const pathEl = basePathRef.current || progressPathRef.current;
            if (pathEl && pathEl.getTotalLength) {
              const totalLen = pathEl.getTotalLength();
              // find closest length along path to this viewBox point (coarse sample + refine)
              const samples = 240;
              let bestL = 0;
              let bestD = Infinity;
              for (let i = 0; i <= samples; i++) {
                const l = (i / samples) * totalLen;
                const p = pathEl.getPointAtLength(l);
                const dx = p.x - pt.x;
                const dy = p.y - pt.y;
                const d = Math.abs(dx) + Math.abs(dy);
                if (d < bestD) { bestD = d; bestL = l; }
              }
              // refine around bestL
              let start = Math.max(0, bestL - totalLen / samples);
              let end = Math.min(totalLen, bestL + totalLen / samples);
              for (let r = 0; r < 12; r++) {
                const mid = (start + end) / 2;
                const p = pathEl.getPointAtLength(mid);
                const dx = p.x - pt.x; const dy = p.y - pt.y;
                const d = Math.hypot(dx, dy);
                if (d < bestD) { bestD = d; bestL = mid; }
                // sample neighbors to decide direction
                const leftSample = Math.max(0, mid - (end - start) / 4);
                const rightSample = Math.min(totalLen, mid + (end - start) / 4);
                const pl = pathEl.getPointAtLength(leftSample);
                const pr = pathEl.getPointAtLength(rightSample);
                const dl = Math.hypot(pl.x - pt.x, pl.y - pt.y);
                const dr = Math.hypot(pr.x - pt.x, pr.y - pt.y);
                if (dl < d) { end = mid; } else if (dr < d) { start = mid; } else { start = leftSample; end = rightSample; }
              }
              const frac = Math.max(0, Math.min(1, bestL / totalLen));
              const offset = Math.max(0, Math.round(totalLen * (1 - frac)));
              // animate the strokeDashoffset in sync with the traveler movement
              if (progressPathRef.current) {
                progressPathRef.current.style.transition = `stroke-dashoffset ${stepDuration}ms cubic-bezier(.2,.9,.2,1)`;
                progressPathRef.current.style.strokeDasharray = `${totalLen}`;
                progressPathRef.current.style.strokeDashoffset = `${offset}`;
              } else {
                pathEl.style.transition = `stroke-dashoffset ${stepDuration}ms cubic-bezier(.2,.9,.2,1)`;
                pathEl.style.strokeDasharray = `${totalLen}`;
                pathEl.style.strokeDashoffset = `${offset}`;
              }
            }
          } catch (e) {}
        } catch (e) {}
      }, delay);
      timers.push(id);
    });

    const finishTimer = window.setTimeout(() => { prevTravelerIndexRef.current = targetIndex; }, seq.length * (stepDuration + pause));
    timers.push(finishTimer);
    return () => timers.forEach(t => clearTimeout(t));
  }, [usedWords, WIN_ROUNDS]);

  

  // initialize Web Audio API context once
  useEffect(() => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioCtxRef.current = ctx;
    } catch (e) {
      // fallback if Web Audio not available
    }
  }, []);

  const setAllMuted = (muted: boolean) => {
    if (audioRef.current) audioRef.current.muted = muted;
  };

  const playSfx = (key: SfxKey) => {
    const ctx = audioCtxRef.current;
    if (!ctx || audioOn === false) return;
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.connect(ctx.destination);
    masterGain.gain.setValueAtTime(0.3, now);

    // Vibration patterns for each sound
    if (navigator.vibrate) {
      if (key === 'press') {
        navigator.vibrate(20); // quick tap
      } else if (key === 'delete') {
        navigator.vibrate(30); // short pulse
      } else if (key === 'pass') {
        navigator.vibrate(40); // medium pulse
      } else if (key === 'accept') {
        navigator.vibrate([30, 20, 30]); // double tap celebration
      } else if (key === 'reject') {
        navigator.vibrate([50, 30, 50]); // error buzz pattern
      } else if (key === 'win') {
        navigator.vibrate([50, 30, 50, 30, 80]); // celebratory pattern
      } else if (key === 'lose') {
        navigator.vibrate([60, 40, 80]); // descending sad pattern
      }
    }

    if (key === 'press') {
      // bubble pop: quick pitch rise with sine wave
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.05);
      osc.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.1);
      masterGain.gain.setValueAtTime(0.45, now);
      masterGain.gain.exponentialRampToValueAtTime(0.05, now + 0.1);
    } else if (key === 'delete') {
      // descending pitch (undo sound)
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.15);
      osc.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
      masterGain.gain.setValueAtTime(0.4, now);
      masterGain.gain.exponentialRampToValueAtTime(0.05, now + 0.15);
    } else if (key === 'pass') {
      // medium neutral tone
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(450, now);
      osc.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.2);
      masterGain.gain.setValueAtTime(0.42, now);
      masterGain.gain.exponentialRampToValueAtTime(0.05, now + 0.2);
    } else if (key === 'accept') {
      // ascending ding (success)
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(1000, now + 0.25);
      osc.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.25);
      masterGain.gain.setValueAtTime(0.5, now);
      masterGain.gain.exponentialRampToValueAtTime(0.05, now + 0.25);
    } else if (key === 'reject') {
      // buzzer error sound
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.setValueAtTime(250, now + 0.05);
      osc.frequency.setValueAtTime(300, now + 0.1);
      osc.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
      masterGain.gain.setValueAtTime(0.45, now);
      masterGain.gain.exponentialRampToValueAtTime(0.05, now + 0.3);
    } else if (key === 'win') {
      // celebratory fanfare: three ascending notes
      const notes = [523, 659, 784]; // C5, E5, G5
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.frequency.setValueAtTime(freq, now + idx * 0.15);
        osc.connect(masterGain);
        osc.start(now + idx * 0.15);
        osc.stop(now + idx * 0.15 + 0.2);
      });
      masterGain.gain.setValueAtTime(0.55, now);
      masterGain.gain.exponentialRampToValueAtTime(0.05, now + 0.65);
    } else if (key === 'lose') {
      // sad descending tones
      const notes = [500, 400, 300];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        osc.connect(masterGain);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.18);
      });
      masterGain.gain.setValueAtTime(0.5, now);
      masterGain.gain.exponentialRampToValueAtTime(0.05, now + 0.54);
    }
    else if (key === 'transition') {
      // soft bell + airy noise for transition
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(520, now);
      bell.frequency.exponentialRampToValueAtTime(880, now + 0.45);
      bellGain.gain.setValueAtTime(0.0001, now);
      bellGain.gain.exponentialRampToValueAtTime(0.32, now + 0.02);
      bellGain.gain.exponentialRampToValueAtTime(0.015, now + 0.9);
      bell.connect(bellGain);
      bellGain.connect(masterGain);
      bell.start(now);
      bell.stop(now + 0.95);

      // airy pulse using filtered noise
      const bufferSize = 2 * ctx.sampleRate;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) output[i] = (Math.random() * 2 - 1) * 0.6;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(1200, now);
      noiseFilter.Q.setValueAtTime(0.8, now);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0006, now);
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(masterGain);
      noise.start(now);
      noise.stop(now + 0.7);
    }
  };

  // subtle transition sound (day/night) using the same audio context
  // handled via the 'transition' key above

  // Load high score and saved game state from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('wordChainBestScore');
      if (saved) setBestScore(parseInt(saved, 10));
      const gameState = localStorage.getItem('wordChainSavedGame');
      if (gameState) {
        setSavedGame(JSON.parse(gameState));
        setShowContinueOption(true);
      }
    } catch (e) {
      // localStorage not available
    }
  }, []);

  // play a fixed intro/loading animation on mount; keep it visible for 5s
  useEffect(() => {
    let id: number | undefined;
    setIntroPlaying(true);
    id = window.setTimeout(() => setIntroPlaying(false), 3000);
    return () => {
      if (id) window.clearTimeout(id);
    };
  }, []);

  // initialize background music: start playing muted (muted autoplay allowed), unmute after intro/dict loaded
  useEffect(() => {
    try {
      const a = new Audio('/music.mp3');
      a.loop = true;
      a.volume = 0.35;
      // start muted so browsers permit autoplay; we'll unmute later
      a.muted = true;
      audioRef.current = a;
      a.play().catch(() => {
        // playback may fail in some contexts; user can toggle to start
      });
    } catch (e) {
      audioRef.current = null;
    }
    return () => {
      if (audioRef.current) {
        try { audioRef.current.pause(); } catch (e) {}
        audioRef.current = null;
      }
    };
  }, []);

  // Unmute and ensure playback once intro finishes (don't wait for dictionary)
  useEffect(() => {
    if (!audioRef.current) return;
    if (!introPlaying && audioOn) {
      // try to unmute and play immediately after intro
      audioRef.current.muted = false;
      audioRef.current.play().catch(() => {});
      // detect if browser still blocks unmuting/playback
      setTimeout(() => {
        if (!audioRef.current) return;
        if (audioRef.current.paused || audioRef.current.muted) setAudioBlocked(true);
        else setAudioBlocked(false);
      }, 250);
    } else {
      // while intro plays or user disabled audio, keep muted
      audioRef.current.muted = true;
    }
  }, [introPlaying, audioOn]);

  // Pause/resume music when tab visibility changes
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!audioRef.current) return;
      if (document.hidden) {
        // Tab is hidden, pause music
        audioRef.current.pause();
      } else {
        // Tab is visible, resume music if audioOn
        if (audioOn && !introPlaying) {
          audioRef.current.play().catch(() => {});
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [audioOn, introPlaying]);

  // ribbon opacity should increase as the player fills more words
  const ribbonOpacity = Math.min(1, 0.15 + (usedWords.length / Math.max(1, WIN_ROUNDS)) * 0.85);
  // Day/night mix based on progress beyond the starter: 0 = night, 1 = day.
  // We exclude the initial starter word so the journey starts at night and
  // brightens as the player fills additional islands.
  const filledBeyondStarter = Math.max(0, usedWords.length - 1);
  const maxFillable = Math.max(1, WIN_ROUNDS - 1);
  const dayNightMix = Math.min(1, Math.max(0, filledBeyondStarter / maxFillable));
  // Play subtle audio cue when crossing day/night midpoint
  const prevDayRef = useRef(dayNightMix);
  useEffect(() => {
    const prev = prevDayRef.current;
    // when crossing the 0.5 threshold, trigger a transition sound
    if (prev < 0.5 && dayNightMix >= 0.5) {
      // entering day
      playSfx('transition');
    } else if (prev >= 0.5 && dayNightMix < 0.5) {
      // entering night
      playSfx('transition');
    }
    prevDayRef.current = dayNightMix;
  }, [dayNightMix]);
  // helper: linear interpolate two RGB colors (arrays) by t
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const lerpColor = (c1: [number, number, number], c2: [number, number, number], t: number) => {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return `${r}, ${g}, ${b}`;
  };

  // tuned day / night palettes (dimmer day, deeper night)
  const dayTop: [number, number, number] = [150, 200, 230]; // toned-down sky blue
  // slightly darker mid/bottom to reduce daytime brightness
  const dayMid: [number, number, number] = [180, 210, 220];
  const dayBot: [number, number, number] = [220, 200, 150];

  const nightTop: [number, number, number] = [6, 10, 28]; // deeper navy
  const nightMid: [number, number, number] = [36, 30, 70];
  const nightBot: [number, number, number] = [12, 16, 32];

  // compute CSS rgb strings for gradient stops (mix from night -> day based on dayNightMix)
  const topColor = lerpColor(nightTop, dayTop, dayNightMix);
  const midColor = lerpColor(nightMid, dayMid, dayNightMix);
  const botColor = lerpColor(nightBot, dayBot, dayNightMix);

  // sky overlay alpha - keep the underlying `journey.jpg` visible while still tinting
  const skyAlpha = 0.9 - 0.55 * dayNightMix; // darker at night, lighter at day

  // tuned particle counts and ambient intensities (respect reduced-motion/mobile elsewhere)
  const starCount = Math.max(6, Math.round((isTouchDevice ? 5 : 18) * (1 - dayNightMix)));
  const cloudCount = isTouchDevice ? 2 : 3;
  const windCount = isTouchDevice ? 5 : 10;
  const rainCount = isTouchDevice ? 10 : 18;
  const birdCount = isTouchDevice ? 2 : 6;

  const birdSizes = useMemo(() => {
    // keep a sensible default on SSR / before journey loads
    if (!journeyLoaded) return Array.from({ length: birdCount }).map(() => 20);
    const rng = () => 12 + Math.round(Math.random() * 20); // sizes between 12..32px
    return Array.from({ length: birdCount }).map(() => rng());
  }, [birdCount, journeyLoaded]);

  // Memoize bird parameters (top, delay, duration, direction, size) so map render is lightweight
  const birdParams = useMemo(() => {
    return Array.from({ length: birdCount }).map((_, i) => {
      const top = 8 + (i * 11) % 60; // vary vertical lanes
      const delay = `${(i % 6) * 420}ms`;
      const dur = `${12 + (i % 5) * 4}s`;
      const dir = i % 2 === 0 ? 1 : -1;
      const size = birdSizes && birdSizes[i] ? birdSizes[i] : 20;
      return { top, delay, dur, dir, size };
    });
  }, [birdCount, birdSizes]);

  // Static specks for decorative highlights (memoized)
  const specks = useMemo(() => [
    { left: '12%', top: '18%', background: 'radial-gradient(circle,#fff9,#ffd6)' },
    { left: '68%', top: '10%', background: 'radial-gradient(circle,#ffdff4,#ffcee8)' },
    { left: '38%', top: '46%', background: 'radial-gradient(circle,#dffbff,#bfe9ff)' },
    { left: '82%', top: '62%', background: 'radial-gradient(circle,#fff6d1,#ffddb0)' }
  ], []);

  // Confetti parameters memoized for celebration rendering
  const confettiParams = useMemo(() => {
    const colors = ['#ffd1e8', '#b49bff', '#aee9ff', '#ffddb0', '#ffdff4'];
    return Array.from({ length: confettiCount }).map((_, i) => {
      const left = (i * (100 / Math.max(1, confettiCount))) % 100;
      const delay = `${(i % 8) * 60}ms`;
      const color = colors[i % colors.length];
      return { left, delay, color };
    });
  }, [confettiCount]);

  // easing for nicer sun arc
  const easeOutSine = (t: number) => Math.sin((t * Math.PI) / 2);
  const eased = easeOutSine(dayNightMix);
  // compute orb transforms using eased value for nicer arc
  const orbTx = 20 + eased * 48;
  const orbTy = -12 + eased * 42; // slightly more arc
  const moonTx = 60 - eased * 30;
  const moonTy = -6 + eased * 28;
  const orbTransform = `translate(${orbTx}%, ${orbTy}%)`;
  const moonTransform = `translate(${moonTx}%, ${moonTy}%)`;
  // sun opacity proportional to daytime mix; hidden at night to avoid double-sun
  const orbOpacity = Math.min(0.6, 0.6 * dayNightMix);
  const moonOpacity = 1 - dayNightMix;

  const toggleAudio = () => {
    setAudioOn(on => {
      const next = !on;
      setAllMuted(!next);
      if (audioRef.current && next) {
        audioRef.current.play().catch(() => {});
      }
      // user toggled, so consider audio unblocked (it's a user gesture)
      setAudioBlocked(false);
      return next;
    });
  };

  // Try to enable audio via an explicit user gesture (call this from button click)
  const enableAudioNow = () => {
    if (!audioRef.current) {
      const a = new Audio('/music.mp3');
      a.loop = true;
      a.volume = 0.5;
      audioRef.current = a;
    }
    try {
      setAllMuted(false);
      audioRef.current.play().then(() => {
        setAudioOn(true);
        setAudioBlocked(false);
      }).catch(() => {
        // still blocked
        setAudioBlocked(true);
      });
    } catch (e) {
      setAudioBlocked(true);
    }
  };

  // If autoplay/unmute is blocked, allow a single global user gesture (click/tap)
  // to enable audio without requiring the user to press the small mute button.
  useEffect(() => {
    if (!audioBlocked) return;
    const handler = () => {
      try {
        enableAudioNow();
      } finally {
        document.removeEventListener('pointerdown', handler);
        document.removeEventListener('keydown', handler);
      }
    };
    // listen for a single user gesture anywhere on the document
    document.addEventListener('pointerdown', handler, { once: true });
    document.addEventListener('keydown', handler, { once: true });
    return () => {
      try {
        document.removeEventListener('pointerdown', handler);
        document.removeEventListener('keydown', handler);
      } catch (e) {}
    };
  }, [audioBlocked]);

  // when the dictionary loads, request a start — actual start will wait for introPlaying to finish
  useEffect(() => {
    if (dictLoaded) {
      startGame();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dictLoaded]);

  // if a start was requested while intro was playing, perform it once the intro finishes
  useEffect(() => {
    if (!introPlaying && pendingStart && dictLoaded) {
      setPendingStart(false);
      startGameNow();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [introPlaying, pendingStart, dictLoaded]);

    // small visual pulse when score changes
    const [scorePulse, setScorePulse] = useState(false);
    const [isReady, setIsReady] = useState(false);
    // visual state for invalid guess feedback (red blink/shake)
    const [invalidBlink, setInvalidBlink] = useState(false);
    const [finalCelebration, setFinalCelebration] = useState(false);
    useEffect(() => {
      if (!gameStarted) return;
      if (score === 0) return;
      setScorePulse(true);
      const id = setTimeout(() => setScorePulse(false), 300);
      return () => clearTimeout(id);
    }, [score, gameStarted]);

  // Helper: choose a starter word
  const pickStarter = () => {
    // pick only four-letter words for this mode
    const pool = DICTIONARY.filter(w => w.length === 4);
    return pool[Math.floor(Math.random() * pool.length)];
  };

  // Create a pool of letters for the next turn that includes letters for at least one valid word starting with requiredStart
  const createPool = (requiredStart?: string) => {
    // Find candidate words that start with requiredStart (if provided), else any
    const candidates = requiredStart
      ? DICTIONARY.filter(w => w[0] === requiredStart && w.length === 4)
      : DICTIONARY.filter(w => w.length === 4);
    // Choose target word to guarantee solvability if possible
    const target = candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : DICTIONARY.filter(w => w.length === 4)[Math.floor(Math.random() * DICTIONARY.filter(w => w.length === 4).length)];
    const lettersNeeded = target.split('');
    // Build pool with lettersNeeded plus random letters
    const pool: Tile[] = [];
    const extras = 'abcdefghijklmnopqrstuvwxyz';
    let idBase = nextId;
    // include required letters (shuffle)
    const shuffledNeeded = lettersNeeded.slice().sort(() => Math.random() - 0.5);
    for (const ch of shuffledNeeded) {
      pool.push({ id: idBase++, ch: ch.toUpperCase(), used: false });
    }
    // Fill remaining with random letters
    while (pool.length < POOL_SIZE) {
      const ch = extras[Math.floor(Math.random() * extras.length)].toUpperCase();
      pool.push({ id: idBase++, ch, used: false });
    }
    // Shuffle pool
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setNextId(idBase);
    setTiles(pool);
  };

  // Start or restart game (wrapper: if intro is playing, queue the start)
  const startGame = () => {
    if (introPlaying) {
      setPendingStart(true);
      return;
    }
    startGameNow();
  };

  // actual immediate start logic extracted so it can be invoked after intro completes
  const startGameNow = () => {
    setFinalCelebration(false);
    const s = pickStarter();
    setStarter(s);
    setScore(0);
    setStreak(0);
    setRounds(1);
    setShowContinueOption(false);
    // prefill the first letter (must be the last letter of starter)
    // start with an empty guess (user will pick all letters)
    setGuess({ letters: [], tileIds: [] });
    setMessage(null);
    setGameStarted(true);
    setGameOver(null);
    // include the starter word as the first item in the journey (bottom)
    setUsedWords([s]);
    setNextId(1);
    // pool should allow a word starting with last letter of starter
    const last = s[s.length - 1];
    createPool(last);
    // Clear saved game when starting fresh
    try {
      localStorage.removeItem('wordChainSavedGame');
    } catch (e) {}
  };

  // Resume game from saved state
  const resumeGame = () => {
    if (!savedGame) return;
    setFinalCelebration(false);
    setScore(savedGame.score);
    setStreak(savedGame.streak);
    setRounds(savedGame.rounds);
    setStarter(savedGame.starter);
    setUsedWords(savedGame.usedWords);
    setGuess({ letters: [], tileIds: [] });
    setMessage('Game resumed!');
    setGameStarted(true);
    setGameOver(null);
    setShowContinueOption(false);
    // Create a new pool for the next word
    const last = savedGame.starter[savedGame.starter.length - 1];
    createPool(last);
    clearMsgSoon();
  };

  // handle tile tap
  const pickTile = (tile: Tile) => {
    if (gameOver || !gameStarted) return;
    if (tile.used) return;
    // limit to 4-letter words (first letter is prefilled)
    if (guess.letters.length >= 4) return;
    // append
    playSfx('press');
    setTiles(prev => prev.map(t => (t.id === tile.id ? { ...t, used: true } : t)));
    setGuess(prev => ({ letters: [...prev.letters, tile.ch], tileIds: [...prev.tileIds, tile.id] }));
  };

  // backspace last picked letter
  const backspace = () => {
    if (guess.letters.length === 0 || gameOver) return;
    playSfx('delete');
    const lastId = guess.tileIds[guess.tileIds.length - 1];
    setTiles(prev => prev.map(t => (t.id === lastId ? { ...t, used: false } : t)));
    setGuess(prev => ({ letters: prev.letters.slice(0, -1), tileIds: prev.tileIds.slice(0, -1) }));
  };

  // Submit guess
  const submit = () => {
    if (gameOver || !gameStarted) return;
    const word = guess.letters.join('').toLowerCase().trim();
    if (!word) {
      setMessage('Pick letters to form a word.');
      clearMsgSoon();
      return;
    }
    // chain rule: if starter exists, new word must begin with last letter of starter
    if (starter) {
      const required = starter[starter.length - 1];
      if (word[0] !== required) {
        setMessage(`Word must start with '${required.toUpperCase()}'.`);
        penalize();
        clearMsgSoon();
        return;
      }
    }
    // check dictionary
    if (!DICT_SET.has(word)) {
      setMessage('Not in dictionary.');
      penalize();
      clearMsgSoon();
      return;
    }
    // check that word wasn't already used
    if (usedWords.includes(word)) {
      setMessage('Word already used.');
      penalize();
      clearMsgSoon();
      return;
    }
    // valid!
    playSfx('accept');
    
    // Update streak
    const newStreak = streak + 1;
    setStreak(newStreak);
    setStreakPulse(true);
    setTimeout(() => setStreakPulse(false), 400);
    
    // Calculate multiplier based on streak
    let multiplier = 1;
    if (newStreak >= 5) multiplier = 3;
    else if (newStreak >= 3) multiplier = 2;
    
    // Check for milestone effects
    if (newStreak === 5) {
      setMilestoneEffect(newStreak);
      // Play special milestone sound
      setTimeout(() => {
        const ctx = audioCtxRef.current;
        if (ctx && audioOn) {
          const now = ctx.currentTime;
          const gain = ctx.createGain();
          gain.connect(ctx.destination);
          // Triumphant ascending chord
          [400, 500, 600, 750].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            osc.frequency.setValueAtTime(freq, now + idx * 0.08);
            osc.connect(gain);
            osc.start(now + idx * 0.08);
            osc.stop(now + idx * 0.08 + 0.3);
          });
          gain.gain.setValueAtTime(0.6, now);
          gain.gain.exponentialRampToValueAtTime(0.05, now + 0.5);
        }
      }, 200);
      setTimeout(() => setMilestoneEffect(null), 2000);
      if (navigator.vibrate) {
        navigator.vibrate([40, 30, 40, 30, 80, 30, 120]); // special milestone pattern
      }
    }
    
    const basePoints = Math.max(1, word.length) * 10;
    const gained = basePoints * multiplier;
    
    // apply score and add to journey
    const newScore = score + gained;
    setScore(newScore);
    setUsedWords(prev => [...prev, word]);
    setMessage(multiplier > 1 ? `+${gained} pts (${multiplier}x!)` : `+${gained} pts`);
    clearMsgSoon();
    // set new starter (for next turn chain rule)
    setStarter(word);
    
    // Save game state to localStorage after each valid word
    try {
      const gameState = {
        score: newScore,
        rounds: rounds + 1,
        streak: newStreak,
        starter: word,
        usedWords: [...usedWords, word],
        timestamp: Date.now()
      };
      localStorage.setItem('wordChainSavedGame', JSON.stringify(gameState));
    } catch (e) {
      // localStorage not available
    }

    // determine next round number (rounds holds the current round index)
    const nextRound = rounds + 1;
    // Win condition: if this submission reaches or exceeds the final round, or score threshold
    if (nextRound >= WIN_ROUNDS || newScore >= 1000) {
      // set rounds to final value so UI shows e.g. 8/8
      setRounds(WIN_ROUNDS);
      // Trigger final celebration animation before showing overlay
      setFinalCelebration(true);
      playSfx('win');
      
      // Update best score and clear saved game
      if (newScore > bestScore) {
        setBestScore(newScore);
        try {
          localStorage.setItem('wordChainBestScore', String(newScore));
        } catch (e) {
          // localStorage not available
        }
      }
      try {
        localStorage.removeItem('wordChainSavedGame');
      } catch (e) {}
      
      // Delay the overlay so the animation can play
      setTimeout(() => {
        setGameOver('Chain Complete');
      }, 1400);
      return;
    }

    // otherwise advance to the computed next round
    setRounds(nextRound);
    // prepare next pool ensuring at least one candidate starts with last letter of this word
    const requiredStart = word[word.length - 1];
    createPool(requiredStart);
    // reset guess empty for next round
    setGuess({ letters: [], tileIds: [] });
  };

  // penalize for invalid attempt
  const penalize = () => {
    // apply a small score penalty for invalid attempts
    playSfx('reject');
    setScore(s => Math.max(0, s - 5));
    setStreak(0); // Reset streak on penalty
    // visual feedback: blink / shake the guess boxes
    setInvalidBlink(true);
    setTimeout(() => setInvalidBlink(false), 620);
    // also reset pick so player can try again
    setTimeout(() => {
      // re-enable tiles in guess
      setTiles(prev => prev.map(t => (guess.tileIds.includes(t.id) ? { ...t, used: false } : t)));
      setGuess({ letters: [], tileIds: [] });
    }, 250);
  };

  // clear message quickly
  const clearMsgSoon = () => {
    setTimeout(() => setMessage(null), 1400);
  };

  // quick helper to auto-generate a hint word (not revealed) -- unused but could be used later
  const findCandidate = (start: string) => {
    const cand = DICTIONARY.find(w => w[0] === start && w.length >= 3 && !usedWords.includes(w));
    return cand || null;
  };

  // small effect: if tiles empty (shouldn't happen) regenerate
  useEffect(() => {
    if (!gameStarted || gameOver) return;
    if (!tiles.length) {
      const last = starter ? starter[starter.length - 1] : undefined;
      createPool(last);
    }
  }, [tiles, gameStarted, gameOver, starter]);

  // Auto-start game when component mounts so user doesn't need to click Start
  useEffect(() => {
    // wait until dictionary is loaded (or fallback applied) before auto-starting
    if (dictLoaded) {
      startGame();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dictLoaded]);

  // Auto-submit when the current picked letters form a valid dictionary word
  useEffect(() => {
    if (!gameStarted || gameOver) return;
    const word = guess.letters.join('').toLowerCase().trim();
    // only consider ready when we have exactly 4 letters (first is prefilled)
    if (!word || word.length !== 4) {
      setIsReady(false);
      return;
    }

    // chain rule: must start with last letter of starter if present
    if (starter) {
      const required = starter[starter.length - 1];
      if (word[0] !== required) {
        // auto-reject incorrect starting letter
        setIsReady(false);
        setMessage(`Must start with '${required.toUpperCase()}'`);
        penalize();
        clearMsgSoon();
        return;
      }
    }

    // if word is not in dictionary or already used -> auto-reject
    if (!DICT_SET.has(word) || usedWords.includes(word)) {
      setIsReady(false);
      setMessage(!DICT_SET.has(word) ? 'Not in dictionary.' : 'Word already used.');
      penalize();
      clearMsgSoon();
      return;
    }

    // indicate ready and auto-submit after a short debounce
    setIsReady(true);
    const id = setTimeout(() => {
      setIsReady(false);
      if (guess.letters.join('').toLowerCase().trim() === word) submit();
    }, 220);
    return () => {
      clearTimeout(id);
      setIsReady(false);
    };
  }, [guess.letters, gameStarted, gameOver, starter, usedWords]);

  // touch handlers: allow tap the pool even on mobile (tile buttons cover this)
  // UI focus: render phone-friendly layout
  return (
    <div className="flex h-full w-full flex-col items-center justify-start gap-2 px-3 pt-2 overflow-y-auto pb-3">
      {(dictLoading || introPlaying) && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-lg">
          <div className="flex flex-col items-center gap-1 px-2">
            <div className="flex gap-2">
              {Array.from('WORD').map((ch, idx) => (
                <div
                  key={`w-${idx}`}
                  aria-hidden
                  className="h-11 w-11 rounded-lg flex items-center justify-center text-lg font-extrabold transition-all"
                  style={{ transform: `translateY(${Math.sin((tick + idx * 7) * 0.32) * 3}px)` }}
                >
                  <div className={ch === ' ' ? 'w-3' : 'px-3 py-1.5 rounded-md bg-gradient-to-tr from-pink-500/40 via-purple-500/30 to-cyan-400/25 text-white drop-shadow-md text-base font-bold'}>
                    {ch === ' ' ? '' : ch}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2 mt-1">
              {Array.from('CHAIN').map((ch, idx) => (
                <div
                  key={`c-${idx}`}
                  aria-hidden
                  className="h-11 w-11 rounded-lg flex items-center justify-center text-lg font-extrabold transition-all"
                  style={{ transform: `translateY(${Math.sin((tick + (idx + 4) * 7) * 0.32) * 3}px)` }}
                >
                  <div className={ch === ' ' ? 'w-3' : 'px-3 py-1.5 rounded-md bg-gradient-to-tr from-pink-500/40 via-purple-500/30 to-cyan-400/25 text-white drop-shadow-md text-base font-bold'}>
                    {ch === ' ' ? '' : ch}
                  </div>
                </div>
              ))}
            </div>
            <span className="sr-only">Loading dictionary…</span>
          </div>
        </div>
      )}
      

      {/* Title bar: mute (left), centered title, score (right) */}
      <div className="w-full rounded-xl bg-white/5 border border-white/6 px-3 py-2">
        <div className="grid grid-cols-3 items-center">
          <div className="flex items-center">
            <button
              onClick={() => (audioBlocked ? enableAudioNow() : toggleAudio())}
              aria-label={audioBlocked ? 'Enable audio' : audioOn ? 'Mute music' : 'Unmute music'}
              className="rounded-md p-1 bg-white/6 hover:bg-white/10"
            >
              <span className="text-lg">{audioBlocked ? '▶️' : audioOn ? '🔊' : '🔇'}</span>
            </button>
          </div>

          <div className="flex flex-col items-center justify-center gap-0.5">
            <div className="text-sm font-bold bg-gradient-to-tr from-pink-500 via-purple-500 to-cyan-400 bg-clip-text text-transparent">Word Chain</div>
            {streak > 0 && (
              <div className={`text-xs font-bold transition-all ${streakPulse ? 'scale-125' : 'scale-100'} ${streak >= 5 ? 'text-purple-300' : streak >= 3 ? 'text-cyan-300' : 'text-white/70'}`}>
                {streak} streak {streak >= 3 && `(${streak >= 5 ? '3' : '2'}x)`}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end">
            <div className="flex flex-col items-end gap-0.5">
              <div className={`text-xl font-extrabold transition-transform text-white ${scorePulse ? 'scale-105' : ''}`}>{score}</div>
              {bestScore > 0 && (
                <span className="text-xs text-slate-400">Best: <span className="text-amber-300 font-semibold">{bestScore}</span></span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Milestone celebration overlay */}
      {milestoneEffect && (
        <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-none">
          <div className="milestone-burst">
            <div className="text-5xl font-black bg-gradient-to-r from-yellow-300 via-orange-400 to-pink-500 bg-clip-text text-transparent drop-shadow-xl">
              🔥 ON FIRE!
            </div>
            <div className="text-2xl font-bold text-white/90 mt-2">{milestoneEffect} Streak!</div>
          </div>
          <style jsx>{`
            .milestone-burst {
              animation: milestonePop 2s cubic-bezier(.2,.9,.2,1) forwards;
              text-align: center;
            }
            @keyframes milestonePop {
              0% { transform: scale(0) rotate(-10deg); opacity: 0; }
              20% { transform: scale(1.3) rotate(5deg); opacity: 1; }
              40% { transform: scale(1.1) rotate(-3deg); }
              60% { transform: scale(1.2) rotate(2deg); }
              80% { transform: scale(1) rotate(0deg); opacity: 1; }
              100% { transform: scale(0.9); opacity: 0; }
            }
          `}</style>
        </div>
      )}

      {/* Silent global gesture listener is active when autoplay is blocked; no visible prompt */}

      {/* Journey map of used words and controls (now above the tiles so journey grows upward) */}
      <div className="w-full mt-2 flex flex-col gap-2 flex-1 min-h-0">
        <div className="flex items-center justify-between">
          <div className="text-xs text-slate-300">Journey</div>
          <div className="text-xs text-slate-300">{rounds}/{WIN_ROUNDS}</div>
        </div>

        <div
          ref={journeyRef}
          className="relative flex-1 min-h-0 overflow-hidden rounded-md p-3"
          style={{ backgroundImage: journeyLoaded ? `url('/journey.jpg')` : undefined, backgroundSize: 'cover', backgroundPosition: `center calc(50% + ${parallaxY}px)`, backgroundRepeat: 'no-repeat', backgroundColor: journeyLoaded ? undefined : '#071125' }}
        >
          {/* subtle dark overlay for legibility (no blur) */}
          <div className="absolute inset-0 bg-black/30 pointer-events-none rounded-md" />
          {/* candy ribbon SVG (decorative path) */}
          {/* Dynamic layered background: sky, sun/moon, stars, clouds. Uses `dayNightMix` and respects reduced-motion. */}
          <div className="skyLayer" style={{ opacity: 1 }} aria-hidden>
            {/* keep only sun/moon orb and birds so the background image is visible underneath */}
            

            {journeyLoaded && !prefersReducedMotion && (
              <div className="birdLayer" aria-hidden>
                {birdParams.map((p, i) => (
                  <div
                    key={`bird-${i}`}
                    className={`bird ${p.dir === -1 ? 'reverse' : ''}`}
                    style={{ top: `${p.top}%`, animationDelay: p.delay, animationDuration: p.dur, width: `${p.size}px`, height: `${Math.round(p.size / 2)}px` }}
                    aria-hidden
                  >
                    <svg viewBox="0 0 24 12" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMinYMid slice" style={{ width: '100%', height: '100%' }}>
                      <path className="wing wing-l" d="M2 6c3-4 6-4 9 0" stroke="rgba(255,255,255,0.95)" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      <path className="wing wing-r" d="M22 6c-3-4-6-4-9 0" stroke="rgba(255,255,255,0.95)" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      <path className="wing-join" d="M11 6 L13 6" stroke="rgba(255,255,255,0.95)" strokeWidth="1.2" strokeLinecap="round" />
                    </svg>
                  </div>
                ))}
              </div>
            )}
          </div>

          

          {/* journey path: subtle polyline connecting each island slot (shows progress) */}
          {(() => {
            const vw = 360, vh = 240;
            // use memoized `pathD` computed above

            return (
              <svg ref={el => (svgRef.current = el)} className="absolute inset-0 w-full h-full pointer-events-none journeySvg" viewBox={`0 0 ${vw} ${vh}`} preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" style={{ zIndex: 0, pointerEvents: 'none' }}>
                <defs>
                  <filter id="trailBlur" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="6" result="b" />
                  </filter>
                  <linearGradient id="rimGrad" x1="0" x2="1">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.06)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0.02)" />
                  </linearGradient>
                  <linearGradient id="progGrad" x1="0" x2="1">
                    <stop offset="0%" stopColor="#e6c7ff" />
                    <stop offset="100%" stopColor="#9b5cff" />
                  </linearGradient>
                </defs>

                {/* hidden measurement path (used for getPointAtLength) */}
                <path ref={el => (basePathRef.current = el)} d={pathD} fill="none" stroke="transparent" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />

                {/* blurred wide trail confined to the path stroke (no full-area dirt) */}
                <path d={pathD} fill="none" stroke="#0b1a12" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'url(#trailBlur)', opacity: 0.6 }} />

                {/* subtle rim highlight along the path edge */}
                <path d={pathD} fill="none" stroke="url(#rimGrad)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.45 }} />

                {/* topmost progress stroke (updated by code via progressPathRef) */}
                <path ref={el => (progressPathRef.current = el)} d={pathD} fill="none" stroke="url(#progGrad)" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" style={{ strokeDasharray: 9999, strokeDashoffset: 9999, transition: 'stroke-dashoffset 1200ms cubic-bezier(.2,.9,.2,1)' }} />
              </svg>
            );
          })()}

          {/* floating candy specks */}
          <div className="absolute inset-0 pointer-events-none">
            {specks.map((s, i) => (
              <div key={`speck-${i}`} className="speck" style={{ left: s.left, top: s.top, background: s.background }} />
            ))}
          </div>

          {/* fixed journey slots (always render WIN_ROUNDS slots). Each slot maps to its final vertical position so
              when a word is added it appears directly in its final place (no downward travel). */}

          {/* Traveler: a small character that moves between journey points as progress increases */}
          {(() => {
            return (
              <div
                ref={travelerRef}
                className="traveler"
                aria-hidden
              >
                <svg width="36" height="36" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" className="travelerSvg">
                  <defs>
                    <linearGradient id="tBody" x1="0" x2="1">
                      <stop offset="0%" stopColor="#fff5" />
                      <stop offset="100%" stopColor="#ffffff22" />
                    </linearGradient>
                  </defs>
                  <g transform="translate(18,18)">
                    <circle cx="0" cy="-2" r="8" fill="#ffd1e8" stroke="#fff2" strokeWidth="0.6" />
                    <circle cx="-3" cy="-3" r="1.6" fill="#2b2b2b" />
                    <circle cx="3" cy="-3" r="1.6" fill="#2b2b2b" />
                    <path d="M-5 6 Q 0 10 5 6" stroke="#2b2b2b" strokeWidth="1" fill="none" strokeLinecap="round" />
                    <rect x="-7" y="6" width="14" height="8" rx="2" fill="url(#tBody)" opacity="0.95" />
                    <circle cx="-4" cy="10" r="1" fill="#ffb" />
                    <circle cx="4" cy="10" r="1" fill="#ffb" />
                  </g>
                </svg>
              </div>
            );
          })()}

          

          {Array.from({ length: WIN_ROUNDS }).map((_, slot) => {
            const w = usedWords[slot];
            const filledCount = usedWords.length;
            // only show islands that are already filled and the next upcoming locked island
            if (slot > filledCount) return null;
            const pct = 96 - (slot * 90) / Math.max(1, WIN_ROUNDS - 1); // static bottom-to-top placement
            const leftSide = slot % 2 === 0;
            const posClass = leftSide ? 'left-6' : 'right-6';
            const labelSide = leftSide ? 'pl-3' : 'pr-3';
            const justify = leftSide ? 'justify-start' : 'justify-end';
            const delay = `${slot * 80}ms`;
            const isFinal = slot === WIN_ROUNDS - 1 && finalCelebration;
            const isNext = slot === usedWords.length; // next island awaiting word
            const isFilled = !!w;
            const revealed = recentBursts.includes(slot);

            return (
              <div key={slot} className={`absolute ${posClass} -translate-y-1/2 flex w-full items-center ${justify}`} style={{ top: `${pct}%` }}>
                {/* island (filled or locked) */}
                <div style={{ animationDelay: delay }} className={`island ${isFilled ? 'islandFilled' : 'islandLocked'} ${isFinal ? 'celebrate' : ''} ${revealed ? 'revealed' : ''} ${isNext && !isFilled ? 'hintPulse' : ''}`}>
                  <div className="islandBase" />
                  <div className="islandTop">{isFilled ? slot + 1 : ''}</div>
                  <div className="gloss" />

                  {/* padlock overlay for locked islands; morphs/fades when revealed */}
                  <div className={`padlock ${isFilled ? 'padlock-hidden' : ''} ${revealed ? 'padlock-unlock' : ''}`} aria-hidden>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <rect x="3" y="10" width="18" height="11" rx="2" fill="rgba(0,0,0,0.5)" />
                      <path className="shackle" d="M7 10V7a5 5 0 0 1 10 0v3" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>

                  {/* small burst particles when island was just filled */}
                  {revealed && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      {Array.from({ length: particleCount }).map((_, i) => {
                        const angle = (i / Math.max(1, particleCount)) * Math.PI * 2;
                        const dist = 22 + (i % 3) * 6;
                        const x = Math.cos(angle) * dist;
                        const y = Math.sin(angle) * dist;
                        return (
                          <div
                            key={`b-${slot}-${i}`}
                            className="burstDot"
                            style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)`, animationDelay: `${i * 30}ms` }}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* label for filled islands only */}
                <div className={`${labelSide} max-w-[60%] flex items-center gap-2`}>
                  {isFilled ? (
                    <div className={`labelBubble ${leftSide ? 'leftLabel' : 'rightLabel'}`}>
                      <div className="labelText">{w.toUpperCase()}</div>
                      <div className="labelTail" />
                    </div>
                  ) : (
                    // hint text for next slot
                    isNext && (
                      <div className="text-xs text-slate-300 italic">Next up</div>
                    )
                  )}
                </div>
              </div>
            );
          })}

          {/* subtle styles for the candy map */}
          {finalCelebration && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {confettiParams.map((c, i) => (
                <div key={`conf-${i}`} className="confettiPiece" style={{ left: `${c.left}%`, top: '-10%', background: c.color, animationDelay: c.delay }} />
              ))}
            </div>
          )}

          <style jsx>{`
            

            .speck { position: absolute; width: 4px; height: 4px; border-radius: 9999px; opacity: 0.08; transform-origin: center; animation: speckFloat 5s ease-in-out infinite; }
            @keyframes speckFloat { 0% { transform: translateY(0) scale(1); } 50% { transform: translateY(-8px) scale(1.05); } 100% { transform: translateY(0) scale(1); } }

            .island { position: relative; width: 30px; height: 30px; margin: 0 4px; display: flex; align-items: center; justify-content: center; }
            .islandBase { position: absolute; inset: 0; border-radius: 9999px; background: radial-gradient(circle at 30% 25%, rgba(255,255,255,0.12), rgba(255,255,255,0.02)), linear-gradient(135deg,#ffd1e8,#b49bff); box-shadow: 0 6px 12px rgba(12,15,30,0.34); }
            .islandTop { position: absolute; z-index: 10; font-weight: 700; color: white; font-size: 10px; line-height: 1; text-shadow: 0 1px 4px rgba(0,0,0,0.45); }
            .gloss { position: absolute; left: 4px; top: 4px; width: 14px; height: 7px; border-radius: 9999px; background: linear-gradient(180deg, rgba(255,255,255,0.35), rgba(255,255,255,0.06)); opacity: 0.9; filter: blur(0.6px); }
            @keyframes islandPop { 0% { transform: scale(0.6); opacity: 0; filter: blur(2px); } 60% { transform: scale(1.08); opacity: 1; filter: blur(0); } 100% { transform: scale(1); } }

            /* burst particle styling shown briefly when an island is filled */
            .burstDot { position: absolute; width: 8px; height: 8px; border-radius: 9999px; background: radial-gradient(circle at 35% 30%, #fff,#ffd1e8 60%); opacity: 0; transform: translate(-50%,-50%) scale(0.6); box-shadow: 0 6px 14px rgba(0,0,0,0.18); animation: burstPop 720ms cubic-bezier(.2,.9,.2,1) both; }
            @keyframes burstPop { 0% { opacity: 0; transform: translate(-50%,-50%) scale(0.2); } 25% { opacity: 1; transform: translate(-50%,-50%) scale(1.08); } 60% { transform: translate(-50%,-50%) scale(0.9); } 100% { opacity: 0; transform: translate(-50%,-60%) scale(0.6); } }

            /* locked island / padlock styles and color-reveal */
            .islandLocked { filter: grayscale(1) saturate(0.3) opacity: 0.6; transition: filter 520ms ease, opacity 520ms ease, transform 320ms ease; }
            .island { transition: filter 520ms ease, opacity 520ms ease, transform 320ms ease; }
            .island.revealed { animation: colorReveal 600ms cubic-bezier(.2,.9,.2,1) both; }
            @keyframes colorReveal { 0% { filter: grayscale(1) saturate(0.3); opacity: 0.6; transform: scale(0.96); } 50% { transform: scale(1.06); } 100% { filter: none; opacity: 1; transform: scale(1); } }

            .padlock { position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); width: 20px; height: 20px; display:flex; align-items:center; justify-content:center; pointer-events: none; opacity: 0.95; }
            .padlock svg { filter: drop-shadow(0 6px 10px rgba(0,0,0,0.35)); }
            .padlock-hidden { opacity: 0; transform: translate(-50%,-10%) scale(0.8); transition: opacity 240ms ease, transform 360ms cubic-bezier(.2,.9,.2,1); }
            .padlock-unlock { animation: padOpen 520ms cubic-bezier(.2,.9,.2,1) both; }
            @keyframes padOpen { 0% { transform: translate(-50%,-50%) scale(1); opacity: 1; } 50% { transform: translate(-50%,-70%) scale(1.08) rotate(-8deg); } 100% { transform: translate(-50%,-120%) scale(0.6) rotate(-20deg); opacity: 0; } }

            /* hint pulse for next island awaiting a word */
            .hintPulse { animation: hintGlow 1400ms ease-in-out infinite; }
            @keyframes hintGlow { 0% { transform: translateY(0) scale(1); box-shadow: none; } 50% { transform: translateY(-4px) scale(1.02); box-shadow: 0 8px 20px rgba(100,200,255,0.06); } 100% { transform: translateY(0) scale(1); box-shadow: none; } }

            .labelBubble { background: rgba(255,255,255,0.06); padding: 4px 8px; border-radius: 9999px; backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); border: 1px solid rgba(255,255,255,0.04); box-shadow: 0 6px 12px rgba(2,6,23,0.4); display:flex; align-items:center; }
            .labelText { font-weight: 700; font-size: 11px; color: rgba(255,255,255,0.95); letter-spacing: .04em; }
            .labelTail { width: 8px; height: 8px; background: rgba(255,255,255,0.06); transform: rotate(45deg); position: absolute; bottom: -3px; }
            .leftLabel { position: relative; }
            .rightLabel { position: relative; }

            .islandFilled { animation: islandPop .45s cubic-bezier(.2,.9,.2,1) both; }
            .islandFilled.celebrate { animation: islandPop .5s cubic-bezier(.12,.9,.18,1) both; transform-origin: center; box-shadow: 0 18px 48px rgba(99,102,241,0.18); }
            .islandFilled.celebrate .islandBase { filter: drop-shadow(0 8px 28px rgba(174,233,255,0.18)); }

            .confettiPiece { position: absolute; width: 8px; height: 12px; border-radius: 2px; opacity: 0.95; transform: translateY(0) rotate(0deg); animation: confettiFall 1800ms cubic-bezier(.2,.8,.2,1) both; }
            @keyframes confettiFall { 0% { transform: translateY(0) rotate(0deg); opacity: 1; } 100% { transform: translateY(120vh) rotate(720deg); opacity: 0; } }
            @media (prefers-reduced-motion: reduce) { .island, .speck, .burstDot, .confettiPiece, .speck, .validWordGlow { animation: none !important; transition: none !important; } }
            @media (max-width: 640px) { .confettiPiece { width: 6px; height: 9px; } .speck { display: none; } }

            /* Dynamic sky layers */
            .skyLayer { position: absolute; inset: 0; pointer-events: none; z-index: 0; }
            .skyGradient { position: absolute; inset: 0; transition: background 900ms linear; }
            

            .stars { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; overflow: visible; }
            .star { opacity: 0.8; filter: drop-shadow(0 2px 6px rgba(0,0,0,0.12)); transform-origin: center; animation: twinkle 3600ms linear infinite; }
            @keyframes twinkle { 0% { opacity: 0.5; transform: scale(0.95); } 50% { opacity: 0.95; transform: scale(1.02); } 100% { opacity: 0.5; transform: scale(0.95); } }

            .clouds { position: absolute; inset: 0; z-index: 2; pointer-events: none; }
            .cloud { position: absolute; width: 180px; height: 60px; border-radius: 40px; background: rgba(255,255,255,0.75); filter: blur(12px); opacity: 0.18; transform: translateX(-10%); }
            .cloud.c1 { left: -30%; top: 18%; animation: cloudMove 30000ms linear infinite; opacity: 0.12; }
            .cloud.c2 { left: -20%; top: 36%; width: 220px; height: 70px; opacity: 0.1; animation: cloudMove 36000ms linear infinite; }
            .cloud.c3 { left: -10%; top: 56%; width: 160px; height: 50px; opacity: 0.11; animation: cloudMove 28000ms linear infinite; }
            @keyframes cloudMove { 0% { transform: translateX(-20%); } 100% { transform: translateX(120%); } }

            /* Vignette and night tint */
            .nightVignette { position: absolute; inset: 0; z-index: 4; pointer-events: none; background: radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(0,0,0,0.12) 80%); mix-blend-mode: multiply; opacity: calc(var(--night, 0)); transition: opacity 800ms ease; }

            /* wind particles */
            .windLayer { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
            .windParticle { position: absolute; height: 2px; left: -25%; background: linear-gradient(90deg, rgba(255,255,255,0.05), rgba(255,255,255,0.015)); filter: blur(6px); opacity: 0.10; transform: translateX(0); animation: windMove 18000ms linear infinite; }
            @keyframes windMove { 0% { transform: translateX(-10%); opacity: 0.04; } 50% { opacity: 0.12; } 100% { transform: translateX(140%); opacity: 0.03; } }

            /* rain overlay (subtle streaks) */
            .rainLayer { position: absolute; inset: 0; z-index: 5; pointer-events: none; }
            .rainDrop { position: absolute; top: -12%; width: 2px; height: 18%; background: linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02)); opacity: 0.05; transform: translateY(0) rotate(-12deg); animation: rainFall 1400ms linear infinite; }
            @keyframes rainFall { 0% { transform: translateY(-8vh) rotate(-12deg); opacity: 0.06; } 100% { transform: translateY(120vh) rotate(-12deg); opacity: 0; } }

            /* birds */
            .birdLayer { position: absolute; inset: 0; z-index: 80; pointer-events: none; }
            .bird { position: absolute; left: -12%; width: 28px; height: 14px; transform: translateX(0); animation-name: birdFly; animation-timing-function: linear; animation-iteration-count: infinite; }
            .bird.reverse { left: auto; right: -12%; animation-direction: reverse; }
            .bird svg { width: 100%; height: 100%; display: block; }
            .bird .wing { transform-box: fill-box; stroke-linecap: round; }
            /* hinge wings at their inner sides so they flap from the connection point */
            .bird .wing-l { transform-origin: 90% 50%; animation: wingFlapLeft 420ms ease-in-out infinite; }
            .bird .wing-r { transform-origin: 10% 50%; animation: wingFlapRight 420ms ease-in-out infinite; }
            .bird.reverse .wing-l { animation-direction: reverse; }
            .bird.reverse .wing-r { animation-direction: reverse; }
            @keyframes wingFlapLeft { 0% { transform: rotate(0deg) translateY(0); } 50% { transform: rotate(-18deg) translateY(-1px); } 100% { transform: rotate(0deg) translateY(0); } }
            @keyframes wingFlapRight { 0% { transform: rotate(0deg) translateY(0); } 50% { transform: rotate(18deg) translateY(-1px); } 100% { transform: rotate(0deg) translateY(0); } }
            @keyframes birdFly { 0% { left: -12%; transform: translateY(0); opacity: 0.95; } 25% { transform: translateY(-6%); } 50% { left: 50%; transform: translateY(-10%); opacity: 1; } 75% { transform: translateY(-6%); } 100% { left: 112%; transform: translateY(0); opacity: 0.95; } }

            @media (prefers-reduced-motion: reduce) { .bird, .bird .wing { animation: none !important; } }
            

            /* traveler (character that moves between journey points) */
            .traveler { position: absolute; width: 36px; height: 36px; transform: translate(-50%,-50%); z-index: 30; pointer-events: none; transition: left 1400ms cubic-bezier(.2,.9,.2,1), top 1400ms cubic-bezier(.2,.9,.2,1), transform 400ms ease; will-change: left, top, transform; }
            .travelerSvg { display: block; }
            .traveler { animation: travelerBob 2800ms ease-in-out infinite; }
            @keyframes travelerBob { 0% { transform: translate(-50%,-56%) scale(1); } 50% { transform: translate(-50%,-64%) scale(1.03); } 100% { transform: translate(-50%,-56%) scale(1); } }

            @media (prefers-reduced-motion: reduce) { .orb, .cloud { animation: none !important; transition: none !important; } .star { animation: none !important; } }
          `}</style>
        </div>

        
      </div>

      {/* Tiles pool (selection area moved below journey) */}
      <div className="w-full mt-2 rounded-xl bg-gradient-to-b from-slate-900 to-slate-800 p-3 border border-white/6 flex-shrink-0">
        <div className="grid grid-cols-6 gap-2">
          {tiles.map(tile => {
            const isSelectedInGuess = guess.tileIds.includes(tile.id);
            
            return (
              <button
                key={tile.id}
                onClick={() => pickTile(tile)}
                disabled={tile.used || !!gameOver || !gameStarted || dictLoading}
                className={`h-10 rounded-lg flex items-center justify-center text-lg font-extrabold transition-all ${
                  tile.used 
                    ? 'opacity-40 cursor-not-allowed' 
                    : 'hover:scale-105'
                } ${isSelectedInGuess ? 'tile-selected' : ''} ${isValidWord && guess.letters.length === 4 ? 'tile-valid-glow' : ''}`}
                style={{ 
                  transform: isSelectedInGuess 
                    ? 'translateY(-5px)' 
                    : `translateY(${Math.sin((tick + tile.id) * 0.32) * 4}px)`,
                  transition: isSelectedInGuess ? 'transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1)' : 'transform 160ms linear'
                }}
              >
                <div className={tile.used 
                  ? 'px-3 py-1 rounded-md bg-white/6 text-white/60' 
                  : 'px-3 py-1 rounded-md bg-gradient-to-tr from-pink-500/40 via-purple-500/30 to-cyan-400/25 text-white drop-shadow-md'
                }>
                  {tile.ch}
                </div>
              </button>
            );
          })}
        </div>

        {/* Magnetic snap effect styles */}
        <style jsx>{`
          .tile-selected {
            box-shadow: 0 8px 20px rgba(100, 200, 255, 0.4);
            filter: brightness(1.2);
          }
          
          .tile-valid-glow {
            animation: validWordGlow 800ms ease-in-out infinite;
          }
          
          @keyframes validWordGlow {
            0%, 100% { 
              box-shadow: 0 0 8px rgba(34, 197, 94, 0.3);
              filter: brightness(1);
            }
            50% { 
              box-shadow: 0 0 16px rgba(34, 197, 94, 0.6), inset 0 0 8px rgba(34, 197, 94, 0.2);
              filter: brightness(1.1);
            }
          }
        `}</style>

        {/* guess row */}
        <div className="mt-3 flex items-center justify-between">
          <div className="flex gap-2 items-center">
            <div className={`flex min-h-[44px] max-w-xs items-center gap-2 overflow-hidden rounded-md bg-white/5 px-2 py-2 text-sm transition-all ${isReady ? 'ring-2 ring-emerald-400/60 scale-105' : ''} ${invalidBlink ? 'invalid-burst' : ''}`}>
              {Array.from({ length: 4 }).map((_, idx) => {
                const ch = guess.letters[idx] ?? '';
                return (
                  <div key={idx} className={`w-9 h-9 flex items-center justify-center rounded bg-white/6 text-white/90 text-sm font-semibold`}>{ch}</div>
                );
              })}
            </div>
            <button
              onClick={backspace}
              disabled={!!gameOver || dictLoading}
              className="ml-2 rounded-md bg-white/6 px-3 py-2 text-sm text-white hover:bg-white/10"
            >
              ←
            </button>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => {
                // pass: skip this round but penalize slightly
                if (gameOver || !gameStarted || dictLoading) return;
                playSfx('pass');
                setStreak(0); // Reset streak on pass
                // compute new score synchronously from current `score`
                const newScore = Math.max(0, score - 5);

                // If we've completed at least one round and the pass reduces score to zero,
                // treat as game over per request.
                if (rounds >= 1 && newScore === 0) {
                  setScore(newScore);
                  setMessage('Score dropped to zero — game over');
                  // small timeout so message briefly appears before overlay
                  playSfx('lose');
                  setTimeout(() => setGameOver('Chain Broken'), 220);
                  return;
                }

                setMessage('Passed — next pool');
                setScore(newScore);
                setGuess({ letters: [], tileIds: [] });
                const required = starter ? starter[starter.length - 1] : undefined;
                createPool(required);
                clearMsgSoon();
              }}
              disabled={!!gameOver || !gameStarted || dictLoading}
              className="rounded-md bg-white/6 px-3 py-2 text-sm text-white hover:bg-white/10"
            >
              Pass
            </button>
          </div>
        </div>

        {/* Message */}
        <div className="mt-2 flex items-center justify-center text-xs">
          {/* Default helper text when no transient message is set */}
          {(() => {
            const defaultMsg = 'Start with last letter of previous word';
            const msgToShow = message ?? defaultMsg;
            // determine color class: red for errors, cyan for positive, white for default
            let klass = 'text-white/90';
            if (message) {
              if (message.startsWith('+')) klass = 'text-cyan-300 font-semibold';
              else if (message.includes('Score dropped to zero') || message.includes('Not in dictionary') || message.includes('Must start') || message.includes('Word must start')) klass = 'text-rose-400 font-semibold';
              else klass = 'text-cyan-300 font-semibold';
            }
            return <span className={klass}>{msgToShow}</span>;
          })()}
        </div>
        <style jsx>{`
          .invalid-burst { animation: invalidBurst 620ms ease-in-out; }
          .invalid-burst { box-shadow: 0 6px 18px rgba(239,68,68,0.06); }
          @keyframes invalidBurst {
            0% { transform: translateX(0); }
            10% { transform: translateX(-6px); }
            30% { transform: translateX(6px); }
            50% { transform: translateX(-3px); box-shadow: 0 6px 22px rgba(239,68,68,0.12); }
            70% { transform: translateX(3px); }
            100% { transform: translateX(0); }
          }
          @media (prefers-reduced-motion: reduce) { .invalid-burst { animation: none !important; } }
        `}</style>
      </div>

      {/* Game Over / Win overlay */}
      {gameOver && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          {gameOver?.includes('Chain Complete') ? (
            <div className="win-celebration">
              <div className="text-5xl font-black bg-gradient-to-r from-yellow-300 via-orange-400 to-pink-500 bg-clip-text text-transparent drop-shadow-2xl mb-3">
                🎉 CHAIN COMPLETE!
              </div>
              <div className="text-lg text-slate-200 mb-2">Score: <span className="font-black text-amber-300 text-xl">{score}</span></div>
              {bestScore > 0 && score < bestScore && (
                <div className="text-sm text-slate-400 mb-4">Best: <span className="text-amber-400 font-semibold">{bestScore}</span></div>
              )}
              {score >= bestScore && bestScore > 0 && (
                <div className="text-sm text-amber-300 mb-4 font-semibold">🏆 New Personal Best!</div>
              )}
              <button
                onClick={() => {
                  setIntroPlaying(false);
                  setPendingStart(false);
                  startGameNow();
                }}
                disabled={dictLoading}
                className="rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 font-bold text-black hover:scale-105 transition-transform disabled:opacity-40"
              >
                Play Again
              </button>
              <style jsx>{`
                .win-celebration {
                  animation: winPop 2s cubic-bezier(.2,.9,.2,1) forwards;
                  text-align: center;
                }
                @keyframes winPop {
                  0% { transform: scale(0) rotate(-15deg); opacity: 0; }
                  20% { transform: scale(1.4) rotate(8deg); opacity: 1; }
                  40% { transform: scale(1.15) rotate(-5deg); }
                  60% { transform: scale(1.25) rotate(3deg); }
                  80% { transform: scale(1) rotate(0deg); opacity: 1; }
                  100% { transform: scale(1); opacity: 1; }
                }
              `}</style>
            </div>
          ) : (
            <div className="rounded-lg bg-gradient-to-b from-slate-900 to-slate-800 p-4 text-center border border-white/10">
              <div className="text-3xl mb-2">
                {gameOver?.includes('Chain Broken') ? (
                  <span className="chainIcon chainBroken">⛓️‍💥</span>
                ) : (
                  <span className="chainIcon">⛓️</span>
                )}
              </div>
              <div className="text-lg font-bold text-white">{gameOver}</div>
              <div className="mt-2 text-sm text-slate-300">Score: <span className="font-semibold text-amber-300">{score}</span></div>
              <style jsx>{`
                .chainIcon { display:inline-block; }
                .chainBroken { animation: chainExplode 900ms cubic-bezier(.2,.9,.2,1) both; }
                @keyframes chainExplode {
                  0% { transform: scale(1) rotate(0deg); opacity: 1; text-shadow: none; }
                  30% { transform: scale(1.28) rotate(18deg); text-shadow: 0 6px 18px rgba(239,68,68,0.18); }
                  60% { transform: scale(0.96) rotate(-8deg); text-shadow: 0 8px 22px rgba(239,68,68,0.22); }
                  100% { transform: scale(1) rotate(0deg); opacity: 1; text-shadow: 0 8px 26px rgba(239,68,68,0.28); }
                }
              `}</style>
              <div className="mt-4 flex justify-center">
                <button
                  onClick={() => {
                    setIntroPlaying(false);
                    setPendingStart(false);
                    startGameNow();
                  }}
                  disabled={dictLoading}
                  className="rounded-md bg-emerald-400 px-4 py-2 font-bold text-black disabled:opacity-40"
                >
                  Rebuild
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* If not started, show start or continue options */}
      {!gameStarted && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-3">
          {showContinueOption && (
            <button
              onClick={resumeGame}
              disabled={dictLoading}
              className="rounded-full bg-amber-500 px-4 py-2 font-bold text-black disabled:opacity-40 hover:bg-amber-400 transition-colors"
            >
              Continue
            </button>
          )}
          <button
            onClick={() => {
              setIntroPlaying(true);
              setPendingStart(true);
              const id = window.setTimeout(() => setIntroPlaying(false), 4000);
            }}
            disabled={dictLoading}
            className="rounded-full bg-cyan-500 px-4 py-2 font-bold text-black disabled:opacity-40 hover:bg-cyan-400 transition-colors"
          >
            {showContinueOption ? 'New Game' : 'Start'}
          </button>
        </div>
      )}
    </div>
  );
};