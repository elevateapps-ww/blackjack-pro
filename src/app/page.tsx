'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Action, HandSituation, TableRules, TrainingMode, UserStats, HandRecord } from '@/lib/blackjack/types';
import {
  loadUserStats,
  saveUserStats,
  loadTableRules,
  saveTableRules,
  loadAppSettings,
  saveAppSettings,
  resetAllStats,
  AppSettings,
  DEFAULT_STATS,
  DEFAULT_RULES,
  DEFAULT_SETTINGS,
} from '@/lib/storage';
import { requestPersistentStorage, getFromIndexedDB } from '@/lib/persistence';
import { generateHandSituation, resetDidacticDeck, filterReviewQueueByMode } from '@/lib/blackjack/handGenerator';
import { sounds } from '@/lib/audio/soundEffects';
import { fireMilestoneConfetti } from '@/lib/confetti';
import { HeaderHUD } from '@/components/HeaderHUD';
import { TableFelt } from '@/components/TableFelt';
import { ActionButtons } from '@/components/ActionButtons';
import { ExplanationModal } from '@/components/ExplanationModal';
import { StrategyChartModal } from '@/components/StrategyChartModal';
import { SettingsModal } from '@/components/SettingsModal';
import { StatsModal } from '@/components/StatsModal';
import { RotateCcw, ArrowRight } from 'lucide-react';

export default function BlackjackTrainerPage() {
  const [mounted, setMounted] = useState(false);
  const [stats, setStats] = useState<UserStats>(DEFAULT_STATS);
  const [rules, setRules] = useState<TableRules>(DEFAULT_RULES);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [currentSituation, setCurrentSituation] = useState<HandSituation | null>(null);
  const [feedbackFlash, setFeedbackFlash] = useState<'correct' | 'incorrect' | null>(null);
  const [isExplanationOpen, setIsExplanationOpen] = useState(false);
  const [waitingManualAdvance, setWaitingManualAdvance] = useState(false);
  const [lastUserAction, setLastUserAction] = useState<Action | null>(null);

  // Modais
  const [isChartOpen, setIsChartOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isStatsOpen, setIsStatsOpen] = useState(false);

  const handStartTimeRef = useRef<number>(Date.now());
  const isProcessingAction = useRef(false);
  const statsRef = useRef<UserStats>(DEFAULT_STATS);

  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  // 1. Carregar preferências e histórico no mount
  useEffect(() => {
    requestPersistentStorage();

    const loadedStats = loadUserStats();
    const loadedRules = loadTableRules();
    const loadedSettings = loadAppSettings();

    setStats(loadedStats);
    statsRef.current = loadedStats;
    setRules(loadedRules);
    setSettings(loadedSettings);
    sounds.enabled = loadedSettings.soundEnabled;

    const activeReviewQueue = loadedStats.reviewQueue;

    let activeMode = loadedSettings.selectedMode;
    if (activeMode === 'review' && activeReviewQueue.length === 0) {
      activeMode = 'all';
      const fixedSettings = { ...loadedSettings, selectedMode: 'all' as TrainingMode };
      setSettings(fixedSettings);
      saveAppSettings(fixedSettings);
    }

    getFromIndexedDB<UserStats>('stats').then((idbStats) => {
      if (idbStats && idbStats.totalDecisions > loadedStats.totalDecisions) {
        setStats(idbStats);
        statsRef.current = idbStats;
        saveUserStats(idbStats);
      }
    });

    const initialSit = generateHandSituation(activeMode, loadedRules, activeReviewQueue);
    setCurrentSituation(initialSit);
    handStartTimeRef.current = Date.now();
    setMounted(true);
    sounds.playCardDeal();

    const handleVisibilityOrUnload = () => {
      if (statsRef.current) {
        saveUserStats(statsRef.current);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleVisibilityOrUnload();
      }
    };

    window.addEventListener('beforeunload', handleVisibilityOrUnload);
    window.addEventListener('pagehide', handleVisibilityOrUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleVisibilityOrUnload);
      window.removeEventListener('pagehide', handleVisibilityOrUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // 2. Próxima mão
  const nextHand = useCallback(
    (customQueue?: string[], customMode?: TrainingMode, customRules?: TableRules) => {
      const activeRules = customRules || rules;
      let activeMode = customMode || settings.selectedMode;
      const activeQueue = customQueue !== undefined ? customQueue : stats.reviewQueue;

      if (activeMode === 'review' && activeQueue.length === 0) {
        activeMode = 'all';
        const updatedSettings = { ...settings, selectedMode: 'all' as TrainingMode };
        setSettings(updatedSettings);
        saveAppSettings(updatedSettings);
      }

      const nextSit = generateHandSituation(activeMode, activeRules, activeQueue);
      setCurrentSituation(nextSit);
      setIsExplanationOpen(false);
      setWaitingManualAdvance(false);
      setLastUserAction(null);
      setFeedbackFlash(null);
      isProcessingAction.current = false;
      handStartTimeRef.current = Date.now();
      sounds.playCardDeal();
    },
    [rules, settings, stats.reviewQueue]
  );

  // 3. Execução da decisão do jogador (Pedir, Parar ou Dobrar)
  const handleUserAction = useCallback(
    (action: Action) => {
      if (!currentSituation || isProcessingAction.current) return;

      isProcessingAction.current = true;
      sounds.playChipClink();

      const reactionTime = Math.max(150, Date.now() - handStartTimeRef.current);
      setLastUserAction(action);

      const isCorrect = action === currentSituation.optimalAction;
      const category = currentSituation.category;

      const playerDisp = currentSituation.isSoft
        ? `A,${currentSituation.playerTotal - 11}`
        : `${currentSituation.playerTotal}`;

      if (isCorrect) {
        // --- ACERTOU ---
        sounds.playCorrect();
        setFeedbackFlash('correct');

        const newTotal = stats.totalDecisions + 1;
        const newCorrect = stats.correctDecisions + 1;
        const newStreak = stats.currentStreak + 1;
        const newBestStreak = Math.max(stats.bestStreak, newStreak);
        const newTotalResponseTime = stats.totalResponseTimeMs + reactionTime;

        const updatedReviewQueue = stats.reviewQueue.filter(
          (id) => id !== currentSituation.id
        );

        const updatedCategoryStats = {
          hard: stats.categoryStats?.hard || { total: 0, correct: 0 },
          soft: stats.categoryStats?.soft || { total: 0, correct: 0 },
        };
        if (category === 'hard' || category === 'soft') {
          updatedCategoryStats[category] = {
            total: updatedCategoryStats[category].total + 1,
            correct: updatedCategoryStats[category].correct + 1,
          };
        }

        const historyRecord: HandRecord = {
          situationId: currentSituation.id,
          playerDisplay: playerDisp,
          dealerDisplay: currentSituation.dealerCard.rank,
          userAction: action,
          correctAction: currentSituation.optimalAction,
          isCorrect: true,
          responseTimeMs: reactionTime,
          timestamp: Date.now(),
        };

        const newStats: UserStats = {
          ...stats,
          totalDecisions: newTotal,
          correctDecisions: newCorrect,
          currentStreak: newStreak,
          bestStreak: newBestStreak,
          totalResponseTimeMs: newTotalResponseTime,
          categoryStats: updatedCategoryStats,
          reviewQueue: updatedReviewQueue,
          recentHistory: [historyRecord, ...(stats.recentHistory || [])].slice(0, 30),
        };

        setStats(newStats);
        statsRef.current = newStats;
        saveUserStats(newStats);

        if (newStreak === 10 || newStreak === 25 || newStreak === 50 || newStreak === 100 || (newStreak > 0 && newStreak % 100 === 0)) {
          sounds.playMilestone();
          fireMilestoneConfetti(newStreak);
        }

        if (settings.autoAdvanceOnCorrect) {
          setTimeout(() => {
            nextHand(updatedReviewQueue);
          }, 180);
        } else {
          setWaitingManualAdvance(true);
        }
      } else {
        // --- ERROU ---
        sounds.playIncorrect();
        setFeedbackFlash('incorrect');

        const newTotal = stats.totalDecisions + 1;
        const newStreak = 0;
        const newTotalResponseTime = stats.totalResponseTimeMs + reactionTime;

        const updatedReviewQueue = stats.reviewQueue.includes(currentSituation.id)
          ? stats.reviewQueue
          : [...stats.reviewQueue, currentSituation.id];

        const mistakeEntry: HandRecord = {
          situationId: currentSituation.id,
          playerDisplay: playerDisp,
          dealerDisplay: currentSituation.dealerCard.rank,
          userAction: action,
          correctAction: currentSituation.optimalAction,
          isCorrect: false,
          responseTimeMs: reactionTime,
          timestamp: Date.now(),
        };

        const updatedCategoryStats = {
          hard: stats.categoryStats?.hard || { total: 0, correct: 0 },
          soft: stats.categoryStats?.soft || { total: 0, correct: 0 },
        };
        if (category === 'hard' || category === 'soft') {
          updatedCategoryStats[category] = {
            total: updatedCategoryStats[category].total + 1,
            correct: updatedCategoryStats[category].correct,
          };
        }

        const newStats: UserStats = {
          ...stats,
          totalDecisions: newTotal,
          currentStreak: newStreak,
          totalResponseTimeMs: newTotalResponseTime,
          categoryStats: updatedCategoryStats,
          mistakeHistory: [mistakeEntry, ...(stats.mistakeHistory || [])].slice(0, 100),
          recentHistory: [mistakeEntry, ...(stats.recentHistory || [])].slice(0, 30),
          reviewQueue: updatedReviewQueue,
        };

        setStats(newStats);
        statsRef.current = newStats;
        saveUserStats(newStats);

        setIsExplanationOpen(true);
      }
    },
    [currentSituation, stats, settings.autoAdvanceOnCorrect, nextHand]
  );

  // 4. Atalhos de Teclado
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.key === 'Escape') {
        if (isChartOpen) {
          setIsChartOpen(false);
          return;
        }
        if (isExplanationOpen) {
          nextHand();
          return;
        }
        setIsSettingsOpen(false);
        setIsStatsOpen(false);
        return;
      }

      if (isChartOpen || isSettingsOpen || isStatsOpen) {
        return;
      }

      if (waitingManualAdvance && (e.key === 'Enter' || e.key === ' ' || e.code === 'Space')) {
        e.preventDefault();
        nextHand();
        return;
      }

      if (isExplanationOpen) {
        return;
      }

      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setIsChartOpen((prev) => !prev);
        return;
      }

      const key = e.key.toUpperCase();

      if (key === 'H' || key === 'P' || key === '1' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleUserAction('H');
      } else if (key === 'S' || key === '2' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleUserAction('S');
      } else if (key === 'D' || key === '3' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleUserAction('D');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUserAction, isExplanationOpen, isChartOpen, isSettingsOpen, isStatsOpen, waitingManualAdvance, nextHand]);

  // Troca imediata de modo (Só Hard / Só Soft / Hard + Soft / Erros)
  const handleSelectMode = (mode: TrainingMode) => {
    if (mode === settings.selectedMode) return;
    if (mode === 'review' && stats.reviewQueue.length === 0) return;
    resetDidacticDeck();
    const newSettings = { ...settings, selectedMode: mode };
    setSettings(newSettings);
    saveAppSettings(newSettings);
    nextHand(undefined, mode);
  };

  const handleToggleDealerRule = () => {
    const newDealerRule = rules.dealerRule === 'S17' ? 'H17' : 'S17';
    handleUpdateRules({ ...rules, dealerRule: newDealerRule });
  };

  const handleUpdateRules = (newRules: TableRules) => {
    resetDidacticDeck();
    setRules(newRules);
    saveTableRules(newRules);
    nextHand(undefined, undefined, newRules);
  };

  const handleUpdateSettings = (newSettings: AppSettings) => {
    if (newSettings.selectedMode !== settings.selectedMode) {
      resetDidacticDeck();
    }
    setSettings(newSettings);
    sounds.enabled = newSettings.soundEnabled;
    saveAppSettings(newSettings);
    if (newSettings.selectedMode !== settings.selectedMode) {
      nextHand(undefined, newSettings.selectedMode);
    }
  };

  const handleUpdateTargetGoal = (newGoal: number) => {
    const updated = { ...stats, targetGoal: newGoal };
    setStats(updated);
    statsRef.current = updated;
    saveUserStats(updated);
  };

  const handleUpdateGoalType = (goalType: 'correct' | 'total') => {
    handleUpdateSettings({ ...settings, goalType });
  };

  const handleRestoreBackup = (restoredStats: UserStats, restoredRules?: TableRules, restoredSettings?: AppSettings) => {
    resetDidacticDeck();
    setStats(restoredStats);
    statsRef.current = restoredStats;
    saveUserStats(restoredStats);
    if (restoredRules) {
      setRules(restoredRules);
      saveTableRules(restoredRules);
    }
    if (restoredSettings) {
      setSettings(restoredSettings);
      saveAppSettings(restoredSettings);
    }
    nextHand(restoredStats.reviewQueue);
  };

  const handleResetStats = () => {
    resetDidacticDeck();
    const reset = resetAllStats();
    setStats(reset);
    statsRef.current = reset;
    const nextSettings = settings.selectedMode === 'review'
      ? { ...settings, selectedMode: 'all' as TrainingMode }
      : settings;
    if (nextSettings !== settings) {
      setSettings(nextSettings);
      saveAppSettings(nextSettings);
    }
    nextHand([], nextSettings.selectedMode);
  };

  if (!mounted) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 font-mono text-sm">
        Carregando Blackjack Pro...
      </div>
    );
  }

  const pendingMistakesCount = filterReviewQueueByMode(stats.reviewQueue, 'all').length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      
      {/* HEADER HUD LIMPO COM META CLICÁVEL E REGRA S17/H17 EM 1 CLIQUE */}
      <HeaderHUD
        stats={stats}
        settings={settings}
        rules={rules}
        onOpenStats={() => setIsStatsOpen(true)}
        onOpenChart={() => setIsChartOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onToggleSound={() => handleUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
        onToggleDealerRule={handleToggleDealerRule}
        onUpdateTargetGoal={handleUpdateTargetGoal}
        onUpdateGoalType={handleUpdateGoalType}
      />

      {/* ÁREA CENTRAL */}
      <main className="flex-1 flex flex-col items-center justify-between p-4 sm:p-6 max-w-2xl mx-auto w-full gap-4 sm:gap-5">
        
        {/* SELETOR DIRETO EM 1 CLIQUE: SÓ HARD | SÓ SOFT | HARD + SOFT | ERROS */}
        <div className="w-full max-w-xl grid grid-cols-4 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
          <button
            onClick={() => handleSelectMode('hard')}
            className={`py-2 px-2 rounded-xl text-xs font-bold transition-all ${
              settings.selectedMode === 'hard'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Só Hard
          </button>

          <button
            onClick={() => handleSelectMode('soft')}
            className={`py-2 px-2 rounded-xl text-xs font-bold transition-all ${
              settings.selectedMode === 'soft'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Só Soft
          </button>

          <button
            onClick={() => handleSelectMode('all')}
            className={`py-2 px-2 rounded-xl text-xs font-bold transition-all ${
              settings.selectedMode === 'all'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Hard + Soft
          </button>

          <button
            onClick={() => handleSelectMode('review')}
            disabled={pendingMistakesCount === 0}
            className={`py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 ${
              settings.selectedMode === 'review'
                ? 'bg-rose-600 text-white shadow-sm'
                : pendingMistakesCount > 0
                ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                : 'text-slate-300 cursor-not-allowed'
            }`}
            title={pendingMistakesCount > 0 ? 'Treinar somente mãos que você errou' : 'Nenhum erro pendente'}
          >
            <RotateCcw className="w-3 h-3 shrink-0" />
            <span>Erros ({pendingMistakesCount})</span>
          </button>
        </div>

        {/* MESA DE CARTAS LIMPA */}
        <TableFelt
          situation={currentSituation}
          rules={rules}
          feedbackFlash={feedbackFlash}
        />

        {/* BOTÕES DE AÇÃO OU AVANÇO MANUAL */}
        <div className="w-full space-y-3">
          {waitingManualAdvance ? (
            <div className="w-full max-w-xl mx-auto px-2">
              <button
                onClick={() => nextHand()}
                autoFocus
                className="w-full py-4 px-5 rounded-2xl font-bold text-white bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-sm shadow-sm"
              >
                <span>Correto! Próxima Mão</span>
                <ArrowRight className="w-4 h-4" />
                <span className="ml-1.5 text-xs font-mono font-normal opacity-90 bg-emerald-700 px-2 py-0.5 rounded">
                  ENTER ou ESPAÇO
                </span>
              </button>
            </div>
          ) : (
            <ActionButtons
              onAction={handleUserAction}
              allowedActions={['H', 'S', 'D']}
              disabled={isExplanationOpen}
            />
          )}

          {/* Dica de Teclado Minimalista */}
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-slate-400 text-xs font-mono">
            <span><kbd className="bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-700 font-bold">H / 1</kbd> Pedir</span>
            <span><kbd className="bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-700 font-bold">S / 2</kbd> Parar</span>
            <span><kbd className="bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-700 font-bold">D / 3</kbd> Dobrar</span>
            <span><kbd className="bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-700 font-bold">C</kbd> Tabela</span>
          </div>
        </div>

      </main>

      {/* FOOTER */}
      <footer className="w-full py-3.5 px-4 text-center text-xs text-slate-400 border-t border-slate-100">
        Blackjack Pro • Progresso salvo automaticamente
      </footer>

      {/* MODAL DE EXPLICAÇÃO AO ERRAR (ENTER ou ESPAÇO avança) */}
      {currentSituation && lastUserAction && (
        <ExplanationModal
          isOpen={isExplanationOpen}
          situation={currentSituation}
          userAction={lastUserAction}
          onNext={() => nextHand()}
          onOpenChart={() => setIsChartOpen(true)}
        />
      )}

      {/* MODAL DA TABELA LIMPA */}
      <StrategyChartModal
        isOpen={isChartOpen}
        onClose={() => setIsChartOpen(false)}
        rules={rules}
        currentHandTotal={currentSituation?.playerTotal}
        currentDealerRank={currentSituation?.dealerCard.rank}
        currentIsSoft={currentSituation?.isSoft}
      />

      {/* MODAL DE ESTATÍSTICAS (HARD vs SOFT) */}
      <StatsModal
        isOpen={isStatsOpen}
        onClose={() => setIsStatsOpen(false)}
        stats={stats}
        onStartReviewMode={() => handleSelectMode('review')}
      />

      {/* MODAL DE CONFIGURAÇÕES & BACKUP */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        rules={rules}
        settings={settings}
        stats={stats}
        targetGoal={stats.targetGoal}
        onUpdateRules={handleUpdateRules}
        onUpdateSettings={handleUpdateSettings}
        onUpdateTargetGoal={handleUpdateTargetGoal}
        onRestoreBackup={handleRestoreBackup}
        onResetStats={handleResetStats}
      />

    </div>
  );
}
