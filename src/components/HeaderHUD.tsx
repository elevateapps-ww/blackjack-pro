'use client';

import React, { useState, useRef, useEffect } from 'react';
import { UserStats, TableRules } from '@/lib/blackjack/types';
import { AppSettings } from '@/lib/storage';
import { Flame, Table as TableIcon, Settings, Volume2, VolumeX, BarChart3, ChevronDown, Check } from 'lucide-react';

interface HeaderHUDProps {
  stats: UserStats;
  settings: AppSettings;
  rules: TableRules;
  onOpenStats: () => void;
  onOpenChart: () => void;
  onOpenSettings: () => void;
  onToggleSound: () => void;
  onToggleDealerRule: () => void;
  onUpdateTargetGoal: (goal: number) => void;
  onUpdateGoalType: (goalType: 'correct' | 'total') => void;
}

const GOAL_PRESETS = [100, 500, 1000, 2500, 5000, 10000];

export const HeaderHUD: React.FC<HeaderHUDProps> = ({
  stats,
  settings,
  rules,
  onOpenStats,
  onOpenChart,
  onOpenSettings,
  onToggleSound,
  onToggleDealerRule,
  onUpdateTargetGoal,
  onUpdateGoalType,
}) => {
  const [isGoalPopoverOpen, setIsGoalPopoverOpen] = useState(false);
  const [customGoalInput, setCustomGoalInput] = useState(String(stats.targetGoal));
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCustomGoalInput(String(stats.targetGoal));
  }, [stats.targetGoal]);

  useEffect(() => {
    if (!isGoalPopoverOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsGoalPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isGoalPopoverOpen]);

  const goalType = settings.goalType || 'correct';
  const progressCount = goalType === 'correct' ? stats.correctDecisions : stats.totalDecisions;
  const target = Math.max(1, stats.targetGoal);
  const progressPercent = Math.min(100, Math.max(0, (progressCount / target) * 100));
  const goalReached = progressCount >= target;

  const total = stats.totalDecisions;
  const correct = stats.correctDecisions;
  const accuracy = total > 0 ? ((correct / total) * 100).toFixed(1) : '100.0';

  const handleApplyCustomGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customGoalInput.replace(/\D/g, ''), 10);
    if (!Number.isNaN(parsed) && parsed >= 10 && parsed <= 1000000) {
      onUpdateTargetGoal(parsed);
      setIsGoalPopoverOpen(false);
    }
  };

  return (
    <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-40 px-4 sm:px-6 py-3">
      <div className="max-w-4xl mx-auto flex flex-col gap-2.5">
        
        {/* Top Row: Title, Rule Quick Toggle & Action Buttons */}
        <div className="flex items-center justify-between gap-2">
          
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900 text-base tracking-tight">
              Blackjack <span className="text-slate-500 font-normal">Pro</span>
            </span>
            <button
              onClick={onToggleDealerRule}
              title={rules.dealerRule === 'S17' ? 'S17: Dealer para no 17 suave (clique para alternar para H17)' : 'H17: Dealer pede no 17 suave (clique para alternar para S17)'}
              className="text-[11px] font-mono font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded-md border border-slate-200 transition-colors"
            >
              {rules.dealerRule}
            </button>
          </div>

          {/* Right Action Icons */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            
            {/* Strategy Chart Button */}
            <button
              onClick={onOpenChart}
              title="Tabela de Estratégia & Regras [C]"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
            >
              <TableIcon className="w-3.5 h-3.5 text-slate-500" />
              <span>Tabela [C]</span>
            </button>

            {/* Stats Button */}
            <button
              onClick={onOpenStats}
              title="Ver Estatísticas (Hard vs Soft)"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
            >
              <BarChart3 className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Stats</span>
            </button>

            {/* Sound Toggle */}
            <button
              onClick={onToggleSound}
              title={settings.soundEnabled ? 'Silenciar Áudio' : 'Ativar Áudio'}
              className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
            >
              {settings.soundEnabled ? <Volume2 className="w-4 h-4 text-slate-700" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>

            {/* Settings Button */}
            <button
              onClick={onOpenSettings}
              title="Mais Configurações & Backup"
              className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
            >
              <Settings className="w-4 h-4 text-slate-700" />
            </button>

          </div>
        </div>

        {/* Bottom Row: Interactive Hand Goal, Streak & Accuracy */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-600">
            
            {/* Inline Clickable Goal Selector */}
            <div className="relative flex items-center gap-2" ref={popoverRef}>
              <button
                onClick={() => setIsGoalPopoverOpen((prev) => !prev)}
                title="Clique para ajustar sua meta de mãos"
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors font-mono ${
                  goalReached
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                    : 'bg-slate-50 border-slate-200 text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span className="font-bold text-xs sm:text-sm">
                  {progressCount.toLocaleString()} de {target.toLocaleString()}
                </span>
                <span className="text-[11px] font-sans text-slate-500">
                  {goalType === 'correct' ? 'acertos' : 'mãos'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <span className="text-slate-400 text-[11px] font-mono">
                ({progressPercent.toFixed(1)}%)
              </span>

              {goalReached && (
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  Meta atingida!
                </span>
              )}

              {/* Inline Goal Popover */}
              {isGoalPopoverOpen && (
                <div className="absolute top-full left-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-50 space-y-3.5 animate-fade-in">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                      Contar Progresso Por
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateGoalType('correct')}
                        className={`py-1.5 px-2 rounded-xl text-xs font-bold border transition-all ${
                          goalType === 'correct'
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Acertos
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateGoalType('total')}
                        className={`py-1.5 px-2 rounded-xl text-xs font-bold border transition-all ${
                          goalType === 'total'
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Mãos Jogadas
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                      Escolher Meta
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {GOAL_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            onUpdateTargetGoal(preset);
                            setIsGoalPopoverOpen(false);
                          }}
                          className={`py-1.5 px-2 rounded-xl text-xs font-mono font-bold border transition-all ${
                            target === preset
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {preset.toLocaleString()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handleApplyCustomGoal} className="pt-1 border-t border-slate-100">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                      Meta Personalizada
                    </span>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min={10}
                        max={1000000}
                        value={customGoalInput}
                        onChange={(e) => setCustomGoalInput(e.target.value)}
                        placeholder="Ex: 5000"
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>OK</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>

            {/* Streak & Accuracy */}
            <div className="flex items-center gap-2 sm:gap-3">
              {stats.currentStreak > 0 && (
                <div className="flex items-center gap-1 text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/60">
                  <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  <span>{stats.currentStreak} seguidos</span>
                </div>
              )}

              <div className="text-slate-700 font-mono">
                <strong className="text-slate-900">{accuracy}%</strong>
                <span className="text-slate-400 text-[11px] ml-1">({total} jog.)</span>
              </div>
            </div>

          </div>

          {/* Minimalist Progress Bar */}
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ease-out ${
                goalReached ? 'bg-emerald-600' : 'bg-slate-900'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>

        </div>

      </div>
    </header>
  );
};
