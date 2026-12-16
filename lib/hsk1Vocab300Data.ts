import type { EbookVocabItem, EbookVocabTopic } from '@/lib/hsk1VocabTypes';
import { HSK1_VOCAB_300_PART1 } from '@/lib/hsk1Vocab300Part1';
import { HSK1_VOCAB_300_PART2 } from '@/lib/hsk1Vocab300Part2';

export const HSK1_VOCAB_300_TOPICS: readonly EbookVocabTopic[] = [
  {
    id: 'chao-hoi',
    order: 1,
    title: 'Chào hỏi, Đại từ & Giao tiếp cơ bản',
    subtitle: '35 từ cốt lõi: đại từ nhân xưng, chỉ định, câu hỏi xã giao và chào hỏi lịch sự',
  },
  {
    id: 'gia-dinh',
    order: 2,
    title: 'Gia đình, Con người & Nghề nghiệp',
    subtitle: '35 từ cốt lõi: thành viên gia đình, xưng hô xã hội, nghề nghiệp và sức khỏe',
  },
  {
    id: 'thoi-gian',
    order: 3,
    title: 'Số đếm, Thời gian & Lịch trình',
    subtitle: '45 từ cốt lõi: số đếm 0–vạn, thứ tự, ngày tháng, buổi trong ngày và giờ giấc',
  },
  {
    id: 'am-thuc',
    order: 4,
    title: 'Ẩm thực, Nhà hàng & Đồ uống',
    subtitle: '35 từ cốt lõi: bữa ăn, món ăn truyền thống, trái cây, thức uống và gọi món',
  },
  {
    id: 'mua-sam',
    order: 5,
    title: 'Mua sắm, Tiền tệ & Đồ dùng hằng ngày',
    subtitle: '40 từ cốt lõi: giao dịch thanh toán, trang phục, màu sắc và vật dụng thiết yếu',
  },
  {
    id: 'di-lai',
    order: 6,
    title: 'Đi lại, Phương tiện & Địa điểm',
    subtitle: '40 từ cốt lõi: động từ di chuyển, phương tiện, quốc gia/thành phố và phương vị',
  },
  {
    id: 'hoc-tap',
    order: 7,
    title: 'Học tập, Công việc & Công nghệ',
    subtitle: '35 từ cốt lõi: lớp học, học cụ, thi cử, công sở và công nghệ số HSK 3.0',
  },
  {
    id: 'tinh-tu-dong-tu',
    order: 8,
    title: 'Tính từ, Động từ & Từ nối cốt lõi',
    subtitle: '35 từ cốt lõi: động từ năng nguyện, hành động hằng ngày và cặp tính từ đối nghĩa',
  },
];

export const HSK1_VOCAB_300_ITEMS: readonly EbookVocabItem[] = [
  ...HSK1_VOCAB_300_PART1,
  ...HSK1_VOCAB_300_PART2,
];
