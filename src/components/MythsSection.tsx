import React from 'react';
import { ArrowUpRight, Play } from 'lucide-react';
import { MYTHS } from '../sim/techniques';
import { MythItem } from '../sim/types';

interface MythsSectionProps {
  onRunMythDemo: (myth: MythItem) => void;
}

export const MythsSection: React.FC<MythsSectionProps> = ({ onRunMythDemo }) => {
  return (
    <section id="mitos" className="space-y-6 scroll-mt-20">
      <div className="max-w-2xl space-y-1.5">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
          Cinco mitos da baliza testados pela física
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          Regras de bolso ensinadas sem contexto geométrico funcionam em vagas largas, mas falham quando o espaço encurta ou o carro vizinho muda de porte. Clique em qualquer experimento para executá-lo ao vivo na pista.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {MYTHS.map((myth) => (
          <article
            key={myth.id}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {myth.number}.
                </span>
                <span className="text-amber-700 dark:text-amber-400 font-medium">{myth.verdict}</span>
              </div>

              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {myth.mythTitle}
              </h3>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {myth.explanation}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Na prática
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {myth.physicsTakeaway}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onRunMythDemo(myth)}
              className="w-full inline-flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800 rounded-lg transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Play className="w-3.5 h-3.5" />
                {myth.demoLabel}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </article>
        ))}
      </div>
    </section>
  );
};
