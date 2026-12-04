import { CardRank, TableRules, Action } from './types';
import { getBasicStrategyAction, rankToValue } from './strategyMatrix';

export const ALL_DEALER_RANKS: CardRank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];

// Todas as mãos rígidas relevantes (5 a 20)
export const ALL_HARD_TOTALS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

// Todas as mãos suaves (A,2 até A,9)
export const ALL_SOFT_TOTALS = [13, 14, 15, 16, 17, 18, 19, 20];

export interface ScenarioBlueprint {
  id: string;
  isSoft: boolean;
  playerTotal: number;
  dealerRank: CardRank;
  archetype: 'boundary_trap' | 'soft_double' | 'hard_double' | 'stiff_stand' | 'pure_hit' | 'pure_stand';
  mnemonic: string;
  difficultyWeight: number; // 1 (fácil), 2 (médio), 3 (crítico)
}

/**
 * Retorna o mnemônico / gatilho mental claro e direto para cada situação
 */
export function getDidacticMnemonic(total: number, isSoft: boolean, dealerRank: CardRank, optimalAction: Action): string {
  if (isSoft) {
    if (total === 18) {
      if (optimalAction === 'D') {
        return '18 Suave (A,7): Dobra contra dealer fraco (3 a 6) porque você não pode estourar na próxima carta.';
      }
      if (optimalAction === 'S') {
        return '18 Suave (A,7): Para contra 2 (em S17), 7 e 8. Seu 18 já é favorito.';
      }
      return '18 Suave (A,7): NUNCA pare contra 9, 10 ou Ás! O dealer faz 19-21 com frequência e você tem Ás para tentar melhorar sem estourar.';
    }
    if (total === 17) {
      if (optimalAction === 'D') {
        return '17 Suave (A,6): Dobra contra 3 a 6 para aproveitar o risco alto de estouro do dealer.';
      }
      return '17 Suave (A,6): NUNCA para! O dealer não para abaixo de 17, e com Ás você não estoura pedindo carta.';
    }
    if (total === 15 || total === 16) {
      if (optimalAction === 'D') {
        return `Soft ${total} (A,${total - 11}): Dobra contra 4, 5 e 6 (zona de maior estouro do dealer).`;
      }
      return `Soft ${total} (A,${total - 11}): Pede carta contra qualquer outra carta do dealer.`;
    }
    if (total === 13 || total === 14) {
      if (optimalAction === 'D') {
        return `Soft ${total} (A,${total - 11}): Dobra apenas contra 5 e 6 do dealer.`;
      }
      return `Soft ${total} (A,${total - 11}): Pede carta contra todo o resto.`;
    }
    if (total >= 19) {
      if (optimalAction === 'D') {
        return '19 Suave (A,8) em H17: Dobra contra 6 pela fragilidade extrema do dealer.';
      }
      return `${total} Suave (A,${total - 11}): Mão pronta muito forte. Pare sempre.`;
    }
  }

  // Hard Hands
  if (total === 12) {
    if (optimalAction === 'S') {
      return 'Regra do 12: Contra 4, 5 e 6 o dealer estoura mais de 40% das vezes. Pare e deixe ele estourar.';
    }
    return 'Regra do 12: Contra 2 e 3 (ou 7+) o dealer estoura menos do que você imagina. Peça carta!';
  }

  if (total >= 13 && total <= 16) {
    if (optimalAction === 'S') {
      return `Hard ${total} vs ${dealerRank}: Dealer está na zona de estouro (2 a 6). Pare e não arrisque estourar.`;
    }
    return `Hard ${total} vs ${dealerRank}: Dealer forte (7 a Ás). Ficar parado perde quase sempre — peça carta!`;
  }

  if (total === 11) {
    if (optimalAction === 'D') {
      return 'Hard 11: Dobra contra 2 a 10! Você tem ~31% de chance de fazer 21 com uma carta.';
    }
    return 'Hard 11 vs Ás (S17): Contra Ás em mesa S17, apenas peça carta.';
  }

  if (total === 10) {
    if (optimalAction === 'D') {
      return 'Hard 10: Dobra contra 2 a 9 para aproveitar alta chance de fechar 20.';
    }
    return 'Hard 10 vs 10 ou Ás: Contra cartas altas, apenas peça carta sem dobrar o risco.';
  }

  if (total === 9) {
    if (optimalAction === 'D') {
      return 'Hard 9: Dobra apenas contra 3, 4, 5 e 6 do dealer.';
    }
    return 'Hard 9: Contra 2 ou 7+, apenas peça carta.';
  }

  if (total >= 17) {
    return `Hard ${total}: Risco de estouro acima de 70%. Pare sempre.`;
  }

  return `Hard ${total}: Imune a estourar na próxima carta. Peça sempre.`;
}

/**
 * Cria o Universo Completo de todas as 240 situações (160 Hard + 80 Soft)
 */
export function buildExhaustiveUniverse(rules: TableRules): ScenarioBlueprint[] {
  const list: ScenarioBlueprint[] = [];

  // 1. Mãos Rígidas (Hard Totals: 5 a 20 vs 10 cartas do dealer = 160 situações)
  for (const tot of ALL_HARD_TOTALS) {
    for (const dRank of ALL_DEALER_RANKS) {
      const id = `H_${tot}_vs_${dRank}`;
      let archetype: ScenarioBlueprint['archetype'] = 'pure_hit';
      let difficultyWeight = 1;

      if (tot === 12 && ['2', '3', '4', '5', '6'].includes(dRank)) {
        archetype = 'boundary_trap';
        difficultyWeight = 3;
      } else if (tot >= 13 && tot <= 16) {
        archetype = 'stiff_stand';
        difficultyWeight = ['2', '3', '7'].includes(dRank) ? 3 : 2;
      } else if (tot === 11 || tot === 10 || tot === 9) {
        archetype = 'hard_double';
        difficultyWeight = (tot === 9 && (dRank === '2' || dRank === '3')) || (tot === 11 && dRank === 'A') ? 3 : 2;
      } else if (tot >= 17) {
        archetype = 'pure_stand';
        difficultyWeight = 1;
      }

      const strat = getBasicStrategyAction(tot, dRank, false, rules);
      const mnemonic = getDidacticMnemonic(tot, false, dRank, strat.action);

      list.push({
        id,
        isSoft: false,
        playerTotal: tot,
        dealerRank: dRank,
        archetype,
        mnemonic,
        difficultyWeight,
      });
    }
  }

  // 2. Mãos Suaves (Soft Totals: A,2 a A,9 vs 10 cartas do dealer = 80 situações)
  for (const tot of ALL_SOFT_TOTALS) {
    for (const dRank of ALL_DEALER_RANKS) {
      const id = `S_${tot}_vs_${dRank}`;
      let archetype: ScenarioBlueprint['archetype'] = 'soft_double';
      let difficultyWeight = 2;

      if (tot === 18) {
        archetype = 'boundary_trap';
        difficultyWeight = 3;
      } else if (tot === 17) {
        archetype = 'boundary_trap';
        difficultyWeight = 3;
      } else if (tot >= 19) {
        archetype = 'pure_stand';
        difficultyWeight = 1;
      }

      const strat = getBasicStrategyAction(tot, dRank, true, rules);
      const mnemonic = getDidacticMnemonic(tot, true, dRank, strat.action);

      list.push({
        id,
        isSoft: true,
        playerTotal: tot,
        dealerRank: dRank,
        archetype,
        mnemonic,
        difficultyWeight,
      });
    }
  }

  return list;
}

/**
 * Algoritmo Fisher-Yates de Embaralhamento Perfeito
 */
export function fisherYatesShuffle<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
