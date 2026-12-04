'use client';

import React from 'react';
import { HandSituation, TableRules } from '@/lib/blackjack/types';
import { CardComponent } from './CardComponent';
import { Check, Brain } from 'lucide-react';

interface TableFeltProps {
  situation: HandSituation | null;
  rules: TableRules;
  feedbackFlash: 'correct' | 'incorrect' | null;
}

export const TableFelt: React.FC<TableFeltProps> = ({
  situation,
  feedbackFlash,
}) => {
  if (!situation) {
    return (
      <div className="w-full h-72 flex items-center justify-center text-slate-400">
        Embaralhando situações didáticas...
      </div>
    );
  }

  const { playerCards, dealerCard, isSoft, playerTotal } = situation;

  let didacticTag = '';
  if (playerTotal === 12 && !isSoft) {
    didacticTag = 'Armadilha Crítica: A Regra do 12';
  } else if (isSoft && playerTotal === 18) {
    didacticTag = 'Decisão Divisora: Soft 18 (A,7)';
  } else if (isSoft && playerTotal === 17) {
    didacticTag = 'Atenção: Soft 17 Nunca Para';
  } else if (!isSoft && playerTotal >= 13 && playerTotal <= 16) {
    didacticTag = 'Mão Quebrada (Stiff Hand)';
  } else if (!isSoft && (playerTotal === 9 || playerTotal === 10 || playerTotal === 11)) {
    didacticTag = 'Zona de Dobro (Hard Hand)';
  } else if (isSoft && playerTotal <= 16) {
    didacticTag = 'Zona de Dobro Suave (Soft Hand)';
  } else if (isSoft && playerTotal >= 19) {
    didacticTag = 'Soft Hand Forte (19+)';
  } else if (!isSoft && playerTotal >= 17) {
    didacticTag = 'Hard Hand Pronta (17+)';
  } else {
    didacticTag = 'Hard Hand Baixa (Imune a Estourar)';
  }

  return (
    <div
      className={`relative w-full max-w-xl mx-auto rounded-3xl p-6 sm:p-8 bg-white border shadow-sm select-none transition-all duration-150 ${
        feedbackFlash === 'correct'
          ? 'border-emerald-400 ring-2 ring-emerald-500/20'
          : feedbackFlash === 'incorrect'
          ? 'border-rose-300 ring-2 ring-rose-500/20'
          : 'border-slate-200'
      }`}
    >
      {/* Discreto Badge de Acerto no canto superior direito */}
      {feedbackFlash === 'correct' && (
        <div className="absolute top-4 right-4 z-20 bg-emerald-600 text-white font-bold text-xs px-3 py-1 rounded-full shadow-sm flex items-center gap-1 animate-fade-in">
          <Check className="w-3.5 h-3.5" />
          <span>Correto!</span>
        </div>
      )}

      {/* ÁREA DO DEALER */}
      <div className="flex flex-col items-center justify-center mb-5 relative z-10">
        
        {/* Ícone Didático com Hover Tooltip */}
        <div className="relative group mb-3 flex items-center justify-center">
          <div
            tabIndex={0}
            role="button"
            aria-label={didacticTag}
            title={didacticTag}
            className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 border border-slate-200 transition-colors cursor-pointer flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            <Brain className="w-3.5 h-3.5" />
          </div>

          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:flex group-focus-within:flex pointer-events-none z-30 whitespace-nowrap bg-slate-900 text-white text-xs font-medium px-2.5 py-1 rounded-lg shadow-md animate-fade-in flex-col items-center">
            <span>{didacticTag}</span>
            <div className="w-1.5 h-1.5 bg-slate-900 rotate-45 -mb-1 mt-0.5" />
          </div>
        </div>

        {/* Cartas do Dealer */}
        <div className="flex items-center gap-3">
          <CardComponent card={dealerCard} size="md" />
          <CardComponent faceDown={true} size="md" />
        </div>

        <span className="text-xs font-semibold text-slate-500 mt-2.5 font-mono">
          Dealer mostra: <strong className="text-slate-900 font-bold">{dealerCard.rank}</strong>
        </span>
      </div>

      <div className="w-full h-px bg-slate-100 my-4" />

      {/* ÁREA DO JOGADOR */}
      <div className="flex flex-col items-center justify-center relative z-10">
        
        {/* Cartas do Jogador */}
        <div className="flex items-center justify-center gap-3 mb-3.5">
          <CardComponent card={playerCards[0]} size="lg" />
          <CardComponent card={playerCards[1]} size="lg" />
        </div>

        {/* Badge claro separando Hard Hand vs Soft Hand */}
        <div className="flex items-center gap-2">
          <span
            className={`text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full border ${
              isSoft
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            {isSoft ? 'Soft Hand' : 'Hard Hand'}
          </span>

          <div className="bg-slate-900 text-white font-bold text-sm px-3.5 py-1 rounded-full font-mono shadow-sm">
            {isSoft ? `${playerTotal - 10} / ${playerTotal}` : `${playerTotal}`}
          </div>
        </div>

      </div>

    </div>
  );
};
