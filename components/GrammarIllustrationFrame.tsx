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
    case 'g-01':
      return {
        caption: 'Thứ tự bất biến: Thời gian & Địa điểm luôn đứng TRƯỚC Động từ',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={14} y={24} w={86} h={56} topText="S · 我" subText="Chủ ngữ" filled />
            <FlowArrow x1={102} y1={52} x2={120} y2={52} gold />
            <NodeBox x={122} y={24} w={92} h={56} topText="T · 明天" subText="Thời gian" goldStroke />
            <FlowArrow x1={216} y1={52} x2={234} y2={52} gold />
            <NodeBox x={236} y={24} w={98} h={56} topText="P · 在公司" subText="Địa điểm" goldStroke />
            <FlowArrow x1={336} y1={52} x2={354} y2={52} gold />
            <NodeBox x={356} y={24} w={84} h={56} topText="V · 开" subText="Động từ" filled />
            <FlowArrow x1={442} y1={52} x2={460} y2={52} gold />
            <NodeBox x={462} y={24} w={84} h={56} topText="O · 会" subText="Tân ngữ" />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              S → T → P → V → O (Không đẩy Thời gian / Nơi chốn ra cuối câu)
            </text>
          </svg>
        ),
      };

    case 'g-02':
      return {
        caption: 'Phép cân bằng A = B bằng động từ 是 (shì) — Không dùng cho Tính từ',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={28} y={22} w={145} h={56} topText="Danh từ A · 我" subText="Chủ thể" filled />
            <circle cx="280" cy="50" r="27" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="280" y="48" textAnchor="middle" fill={NAVY} fontSize="18" fontWeight="800">是</text>
            <text x="280" y="64" textAnchor="middle" fill={NAVY} fontSize="10" fontWeight="700">(= Là)</text>
            <line x1="175" y1="50" x2="250" y2="50" stroke={NAVY} strokeWidth="2" strokeDasharray="4 3" />
            <line x1="310" y1="50" x2="385" y2="50" stroke={NAVY} strokeWidth="2" strokeDasharray="4 3" />
            <NodeBox x={387} y={22} w={145} h={56} topText="Danh từ B · 老师" subText="Định danh / Nghề" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Phủ định dùng 不是 (bú shì) · Cấm ghép 是 + Tính từ
            </text>
          </svg>
        ),
      };

    case 'g-03':
      return {
        caption: 'Tính từ tiếng Trung cần 很 (hěn) làm cầu nối, tuyệt đối bỏ 是',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={36} y={24} w={132} h={54} topText="今天" subText="Chủ ngữ" filled />
            <FlowArrow x1={170} y1={51} x2={208} y2={51} gold />
            <rect x={212} y={20} width={136} height={62} rx={12} fill="#FFFFFF" stroke={GOLD} strokeWidth={2.5} />
            <text x="280" y="47" textAnchor="middle" fill={NAVY} fontSize="16" fontWeight="800">很 / 非常 / 不</text>
            <text x="280" y="67" textAnchor="middle" fill="#92400E" fontSize="10" fontWeight="700">Cầu nối bắt buộc (Bỏ 是)</text>
            <FlowArrow x1={350} y1={51} x2={388} y2={51} gold />
            <NodeBox x={392} y={24} w={132} h={54} topText="热 · Lắm / Nóng" subText="Tính từ" filled />
            <text x="280" y="103" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Đứng một mình mà thiếu 很 sẽ mang nghĩa so sánh ngầm
            </text>
          </svg>
        ),
      };

    case 'g-04':
      return {
        caption: 'Hai vai trò của 在: Định vị ở nơi chốn (Đứng cuối) vs Làm nền cho hành động (Trước V)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={14} width={254} height={88} rx={10} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.6} />
            <text x="143" y="34" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="800">1. Chỉ vị trí (在 là Động từ chính)</text>
            <circle cx="72" cy="64" r="14" fill={NAVY} />
            <text x="72" y="68" textAnchor="middle" fill={IVORY} fontSize="11" fontWeight="700">我</text>
            <FlowArrow x1="88" y1="64" x2="122" y2="64" gold />
            <rect x="124" y="47" width="128" height="34" rx="8" fill={GOLD} />
            <text x="188" y="68" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">在学校 (Ở trường)</text>

            <rect x={290} y={14} width={254} height={88} rx={10} fill="#FFFFFF" stroke={GOLD} strokeWidth={2} />
            <text x="417" y="34" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="800">2. Chỉ nơi diễn ra hành động</text>
            <rect x="306" y="47" width="112" height="34" rx="8" fill={NAVY} />
            <text x="362" y="68" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="700">在学校</text>
            <FlowArrow x1="420" y1="64" x2="452" y2="64" gold />
            <rect x="454" y="47" width="74" height="34" rx="8" fill={GOLD} />
            <text x="491" y="68" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">学习</text>
          </svg>
        ),
      };

    case 'g-05':
      return {
        caption: 'So sánh điểm xuất phát: 有 (Tồn tại vật gì ở nơi đó) vs 在 (Vật xác định ở đâu)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="143" y="38" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="800">Điểm nhìn NƠI CHỐN → 有</text>
            <text x="143" y="62" textAnchor="middle" fill={IVORY} fontSize="13" fontWeight="700">桌子上 + 有 + 一本书</text>
            <text x="143" y="83" textAnchor="middle" fill="#CBD5E1" fontSize="10">Trên bàn CÓ một quyển sách</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={GOLD} strokeWidth={2.2} />
            <text x="417" y="38" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">Điểm nhìn SỰ VẬT → 在</text>
            <text x="417" y="62" textAnchor="middle" fill={NAVY} fontSize="13" fontWeight="700">那本书 + 在 + 桌子上</text>
            <text x="417" y="83" textAnchor="middle" fill="#475569" fontSize="10">Quyển sách đó Ở trên bàn</text>
          </svg>
        ),
      };

    case 'g-06':
      return {
        caption: 'Ngược chiều tiếng Việt: Định ngữ / Người sở hữu đứng TRƯỚC 的, Danh từ chính đứng SAU',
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
              Mẹo dịch: Gặp chữ 的 hãy đọc ngược từ SAU ra TRƯỚC!
            </text>
          </svg>
        ),
      };

    case 'g-07':
      return {
        caption: 'Biến câu khẳng định thành câu hỏi Có/Không chỉ bằng hạt nhân 吗 ở cuối câu',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={32} y={22} w={280} h={56} topText="Câu trần thuật · 你喝茶" subText="Giữ nguyên trật tự không đảo ngữ" filled />
            <text x="336" y="56" textAnchor="middle" fill={NAVY} fontSize="20" fontWeight="800">+</text>
            <rect x={360} y={20} width={166} height={60} rx={12} fill={GOLD} stroke={NAVY} strokeWidth={2} />
            <text x="443" y="52" textAnchor="middle" fill={NAVY} fontSize="20" fontWeight="800">吗 ？</text>
            <text x="443" y="70" textAnchor="middle" fill={NAVY} fontSize="10" fontWeight="700">Thanh nhẹ (ma)</text>
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Không dùng 吗 nếu câu đã có 什么, 谁, 哪儿 hoặc V 不 V
            </text>
          </svg>
        ),
      };

    case 'g-08':
      return {
        caption: 'Đặt 2 cực Khẳng định & Phủ định cạnh nhau để hỏi — Tự động không thêm 吗',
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

    case 'g-09':
      return {
        caption: 'Trợ từ 呢: Hỏi ngược nhanh rút gọn hoặc nhấn mạnh hành động đang diễn ra',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.6} />
            <text x="143" y="38" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="800">1. Hỏi ngược rút gọn bối cảnh</text>
            <text x="143" y="61" textAnchor="middle" fill={NAVY} fontSize="15" fontWeight="800">我很好，你 呢？</text>
            <text x="143" y="82" textAnchor="middle" fill="#475569" fontSize="10">Còn bạn thì sao? (A + 呢？)</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="417" y="38" textAnchor="middle" fill={GOLD} fontSize="11" fontWeight="800">2. Hỏi vị trí / Đang diễn ra</text>
            <text x="417" y="61" textAnchor="middle" fill={IVORY} fontSize="15" fontWeight="800">我的手机 呢？</text>
            <text x="417" y="82" textAnchor="middle" fill="#CBD5E1" fontSize="10">Điện thoại của tôi đâu rồi?</text>
          </svg>
        ),
      };

    case 'g-10':
      return {
        caption: 'Trợ từ ngữ khí 吧 làm mềm câu cầu khiến thành lời rủ rê hoặc phỏng đoán nhẹ',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={28} y={22} w={250} h={54} topText="我们走 / 今天很冷" subText="Đề nghị hoặc Suy đoán" filled />
            <FlowArrow x1="280" y1="49" x2="318" y2="49" gold />
            <rect x="322" y="20" width="84" height="58" rx="12" fill={GOLD} stroke={NAVY} strokeWidth={2} />
            <text x="364" y="55" textAnchor="middle" fill={NAVY} fontSize="22" fontWeight="800">吧</text>
            <FlowArrow x1="408" y1="49" x2="434" y2="49" gold />
            <NodeBox x={436} y={22} w={98} h={54} topText="Đi nhé!" subText="Nhẹ nhàng" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Tương đương "nhé / đi / chắc là vậy" trong tiếng Việt
            </text>
          </svg>
        ),
      };

    case 'g-11':
      return {
        caption: 'Thế thẳng Đại từ nghi vấn vào đúng vị trí câu trả lời — KHÔNG đảo lên đầu câu',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={24} y={14} w={132} h={42} topText="你去" subText="Câu hỏi" filled />
            <FlowArrow x1="158" y1="35" x2="184" y2="35" gold />
            <NodeBox x={186} y={14} w={172} h={42} topText="哪儿？ (Ở đâu)" subText="Giữ nguyên vị trí" goldStroke />
            <NodeBox x={24} y={64} w={132} h={42} topText="我去" subText="Câu trả lời" />
            <FlowArrow x1="158" y1="85" x2="184" y2="85" gold />
            <NodeBox x={186} y={64} w={172} h={42} topText="学校。 (Trường học)" subText="Khớp 1-1 vị trí" filled />
            <rect x={378} y={14} width={162} height={92} rx={10} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.5} />
            <text x="459" y="38" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="800">Bộ 4 hay gặp</text>
            <text x="459" y="57" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">什么 (gì) · 谁 (ai)</text>
            <text x="459" y="75" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">哪 (nào) · 哪儿 (đâu)</text>
            <text x="459" y="94" textAnchor="middle" fill="#92400E" fontSize="10" fontWeight="700">Thẳng hàng 1-1</text>
          </svg>
        ),
      };

    case 'g-12':
      return {
        caption: 'Thước đo số lượng: 几 hỏi số ước lượng nhỏ (< 10) vs 多少 hỏi mọi số lượng / giá tiền',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.8} />
            <text x="143" y="38" textAnchor="middle" fill={NAVY} fontSize="14" fontWeight="800">几 (jǐ) · Nhỏ (&lt; 10)</text>
            <text x="143" y="58" textAnchor="middle" fill="#92400E" fontSize="11" fontWeight="700">Bắt buộc + Lượng từ + Danh từ</text>
            <text x="143" y="80" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="700">几口人？ · 几点？</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="417" y="38" textAnchor="middle" fill={GOLD} fontSize="14" fontWeight="800">多少 (duōshao) · Mọi số</text>
            <text x="417" y="58" textAnchor="middle" fill={IVORY} fontSize="11" fontWeight="700">Có thể bỏ Lượng từ (tiền, đông)</text>
            <text x="417" y="80" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="700">多少钱？ · 多少学生？</text>
          </svg>
        ),
      };

    case 'g-13':
      return {
        caption: 'Cầu nối bắt buộc giữa Số đếm / 这 / 那 với Danh từ: Lượng từ phân theo hình dáng',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={20} y={16} w={118} h={48} topText="Số / 这 / 那" subText="两 · 三 · 这" filled />
            <FlowArrow x1="140" y1="40" x2="164" y2="40" gold />
            <NodeBox x={166} y={16} w={196} h={48} topText="Lượng từ (Bắt buộc)" subText="个 · 本 · 件 · 张 · 杯 · 辆" goldStroke />
            <FlowArrow x1="364" y1="40" x2="388" y2="40" gold />
            <NodeBox x={390} y={16} w={150} h={48} topText="Danh từ" subText="人 · 书 · 衣服 · 桌子" filled />
            <text x="280" y="92" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Quy tắc hình dáng: 本 (sách) · 件 (áo) · 张 (mặt phẳng) · 杯 (cốc) · 辆 (xe)
            </text>
          </svg>
        ),
      };

    case 'g-14':
      return {
        caption: 'Hai vị trí của 了 (le): Sau Động từ = hoàn thành; Cuối câu = trạng thái mới',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="143" y="38" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="800">1. Đứng sau Động từ (V + 了)</text>
            <text x="143" y="61" textAnchor="middle" fill={IVORY} fontSize="14" fontWeight="700">我买 了 一本书</text>
            <text x="143" y="83" textAnchor="middle" fill="#CBD5E1" fontSize="10">Hành động đã hoàn thành</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={GOLD} strokeWidth={2.2} />
            <text x="417" y="38" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">2. Đứng cuối câu (…了)</text>
            <text x="417" y="61" textAnchor="middle" fill={NAVY} fontSize="14" fontWeight="700">下雨 了！ (Trời mưa rồi)</text>
            <text x="417" y="83" textAnchor="middle" fill="#475569" fontSize="10">Phủ định bỏ 了, dùng 没 (没有)</text>
          </svg>
        ),
      };

    case 'g-15':
      return {
        caption: 'Khung thời gian đã hoàn tất tính tới mốc hiện tại: 已经 + [Hành động/Trạng thái] + 了',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <line x1="40" y1="62" x2="520" y2="62" stroke={NAVY} strokeWidth="2.5" />
            <circle cx="110" cy="62" r="8" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <circle cx="380" cy="62" r="10" fill={NAVY} stroke={GOLD} strokeWidth="2.5" />
            <rect x="52" y="16" width="122" height="32" rx="8" fill={GOLD} />
            <text x="113" y="36" textAnchor="middle" fill={NAVY} fontSize="13" fontWeight="800">已经 (Đã)</text>
            <rect x="194" y="16" width="164" height="32" rx="8" fill="#FFFFFF" stroke={NAVY} strokeWidth="1.6" />
            <text x="276" y="36" textAnchor="middle" fill={NAVY} fontSize="13" fontWeight="700">晚上十点 / 准备</text>
            <rect x="378" y="16" width="112" height="32" rx="8" fill={NAVY} />
            <text x="434" y="36" textAnchor="middle" fill={GOLD} fontSize="13" fontWeight="800">了 (Rồi)</text>
            <text x="280" y="96" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Cặp 已经……了 luôn đóng khung trước &amp; sau để nhấn mạnh mốc đã xong
            </text>
          </svg>
        ),
      };

    case 'g-16':
      return {
        caption: 'Phó từ 也 (cũng) & 都 (đều) bắt buộc đứng TRƯỚC Động từ / Tính từ (Trước 不)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={24} y={22} w={118} h={54} topText="我们" subText="Chủ ngữ" />
            <FlowArrow x1="144" y1="49" x2="168" y2="49" gold />
            <NodeBox x={170} y={22} w={118} h={54} topText="也 · 都" subText="Phó từ (Đứng trước)" goldStroke />
            <FlowArrow x1="290" y1="49" x2="314" y2="49" gold />
            <NodeBox x={316} y={22} w={218} h={54} topText="喜欢学汉语" subText="Động từ / Tính từ" filled />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Thứ tự khi đi chung: Chủ ngữ + 也 + 都 + Động từ (Chúng tôi cũng đều…)
            </text>
          </svg>
        ),
      };

    case 'g-17':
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

    case 'g-18':
      return {
        caption: 'Câu liên động: Đi đâu (去/来 + Nơi) rồi làm gì (Động từ 2) nối liền không dùng "để"',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={18} y={22} w={92} h={54} topText="S · 我" subText="Chủ ngữ" />
            <FlowArrow x1="112" y1="49" x2="132" y2="49" gold />
            <NodeBox x={134} y={22} w={116} h={54} topText="V1 · 去 / 来" subText="Hướng chuyển động" filled />
            <FlowArrow x1="252" y1="49" x2="272" y2="49" gold />
            <NodeBox x={274} y={22} w={116} h={54} topText="Địa điểm" subText="图书馆 / 医院" goldStroke />
            <FlowArrow x1="392" y1="49" x2="412" y2="49" gold />
            <NodeBox x={414} y={22} w={128} h={54} topText="V2 · 看书" subText="Mục đích làm gì" filled />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              V1 (去/来) đến địa điểm trước → V2 thực hiện mục đích sau
            </text>
          </svg>
        ),
      };

    case 'g-19':
      return {
        caption: 'Hướng tác động bằng giới từ 给 (cho ai) & 跟 (cùng với ai) đặt TRƯỚC Động từ chính',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={22} y={22} w={92} h={54} topText="S · 我" subText="Chủ thể" filled />
            <FlowArrow x1="116" y1="49" x2="140" y2="49" gold />
            <NodeBox x={142} y={22} w={164} h={54} topText="给 / 跟 + 朋友" subText="Cho / Cùng với (Trước V)" goldStroke />
            <FlowArrow x1="308" y1="49" x2="332" y2="49" gold />
            <NodeBox x={334} y={22} w={204} h={54} topText="打电话 / 一起去" subText="Hành động chính" filled />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Không nói "打电话给你" theo tiếng Việt — Đưa 给/跟 + Người ra trước Động từ!
            </text>
          </svg>
        ),
      };

    case 'g-20':
      return {
        caption: 'Khung tiêu điểm quá khứ 是……的: Đóng khung Thời gian, Địa điểm hoặc Phương thức',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={18} y={22} w={92} h={54} topText="S · 他" subText="Chủ ngữ" />
            <rect x="128" y="20" width="52" height="58" rx="10" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="154" y="55" textAnchor="middle" fill={NAVY} fontSize="20" fontWeight="800">是</text>
            <NodeBox x="194" y={22} w={174} h={54} topText="昨天 / 坐飞机" subText="Thông tin được nhấn mạnh" filled />
            <NodeBox x="380" y={22} w={94} h={54} topText="来" subText="Động từ" />
            <rect x="486" y="20" width="52" height="58" rx="10" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="512" y="55" textAnchor="middle" fill={NAVY} fontSize="20" fontWeight="800">的</text>
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Khung [是 … 的] khóa chặt chi tiết Thời gian / Địa điểm / Cách thức đã xảy ra
            </text>
          </svg>
        ),
      };

    case 'g-21':
      return {
        caption: 'Cán cân so sánh hơn A 比 B: Đặt Tính từ trực tiếp, tuyệt đối không chen 很',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={20} y={22} w={116} h={54} topText="A · 今天" subText="Đối tượng chính" filled />
            <circle cx="170" cy="49" r="21" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="170" y="55" textAnchor="middle" fill={NAVY} fontSize="18" fontWeight="800">比</text>
            <NodeBox x={204} y={22} w={116} h={54} topText="B · 昨天" subText="Mốc đối chiếu" />
            <FlowArrow x1="322" y1="49" x2="346" y2="49" gold />
            <NodeBox x={348} y={22} w={192} h={54} topText="暖和 + 一点儿" subText="Adj + Mức độ (Cấm 很)" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Mức độ hơn nhẹ/nhiều đặt SAU tính từ: 一点儿 (chút) / 得多 (nhiều)
            </text>
          </svg>
        ),
      };

    case 'g-22':
      return {
        caption: 'Khung tiếp diễn 正在 / 在 + Động từ + 呢: Diễn tả hành động đang xảy ra ngay lúc nói',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={20} y={22} w={92} h={54} topText="我" subText="Chủ ngữ" />
            <FlowArrow x1="114" y1="49" x2="138" y2="49" gold />
            <NodeBox x={140} y={22} w={116} h={54} topText="正在 / 在" subText="Đang…" goldStroke />
            <FlowArrow x1="258" y1="49" x2="282" y2="49" gold />
            <NodeBox x={284} y={22} w={154} h={54} topText="听音乐" subText="Hành động tiếp diễn" filled />
            <FlowArrow x1="440" y1="49" x2="464" y2="49" gold />
            <rect x="466" y="22" width="72" height="54" rx="10" fill={GOLD} stroke={NAVY} strokeWidth="2" />
            <text x="502" y="55" textAnchor="middle" fill={NAVY} fontSize="18" fontWeight="800">呢</text>
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Phủ định đang không làm gì dùng 没(有) + 在 + V
            </text>
          </svg>
        ),
      };

    case 'g-23':
      return {
        caption: 'Bổ ngữ trình độ 得 (de): Đánh giá mức độ động tác (Chú ý lặp lại Động từ nếu có Tân ngữ)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <NodeBox x={20} y={22} w={162} h={54} topText="(说汉语) 说" subText="Động từ (Lặp nếu có O)" filled />
            <circle cx="222" cy="49" r="23" fill={GOLD} stroke={NAVY} strokeWidth="2.2" />
            <text x="222" y="56" textAnchor="middle" fill={NAVY} fontSize="20" fontWeight="800">得</text>
            <line x1="184" y1="49" x2="197" y2="49" stroke={NAVY} strokeWidth="2" />
            <FlowArrow x1="247" y1="49" x2="274" y2="49" gold />
            <NodeBox x={276} y={22} w={262} h={54} topText="很好 / 很快 / 怎么样？" subText="Đánh giá trình độ (Bắt buộc sau 得)" goldStroke />
            <text x="280" y="102" textAnchor="middle" fill={NAVY} fontSize="11" fontWeight="700">
              Mẫu chuẩn: 他写汉字写得很好 (Anh ấy viết chữ Hán rất đẹp)
            </text>
          </svg>
        ),
      };

    case 'g-24':
      return {
        caption: 'Hai cặp liên từ ghép câu: Nhân–Quả (因为…所以…) và Nhượng bộ (虽然…但是…)',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={14} width={254} height={88} rx={10} fill={NAVY} />
            <text x="143" y="36" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="800">Nguyên nhân → Kết quả</text>
            <text x="143" y="60" textAnchor="middle" fill={IVORY} fontSize="14" fontWeight="700">因为… ，所以…</text>
            <text x="143" y="83" textAnchor="middle" fill="#CBD5E1" fontSize="10">Vì … nên … (Học kèm đủ cặp)</text>

            <rect x={290} y={14} width={254} height={88} rx={10} fill="#FFFFFF" stroke={GOLD} strokeWidth={2.2} />
            <text x="417" y="36" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">Nhượng bộ ↔ Đối lập</text>
            <text x="417" y="60" textAnchor="middle" fill={NAVY} fontSize="14" fontWeight="700">虽然… ，但是…</text>
            <text x="417" y="83" textAnchor="middle" fill="#475569" fontSize="10">Tuy … nhưng … (Cấm ghép chung)</text>
          </svg>
        ),
      };

    case 'g-25':
      return {
        caption: 'Hai nét tự nhiên bản xứ: Song song 又…又… (Vừa…vừa…) & Làm nhanh nhẹ nhàng V + 一下',
        svg: (
          <svg viewBox="0 0 560 116" className="w-full h-auto" aria-hidden="true">
            <rect x="0" y="0" width="560" height="116" rx="12" fill={IVORY} />
            <rect x={16} y={16} width={254} height={84} rx={10} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.8} />
            <text x="143" y="38" textAnchor="middle" fill={NAVY} fontSize="12" fontWeight="800">1. Song song 2 đặc điểm</text>
            <text x="143" y="61" textAnchor="middle" fill={NAVY} fontSize="15" fontWeight="800">又 + 便宜 + 又 + 好吃</text>
            <text x="143" y="82" textAnchor="middle" fill="#475569" fontSize="10">Vừa rẻ vừa ngon</text>

            <rect x={290} y={16} width={254} height={84} rx={10} fill={NAVY} />
            <text x="417" y="38" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="800">2. Hành động nhanh / Thử</text>
            <text x="417" y="61" textAnchor="middle" fill={IVORY} fontSize="15" fontWeight="800">看 一下 / 问 一下</text>
            <text x="417" y="82" textAnchor="middle" fill={GOLD} fontSize="10">Xem một chút / Hỏi một chút</text>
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
