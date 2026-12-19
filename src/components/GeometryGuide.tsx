import React from 'react';
import { DEFAULT_VEHICLE, getMinOneShotSpotLength } from '../sim/kinematics';
import { SimConfig } from '../sim/types';

interface GeometryGuideProps {
  config: SimConfig;
}

export const GeometryGuide: React.FC<GeometryGuideProps> = ({ config }) => {
  const { minSpot, turningRadius, outerFrontRadius } = getMinOneShotSpotLength(
    DEFAULT_VEHICLE,
    config.maxSteerDeg
  );

  const lf = DEFAULT_VEHICLE.wheelbase + DEFAULT_VEHICLE.frontOverhang;

  return (
    <section
      id="geometria"
      className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6 scroll-mt-20 transition-colors"
    >
      <div className="max-w-2xl space-y-1.5">
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
          A matemática por trás do volante
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          Os valores abaixo são recalculados em tempo real conforme você ajusta o ângulo máximo de esterçamento (
          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {config.maxSteerDeg}°
          </span>
          ) no simulador.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            01. Raio de giro (Ackermann)
          </div>
          <div className="font-mono text-sm text-sky-800 dark:text-sky-300 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 tabular-nums">
            R = WB / tan(δ) = {turningRadius.toFixed(2).replace('.', ',')} m
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            O ponto pivô real fica no prolongamento do eixo traseiro. Aumentar o ângulo das rodas de 28° para 40° encolhe o raio de giro em mais de 1,7 metro.
          </p>
        </div>

        <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            02. Arco do balanço dianteiro
          </div>
          <div className="font-mono text-sm text-sky-800 dark:text-sky-300 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 tabular-nums">
            R_ext = √((R+W/2)² + L_f²) = {outerFrontRadius.toFixed(2).replace('.', ',')} m
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            O canto dianteiro externo (L_f = {lf.toFixed(2).replace('.', ',')} m do eixo traseiro) varre um raio muito maior que a roda — é ele que raspa no carro da frente se você contra-esterçar tarde.
          </p>
        </div>

        <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            03. Comprimento mínimo em 1 tempo
          </div>
          <div className="font-mono text-sm text-sky-800 dark:text-sky-300 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 tabular-nums">
            L_min = b + √(2·R·W + L_f²) = {minSpot.toFixed(2).replace('.', ',')} m
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Fórmula de Blackburn para baliza perfeita em um único arco S. Abaixo de{' '}
            {minSpot.toFixed(2).replace('.', ',')} m, a geometria exige múltiplas manobras de frente e ré.
          </p>
        </div>
      </div>
    </section>
  );
};
