// Comentário. Rezo para que funcione
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Moon, Sun } from 'lucide-react';
import { ControlDeck, DeckTab } from './components/ControlDeck';
import { DrivingControls } from './components/DrivingControls';
import { GeometryGuide } from './components/GeometryGuide';
import { MythsSection } from './components/MythsSection';
import { ParkingCanvas, ThemeMode } from './components/ParkingCanvas';
import {
  DEFAULT_VEHICLE,
  clamp,
  createInitialCarState,
  degToRad,
  evaluateClearances,
  getCarCorners,
  getMinOneShotSpotLength,
  radToDeg,
  stepKinematics,
} from './sim/kinematics';
import {
  AutoControllerState,
  TECHNIQUES,
  computeAutoCommand,
  createAutoController,
} from './sim/techniques';
import {
  AutoPhaseStatus,
  CarState,
  MythItem,
  OverlayToggles,
  SimConfig,
  TechniqueId,
  TrailSample,
} from './sim/types';

const INITIAL_CONFIG: SimConfig = {
  spotLength: 5.85,
  maxSteerDeg: 36,
  initialLateralGap: 0.55,
  startAlignment: 'rear-axle-bumper',
  steeringMode: 'static',
  playbackSpeed: 1.0,
};

const INITIAL_OVERLAYS: OverlayToggles = {
  predictedArcs: true,
  icrCenter: true,
  referenceGuides: true,
  trail: true,
  sensors: true,
};

function sampleFromCar(car: CarState): TrailSample {
  const c = getCarCorners(car, DEFAULT_VEHICLE);
  return {
    x: car.x,
    y: car.y,
    frX: c.fr.x,
    frY: c.fr.y,
    rrX: c.rr.x,
    rrY: c.rr.y,
    theta: car.theta,
  };
}

const THEME_STORAGE_KEY = 'baliza-lab-theme';

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage access errors in restricted iframes
  }
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [config, setConfig] = useState<SimConfig>(INITIAL_CONFIG);
  const [overlays, setOverlays] = useState<OverlayToggles>(INITIAL_OVERLAYS);
  const [deckTab, setDeckTab] = useState<DeckTab>('params');
  const [selectedTechnique, setSelectedTechnique] = useState<TechniqueId>('s-curve');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  const [car, setCar] = useState<CarState>(() => createInitialCarState(INITIAL_CONFIG));
  const [trail, setTrail] = useState<TrailSample[]>(() => [
    sampleFromCar(createInitialCarState(INITIAL_CONFIG)),
  ]);
  const [ghostTrail, setGhostTrail] = useState<TrailSample[]>([]);
  const [ghostLabel, setGhostLabel] = useState<string | null>(null);

  const [isAutoRunning, setIsAutoRunning] = useState(false);
  const [autoStatus, setAutoStatus] = useState<AutoPhaseStatus | null>(null);
  const [manualThrottle, setManualThrottle] = useState<-1 | 0 | 1>(0);
  const [activeBannerNote, setActiveBannerNote] = useState<string | null>(null);

  // Refs for smooth 60fps animation loop without React state lag
  const carRef = useRef<CarState>(car);
  const configRef = useRef<SimConfig>(config);
  const autoRunningRef = useRef<boolean>(isAutoRunning);
  const autoCtrlRef = useRef<AutoControllerState>(createAutoController('s-curve'));
  const manualThrottleRef = useRef<-1 | 0 | 1>(0);
  const keysRef = useRef<{ up: boolean; down: boolean; left: boolean; right: boolean }>({
    up: false,
    down: false,
    left: false,
    right: false,
  });
  const trailRef = useRef<TrailSample[]>(trail);
  const stepRemainingSecRef = useRef<number>(0);
  const mouseDraggingRef = useRef<boolean>(false);

  configRef.current = config;
  autoRunningRef.current = isAutoRunning;

  const resetCar = useCallback(
    (nextCfg?: SimConfig, nextTechId?: TechniqueId, startRunning = false) => {
      const cfg = nextCfg ?? configRef.current;
      const tech = nextTechId ?? selectedTechnique;
      const initial = createInitialCarState(cfg);
      carRef.current = initial;
      const initialTrail = [sampleFromCar(initial)];
      trailRef.current = initialTrail;
      autoCtrlRef.current = createAutoController(tech);
      stepRemainingSecRef.current = 0;

      setCar(initial);
      setTrail(initialTrail);
      setAutoStatus(null);
      setIsAutoRunning(startRunning);
      setManualThrottle(0);
      manualThrottleRef.current = 0;
    },
    [selectedTechnique]
  );

  const handleConfigChange = useCallback(
    (patch: Partial<SimConfig>, shouldReset = false) => {
      setConfig((prev) => {
        const next = { ...prev, ...patch };
        configRef.current = next;

        // Keep current target steer clamped if maxSteerDeg decreased
        const maxRad = degToRad(next.maxSteerDeg);
        if (Math.abs(carRef.current.targetSteerRad) > maxRad) {
          carRef.current = {
            ...carRef.current,
            targetSteerRad: clamp(carRef.current.targetSteerRad, -maxRad, maxRad),
            steerRad: clamp(carRef.current.steerRad, -maxRad, maxRad),
          };
          setCar(carRef.current);
        }

        if (shouldReset) {
          resetCar(next, undefined, false);
          setActiveBannerNote(null);
        }
        return next;
      });
    },
    [resetCar]
  );

  const handleOverlayChange = useCallback((patch: Partial<OverlayToggles>) => {
    setOverlays((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSetTargetSteerDeg = useCallback((deg: number) => {
    // Manual steering takes over from auto mode
    if (autoRunningRef.current) {
      setIsAutoRunning(false);
    }
    const maxDeg = configRef.current.maxSteerDeg;
    const rad = degToRad(clamp(deg, -maxDeg, maxDeg));
    carRef.current = { ...carRef.current, targetSteerRad: rad };
    setCar(carRef.current);
  }, []);

  const handleSteerDeltaDeg = useCallback((deltaDeg: number) => {
    if (autoRunningRef.current) {
      setIsAutoRunning(false);
    }
    const maxDeg = configRef.current.maxSteerDeg;
    const currentDeg = radToDeg(carRef.current.targetSteerRad);
    const nextRad = degToRad(clamp(currentDeg + deltaDeg, -maxDeg, maxDeg));
    carRef.current = { ...carRef.current, targetSteerRad: nextRad };
    setCar(carRef.current);
  }, []);

  const handleMouseDragMove = useCallback((distanceMeters: number) => {
    mouseDraggingRef.current = true;
    if (autoRunningRef.current) {
      setIsAutoRunning(false);
    }
    const cfg = configRef.current;
    const totalDist = clamp(distanceMeters, -1.2, 1.2);
    const steps = Math.max(1, Math.ceil(Math.abs(totalDist) / 0.04));
    const stepDist = totalDist / steps;
    const virtualDt = 0.02;
    const virtualVel = stepDist / virtualDt;

    let cur = carRef.current;
    for (let i = 0; i < steps; i++) {
      cur = stepKinematics(
        {
          ...cur,
          velocity: virtualVel,
          gear: totalDist < 0 ? 'R' : 'D',
        },
        virtualDt,
        DEFAULT_VEHICLE,
        cfg.maxSteerDeg,
        degToRad(260)
      );
      cur.x = clamp(cur.x, -4.5, cfg.spotLength + 5.0);
      cur.y = clamp(cur.y, 0.25, 5.6);
    }
    // Keep velocity zero after direct displacement so the car stays where placed
    cur = { ...cur, velocity: 0 };
    carRef.current = cur;
    setCar(cur);

    const lastSample = trailRef.current[trailRef.current.length - 1];
    if (!lastSample || Math.hypot(cur.x - lastSample.x, cur.y - lastSample.y) >= 0.08) {
      const nextTrail = [...trailRef.current, sampleFromCar(cur)];
      if (nextTrail.length > 500) nextTrail.shift();
      trailRef.current = nextTrail;
      setTrail(nextTrail);
    }
  }, []);

  const handleMouseDragEnd = useCallback(() => {
    mouseDraggingRef.current = false;
    const cur = { ...carRef.current, velocity: 0, gear: 'N' as const };
    carRef.current = cur;
    setCar(cur);
  }, []);

  const handleManualThrottleChange = useCallback((dir: -1 | 0 | 1) => {
    if (dir !== 0 && autoRunningRef.current) {
      setIsAutoRunning(false);
    }
    manualThrottleRef.current = dir;
    setManualThrottle(dir);
  }, []);

  const handleToggleAutoRun = useCallback(() => {
    if (isAutoRunning) {
      setIsAutoRunning(false);
      return;
    }
    // If already finished or collided, restart from initial position cleanly
    if (autoCtrlRef.current.finished) {
      resetCar(configRef.current, selectedTechnique, true);
      return;
    }
    setIsAutoRunning(true);
  }, [isAutoRunning, resetCar, selectedTechnique]);

  const handleStepAuto = useCallback(() => {
    if (autoCtrlRef.current.finished) {
      resetCar(configRef.current, selectedTechnique, false);
    }
    setIsAutoRunning(false);
    stepRemainingSecRef.current = 0.65;
  }, [resetCar, selectedTechnique]);

  const handleSelectAndRunTechnique = useCallback(
    (techId: TechniqueId, applyRecommendedSetup = false) => {
      const def = TECHNIQUES.find((t) => t.id === techId);
      setSelectedTechnique(techId);
      setActiveBannerNote(null);

      if (applyRecommendedSetup && def) {
        const nextCfg: SimConfig = {
          ...configRef.current,
          startAlignment: def.defaultAlignment,
          initialLateralGap: def.defaultLateralGap,
          spotLength:
            techId === 'multi-point'
              ? 5.10
              : Math.max(configRef.current.spotLength, def.recommendedSpotMin),
        };
        setConfig(nextCfg);
        configRef.current = nextCfg;
        resetCar(nextCfg, techId, true);
      } else {
        resetCar(configRef.current, techId, true);
      }
    },
    [resetCar]
  );

  const handleRunMythDemo = useCallback(
    (myth: MythItem) => {
      const nextCfg: SimConfig = {
        ...configRef.current,
        ...myth.demoConfig,
      };
      setConfig(nextCfg);
      configRef.current = nextCfg;
      setSelectedTechnique(myth.demoTechnique);
      setActiveBannerNote(`Experimento Mito ${myth.number}: ${myth.verdict}`);
      resetCar(nextCfg, myth.demoTechnique, true);

      // Scroll smoothly to stage if triggered from lower section
      const stageEl = document.getElementById('simulador');
      if (stageEl) {
        stageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [resetCar]
  );

  const handlePinGhost = useCallback(() => {
    if (trailRef.current.length < 2) return;
    const tech = TECHNIQUES.find((t) => t.id === selectedTechnique);
    const label = `${tech?.shortName ?? 'Manual'} · ${configRef.current.spotLength
      .toFixed(2)
      .replace('.', ',')}m · ${configRef.current.maxSteerDeg}°${
      configRef.current.steeringMode === 'rolling' ? ' (em mov.)' : ''
    }`;
    setGhostTrail([...trailRef.current]);
    setGhostLabel(label);
  }, [selectedTechnique]);

  const handleClearGhost = useCallback(() => {
    setGhostTrail([]);
    setGhostLabel(null);
  }, []);

  // Keyboard driving support (W/S or Arrows, A/D or Left/Right, R to reset, Space to stop)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === 'w' || k === 'arrowup') {
        keysRef.current.up = true;
        if (autoRunningRef.current) setIsAutoRunning(false);
      } else if (k === 's' || k === 'arrowdown') {
        keysRef.current.down = true;
        if (autoRunningRef.current) setIsAutoRunning(false);
      } else if (k === 'a' || k === 'arrowleft') {
        keysRef.current.left = true;
        if (autoRunningRef.current) setIsAutoRunning(false);
      } else if (k === 'd' || k === 'arrowright') {
        keysRef.current.right = true;
        if (autoRunningRef.current) setIsAutoRunning(false);
      } else if (k === 'r') {
        resetCar(undefined, undefined, false);
      } else if (k === ' ') {
        setIsAutoRunning(false);
        manualThrottleRef.current = 0;
        setManualThrottle(0);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') keysRef.current.up = false;
      else if (k === 's' || k === 'arrowdown') keysRef.current.down = false;
      else if (k === 'a' || k === 'arrowleft') keysRef.current.left = false;
      else if (k === 'd' || k === 'arrowright') keysRef.current.right = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [resetCar]);

  // Smooth 60fps Ackermann Kinematics Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const cfg = configRef.current;
      let cur = carRef.current;
      let changed = false;

      // Determine whether auto-controller should run this frame (continuous or timed step)
      const isStepping = stepRemainingSecRef.current > 0;
      const runAuto = autoRunningRef.current || isStepping;

      if (isStepping) {
        stepRemainingSecRef.current = Math.max(0, stepRemainingSecRef.current - rawDt);
      }

      // Steering rate: faster in static mode, noticeably realistic/gradual in rolling mode
      // (shows clothoid loss in Myth #2!)
      const steerRateRad =
        cfg.steeringMode === 'rolling' ? degToRad(48) : degToRad(135);

      if (runAuto) {
        const subSteps = 3;
        const subDt = rawDt / subSteps;
        let lastStatus: AutoPhaseStatus | null = null;

        for (let s = 0; s < subSteps; s++) {
          const cmd = computeAutoCommand(cur, autoCtrlRef.current, cfg, DEFAULT_VEHICLE);
          autoCtrlRef.current = cmd.nextController;
          lastStatus = cmd.status;

          // Realistic braking (8.5 m/s^2) vs smooth throttle (3.6 m/s^2)
          const isBraking = Math.abs(cmd.targetVelocity) < Math.abs(cur.velocity);
          const accel = isBraking ? 8.5 : 3.6;
          const vDiff = cmd.targetVelocity - cur.velocity;
          const maxDv = accel * subDt;
          const nextVel =
            Math.abs(vDiff) <= maxDv
              ? cmd.targetVelocity
              : cur.velocity + Math.sign(vDiff) * maxDv;

          cur = stepKinematics(
            {
              ...cur,
              targetSteerRad: cmd.targetSteerRad,
              velocity: nextVel,
              gear: cmd.gear,
            },
            subDt,
            DEFAULT_VEHICLE,
            cfg.maxSteerDeg,
            steerRateRad
          );

          if (cmd.nextController.finished) {
            setIsAutoRunning(false);
            stepRemainingSecRef.current = 0;
            break;
          }
        }

        if (lastStatus) {
          setAutoStatus(lastStatus);
        }
        changed = true;
      } else {
        // Manual control mode
        const keys = keysRef.current;
        const maxRad = degToRad(cfg.maxSteerDeg);

        let targetSteer = cur.targetSteerRad;
        if (keys.left) {
          targetSteer = clamp(targetSteer + degToRad(85) * rawDt, -maxRad, maxRad);
          changed = true;
        } else if (keys.right) {
          targetSteer = clamp(targetSteer - degToRad(85) * rawDt, -maxRad, maxRad);
          changed = true;
        }

        const dir =
          manualThrottleRef.current !== 0
            ? manualThrottleRef.current
            : keys.up
            ? 1
            : keys.down
            ? -1
            : 0;

        const maxManualSpeed = 1.65;
        const desiredVel = dir * maxManualSpeed;
        const accelRate = dir !== 0 ? 3.8 : 5.5;
        const vDiff = desiredVel - cur.velocity;
        const maxDv = accelRate * rawDt;
        const nextVel =
          Math.abs(vDiff) <= maxDv ? desiredVel : cur.velocity + Math.sign(vDiff) * maxDv;

        const nextGear: CarState['gear'] = mouseDraggingRef.current
          ? cur.gear
          : dir < 0
          ? 'R'
          : dir > 0
          ? 'D'
          : Math.abs(nextVel) < 0.02
          ? 'N'
          : cur.gear;

        if (
          Math.abs(nextVel) > 1e-4 ||
          Math.abs(cur.steerRad - targetSteer) > 1e-4 ||
          cur.gear !== nextGear ||
          changed
        ) {
          const nextState = stepKinematics(
            {
              ...cur,
              targetSteerRad: targetSteer,
              velocity: nextVel,
              gear: nextGear,
            },
            rawDt,
            DEFAULT_VEHICLE,
            cfg.maxSteerDeg,
            degToRad(220)
          );

          // Prevent driving completely off the street bounds
          nextState.x = clamp(nextState.x, -4.5, cfg.spotLength + 5.0);
          nextState.y = clamp(nextState.y, 0.25, 5.6);

          cur = nextState;
          changed = true;
        }
      }

      if (changed) {
        carRef.current = cur;
        setCar(cur);

        // Append trail sample whenever car moves >= 8 cm
        const lastSample = trailRef.current[trailRef.current.length - 1];
        if (!lastSample || Math.hypot(cur.x - lastSample.x, cur.y - lastSample.y) >= 0.08) {
          const nextTrail = [...trailRef.current, sampleFromCar(cur)];
          if (nextTrail.length > 500) nextTrail.shift();
          trailRef.current = nextTrail;
          setTrail(nextTrail);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const clearance = useMemo(
    () => evaluateClearances(car, config.spotLength, DEFAULT_VEHICLE),
    [car, config.spotLength]
  );

  const { minSpot, turningRadius } = useMemo(
    () => getMinOneShotSpotLength(DEFAULT_VEHICLE, config.maxSteerDeg),
    [config.maxSteerDeg]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#simulador"
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            Baliza Lab
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#simulador"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Simulador
            </a>
            <a
              href="#mitos"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Mitos vs. Física
            </a>
            <a
              href="#geometria"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Geometria
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveBannerNote(null);
                resetCar(undefined, undefined, false);
              }}
              className="px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Nova Manobra
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-10">
        {/* Intro Strip + Theme Switcher */}
        <section id="simulador" className="space-y-4 scroll-mt-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
                Simulador cinemático de baliza
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
                Ajuste o tamanho da vaga e o ângulo de esterçamento para testar variações da baliza clássica, comparar trajetórias e visualizar os limites reais do carro.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 justify-between lg:justify-end">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>Carro 4,10 × 1,74 m</span>
                <span aria-hidden="true">·</span>
                <span>Raio mínimo {turningRadius.toFixed(2).replace('.', ',')} m</span>
                <span aria-hidden="true">·</span>
                <span>L_min (1 tempo) {minSpot.toFixed(2).replace('.', ',')} m</span>
              </div>

              {/* Daytime / Nighttime Segmented Mode Switch */}
              <div
                role="group"
                aria-label="Modo de aparência"
                className="inline-flex items-center gap-1 p-1 bg-slate-200/80 dark:bg-slate-800/90 rounded-lg border border-slate-200/60 dark:border-slate-700/80 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-pressed={theme === 'light'}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    theme === 'light'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  Diurno
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-pressed={theme === 'dark'}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-slate-950 text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  Noturno
                </button>
              </div>
            </div>
          </div>

          {activeBannerNote && (
            <div className="flex items-center justify-between gap-3 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 rounded-lg px-4 py-2.5 text-xs text-sky-900 dark:text-sky-200">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span className="font-medium">{activeBannerNote}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveBannerNote(null)}
                className="text-sky-700 dark:text-sky-300 hover:text-sky-950 dark:hover:text-white font-semibold whitespace-nowrap cursor-pointer"
              >
                Dispensar
              </button>
            </div>
          )}

          {/* Two-Zone Educational Sandbox Layout (~68% Stage / ~32% Control Deck) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Zone: Interactive Stage + Metrics + Driving Controls */}
            <div className="lg:col-span-8 space-y-4">
              <ParkingCanvas
                car={car}
                config={config}
                clearance={clearance}
                overlays={overlays}
                trail={trail}
                ghostTrail={ghostTrail}
                ghostLabel={ghostLabel}
                autoStatus={autoStatus}
                isAutoRunning={isAutoRunning}
                theme={theme}
                onDragMove={handleMouseDragMove}
                onDragEnd={handleMouseDragEnd}
                onSteerDeltaDeg={handleSteerDeltaDeg}
              />

              {/* Compact 4-Column Quantitative Measurement Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 transition-colors">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Folga carro da frente
                  </div>
                  <div
                    className={`mt-0.5 font-mono tabular-nums text-base font-semibold flex items-center gap-1.5 ${
                      clearance.frontCollision
                        ? 'text-red-600 dark:text-red-400'
                        : clearance.frontCarDist < 0.22
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {clearance.frontCollision && <AlertTriangle className="w-4 h-4 shrink-0" />}
                    <span>
                      {clearance.frontCollision
                        ? 'Colisão'
                        : `${Math.round(clearance.frontCarDist * 100)} cm`}
                    </span>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 transition-colors">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Folga carro de trás
                  </div>
                  <div
                    className={`mt-0.5 font-mono tabular-nums text-base font-semibold flex items-center gap-1.5 ${
                      clearance.rearCollision
                        ? 'text-red-600 dark:text-red-400'
                        : clearance.rearCarDist < 0.22
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {clearance.rearCollision && <AlertTriangle className="w-4 h-4 shrink-0" />}
                    <span>
                      {clearance.rearCollision
                        ? 'Colisão'
                        : `${Math.round(clearance.rearCarDist * 100)} cm`}
                    </span>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 transition-colors">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Distância do meio-fio
                  </div>
                  <div
                    className={`mt-0.5 font-mono tabular-nums text-base font-semibold flex items-center gap-1.5 ${
                      clearance.curbCollision
                        ? 'text-red-600 dark:text-red-400'
                        : clearance.curbBodyDist <= 0.30 && clearance.insideBay
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {clearance.curbCollision && <AlertTriangle className="w-4 h-4 shrink-0" />}
                    {!clearance.curbCollision &&
                      clearance.insideBay &&
                      clearance.curbBodyDist <= 0.30 && (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      )}
                    <span>
                      {clearance.curbCollision
                        ? 'Subiu'
                        : `${Math.max(0, Math.round(clearance.curbBodyDist * 100))} cm`}
                    </span>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 transition-colors">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Ângulo / Esterço
                  </div>
                  <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-slate-100">
                    {clearance.angleErrorDeg.toFixed(1).replace('.', ',')}°
                    <span className="text-xs font-normal text-slate-400 dark:text-slate-500 ml-1.5">
                      ({Math.abs(radToDeg(car.steerRad)).toFixed(0)}°)
                    </span>
                  </div>
                </div>
              </div>

              {/* Tactile Driving Controls & Auto Playback */}
              <DrivingControls
                car={car}
                config={config}
                selectedTechnique={selectedTechnique}
                isAutoRunning={isAutoRunning}
                manualThrottle={manualThrottle}
                onSetTargetSteerDeg={handleSetTargetSteerDeg}
                onManualThrottleChange={handleManualThrottleChange}
                onToggleAutoRun={handleToggleAutoRun}
                onStepAuto={handleStepAuto}
                onReset={() => resetCar(undefined, undefined, false)}
                onPlaybackSpeedChange={(speed) => handleConfigChange({ playbackSpeed: speed }, false)}
              />
            </div>

            {/* Right Zone: Control & Concept Deck */}
            <div className="lg:col-span-4">
              <ControlDeck
                activeTab={deckTab}
                onTabChange={setDeckTab}
                config={config}
                onConfigChange={handleConfigChange}
                overlays={overlays}
                onOverlayChange={handleOverlayChange}
                selectedTechnique={selectedTechnique}
                onSelectAndRunTechnique={handleSelectAndRunTechnique}
                onRunMythDemo={handleRunMythDemo}
                hasTrail={trail.length > 2}
                hasGhost={ghostTrail.length > 1}
                onPinGhost={handlePinGhost}
                onClearGhost={handleClearGhost}
              />
            </div>
          </div>
        </section>

        {/* Myths vs Physics Section */}
        <MythsSection onRunMythDemo={handleRunMythDemo} />

        {/* Live Mathematical Geometry Breakdown */}
        <GeometryGuide config={config} />
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] mt-12 transition-colors">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Baliza Lab · Modelo cinemático de bicicleta Ackermann em escala real (metros)</span>
          <span>Dimensões base: Hatch 4,10 m · Entre-eixos 2,55 m · Sedã frontal 4,55 m</span>
        </div>
      </footer>
    </div>
  );
}
