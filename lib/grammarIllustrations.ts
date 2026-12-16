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
}

export const GRAMMAR_DIAGRAM_OPTIONS: readonly GrammarDiagramOption[] = [
  { key: 'g-01', label: '01 · Trật tự câu Vàng STPVO', subtitle: 'S + T + P + V + O' },
  { key: 'g-02', label: '02 · Câu chữ 是 (shì — Là)', subtitle: 'Danh từ A = Danh từ B' },
  { key: 'g-03', label: '03 · Câu vị ngữ Tính từ với 很', subtitle: 'S + 很 / 不 + Adj' },
  { key: 'g-04', label: '04 · Động từ & Giới từ 在 (zài)', subtitle: 'Định vị vị trí & nơi diễn ra' },
  { key: 'g-05', label: '05 · Phân biệt 有 và 在 chỉ tồn tại', subtitle: 'Nơi chốn + 有 vs Vật + 在 + Nơi' },
  { key: 'g-06', label: '06 · Trợ từ sở hữu & định ngữ 的', subtitle: 'Định ngữ + 的 + Trung tâm ngữ' },
  { key: 'g-07', label: '07 · Câu hỏi Có/Không với 吗', subtitle: 'Câu trần thuật + 吗？' },
  { key: 'g-08', label: '08 · Câu hỏi Chính phản (V 不 V)', subtitle: 'Khẳng định + 不/没 + Phủ định' },
  { key: 'g-09', label: '09 · Trợ từ 呢 (ne) — Hỏi ngược', subtitle: 'A + 呢？ (Còn A thì sao?)' },
  { key: 'g-10', label: '10 · Trợ từ ngữ khí 吧 (ba)', subtitle: 'Đề nghị / Phỏng đoán nhẹ' },
  { key: 'g-11', label: '11 · Đại từ nghi vấn 什么/谁/哪/哪儿', subtitle: 'Giữ nguyên vị trí từ cần hỏi' },
  { key: 'g-12', label: '12 · Phân biệt 几 (<10) và 多少', subtitle: 'Số lượng nhỏ vs Lớn / Bất kỳ' },
  { key: 'g-13', label: '13 · Hệ thống Lượng từ (个,本,件,张,杯,辆)', subtitle: 'Số từ + Lượng từ + Danh từ' },
  { key: 'g-14', label: '14 · Trợ từ 了 (le) hoàn thành / đổi trạng thái', subtitle: 'V + 了 / Câu + 了' },
  { key: 'g-15', label: '15 · Cấu trúc Thời gian 已经……了', subtitle: 'Nhấn mạnh việc đã xảy ra' },
  { key: 'g-16', label: '16 · Phó từ 也 (cũng) & 都 (đều)', subtitle: 'Đặt trước Động từ / Tính từ' },
  { key: 'g-17', label: '17 · Động từ năng nguyện 会, 能, 可以', subtitle: 'Kỹ năng / Khả năng / Cho phép' },
  { key: 'g-18', label: '18 · Câu liên động 去 / 来 + Nơi + Làm gì', subtitle: 'Chuỗi 2 hành động nối tiếp' },
  { key: 'g-19', label: '19 · Giới từ 给 (cho) & 跟 (cùng với)', subtitle: 'S + 给/跟 + Ai + V' },
  { key: 'g-20', label: '20 · Câu nhấn mạnh 是……的', subtitle: 'Nhấn mạnh Thời gian/Nơi/Cách' },
  { key: 'g-21', label: '21 · Câu so sánh hơn với 比 (bǐ)', subtitle: 'A + 比 + B + Tính từ' },
  { key: 'g-22', label: '22 · Đang diễn ra 正在 / 在……呢', subtitle: 'Hành động đang tiếp diễn' },
  { key: 'g-23', label: '23 · Bổ ngữ Trình độ với 得 (de)', subtitle: 'V + 得 + 很 + Adj' },
  { key: 'g-24', label: '24 · Liên từ 因为…所以… & 虽然…但是…', subtitle: 'Nguyên nhân–Kết quả & Nhượng bộ' },
  { key: 'g-25', label: '25 · Song song 又……又…… & Hành động nhanh 一下', subtitle: 'Vừa…vừa… & Thử một chút' },
  { key: 'sandhi-t3', label: 'Phụ lục · Quy tắc Biến điệu Thanh 3', subtitle: '3 + 3 → 2 + 3' },
  { key: 'sandhi-bu', label: 'Phụ lục · Biến điệu 不 (bù → bú)', subtitle: 'Trước Thanh 4 đọc bú' },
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
