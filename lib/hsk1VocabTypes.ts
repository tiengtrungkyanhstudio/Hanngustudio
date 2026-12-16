export type EbookVocabTopicId =
  | 'chao-hoi'
  | 'gia-dinh'
  | 'thoi-gian'
  | 'am-thuc'
  | 'mua-sam'
  | 'di-lai'
  | 'hoc-tap'
  | 'tinh-tu-dong-tu';

export interface EbookVocabTopic {
  id: EbookVocabTopicId;
  order: number;
  title: string;
  subtitle: string;
}

export interface EbookVocabItem {
  id: string;
  order: number;
  topicId: EbookVocabTopicId;
  hanzi: string;
  pinyin: string;
  hanViet: string;
  meaning: string;
  exampleHanzi: string;
  examplePinyin: string;
  exampleMeaning: string;
}
