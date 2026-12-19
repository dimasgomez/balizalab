import React from 'react';
import { Eye, Layers, Pin, Play, Trash2 } from 'lucide-react';
import { DEFAULT_VEHICLE, getMinOneShotSpotLength } from '../sim/kinematics';
import { MYTHS, TECHNIQUES } from '../sim/techniques';
import {
  MythItem,
  OverlayToggles,
  SimConfig,
  StartAlignment,
  SteeringTransitionMode,
  TechniqueId,
} from '../sim/types';

export type DeckTab = 'params' | 'techniques' | 'myths';

interface ControlDeckProps {
  activeTab: DeckTab;
  onTabChange: (tab: DeckTab) => void;
  config: SimConfig;
  onConfigChange: (patch: Partial<SimConfig>, resetCar?: boolean) => void;
  overlays: OverlayToggles;
  onOverlayChange: (patch: Partial<OverlayToggles>) => void;
  selectedTechnique: TechniqueId;
  onSelectAndRunTechnique: (techId: TechniqueId, applyRecommendedSetup?: boolean) => void;
  onRunMythDemo: (myth: MythItem) => void;
  hasTrail: boolean;
  hasGhost: boolean;
  onPinGhost: () => void;
  onClearGhost: () => void;
}

export const ControlDeck: React.FC<ControlDeckProps> = ({
  activeTab,
  onTabChange,
  config,
  onConfigChange,
  overlays,
  onOverlayChange,
  selectedTechnique,
  onSelectAndRunTechnique,
  onRunMythDemo,
  hasTrail,
  hasGhost,
  onPinGhost,
  onClearGhost,
}) => {
  const { minSpot, turningRadius } = getMinOneShotSpotLength(DEFAULT_VEHICLE, config.maxSteerDeg);
  const spotRatio = config.spotLength / DEFAULT_VEHICLE.length;
  const isBelowOneShotLimit = config.spotLength < minSpot + 0.12;

  return (
    <aside className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden transition-colors">
      {/* Segmented Navigation Tabs inside the Control Deck */}
      <div className="p-3 border-b border-slate-100 dark:border-slate-800">
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
          {(
            [
              { id: 'params', label: 'Parâmetros' },
              { id: 'techniques', label: 'Técnicas' },
              { id: 'myths', label: 'Mitos' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-4 space-y-5 overflow-y-auto max-h-[680px]">
        {activeTab === 'params' && (
          <>
            {/* 1. Tamanho da Vaga */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="spot-length-slider"
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  Tamanho da vaga
                </label>
                <span className="font-mono tabular-nums text-sm font-semibold text-sky-700 dark:text-sky-400">
                  {config.spotLength.toFixed(2).replace('.', ',')} m
                </span>
              </div>

              <input
                id="spot-length-slider"
                type="range"
                min={4.85}
                max={7.60}
                step={0.05}
                value={config.spotLength}
                onChange={(e) => onConfigChange({ spotLength: Number(e.target.value) }, true)}
                className="precision-slider"
              />

              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>4,85 m (Extrema)</span>
                <span>{spotRatio.toFixed(2).replace('.', ',')}× carro</span>
                <span>7,60 m (Ampla)</span>
              </div>

              {/* Quick Spot Size Presets */}
              <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                {[
                  { label: '5,10 m', desc: 'Extrema', val: 5.10 },
                  { label: '5,85 m', desc: 'Padrão', val: 5.85 },
                  { label: '6,60 m', desc: 'Detran', val: 6.60 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onConfigChange({ spotLength: preset.val }, true)}
                    className={`py-1.5 px-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                      Math.abs(config.spotLength - preset.val) < 0.03
                        ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-300 dark:border-sky-600 text-sky-900 dark:text-sky-200 font-semibold'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-mono tabular-nums">{preset.label}</span>
                    <span className="text-slate-400 dark:text-slate-500 mx-1">·</span>
                    <span className="text-[11px]">{preset.desc}</span>
                  </button>
                ))}
              </div>

              {/* Dynamic Physical Limit Notice */}
              <div
                className={`text-xs rounded-lg p-2.5 border ${
                  isBelowOneShotLimit
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
                    : 'bg-slate-50 dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between font-medium">
                  <span>Limite de 1 manobra (L_min)</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {minSpot.toFixed(2).replace('.', ',')} m
                  </span>
                </div>
                <p className="text-[11px] mt-1 leading-relaxed opacity-85">
                  {isBelowOneShotLimit
                    ? 'Abaixo do limite físico de 1 tempo para este esterço: exige ajuste multi-manobra (frente/ré).'
                    : 'Acima do limite geométrico: possível entrar em um único movimento contínuo.'}
                </p>
              </div>
            </div>

            <hr className="border-slate-100 dark:border-slate-800" />

            {/* 2. Ângulo Máximo de Esterçamento */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="steer-angle-slider"
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  Ângulo máximo de esterçamento
                </label>
                <span className="font-mono tabular-nums text-sm font-semibold text-sky-700 dark:text-sky-400">
                  {config.maxSteerDeg}°
                </span>
              </div>

              <input
                id="steer-angle-slider"
                type="range"
                min={22}
                max={45}
                step={1}
                value={config.maxSteerDeg}
                onChange={(e) => onConfigChange({ maxSteerDeg: Number(e.target.value) }, false)}
                className="precision-slider"
              />

              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>22° (Giro aberto)</span>
                <span>Raio R = {turningRadius.toFixed(2).replace('.', ',')} m</span>
                <span>45° (Ágil)</span>
              </div>
            </div>

            <hr className="border-slate-100 dark:border-slate-800" />

            {/* 3. Posição Inicial & Tipo de Esterço */}
            <div className="space-y-3.5">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="lateral-gap-slider"
                    className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                  >
                    Distância lateral inicial
                  </label>
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {Math.round(config.initialLateralGap * 100)} cm
                  </span>
                </div>
                <input
                  id="lateral-gap-slider"
                  type="range"
                  min={0.35}
                  max={1.05}
                  step={0.05}
                  value={config.initialLateralGap}
                  onChange={(e) =>
                    onConfigChange({ initialLateralGap: Number(e.target.value) }, true)
                  }
                  className="precision-slider"
                />
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span>35 cm (Colado)</span>
                  <span>Ideal: 55–70 cm</span>
                  <span>105 cm (Afastado)</span>
                </div>
              </div>

              {/* Longitudinal Alignment Reference */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Referência longitudinal inicial
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
                  {(
                    [
                      { id: 'rear-axle-bumper', label: 'Eixo tras.' },
                      { id: 'bumper-bumper', label: 'Para-choque' },
                      { id: 'mirror-mirror', label: 'Retrovisor' },
                    ] as { id: StartAlignment; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onConfigChange({ startAlignment: opt.id }, true)}
                      className={`py-1.5 px-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        config.startAlignment === opt.id
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Static vs Rolling Steering */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Transição do volante na manobra
                </div>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
                  {(
                    [
                      { id: 'static', label: 'Parado (Estático)' },
                      { id: 'rolling', label: 'Em movimento' },
                    ] as { id: SteeringTransitionMode; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onConfigChange({ steeringMode: opt.id }, false)}
                      className={`py-1.5 px-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        config.steeringMode === opt.id
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <hr className="border-slate-100 dark:border-slate-800" />

            {/* 4. Camadas Geométricas & Trajetória Fantasma */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Layers className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Camadas geométricas no mapa</span>
              </div>

              <div className="grid grid-cols-1 gap-1.5 text-xs">
                {(
                  [
                    { key: 'predictedArcs', label: 'Arcos de projeção (bico e pneu traseiro)' },
                    { key: 'icrCenter', label: 'Centro Instantâneo de Rotação (CIR)' },
                    { key: 'referenceGuides', label: 'Linhas de referência e eixo pivô' },
                    { key: 'trail', label: 'Rastro do percurso e envelope frontal' },
                    { key: 'sensors', label: 'Sensores de proximidade (cm)' },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between py-1 px-2 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
                  >
                    <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={overlays[item.key]}
                      onChange={(e) => onOverlayChange({ [item.key]: e.target.checked })}
                      className="w-4 h-4 accent-sky-600 dark:accent-sky-400 rounded cursor-pointer"
                    />
                  </label>
                ))}
              </div>

              {/* Ghost Comparison Action */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={!hasTrail}
                  onClick={onPinGhost}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <Pin className="w-3.5 h-3.5" />
                  Fixar trajeto fantasma
                </button>
                {hasGhost && (
                  <button
                    type="button"
                    onClick={onClearGhost}
                    title="Limpar trajeto fantasma"
                    className="inline-flex items-center justify-center p-2 text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 bg-slate-50 dark:bg-slate-800/80 hover:bg-red-50 dark:hover:bg-red-950/40 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {activeTab === 'techniques' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Escolha uma variação para rodar com a física real do simulador. Fixe um trajeto fantasma na aba Parâmetros para comparar duas técnicas sobrepostas.
            </p>

            {TECHNIQUES.map((tech) => {
              const isSelected = selectedTechnique === tech.id;
              return (
                <div
                  key={tech.id}
                  className={`p-3.5 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-sky-50/60 dark:bg-sky-950/35 border-sky-300 dark:border-sky-700'
                      : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {tech.name}
                    </h3>
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-1.5">
                    <span>{tech.entryAngleNote}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Vaga rec. ≥ {tech.recommendedSpotMin.toFixed(2).replace('.', ',')} m
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                    {tech.summary}
                  </p>

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectAndRunTechnique(tech.id, false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 dark:bg-sky-400 hover:bg-sky-700 dark:hover:bg-sky-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      Testar nesta vaga
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectAndRunTechnique(tech.id, true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      Setup ideal
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'myths' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Cada experimento carrega as medidas exatas no simulador para comprovar visualmente o que a geometria Ackermann realmente faz.
            </p>

            {MYTHS.map((myth) => (
              <div
                key={myth.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2"
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                    Mito {myth.number}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-amber-700 dark:text-amber-400">
                    {myth.verdict}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  {myth.mythTitle}
                </h3>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {myth.explanation}
                </p>

                <button
                  type="button"
                  onClick={() => onRunMythDemo(myth)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  {myth.demoLabel}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
