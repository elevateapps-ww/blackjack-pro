import { Card, CardRank, CardSuit, HandSituation, TableRules, TrainingMode } from './types';
import { getBasicStrategyAction, rankToValue } from './strategyMatrix';
import { buildExhaustiveUniverse, fisherYatesShuffle, ScenarioBlueprint, getDidacticMnemonic } from './didacticEngine';

const SUITS: CardSuit[] = ['♠', '♥', '♦', '♣'];
const RANKS: CardRank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const TEN_RANKS: CardRank[] = ['10', 'J', 'Q', 'K'];

function randomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function createCard(rank: CardRank, preferredSuit?: CardSuit): Card {
  return {
    rank,
    suit: preferredSuit || randomElement(SUITS),
    value: rankToValue(rank),
  };
}

/**
 * Normaliza figuras (J, Q, K) para '10' nos IDs e na tabela
 */
export function normalizeRankForId(rank: CardRank): CardRank {
  if (rank === 'J' || rank === 'Q' || rank === 'K') return '10';
  return rank;
}

/**
 * Cria 2 cartas visualmente autênticas para atingir o total desejado.
 * - Para Soft Hands: alterna aleatoriamente [A, X] ou [X, A].
 * - Para Hard Hands: NUNCA gera pares idênticos (ex: 8,8 ou 6,6 ou 5,5) que confundem com Split!
 */
function createCardsForTotal(total: number, isSoft: boolean): [Card, Card] {
  if (isSoft) {
    const otherRankVal = total - 11;
    const rankMap: Record<number, CardRank> = {
      2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9'
    };
    const otherRank = rankMap[otherRankVal] || '7';
    const aceCard = createCard('A');
    const otherCard = createCard(otherRank);
    return Math.random() < 0.5 ? [aceCard, otherCard] : [otherCard, aceCard];
  }

  // Hard Hand: escolhe duas cartas não-Ás que somem o total, evitando pares idênticos
  const possibleCombos: Array<[CardRank, CardRank]> = [];
  for (const r1 of RANKS) {
    for (const r2 of RANKS) {
      if (r1 === 'A' || r2 === 'A') continue;
      if (r1 === r2) continue; // Nunca duas cartas de rank idêntico
      const val1 = rankToValue(r1);
      const val2 = rankToValue(r2);
      // Para totais 5..19 também evita mesmo valor (ex: 5,5 ou 8,8)
      if (total < 20 && val1 === val2) continue;
      if (val1 + val2 === total) {
        possibleCombos.push([r1, r2]);
      }
    }
  }

  if (possibleCombos.length > 0) {
    const [c1, c2] = randomElement(possibleCombos);
    return [createCard(c1), createCard(c2)];
  }

  return [createCard('10'), createCard('6')];
}

// Estado em memória do baralho didático ativo
let activeDidacticDeck: ScenarioBlueprint[] = [];
let deckIndex = 0;
let lastDeckMode: TrainingMode | null = null;
let lastDealerRule: TableRules['dealerRule'] | null = null;
const recentSituationIds: string[] = [];

function recordRecentId(id: string) {
  recentSituationIds.push(id);
  if (recentSituationIds.length > 4) {
    recentSituationIds.shift();
  }
}

export function resetDidacticDeck(): void {
  activeDidacticDeck = [];
  deckIndex = 0;
  lastDeckMode = null;
  lastDealerRule = null;
}

function buildBalancedDeck(rules: TableRules, mode: TrainingMode): ScenarioBlueprint[] {
  const full = buildExhaustiveUniverse(rules);

  if (mode === 'hard') {
    const hardOnly = full.filter((s) => !s.isSoft);
    // Leve reforço (1.5x) apenas nos totais críticos 9-16 para manter ritmo realista sem frustrar
    const weighted: ScenarioBlueprint[] = [];
    for (const item of hardOnly) {
      weighted.push(item);
      if (item.playerTotal >= 9 && item.playerTotal <= 16) {
        weighted.push(item);
      }
    }
    return fisherYatesShuffle(weighted);
  }

  if (mode === 'soft') {
    const softOnly = full.filter((s) => s.isSoft);
    return fisherYatesShuffle(softOnly);
  }

  // Modo 'all' (Hard + Soft juntos): equilíbrio didático de ~55% Hard e ~45% Soft
  const hardItems = fisherYatesShuffle(full.filter((s) => !s.isSoft));
  const softItems = fisherYatesShuffle(full.filter((s) => s.isSoft));
  // Pega 80 hard (proporcional) + 80 soft = 160 cartas bem variadas entre Hard e Soft!
  const balancedPool = [...hardItems.slice(0, 80), ...softItems];
  return fisherYatesShuffle(balancedPool);
}

function ensureDidacticDeck(rules: TableRules, mode: TrainingMode) {
  const modeChanged = lastDeckMode !== mode;
  const rulesChanged = lastDealerRule !== rules.dealerRule;
  const exhausted = activeDidacticDeck.length === 0 || deckIndex >= activeDidacticDeck.length;

  if (modeChanged || rulesChanged || exhausted) {
    activeDidacticDeck = buildBalancedDeck(rules, mode);
    deckIndex = 0;
    lastDeckMode = mode;
    lastDealerRule = rules.dealerRule;
  }
}

/**
 * Filtra a fila de revisão de acordo com o modo atual (Só Hard vs Só Soft vs Ambos)
 */
export function filterReviewQueueByMode(reviewQueue: string[], mode: TrainingMode): string[] {
  if (mode === 'hard') return reviewQueue.filter((id) => id.startsWith('H_'));
  if (mode === 'soft') return reviewQueue.filter((id) => id.startsWith('S_'));
  return reviewQueue;
}

/**
 * Gera a próxima situação respeitando o modo (Hard, Soft, Ambos ou Revisão de Erros)
 */
export function generateHandSituation(
  mode: TrainingMode,
  rules: TableRules,
  reviewQueue: string[] = []
): HandSituation {
  const modeFilteredReview = filterReviewQueueByMode(reviewQueue, mode);

  // 1. MODO REVISÃO DE ERROS (100% da fila de erros, evitando repetir exatamente a última mão)
  if (mode === 'review' && modeFilteredReview.length > 0) {
    const nonRecent = modeFilteredReview.filter((id) => !recentSituationIds.includes(id));
    const pool = nonRecent.length > 0 ? nonRecent : modeFilteredReview;
    const targetId = randomElement(pool);
    const parsed = parseSituationId(targetId, rules);
    if (parsed) {
      recordRecentId(parsed.id);
      return parsed;
    }
  }

  // 2. REPETIÇÃO ESPAÇADA GENTIL (~20% de chance quando há erros compatíveis e não é repetida imediatamente)
  if (mode !== 'review' && modeFilteredReview.length > 0 && Math.random() < 0.20) {
    const nonRecent = modeFilteredReview.filter((id) => !recentSituationIds.includes(id));
    if (nonRecent.length > 0) {
      const targetId = randomElement(nonRecent);
      const parsed = parseSituationId(targetId, rules);
      if (parsed) {
        recordRecentId(parsed.id);
        return parsed;
      }
    }
  }

  // 3. DECK DIDÁTICO EMBARALHADO DO MODO SELECIONADO
  ensureDidacticDeck(rules, mode === 'review' ? 'all' : mode);

  let blueprint = activeDidacticDeck[deckIndex++];
  // Evita repetir uma mão que acabou de sair nas últimas 4 rodadas
  let safety = 0;
  while (blueprint && recentSituationIds.includes(blueprint.id) && safety < 10) {
    ensureDidacticDeck(rules, mode === 'review' ? 'all' : mode);
    blueprint = activeDidacticDeck[deckIndex++];
    safety++;
  }

  if (!blueprint) {
    ensureDidacticDeck(rules, mode === 'review' ? 'all' : mode);
    blueprint = activeDidacticDeck[deckIndex++];
  }

  recordRecentId(blueprint.id);

  // Para cartas de valor 10 do dealer, varia visualmente entre 10, J, Q, K
  const visualDealerRank: CardRank = blueprint.dealerRank === '10' ? randomElement(TEN_RANKS) : blueprint.dealerRank;

  const playerCards = createCardsForTotal(blueprint.playerTotal, blueprint.isSoft);
  const dealerCard = createCard(visualDealerRank);
  const strat = getBasicStrategyAction(blueprint.playerTotal, blueprint.dealerRank, blueprint.isSoft, rules);
  const mnemonic = getDidacticMnemonic(blueprint.playerTotal, blueprint.isSoft, blueprint.dealerRank, strat.action);

  return {
    id: blueprint.id,
    playerCards,
    dealerCard,
    playerTotal: blueprint.playerTotal,
    isSoft: blueprint.isSoft,
    category: blueprint.isSoft ? 'soft' : 'hard',
    optimalAction: strat.action,
    allowedActions: ['H', 'S', 'D'],
    explanation: {
      ...strat.explanation,
      ruleExplanation: mnemonic,
    },
  };
}

function parseSituationId(id: string, rules: TableRules): HandSituation | null {
  try {
    const parts = id.split('_vs_');
    if (parts.length !== 2) return null;
    const playerPart = parts[0];
    const normalizedDealerRank = normalizeRankForId(parts[1] as CardRank);

    const isSoft = playerPart.startsWith('S_');
    const playerTotal = parseInt(playerPart.replace('S_', '').replace('H_', ''), 10);
    if (Number.isNaN(playerTotal)) return null;

    const visualDealerRank: CardRank = normalizedDealerRank === '10' ? randomElement(TEN_RANKS) : normalizedDealerRank;

    const playerCards = createCardsForTotal(playerTotal, isSoft);
    const dealerCard = createCard(visualDealerRank);
    const strat = getBasicStrategyAction(playerTotal, normalizedDealerRank, isSoft, rules);
    const mnemonic = getDidacticMnemonic(playerTotal, isSoft, normalizedDealerRank, strat.action);

    return {
      id: `${isSoft ? 'S_' : 'H_'}${playerTotal}_vs_${normalizedDealerRank}`,
      playerCards,
      dealerCard,
      playerTotal,
      isSoft,
      category: isSoft ? 'soft' : 'hard',
      optimalAction: strat.action,
      allowedActions: ['H', 'S', 'D'],
      explanation: {
        ...strat.explanation,
        ruleExplanation: mnemonic,
      },
    };
  } catch {
    return null;
  }
}
