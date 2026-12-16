export type FormulaBlockTone = 'navy' | 'gold' | 'emerald' | 'amber' | 'operator';

export interface GrammarFormulaBlock {
  text: string;
  tone: FormulaBlockTone;
}

export interface GrammarTrapComparison {
  wrongHanzi: string;
  wrongPinyin: string;
  wrongLiteral: string;
  correctHanzi: string;
  correctPinyin: string;
  correctMeaning: string;
  reason: string;
}

export interface GrammarExampleChunk {
  hanzi: string;
  pinyin: string;
  meaning: string;
}

export interface GrammarChunkedExample {
  hanzi: string;
  pinyin: string;
  meaning: string;
  chunks: readonly GrammarExampleChunk[];
}

export interface Grammar4LayerAnalysis {
  ruleId: string;
  formulaBlocks: readonly GrammarFormulaBlock[];
  mindsetNote: string;
  trapComparison: GrammarTrapComparison;
  chunkedExamples: readonly GrammarChunkedExample[];
}

export interface EbookGrammarRule {
  id: string;
  index: number;
  title: string;
  formula: string;
  explanation: string;
  examples: readonly [
    {
      hanzi: string;
      pinyin: string;
      meaning: string;
    },
    {
      hanzi: string;
      pinyin: string;
      meaning: string;
    },
  ];
  vietnameseMistake: string;
}
