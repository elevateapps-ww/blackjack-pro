'use client';

import React from 'react';
import { UserStats } from '@/lib/blackjack/types';
import { ACTION_NAMES } from '@/lib/blackjack/strategyMatrix';
import { X, BarChart3, Flame, Trophy, AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';

interface StatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: UserStats;
  onStartReviewMode: () => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({
  isOpen,
  onClose,
  stats,
  onStartReviewMode,
}) => {
  if (!isOpen) return null;

  const total = stats.totalDecisions;
  const correct = stats.correctDecisions;
  const accuracy = total > 0 ? ((correct / total) * 100).toFixed(1) : '100.0';

  const hardStat = stats.categoryStats?.hard || { total: 0, correct: 0 };
  const softStat = stats.categoryStats?.soft || { total: 0, correct: 0 };

  const hardAcc = hardStat.total > 0 ? ((hardStat.correct / hardStat.total) * 100).toFixed(1) : '100.0';
  const softAcc = softStat.total > 0 ? ((softStat.correct / softStat.total) * 100).toFixed(1) : '100.0';

  // Agrupar erros mais frequentes
  const mistakeCountMap = new Map<string, { count: number; label: string; correct: string }>();
  (stats.mistakeHistory || []).forEach((m) => {
    const existing = mistakeCountMap.get(m.situationId);
    if (existing) {
      existing.count += 1;
    } else {
      const isSoft = m.situationId.startsWith('S_');
      const label = `${isSoft ? 'Soft' : 'Hard'} ${m.playerDisplay} vs ${m.dealerDisplay}`;
      mistakeCountMap.set(m.situationId, {
        count: 1,
        label,
        correct: ACTION_NAMES[m.correctAction] || m.correctAction,
      });
    }
  });
  const topMistakes = Array.from(mistakeCountMap.values()).sort((a, b) => b.count - a.count).slice(0, 6);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg max-h-[90vh] bg-white border border-slate-200 rounded-3xl shadow-xl flex flex-col overflow-hidden text-slate-900">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-slate-700" />
            <h2 className="text-base font-bold text-slate-900">Estatísticas de Progresso</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
          
          {/* Cards de Resumo */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-center">
              <span className="text-xs text-slate-500 font-semibold mb-1 block">Mãos</span>
              <span className="text-xl font-bold font-mono text-slate-900">{total.toLocaleString()}</span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-center">
              <span className="text-xs text-slate-500 font-semibold mb-1 block">Precisão</span>
              <span className="text-xl font-bold font-mono text-emerald-600">{accuracy}%</span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-center">
              <span className="text-xs text-slate-500 font-semibold mb-1 flex items-center justify-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>Atual</span>
              </span>
              <span className="text-xl font-bold font-mono text-amber-600">{stats.currentStreak}</span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-center">
              <span className="text-xs text-slate-500 font-semibold mb-1 flex items-center justify-center gap-1">
                <Trophy className="w-3.5 h-3.5 text-yellow-500" />
                <span>Recorde</span>
              </span>
              <span className="text-xl font-bold font-mono text-slate-900">{stats.bestStreak}</span>
            </div>
          </div>

          {/* Hard vs Soft Breakdown */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Desempenho Separado: Hard vs Soft
            </h3>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-700">Hard Hands (Sem Ás)</span>
                <span className="font-mono text-slate-900">{hardStat.correct}/{hardStat.total} ({hardAcc}%)</span>
              </div>
              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                <div className="bg-slate-800 h-full transition-all" style={{ width: `${hardAcc}%` }} />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-indigo-700">Soft Hands (Com Ás)</span>
                <span className="font-mono text-indigo-900">{softStat.correct}/{softStat.total} ({softAcc}%)</span>
              </div>
              <div className="w-full bg-indigo-100 h-2 rounded-full overflow-hidden">
                <div className="bg-indigo-600 h-full transition-all" style={{ width: `${softAcc}%` }} />
              </div>
            </div>
          </div>

          {/* Fila de Erros */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                <span>Fila de Erros ({stats.reviewQueue.length})</span>
              </div>
              {stats.reviewQueue.length > 0 && (
                <button
                  onClick={() => {
                    onClose();
                    onStartReviewMode();
                  }}
                  className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1 transition-colors"
                >
                  <span>Treinar Erros</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {topMistakes.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>Nenhum erro registrado até agora!</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                {topMistakes.map((m, idx) => (
                  <div key={idx} className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-800 font-mono">{m.label}</span>
                      <span className="text-slate-500 ml-2">Certo: <strong className="text-emerald-700">{m.correct}</strong></span>
                    </div>
                    <span className="text-rose-600 font-mono font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                      {m.count}x
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
};
