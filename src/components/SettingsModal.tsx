'use client';

import React, { useRef, useState, useEffect } from 'react';
import { TableRules, UserStats } from '@/lib/blackjack/types';
import { AppSettings } from '@/lib/storage';
import { exportProgressBackup, importProgressBackup } from '@/lib/persistence';
import { X, Settings, RotateCcw, Volume2, VolumeX, Target, Download, Upload, ShieldCheck, Check } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  rules: TableRules;
  settings: AppSettings;
  stats: UserStats;
  targetGoal: number;
  onUpdateRules: (newRules: TableRules) => void;
  onUpdateSettings: (newSettings: AppSettings) => void;
  onUpdateTargetGoal: (newGoal: number) => void;
  onRestoreBackup: (restoredStats: UserStats, restoredRules?: TableRules, restoredSettings?: AppSettings) => void;
  onResetStats: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  rules,
  settings,
  stats,
  targetGoal,
  onUpdateRules,
  onUpdateSettings,
  onUpdateTargetGoal,
  onRestoreBackup,
  onResetStats,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [customGoal, setCustomGoal] = useState(String(targetGoal));

  useEffect(() => {
    setCustomGoal(String(targetGoal));
  }, [targetGoal]);

  if (!isOpen) return null;

  const handleExport = () => {
    exportProgressBackup(stats, rules, settings);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const result = importProgressBackup(content);
        if (result && result.stats) {
          onRestoreBackup(result.stats, result.rules, result.settings);
          alert(`Backup restaurado com sucesso! ${result.stats.totalDecisions} mãos recuperadas.`);
        } else {
          alert('Arquivo de backup inválido.');
        }
      }
    };
    reader.readAsText(file);
  };

  const handleCustomGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customGoal.replace(/\D/g, ''), 10);
    if (!Number.isNaN(parsed) && parsed >= 10 && parsed <= 1000000) {
      onUpdateTargetGoal(parsed);
    }
  };

  const goalType = settings.goalType || 'correct';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg max-h-[92vh] bg-white border border-slate-200 rounded-3xl shadow-xl flex flex-col overflow-hidden text-slate-900">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-slate-700" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900">Configurações</h2>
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
          
          {/* REGRAS & RITMO */}
          <div className="space-y-3.5">
            <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-500">
              Regras & Ritmo de Treino
            </h3>

            <div className="flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-800">Dealer no 17 Suave (A,6):</span>
                <p className="text-xs text-slate-500">S17 para; H17 pede mais uma carta</p>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => onUpdateRules({ ...rules, dealerRule: 'S17' })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    rules.dealerRule === 'S17'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  S17
                </button>
                <button
                  onClick={() => onUpdateRules({ ...rules, dealerRule: 'H17' })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    rules.dealerRule === 'H17'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  H17
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div>
                <span className="font-semibold text-slate-800">Avançar ao Acertar</span>
                <p className="text-xs text-slate-500">Automático passa direto; Manual espera Enter/Espaço</p>
              </div>
              <button
                onClick={() => onUpdateSettings({ ...settings, autoAdvanceOnCorrect: !settings.autoAdvanceOnCorrect })}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  settings.autoAdvanceOnCorrect
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {settings.autoAdvanceOnCorrect ? 'Automático' : 'Manual'}
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                {settings.soundEnabled ? <Volume2 className="w-4 h-4 text-slate-700" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                <span className="font-semibold text-slate-800">Efeitos Sonoros</span>
              </div>
              <button
                onClick={() => onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  settings.soundEnabled
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {settings.soundEnabled ? 'Ligado' : 'Mutado'}
              </button>
            </div>
          </div>

          {/* META DE MÃOS */}
          <div className="border-t border-slate-100 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-800 font-bold">
                <Target className="w-4 h-4 text-slate-600" />
                <span>Meta de Mãos</span>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => onUpdateSettings({ ...settings, goalType: 'correct' })}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    goalType === 'correct'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  Acertos
                </button>
                <button
                  onClick={() => onUpdateSettings({ ...settings, goalType: 'total' })}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    goalType === 'total'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  Jogadas
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {[100, 500, 1000, 2500, 5000, 10000].map((goal) => (
                <button
                  key={goal}
                  onClick={() => onUpdateTargetGoal(goal)}
                  className={`py-2 px-1.5 rounded-xl font-mono font-bold text-xs transition-all border ${
                    targetGoal === goal
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {goal.toLocaleString()}
                </button>
              ))}
            </div>

            <form onSubmit={handleCustomGoalSubmit} className="flex gap-2">
              <input
                type="number"
                min={10}
                max={1000000}
                value={customGoal}
                onChange={(e) => setCustomGoal(e.target.value)}
                placeholder="Meta personalizada..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Aplicar</span>
              </button>
            </form>
          </div>

          {/* BACKUP & MEMÓRIA */}
          <div className="border-t border-slate-100 pt-4 space-y-3">
            <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-2xl p-3">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>Memória permanente ativa:</strong> salvo automaticamente em LocalStorage e IndexedDB.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleExport}
                className="py-2.5 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                <span>Exportar (.json)</span>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="py-2.5 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-slate-600" />
                <span>Importar Backup</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <button
              onClick={() => {
                if (confirm('Zerar progresso e reiniciar contador de mãos?')) {
                  onResetStats();
                }
              }}
              className="w-full py-2.5 px-4 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-2xl font-bold flex items-center justify-center gap-2 text-xs transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Zerar Estatísticas</span>
            </button>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
};
