import { HSK1_RADICALS_36 } from '@/lib/hsk1RadicalsData';

export const GRAMMAR_ILLUSTRATIONS_BUCKET = 'grammar-illustrations';

export interface GrammarIllustrationRecord {
  id: string;
  grammar_key: string;
  title: string;
  image_url: string;
  storage_path: string;
  is_active: boolean;
  updated_at: string;
}

export interface GrammarDiagramOption {
  key: string;
  label: string;
  subtitle: string;
  category?: 'grammar' | 'sandhi' | 'radical';
}

const RADICAL_DIAGRAM_OPTIONS: readonly GrammarDiagramOption[] = HSK1_RADICALS_36.map(
  (rad) => ({
    key: rad.id,
    label: `Bộ #${String(rad.order).padStart(2, '0')} · ${rad.radical} (${rad.nameHanViet})`,
    subtitle: rad.pinyin,
    category: 'radical',
  })
);

export const GRAMMAR_DIAGRAM_OPTIONS: readonly GrammarDiagramOption[] = [
  { key: 'g01_shi', label: '01 · Câu chữ 是 (shì)', subtitle: 'S + 是 / 不是 + N', category: 'grammar' },
  { key: 'g02_wh_words', label: '02 · Đại từ nghi vấn 什么 / 谁 / 哪 / 哪儿', subtitle: 'Đặt tại vị trí thông tin cần hỏi', category: 'grammar' },
  { key: 'g03_ma', label: '03 · Trợ từ nghi vấn 吗 (ma)', subtitle: 'Câu trần thuật + 吗?', category: 'grammar' },
  { key: 'g04_hen_adj', label: '04 · Phó từ 很 (hěn) + Tính từ', subtitle: 'S + 很 / 真 / 非常 + Adj', category: 'grammar' },
  { key: 'g05_de_possessive', label: '05 · Trợ từ kết cấu 的 (de)', subtitle: 'Định ngữ + 的 + Danh từ', category: 'grammar' },
  { key: 'g06_you', label: '06 · Câu chữ 有 / 没有 (yǒu / méiyǒu)', subtitle: 'Sở hữu & Tồn tại', category: 'grammar' },
  { key: 'g07_measure_words', label: '07 · Số từ + Lượng từ + Danh từ', subtitle: '个 / 本 / 件 / 杯 / 块', category: 'grammar' },
  { key: 'g08_er_liang', label: '08 · Phân biệt 二 (èr) và 两 (liǎng)', subtitle: 'Đếm dùng 二 · Trước lượng từ dùng 两', category: 'grammar' },
  { key: 'g09_time_clock', label: '09 · Cách nói Giờ giấc (点 / 分 / 半 / 刻)', subtitle: 'Buổi + Số + 点 + Phút', category: 'grammar' },
  { key: 'g10_dates', label: '10 · Ngày, Tháng, Năm & Thứ', subtitle: 'Năm 年 + Tháng 月 + Ngày 号 + 星期', category: 'grammar' },
  { key: 'g11_word_order', label: '11 · Trật tự câu S + T + 在 P + V + O', subtitle: 'Bối cảnh trước, Hành động sau', category: 'grammar' },
  { key: 'g12_xiang_yao', label: '12 · Năng nguyện 想 / 要 (xiǎng / yào)', subtitle: 'Mong muốn & Dự định', category: 'grammar' },
  { key: 'g13_hui_neng_keyi', label: '13 · Năng nguyện 会 / 能 / 可以', subtitle: 'Kỹ năng / Điều kiện / Cho phép', category: 'grammar' },
  { key: 'g14_zhengzai', label: '14 · Đang diễn ra 正在 + V + O + 呢', subtitle: 'Hành động đang tiếp diễn', category: 'grammar' },
  { key: 'g15_le', label: '15 · Trợ từ 了 (le) hoàn thành / đổi trạng thái', subtitle: 'V + 了 / Cuối câu + 了', category: 'grammar' },
  { key: 'g16_affirmative_negative', label: '16 · Câu hỏi Chính phản (V 不 V / A 不 A)', subtitle: 'Không thêm 吗 ở cuối', category: 'grammar' },
  { key: 'g17_tai_le', label: '17 · Cảm thán 太 + Tính từ + 了', subtitle: 'Quá… rồi!', category: 'grammar' },
  { key: 'g18_yidianr_youdianr', label: '18 · Phân biệt 一点儿 và 有点儿', subtitle: 'V + 一点儿 + N vs 有点儿 + Adj', category: 'grammar' },
  { key: 'g19_separable_verbs', label: '19 · Động từ ly hợp (帮忙 / 吃饭 / 睡觉)', subtitle: 'Tách chèn Tân ngữ / Số lượng vào giữa', category: 'grammar' },
  { key: 'g20_location_words', label: '20 · Phương vị từ với 在 (上/下/里/外…)', subtitle: 'A + 在 + B + Phương vị từ', category: 'grammar' },
  { key: 'g21_serial_verbs', label: '21 · Câu liên động 去 / 来 + Nơi + Làm gì', subtitle: 'Di chuyển trước, mục đích sau', category: 'grammar' },
  { key: 'g22_qing_ba', label: '22 · Cầu khiến 请 (qǐng) & Rủ rê 吧 (ba)', subtitle: '请 + V + O / Đề nghị + 吧', category: 'grammar' },
  { key: 'g23_de_complement', label: '23 · Bổ ngữ trình độ với 得 (de)', subtitle: 'V + 得 + 很 / 非常 + Adj', category: 'grammar' },
  { key: 'g24_le_jiu', label: '24 · Nối tiếp V1 + 了 + O1 + 就 + V2 + O2', subtitle: 'Làm xong việc 1 thì làm việc 2', category: 'grammar' },
  { key: 'g25_ba_sentence', label: '25 · Câu chữ 把 (bǎ) cơ bản', subtitle: 'S + 把 + O + V + Kết quả / Vị trí', category: 'grammar' },
  { key: 'sandhi-t3', label: 'Phụ lục · Quy tắc Biến điệu Thanh 3', subtitle: '3 + 3 → 2 + 3', category: 'sandhi' },
  { key: 'sandhi-yi', label: 'Phụ lục · Biến điệu 一 (yī → yí / yì)', subtitle: 'Trước T4 đọc yí · Trước T1/2/3 đọc yì', category: 'sandhi' },
  { key: 'sandhi-bu', label: 'Phụ lục · Biến điệu 不 (bù → bú)', subtitle: 'Trước Thanh 4 đọc bú', category: 'sandhi' },
  ...RADICAL_DIAGRAM_OPTIONS,
];

export function normalizeGrammarIllustrationRecord(
  raw: Record<string, unknown>
): GrammarIllustrationRecord | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : String(raw.id ?? '');
  const grammarKey =
    typeof raw.grammar_key === 'string' && raw.grammar_key.trim() ? raw.grammar_key.trim() : '';
  const imageUrl =
    typeof raw.image_url === 'string' && raw.image_url.trim() ? raw.image_url.trim() : '';

  if (!grammarKey || !imageUrl) return null;

  return {
    id: id || grammarKey,
    grammar_key: grammarKey,
    title: typeof raw.title === 'string' ? raw.title.trim() : '',
    image_url: imageUrl,
    storage_path: typeof raw.storage_path === 'string' ? raw.storage_path.trim() : '',
    is_active: typeof raw.is_active === 'boolean' ? raw.is_active : true,
    updated_at:
      typeof raw.updated_at === 'string' && raw.updated_at.trim()
        ? raw.updated_at.trim()
        : new Date().toISOString(),
  };
}
