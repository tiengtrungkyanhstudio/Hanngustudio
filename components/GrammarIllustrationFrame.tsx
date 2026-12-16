'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';
import type { GrammarIllustrationRecord } from '@/lib/grammarIllustrations';

interface GrammarIllustrationFrameProps {
  grammarKey: string;
  customIllustration?: GrammarIllustrationRecord | null;
  compact?: boolean;
}

const NAVY = '#0F294A';
const GOLD = '#D4AF37';
const IVORY = '#FAF8F5';

function NodeBox({
  x,
  y,
  w,
  h,
  topText,
  subText,
  filled = false,
  goldStroke = false,
}: {
  x: number | string;
  y: number | string;
  w: number | string;
  h: number | string;
  topText: string;
  subText?: string;
  filled?: boolean;
  goldStroke?: boolean;
}) {
  const nx = Number(x);
  const ny = Number(y);
  const nw = Number(w);
  const nh = Number(h);
  return (
    <g>
      <rect
        x={nx}
        y={ny}
        width={nw}
        height={nh}
        rx={10}
        fill={filled ? NAVY : '#FFFFFF'}
        stroke={goldStroke ? GOLD : NAVY}
        strokeWidth={goldStroke ? 2.2 : 1.6}
      />
      <text
        x={nx + nw / 2}
        y={subText ? ny + nh / 2 - 4 : ny + nh / 2 + 5}
        textAnchor="middle"
        fill={filled ? IVORY : NAVY}
        fontSize="13"
        fontWeight="700"
      >
        {topText}
      </text>
      {subText && (
        <text
          x={nx + nw / 2}
          y={ny + nh / 2 + 13}
          textAnchor="middle"
          fill={filled ? GOLD : '#475569'}
          fontSize="10"
          fontWeight="600"
        >
          {subText}
        </text>
      )}
    </g>
  );
}

function FlowArrow({
  x1,
  y1,
  x2,
  y2,
  gold = false,
}: {
  x1: number | string;
  y1: number | string;
  x2: number | string;
  y2: number | string;
  gold?: boolean;
}) {
  const color = gold ? GOLD : NAVY;
  const nx1 = Number(x1);
  const ny1 = Number(y1);
  const nx2 = Number(x2);
  const ny2 = Number(y2);
  return (
    <g>
      <line x1={nx1} y1={ny1} x2={nx2 - 5} y2={ny2} stroke={color} strokeWidth={2} />
      <polygon
        points={`${nx2},${ny2} ${nx2 - 7},${ny2 - 4} ${nx2 - 7},${ny2 + 4}`}
        fill={color}
      />
    </g>
  );
}

function renderGrammarSvg(grammarKey: string): { caption: string; svg: React.ReactNode } {
  switch (grammarKey) {
    case 'g01_shi':
      return {
        caption: 'Phép cân bằng A = B bằng động từ 是 (shì) — Chỉ nối 2 Danh từ, tuyệt đối bỏ qua với Tính từ',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={28} y={22} w={152} h={56} topText="Danh từ A · 我" subText="Chủ ngữ" filled />
            <circle cx="280" cy="50" r="27" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="280" y="48" textAnchor="middle" fill={NAVY} fontSize="18" fontWeight="800">是</text>
            <text x="280" y="64" textAnchor="middle" fill={NAVY} fontSize="10" fontWeight="700">(= Là)</text>
            <line x1="182" y1="50" x2="250" y2="50" stroke={NAVY} strokeWidth="2" strokeDasharray="4 3" />
            <line x1="310" y1="50" x2="378" y2="50" stroke={NAVY} strokeWidth="2" strokeDasharray="4 3" />
            <NodeBox x={380} y={22} w={152} h={56} topText="Danh từ B · 越南学生" subText="Danh tính / Nghề nghiệp" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Phủ định dùng 不是 (bú shì) · Cấm ghép 是 + Tính từ (không nói 我是很忙)
            </text>
          </svg>
        ),
      };

    case 'g02_wh_words':
      return {
        caption: 'Thế thẳng Đại từ nghi vấn vào đúng vị trí câu trả lời — KHÔNG đảo lên đầu câu',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={22} y={14} w={132} h={42} topText="你去" subText="Câu hỏi" filled />
            <FlowArrow x1="156" y1="35" x2="182" y2="35" gold />
            <NodeBox x={184} y={14} w={174} h={42} topText="哪儿？ (Ở đâu)" subText="Giữ nguyên vị trí" goldStroke />
            <NodeBox x={22} y={64} w={132} h={42} topText="我去" subText="Câu trả lời" />
            <FlowArrow x1="156" y1="85" x2="182" y2="85" gold />
            <NodeBox x={184} y={64} w={174} h={42} topText="学校。 (Trường học)" subText="Khớp 1-1 vị trí" filled />
            <rect x={378} y={14} width={164} height={92} rx={10} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.5} />
            <text x="460" y="38" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="800">Bộ 4 hay gặp</text>
            <text x="460" y="57" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">什么 (gì) · 谁 (ai)</text>
            <text x="460" y="75" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">哪 (nào) · 哪儿 (đâu)</text>
            <text x="460" y="94" textAnchor="middle" fill="#92400E" fontSize="10" fontWeight="700">Thẳng hàng 1-1 (Bỏ 吗)</text>
          </svg>
        ),
      };

    case 'g03_ma':
      return {
        caption: 'Biến câu trần thuật thành câu hỏi Có/Không chỉ bằng trợ từ 吗 đặt ở cuối câu',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={32} y={22} w={280} h={56} topText="Câu trần thuật · 你喝茶" subText="Giữ nguyên trật tự không đảo ngữ" filled />
            <text x="336" y="56" textAnchor="middle" fill={NAVY} fontSize="20" fontWeight="800">+</text>
            <rect x={360} y={20} width={166} height={60} rx={12} fill={GOLD} stroke={NAVY} strokeWidth={2} />
            <text x="443" y="52" textAnchor="middle" fill={NAVY} fontSize="20" fontWeight="800">吗 ？</text>
            <text x="443" y="70" textAnchor="middle" fill={NAVY} fontSize="10" fontWeight="700">Thanh nhẹ (ma)</text>
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Cấm thêm 吗 nếu câu đã có 什么, 谁, 哪儿, 几 hoặc V 不 V
            </text>
          </svg>
        ),
      };

    case 'g04_hen_adj':
      return {
        caption: 'Tính từ làm vị ngữ cần 很 / 真 / 非常 làm cầu nối tự nhiên, tuyệt đối bỏ 是',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={32} y={24} w={132} h={54} topText="今天" subText="Chủ ngữ" filled />
            <FlowArrow x1={166} y1={51} x2={204} y2={51} gold />
            <rect x={208} y={20} width={144} height={62} rx={12} fill="#FFFFFF" stroke={GOLD} strokeWidth={2.5} />
            <text x="280" y="47" textAnchor="middle" fill={NAVY} fontSize="15" fontWeight="800">很 / 真 / 非常 / 不</text>
            <text x="280" y="67" textAnchor="middle" fill="#92400E" fontSize="10" fontWeight="700">Cầu nối bắt buộc (Bỏ 是)</text>
            <FlowArrow x1={354} y1={51} x2={392} y2={51} gold />
            <NodeBox x={396} y={24} w={132} h={54} topText="热 · Nóng" subText="Tính từ" filled />
            <text x="280" y="103" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Tính từ đứng trơ không có 很 dễ mang sắc thái so sánh ngầm
            </text>
          </svg>
        ),
      };

    case 'g05_de_possessive':
      return {
        caption: 'Ngược chiều tiếng Việt: Chủ sở hữu / Định ngữ đứng TRƯỚC 的, Danh từ trung tâm đứng SAU',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={28} y={22} w={175} h={54} topText="Định ngữ · 我的 / 红的" subText="Phụ nghĩa (Đứng trước)" goldStroke />
            <circle cx="255" cy="49" r="24" fill={NAVY} stroke={GOLD} strokeWidth="2.5" />
            <text x="255" y="55" textAnchor="middle" fill={GOLD} fontSize="20" fontWeight="800">的</text>
            <line x1="205" y1="49" x2="229" y2="49" stroke={NAVY} strokeWidth="2" />
            <FlowArrow x1="281" y1="49" x2="314" y2="49" gold />
            <NodeBox x={318} y={22} w={212} h={54} topText="Danh từ chính · 书 / 衣服" subText="Trung tâm ngữ (Đứng sau)" filled />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Mẹo dịch: Gặp chữ 的 hãy đọc ngược từ SAU ra TRƯỚC (Quan hệ ruột thịt được lược 的)
            </text>
          </svg>
        ),
      };

    case 'g06_you':
      return {
        caption: 'Câu chữ 有 / 没有: Diễn đạt sở hữu ("Tôi có...") hoặc tồn tại ("Trên bàn có...")',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="143" y="38" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="800">Khẳng định · 有 (yǒu)</text>
            <text x="143" y="61" textAnchor="middle" fill={IVORY} fontSize="13" fontWeight="700">我有时间 · 桌上有书</text>
            <text x="143" y="83" textAnchor="middle" fill="#CBD5E1" fontSize="10">Sở hữu (Tôi có…) &amp; Tồn tại (Ở… có…)</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={GOLD} strokeWidth={2.2} />
            <text x="417" y="38" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">Phủ định · 没有 (méiyǒu)</text>
            <text x="417" y="61" textAnchor="middle" fill={NAVY} fontSize="13" fontWeight="700">我没有手机 / 没时间</text>
            <text x="417" y="83" textAnchor="middle" fill="#475569" fontSize="10">Tuyệt đối không dùng 不有 (bù yǒu)</text>
          </svg>
        ),
      };

    case 'g07_measure_words':
      return {
        caption: 'Cầu nối bắt buộc giữa Số từ / 这 / 那 / 几 với Danh từ: Lượng từ phân theo hình dáng',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={20} y={16} w={118} h={48} topText="Số / 这 / 那 / 几" subText="两 · 三 · 这" filled />
            <FlowArrow x1="140" y1="40" x2="164" y2="40" gold />
            <NodeBox x={166} y={16} w={196} h={48} topText="Lượng từ (Bắt buộc)" subText="个 · 本 · 件 · 杯 · 块" goldStroke />
            <FlowArrow x1="364" y1="40" x2="388" y2="40" gold />
            <NodeBox x={390} y={16} w={150} h={48} topText="Danh từ" subText="人 · 书 · 衣服 · 茶" filled />
            <text x="280" y="92" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Quy tắc: 个 (chung) · 本 (sách) · 件 (áo/việc) · 杯 (cốc) · 块 (tiền/mảnh)
            </text>
          </svg>
        ),
      };

    case 'g08_er_liang':
      return {
        caption: 'Phân biệt 二 (èr) và 两 (liǎng): Đếm số/SĐT dùng 二 · Trước lượng từ dùng 两',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.8} />
            <text x="143" y="38" textAnchor="middle" fill={NAVY} fontSize="15" fontWeight="800">二 (èr) · Số đếm &amp; Thứ tự</text>
            <text x="143" y="59" textAnchor="middle" fill="#92400E" fontSize="11" fontWeight="700">Đếm 1-2-3 · Ngày/Tháng · SĐT</text>
            <text x="143" y="80" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="700">二月 · 第二 · 十二</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="417" y="38" textAnchor="middle" fill={GOLD} fontSize="15" fontWeight="800">两 (liǎng) + Lượng từ</text>
            <text x="417" y="59" textAnchor="middle" fill={IVORY} fontSize="11" fontWeight="700">Số lượng "2" trước lượng từ / Giờ</text>
            <text x="417" y="80" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="700">两个人 · 两本书 · 两点</text>
          </svg>
        ),
      };

    case 'g09_time_clock':
      return {
        caption: 'Đồng hồ tiếng Trung đi từ Buổi → Giờ (点) → Phút (分) / 半 (30p) / 一刻 (15p)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={16} y={20} w={110} h={54} topText="上午 / 下午" subText="Buổi (Lớn)" />
            <FlowArrow x1="128" y1="47" x2="148" y2="47" gold />
            <NodeBox x={150} y={20} w={118} h={54} topText="八 点 (8h)" subText="Giờ + 点 (diǎn)" filled />
            <FlowArrow x1="270" y1="47" x2="290" y2="47" gold />
            <NodeBox x={292} y={20} w={252} h={54} topText="十五分 / 一刻 / 半" subText="Phút (分) · 15p (一刻) · 30p (半)" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              2 giờ dùng 两点 (liǎng diǎn), không dùng 二点 · Thiếu phút (&lt;10) đọc kèm 零 (líng)
            </text>
          </svg>
        ),
      };

    case 'g10_dates':
      return {
        caption: 'Thứ tự thời gian đảo ngược tiếng Việt: Luôn đi từ ĐƠN VỊ LỚN → ĐƠN VỊ NHỎ',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={16} y={20} w={118} h={54} topText="2026 年" subText="Năm (Đọc từng số)" filled />
            <FlowArrow x1="136" y1="47" x2="156" y2="47" gold />
            <NodeBox x={158} y={20} w={106} h={54} topText="5 月" subText="Tháng" goldStroke />
            <FlowArrow x1="266" y1="47" x2="286" y2="47" gold />
            <NodeBox x={288} y={20} w={114} h={54} topText="12 号 / 日" subText="Ngày (Nói / Viết)" filled />
            <FlowArrow x1="404" y1="47" x2="424" y2="47" gold />
            <NodeBox x={426} y={20} w={118} h={54} topText="星期三" subText="Thứ (Thứ Tư)" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Quy tắc Vàng: Lớn trước Nhỏ sau (Năm → Tháng → Ngày → Thứ → Buổi → Giờ)
            </text>
          </svg>
        ),
      };

    case 'g11_word_order':
      return {
        caption: 'Thứ tự bất biến: Thời gian & Địa điểm (在 + Nơi) luôn đứng TRƯỚC Động từ chính',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={14} y={24} w={86} h={56} topText="S · 我" subText="Chủ ngữ" filled />
            <FlowArrow x1={102} y1={52} x2={120} y2={52} gold />
            <NodeBox x={122} y={24} w={92} h={56} topText="T · 明天" subText="Thời gian" goldStroke />
            <FlowArrow x1={216} y1={52} x2={234} y2={52} gold />
            <NodeBox x={236} y={24} w={98} h={56} topText="P · 在公司" subText="Địa điểm" goldStroke />
            <FlowArrow x1={336} y1={52} x2={354} y2={52} gold />
            <NodeBox x={356} y={24} w={84} h={56} topText="V · 工作" subText="Động từ" filled />
            <FlowArrow x1={442} y1={52} x2={460} y2={52} gold />
            <NodeBox x={462} y={24} w={84} h={56} topText="O · 汉语" subText="Tân ngữ" />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              S → T → 在 P → V → O (Tuyệt đối không đẩy Thời gian / Nơi chốn ra cuối câu)
            </text>
          </svg>
        ),
      };

    case 'g12_xiang_yao':
      return {
        caption: 'Phân biệt mức độ ý chí: 想 (nghĩ/muốn nhẹ nhàng) vs 要 (muốn dứt khoát / cần / sắp)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.8} />
            <text x="143" y="38" textAnchor="middle" fill={NAVY} fontSize="16" fontWeight="800">想 (xiǎng) · Mong muốn</text>
            <text x="143" y="59" textAnchor="middle" fill="#92400E" fontSize="11" fontWeight="700">Ý định trong lòng · Lịch sự, nhẹ</text>
            <text x="143" y="80" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="700">我想喝一杯茶。 (Phủ định: 不想)</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="417" y="38" textAnchor="middle" fill={GOLD} fontSize="16" fontWeight="800">要 (yào) · Quyết định / Cần</text>
            <text x="417" y="59" textAnchor="middle" fill={IVORY} fontSize="11" fontWeight="700">Chắc chắn làm · Gọi món / Mua đồ</text>
            <text x="417" y="80" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="700">我要去北京。 (Không muốn: 不想)</text>
          </svg>
        ),
      };

    case 'g13_hui_neng_keyi':
      return {
        caption: 'Phân biệt 3 tầng năng nguyện: 会 (Học kỹ năng), 能 (Điều kiện thực tế), 可以 (Xin phép)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={14} y={16} width={168} height={84} rx={10} fill={NAVY} />
            <text x="98" y="42" textAnchor="middle" fill={GOLD} fontSize="18" fontWeight="800">会 (huì)</text>
            <text x="98" y="63" textAnchor="middle" fill={IVORY} fontSize="11" fontWeight="700">Biết qua học tập</text>
            <text x="98" y="82" textAnchor="middle" fill="#CBD5E1" fontSize="10">会说汉语 (Biết nói)</text>

            <rect x={196} y={16} width={168} height={84} rx={10} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.8} />
            <text x="280" y="42" textAnchor="middle" fill={NAVY} fontSize="18" fontWeight="800">能 (néng)</text>
            <text x="280" y="63" textAnchor="middle" fill="#92400E" fontSize="11" fontWeight="700">Khả năng / Điều kiện</text>
            <text x="280" y="82" textAnchor="middle" fill="#475569" fontSize="10">能去 (Đi được)</text>

            <rect x={378} y={16} width={168} height={84} rx={10} fill={GOLD} />
            <text x="462" y="42" textAnchor="middle" fill={NAVY} fontSize="18" fontWeight="800">可以 (kěyǐ)</text>
            <text x="462" y="63" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">Được phép / Gợi ý</text>
            <text x="462" y="82" textAnchor="middle" fill={NAVY} fontSize="10">可以坐吗？</text>
          </svg>
        ),
      };

    case 'g14_zhengzai':
      return {
        caption: 'Khung tiếp diễn 正在 / 在 + Động từ + Tân ngữ + 呢: Diễn tả hành động đang xảy ra ngay lúc nói',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={20} y={22} w={92} h={54} topText="我 / 妈妈" subText="Chủ ngữ" />
            <FlowArrow x1="114" y1="49" x2="138" y2="49" gold />
            <NodeBox x={140} y={22} w={116} h={54} topText="正在 / 在" subText="Đang…" goldStroke />
            <FlowArrow x1="258" y1="49" x2="282" y2="49" gold />
            <NodeBox x={284} y={22} w={154} h={54} topText="做晚饭 / 学习" subText="Động từ + Tân ngữ" filled />
            <FlowArrow x1="440" y1="49" x2="464" y2="49" gold />
            <rect x="466" y="22" width="72" height="54" rx="10" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="502" y="55" textAnchor="middle" fill={NAVY} fontSize="18" fontWeight="800">呢</text>
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Cấm ghép chung 正在 (đang) với 了 (đã xong) · Phủ định dùng 没在 + V
            </text>
          </svg>
        ),
      };

    case 'g15_le':
      return {
        caption: 'Hai vị trí của 了 (le): Sau Động từ = hoàn thành; Cuối câu = trạng thái mới',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="143" y="38" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="800">1. Sau Động từ (V + 了)</text>
            <text x="143" y="61" textAnchor="middle" fill={IVORY} fontSize="14" fontWeight="700">我买 了 一本书</text>
            <text x="143" y="83" textAnchor="middle" fill="#CBD5E1" fontSize="10">Hành động đã hoàn thành</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={GOLD} strokeWidth={2.2} />
            <text x="417" y="38" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">2. Cuối câu (…了)</text>
            <text x="417" y="61" textAnchor="middle" fill={NAVY} fontSize="14" fontWeight="700">下雨 了！ (Trời mưa rồi)</text>
            <text x="417" y="83" textAnchor="middle" fill="#475569" fontSize="10">Phủ định bỏ 了, dùng 没 (没有)</text>
          </svg>
        ),
      };

    case 'g16_affirmative_negative':
      return {
        caption: 'Đặt 2 cực Khẳng định & Phủ định cạnh nhau để hỏi — Tự động bỏ 吗 ở cuối câu',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={26} y={22} w={118} h={54} topText="Chủ ngữ · 你" subText="Người được hỏi" />
            <FlowArrow x1={146} y1={49} x2={170} y2={49} gold />
            <NodeBox x={172} y={22} w={92} h={54} topText="V / Adj (去)" subText="Khẳng định" filled />
            <circle cx="288" cy="49" r="18" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="288" y="54" textAnchor="middle" fill={NAVY} fontSize="14" fontWeight="800">不/没</text>
            <NodeBox x={312} y={22} w={92} h={54} topText="V / Adj (去)" subText="Phủ định" filled />
            <FlowArrow x1={406} y1={49} x2={428} y2={49} gold />
            <NodeBox x={430} y={22} w={104} h={54} topText="Tân ngữ ?" subText="(Bỏ 吗)" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Quá khứ dùng 有没有 (yǒu méiyǒu) · Ví dụ: 你去不去？ / 你忙不忙？
            </text>
          </svg>
        ),
      };

    case 'g17_tai_le':
      return {
        caption: 'Khung cảm thán 太 + Tính từ / Động từ tâm lý + 了: Nhấn mạnh mức độ cao ("Quá… rồi!")',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={24} y={22} w={122} h={54} topText="今天 / 这件" subText="Chủ ngữ" />
            <FlowArrow x1="148" y1="49" x2="174" y2="49" gold />
            <rect x="176" y="20" width="66" height="58" rx="10" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="209" y="55" textAnchor="middle" fill={NAVY} fontSize="20" fontWeight="800">太</text>
            <FlowArrow x1="244" y1="49" x2="268" y2="49" gold />
            <NodeBox x={270} y={22} w={156} h={54} topText="好了 / 贵 / 喜欢" subText="Tính từ / Tâm lý" filled />
            <FlowArrow x1="428" y1="49" x2="452" y2="49" gold />
            <rect x="454" y="20" width="80" height="58" rx="10" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="494" y="55" textAnchor="middle" fill={NAVY} fontSize="20" fontWeight="800">了！</text>
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Khẳng định luôn đi cặp 太…了 · Phủ định dùng 不太 + Adj (bỏ 了): 不太贵
            </text>
          </svg>
        ),
      };

    case 'g18_yidianr_youdianr':
      return {
        caption: 'So sánh vị trí & sắc thái: V + 一点儿 + Danh từ (một chút) vs 有点儿 + Tính từ (hơi… chê nhẹ)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="143" y="38" textAnchor="middle" fill={GOLD} fontSize="13" fontWeight="800">一点儿 (Đứng SAU V / Adj)</text>
            <text x="143" y="61" textAnchor="middle" fill={IVORY} fontSize="13" fontWeight="700">喝 + 一点儿 + 水</text>
            <text x="143" y="83" textAnchor="middle" fill="#CBD5E1" fontSize="10">Lượng nhỏ trung tính (Uống chút nước)</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={GOLD} strokeWidth={2.2} />
            <text x="417" y="38" textAnchor="middle" fill={NAVY} fontSize="13" fontWeight="800">有点儿 (Đứng TRƯỚC Adj)</text>
            <text x="417" y="61" textAnchor="middle" fill={NAVY} fontSize="13" fontWeight="700">有点儿 + 贵 / 累</text>
            <text x="417" y="83" textAnchor="middle" fill="#475569" fontSize="10">Hơi (không hài lòng nhẹ: Hơi đắt)</text>
          </svg>
        ),
      };

    case 'g19_separable_verbs':
      return {
        caption: 'Động từ ly hợp (帮忙, 吃饭, 睡觉, 上网): Tách đôi để chèn người hoặc số lượng vào giữa',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={24} y={20} w={116} h={54} topText="帮 / 睡 / 吃" subText="Âm tiết 1 (Động)" filled />
            <FlowArrow x1="142" y1="47" x2="170" y2="47" gold />
            <NodeBox x={172} y={20} w={216} h={54} topText="我 · 一会儿 · 两个小时" subText="Chèn Người / Thời lượng / 了" goldStroke />
            <FlowArrow x1="390" y1="47" x2="418" y2="47" gold />
            <NodeBox x={420} y={20} w={116} h={54} topText="忙 / 觉 / 饭" subText="Âm tiết 2 (Danh)" filled />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Cấm đặt tân ngữ phía sau (không nói 帮忙我) → Chèn vào giữa: 帮我一个忙
            </text>
          </svg>
        ),
      };

    case 'g20_location_words':
      return {
        caption: 'Phương vị từ (上, 下, 里, 外, 前面, 后面…): Luôn đặt SAU danh từ làm mốc',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={20} y={22} w={122} h={54} topText="Sự vật A · 书" subText="Vật cần tìm" filled />
            <circle cx="176" cy="49" r="20" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="176" y="55" textAnchor="middle" fill={NAVY} fontSize="16" fontWeight="800">在</text>
            <NodeBox x={210} y={22} w={146} h={54} topText="Vật mốc B · 桌子" subText="Đứng trước hướng" />
            <FlowArrow x1="358" y1="49" x2="384" y2="49" gold />
            <NodeBox x={386} y={22} w={154} h={54} topText="上 / 下面 / 里面" subText="Phương vị từ (Đặt sau)" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Ngược tiếng Việt ("trên bàn") → Tiếng Trung nói: "bàn + trên" (桌子上)
            </text>
          </svg>
        ),
      };

    case 'g21_serial_verbs':
      return {
        caption: 'Câu liên động: Đi đâu (去/来 + Nơi) rồi làm gì (Động từ 2) nối liền không dùng "để"',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={18} y={22} w={92} h={54} topText="S · 我" subText="Chủ ngữ" />
            <FlowArrow x1="112" y1="49" x2="132" y2="49" gold />
            <NodeBox x={134} y={22} w={116} h={54} topText="V1 · 去 / 来" subText="Hướng di chuyển" filled />
            <FlowArrow x1="252" y1="49" x2="272" y2="49" gold />
            <NodeBox x={274} y={22} w={116} h={54} topText="Địa điểm" subText="商店 / 学校" goldStroke />
            <FlowArrow x1="392" y1="49" x2="412" y2="49" gold />
            <NodeBox x={414} y={22} w={128} h={54} topText="V2 · 买水果" subText="Mục đích làm gì" filled />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              V1 (去/来) đến địa điểm trước → V2 thực hiện mục đích sau (Không thêm từ nối)
            </text>
          </svg>
        ),
      };

    case 'g22_qing_ba':
      return {
        caption: 'Giao tiếp lịch sự: 请 (mời/xin vui lòng) mở đầu câu · 吧 (nhé/đi thôi) làm mềm cuối câu',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="143" y="38" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="800">1. Mời / Nhờ lịch sự (请 + V)</text>
            <text x="143" y="61" textAnchor="middle" fill={IVORY} fontSize="14" fontWeight="700">请 进！ · 请 喝茶！</text>
            <text x="143" y="83" textAnchor="middle" fill="#CBD5E1" fontSize="10">请 đứng đầu câu mệnh lệnh lịch sự</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={GOLD} strokeWidth={2.2} />
            <text x="417" y="38" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">2. Rủ rê nhẹ nhàng (…吧)</text>
            <text x="417" y="61" textAnchor="middle" fill={NAVY} fontSize="14" fontWeight="700">我们回家 吧！</text>
            <text x="417" y="83" textAnchor="middle" fill="#475569" fontSize="10">吧 đặt cuối câu (= nhé / đi thôi)</text>
          </svg>
        ),
      };

    case 'g23_de_complement':
      return {
        caption: 'Bổ ngữ trình độ 得 (de): Đánh giá mức độ động tác (Lặp lại Động từ nếu có Tân ngữ)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={20} y={22} w={162} h={54} topText="(说汉语) 说" subText="Động từ (Lặp nếu có O)" filled />
            <circle cx="222" cy="49" r="23" fill={GOLD} stroke={NAVY} strokeWidth="2.2" />
            <text x="222" y="56" textAnchor="middle" fill={NAVY} fontSize="20" fontWeight="800">得</text>
            <line x1="184" y1="49" x2="197" y2="49" stroke={NAVY} strokeWidth="2" />
            <FlowArrow x1="247" y1="49" x2="274" y2="49" gold />
            <NodeBox x={276} y={22} w={262} h={54} topText="很好 / 很快 / 很流利" subText="Đánh giá trình độ (Bắt buộc sau 得)" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Mẫu chuẩn: 他说汉语说得很好 (Tuyệt đối không viết 他说汉语得很好)
            </text>
          </svg>
        ),
      };

    case 'g24_le_jiu':
      return {
        caption: 'Chuỗi 2 hành động liên hoàn: V1 + 了 + O1 (làm xong việc 1) + 就 + V2 + O2 (thì làm ngay việc 2)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={18} y={22} w={190} h={54} topText="V1 + 了 + O1" subText="吃 了 晚饭 (Xong việc 1)" filled />
            <FlowArrow x1="210" y1="49" x2="236" y2="49" gold />
            <circle cx="268" cy="49" r="26" fill={GOLD} stroke={NAVY} strokeWidth="2.2" />
            <text x="268" y="48" textAnchor="middle" fill={NAVY} fontSize="18" fontWeight="800">就</text>
            <text x="268" y="64" textAnchor="middle" fill={NAVY} fontSize="9" fontWeight="700">(Thì liền)</text>
            <FlowArrow x1="296" y1="49" x2="322" y2="49" gold />
            <NodeBox x={324} y={22} w={218} h={54} topText="V2 + O2 · 去散步" subText="Hành động nối tiếp ngay sau" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              了 đứng sau V1 chốt hoàn thành → 就 dẫn ngay sang V2 (Không cần nhắc lại chủ ngữ)
            </text>
          </svg>
        ),
      };

    case 'g25_ba_sentence':
      return {
        caption: 'Câu chữ 把 (bǎ): Đưa đối tượng xác định lên TRƯỚC động từ để nhấn mạnh sự xử lý / kết quả',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={16} y={22} w={84} h={54} topText="S · 请你" subText="Chủ thể" />
            <FlowArrow x1="102" y1="49" x2="120" y2="49" gold />
            <rect x="122" y="20" width="52" height="58" rx="10" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="148" y="55" textAnchor="middle" fill={NAVY} fontSize="20" fontWeight="800">把</text>
            <FlowArrow x1="176" y1="49" x2="194" y2="49" gold />
            <NodeBox x={196} y={22} w={138} h={54} topText="O xác định · 门" subText="Đối tượng tác động" filled />
            <FlowArrow x1="336" y1="49" x2="354" y2="49" gold />
            <NodeBox x={356} y={22} w={188} h={54} topText="V + Kết quả · 关上" subText="Bắt buộc có kết quả / vị trí" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Sau động từ trong câu 把 KHÔNG được đứng trơ — Phải kèm 了 / 上 / 给… / 在…
            </text>
          </svg>
        ),
      };

    case 'sandhi-t3':
      return {
        caption: 'Biểu đồ cao độ: Khi 2 Thanh 3 đứng liền nhau, âm thứ nhất chuyển sang Thanh 2 (đi lên)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={26} y={24} w={175} h={54} topText="你 (nǐ) + 好 (hǎo)" subText="Gốc: Thanh 3 + Thanh 3" />
            <FlowArrow x1="204" y1="51" x2="244" y2="51" gold />
            <NodeBox x={248} y={24} w={132} h={54} topText="ní (Thanh 2 ↗)" subText="Lên cao nhẹ" goldStroke />
            <FlowArrow x1="382" y1="51" x2="404" y2="51" gold />
            <NodeBox x={406} y={24} w={128} h={54} topText="hǎo (Thanh 3 ↘↗)" subText="Giữ nguyên" filled />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Chữ viết Pinyin vẫn ghi nǐ hǎo, nhưng khi phát âm đọc ní hǎo
            </text>
          </svg>
        ),
      };

    case 'sandhi-yi':
      return {
        caption: 'Quy tắc biến điệu 一 (yī): Độc lập/Số đếm giữ yī · Trước T4 đọc yí · Trước T1,2,3 đọc yì',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={14} y={16} width={166} height={84} rx={10} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.6} />
            <text x="97" y="38" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">Số đếm / Độc lập</text>
            <text x="97" y="61" textAnchor="middle" fill={NAVY} fontSize="15" fontWeight="800">第一 (dì-yī)</text>
            <text x="97" y="82" textAnchor="middle" fill="#475569" fontSize="10">Giữ nguyên Thanh 1 (yī)</text>

            <rect x={196} y={16} width={168} height={84} rx={10} fill={NAVY} />
            <text x="280" y="38" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="800">Trước Thanh 4 (Đổi T2)</text>
            <text x="280" y="61" textAnchor="middle" fill={IVORY} fontSize="14" fontWeight="800">一个 · 一样 · 一定</text>
            <text x="280" y="82" textAnchor="middle" fill={GOLD} fontSize="10">Đọc thành yí (yí gè)</text>

            <rect x={380} y={16} width={166} height={84} rx={10} fill={GOLD} />
            <text x="463" y="38" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">Trước T1, 2, 3 (Đổi T4)</text>
            <text x="463" y="61" textAnchor="middle" fill={NAVY} fontSize="14" fontWeight="800">一天 · 一年 · 一起</text>
            <text x="463" y="82" textAnchor="middle" fill={NAVY} fontSize="10">Đọc thành yì (yì tiān)</text>
          </svg>
        ),
      };

    case 'sandhi-bu':
      return {
        caption: 'Quy tắc biến điệu 不: Trước Thanh 4 (huyền nặng) bắt buộc đổi thành bú (dấu sắc)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.6} />
            <text x="143" y="38" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">Trước Thanh 1, 2, 3</text>
            <text x="143" y="61" textAnchor="middle" fill={NAVY} fontSize="15" fontWeight="800">不吃 · 不忙 · 不好</text>
            <text x="143" y="82" textAnchor="middle" fill="#475569" fontSize="10">Giữ nguyên đọc là bù</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="417" y="38" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="800">Trước Thanh 4 (Đổi thanh 2)</text>
            <text x="417" y="61" textAnchor="middle" fill={IVORY} fontSize="15" fontWeight="800">不去 (bú qù) · 不是 (bú shì)</text>
            <text x="417" y="82" textAnchor="middle" fill={GOLD} fontSize="10">Đọc vút lên thành bú</text>
          </svg>
        ),
      };

    default:
      return {
        caption: 'Sơ đồ trực quan cấu trúc câu HSK 1 (Chuẩn HSK 3.0)',
        svg: (
          <svg viewBox="0 0 560 100" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="100" rx="12" fill={IVORY} />
            <NodeBox x={40} y={22} w={140} h={52} topText="Chủ ngữ (S)" filled />
            <FlowArrow x1="184" y1="48" x2="212" y2="48" gold />
            <NodeBox x={214} y={22} w={140} h={52} topText="Cấu trúc Trọng tâm" goldStroke />
            <FlowArrow x1="358" y1="48" x2="386" y2="48" gold />
            <NodeBox x={388} y={22} w={132} h={52} topText="Vị ngữ / Tân ngữ" filled />
          </svg>
        ),
      };
  }
}

export function GrammarIllustrationFrame({
  grammarKey,
  customIllustration,
  compact = false,
}: GrammarIllustrationFrameProps) {
  const activeCustom =
    customIllustration && customIllustration.is_active && customIllustration.image_url
      ? customIllustration
      : null;
  const fallbackDiagram = renderGrammarSvg(grammarKey);

  return (
    <div
      className={`overflow-hidden rounded-xl border border-[#D4AF37]/50 bg-[var(--bg-surface)] ${
        compact ? 'p-3' : 'p-3.5 sm:p-4'
      }`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F294A] dark:text-[#D4AF37]">
          <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
          <span>Minh Họa Trực Quan &amp; Sơ Đồ Ngữ Cảnh</span>
        </p>
        <span className="text-[10px] font-semibold text-[var(--text-muted)]">
          {activeCustom ? 'Ảnh minh họa biên tập' : 'Sơ đồ 2 màu trực quan'}
        </span>
      </div>

      {activeCustom ? (
        <div className="overflow-hidden rounded-xl border border-[#D4AF37]/40 bg-[#FAF8F5]">
          <img
            src={activeCustom.image_url}
            alt={activeCustom.title || `Minh họa cấu trúc ${grammarKey}`}
            loading="lazy"
            className={`w-full object-contain ${compact ? 'max-h-48' : 'max-h-64'}`}
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#D4AF37]/35 bg-[#FAF8F5]">
          {fallbackDiagram.svg}
        </div>
      )}

      <p className="mt-2 text-[11px] font-medium leading-snug text-[var(--text-muted)]">
        {fallbackDiagram.caption}
      </p>
    </div>
  );
}
