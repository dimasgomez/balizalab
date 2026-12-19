import React, { useRef } from 'react';
import { ArrowDown, ArrowUp, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { clamp, radToDeg } from '../sim/kinematics';
import { CarState, SimConfig, TechniqueId } from '../sim/types';
import { TECHNIQUES } from '../sim/techniques';

interface DrivingControlsProps {
  car: CarState;
  config: SimConfig;
  selectedTechnique: TechniqueId;
  isAutoRunning: boolean;
  manualThrottle: -1 | 0 | 1;
  onSetTargetSteerDeg: (deg: number) => void;
  onManualThrottleChange: (dir: -1 | 0 | 1) => void;
  onToggleAutoRun: () => void;
  onStepAuto: () => void;
  onReset: () => void;
  onPlaybackSpeedChange: (speed: number) => void;
}

export const DrivingControls: React.FC<DrivingControlsProps> = ({
  car,
  config,
  selectedTechnique,
  isAutoRunning,
  manualThrottle,
  onSetTargetSteerDeg,
  onManualThrottleChange,
  onToggleAutoRun,
  onStepAuto,
  onReset,
  onPlaybackSpeedChange,
}) => {
  const wheelRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const currentSteerDeg = radToDeg(car.steerRad); // + left, - right
  // Steering wheel visual rotation: turning right (-steerRad) rotates wheel clockwise (+deg)
  // Typical car steering ratio ~14:1 -> full lock (~36° wheel) ≈ 1.4 turns (500°), scaled to +-270° visually
  const visualWheelDeg = (-currentSteerDeg / Math.max(15, config.maxSteerDeg)) * 220;

  const updateSteerFromPointer = (clientX: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rel = clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    // Dragging right (rel > 0) turns wheels right (-deg)
    onSetTargetSteerDeg(-rel * config.maxSteerDeg);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    draggingRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateSteerFromPointer(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    updateSteerFromPointer(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const activeTech = TECHNIQUES.find((t) => t.id === selectedTechnique);

  const steerDirectionText =
    Math.abs(currentSteerDeg) < 0.8
      ? 'Volante reto (0°)'
      : currentSteerDeg < 0
      ? `${Math.abs(currentSteerDeg).toFixed(0)}° Direita`
      : `${Math.abs(currentSteerDeg).toFixed(0)}° Esquerda`;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
      {/* Row 1: Auto Technique Playback Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
        <div className="min-w-0">
          <div className="text-xs text-slate-500">Técnica selecionada para demonstração</div>
          <div className="text-sm font-semibold text-slate-900 truncate">
            {activeTech?.name ?? 'Baliza Clássica'}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleAutoRun}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isAutoRunning
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'bg-sky-600 text-white hover:bg-sky-700'
            }`}
          >
            {isAutoRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isAutoRunning ? 'Pausar' : 'Simular Técnica'}
          </button>

          <button
            type="button"
            onClick={onStepAuto}
            title="Avançar um passo da técnica"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
            Passo
          </button>

          <button
            type="button"
            onClick={onReset}
            title="Voltar à posição inicial"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reiniciar
          </button>

          <div className="hidden sm:flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
            {[0.6, 1.0, 1.5].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onPlaybackSpeedChange(spd)}
                className={`px-2 py-1 text-[11px] font-mono rounded-md transition-colors cursor-pointer ${
                  Math.abs(config.playbackSpeed - spd) < 0.05
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {spd.toFixed(1).replace('.', ',')}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Manual On-Screen Steering & Motion Pedals */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        {/* Interactive Steering Wheel + Slider */}
        <div className="md:col-span-7 flex items-center gap-4">
          {/* Draggable tactile wheel graphic */}
          <div
            ref={wheelRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            title="Arraste horizontalmente para esterçar"
            className="relative w-16 h-16 shrink-0 flex items-center justify-center cursor-ew-resize touch-none"
          >
            <svg
              viewBox="0 0 64 64"
              className="w-16 h-16 transition-transform duration-75"
              style={{ transform: `rotate(${visualWheelDeg}deg)` }}
            >
              <circle cx="32" cy="32" r="26" fill="none" stroke="#1E293B" strokeWidth="6" />
              {/* Top center alignment stripe */}
              <rect x="29.5" y="3" width="5" height="6" rx="1.5" fill="#0284C7" />
              {/* Spokes */}
              <line x1="10" y1="32" x2="54" y2="32" stroke="#334155" strokeWidth="4.5" strokeLinecap="round" />
              <line x1="32" y1="32" x2="32" y2="54" stroke="#334155" strokeWidth="4.5" strokeLinecap="round" />
              <circle cx="32" cy="32" r="7" fill="#0F172A" />
            </svg>
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Direção manual</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {steerDirectionText}
              </span>
            </div>

            {/* Slider: left side = Esquerda (+deg), right side = Direita (-deg) */}
            <input
              type="range"
              aria-label="Ângulo atual das rodas"
              min={-config.maxSteerDeg}
              max={config.maxSteerDeg}
              step={1}
              value={Math.round(-radToDeg(car.targetSteerRad))}
              onChange={(e) => onSetTargetSteerDeg(-Number(e.target.value))}
              className="precision-slider"
            />

            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => onSetTargetSteerDeg(config.maxSteerDeg)}
                className="flex-1 py-1.5 px-2 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                ◀ Total Esq.
              </button>
              <button
                type="button"
                onClick={() => onSetTargetSteerDeg(0)}
                className="flex-1 py-1.5 px-2 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                0° Reto
              </button>
              <button
                type="button"
                onClick={() => onSetTargetSteerDeg(-config.maxSteerDeg)}
                className="flex-1 py-1.5 px-2 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Total Dir. ▶
              </button>
            </div>
          </div>
        </div>

        {/* Forward / Reverse Hold Pedals */}
        <div className="md:col-span-5 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">Movimento (segure ou use ↑ / ↓)</span>
            <span className="font-mono tabular-nums text-slate-500">
              Marcha: <strong className="text-slate-900">{car.gear}</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onPointerDown={() => onManualThrottleChange(-1)}
              onPointerUp={() => onManualThrottleChange(0)}
              onPointerLeave={() => onManualThrottleChange(0)}
              onPointerCancel={() => onManualThrottleChange(0)}
              className={`flex items-center justify-center gap-1.5 py-3 px-3 rounded-lg text-xs font-semibold border transition-colors select-none touch-none cursor-pointer ${
                manualThrottle === -1
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <ArrowDown className="w-4 h-4" />
              Dar Ré (R)
            </button>

            <button
              type="button"
              onPointerDown={() => onManualThrottleChange(1)}
              onPointerUp={() => onManualThrottleChange(0)}
              onPointerLeave={() => onManualThrottleChange(0)}
              onPointerCancel={() => onManualThrottleChange(0)}
              className={`flex items-center justify-center gap-1.5 py-3 px-3 rounded-lg text-xs font-semibold border transition-colors select-none touch-none cursor-pointer ${
                manualThrottle === 1
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <ArrowUp className="w-4 h-4" />
              Avançar (D)
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Teclado: W/S ou ↑/↓ para mover · A/D ou ←/→ para esterçar · R para reiniciar
          </p>
        </div>
      </div>
    </div>
  );
};
