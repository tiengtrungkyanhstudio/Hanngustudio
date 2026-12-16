import {
  HSK1_GRAMMAR_25_PART1,
  type FullGrammar25Item,
} from '@/lib/hsk1Grammar25DataPart1';
import { HSK1_GRAMMAR_25_PART2 } from '@/lib/hsk1Grammar25DataPart2';
import type {
  EbookGrammarRule,
  Grammar4LayerAnalysis,
} from '@/lib/hsk1Grammar4LayerTypes';

export type {
  EbookGrammarRule,
  FormulaBlockTone,
  Grammar4LayerAnalysis,
  GrammarChunkedExample,
  GrammarExampleChunk,
  GrammarFormulaBlock,
  GrammarTrapComparison,
} from '@/lib/hsk1Grammar4LayerTypes';
export type { FullGrammar25Item };

export const HSK1_GRAMMAR_25_ITEMS: readonly FullGrammar25Item[] = [
  ...HSK1_GRAMMAR_25_PART1,
  ...HSK1_GRAMMAR_25_PART2,
];

export const HSK1_GRAMMAR_25_RULES: readonly EbookGrammarRule[] =
  HSK1_GRAMMAR_25_ITEMS.map((item) => item.rule);

export const HSK1_GRAMMAR_4_LAYERS: readonly Grammar4LayerAnalysis[] =
  HSK1_GRAMMAR_25_ITEMS.map((item) => item.layer);

export const HSK1_GRAMMAR_4_LAYERS_BY_ID: Record<string, Grammar4LayerAnalysis> =
  Object.fromEntries(HSK1_GRAMMAR_4_LAYERS.map((item) => [item.ruleId, item]));
