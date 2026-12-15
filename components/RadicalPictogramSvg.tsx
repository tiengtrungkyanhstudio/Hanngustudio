'use client';

import React from 'react';

interface RadicalPictogramSvgProps {
  radicalId: string;
  radicalChar: string;
  className?: string;
}

const NAVY = '#0F294A';
const GOLD = '#D4AF37';

function renderRadicalArtwork(radicalId: string): React.ReactNode {
  switch (radicalId) {
    // 1. 亻 Nhân đứng — Dáng người bước đi
    case 'rad-ren-stand':
      return (
        <>
          <circle cx="48" cy="20" r="8" fill={GOLD} stroke={NAVY} strokeWidth="3" />
          <path
            d="M44 29 C38 38, 30 48, 22 56 M42 35 L42 74 M42 44 L58 55 M42 54 L30 74"
            stroke={NAVY}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M22 44 L36 30" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 4" />
        </>
      );

    // 2. 氵 Thủy — Ba giọt nước chảy
    case 'rad-shui-dots':
      return (
        <>
          <path
            d="M28 18 C32 24, 34 28, 30 32 C26 35, 22 30, 28 18 Z"
            fill={GOLD}
            stroke={NAVY}
            strokeWidth="2.5"
          />
          <path
            d="M24 39 C30 45, 32 50, 26 54 C21 56, 18 50, 24 39 Z"
            fill={GOLD}
            stroke={NAVY}
            strokeWidth="2.5"
          />
          <path
            d="M26 69 C36 62, 46 56, 56 50"
            stroke={NAVY}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M42 28 Q52 22 62 28 T76 28 M42 44 Q52 38 62 44 T76 44"
            stroke={NAVY}
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );

    // 3. 火 Hỏa — Ngọn lửa bùng cháy
    case 'rad-huo':
      return (
        <>
          <path
            d="M44 14 C56 30, 62 44, 58 58 C55 68, 48 72, 44 72 C36 72, 28 65, 30 50 C32 36, 40 26, 44 14 Z"
            fill={GOLD}
            fillOpacity="0.35"
            stroke={NAVY}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M44 30 C48 40, 50 50, 44 62 C38 52, 40 40, 44 30 Z"
            fill={GOLD}
            stroke={NAVY}
            strokeWidth="2.5"
          />
          <circle cx="24" cy="40" r="3.5" fill={GOLD} stroke={NAVY} strokeWidth="2" />
          <circle cx="66" cy="36" r="3.5" fill={GOLD} stroke={NAVY} strokeWidth="2" />
          <path d="M24 72 L64 72" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
        </>
      );

    // 4. 宀 Miên — Mái nhà
    case 'rad-mian':
      return (
        <>
          <path d="M44 16 L44 26" stroke={GOLD} strokeWidth="4.5" strokeLinecap="round" />
          <path
            d="M16 44 L44 24 L72 44"
            stroke={NAVY}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M20 44 L20 56 M68 44 L68 56" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <rect
            x="28"
            y="48"
            width="32"
            height="22"
            rx="3"
            fill={GOLD}
            fillOpacity="0.22"
            stroke={NAVY}
            strokeWidth="2.5"
          />
          <path d="M40 70 L40 58 L48 58 L48 70" stroke={NAVY} strokeWidth="2.5" fill="none" />
        </>
      );

    // 5. 扌 Thủ — Bàn tay
    case 'rad-shou-side':
      return (
        <>
          <path
            d="M34 68 L34 42 C34 38, 30 34, 24 38 L24 54 C24 62, 32 70, 42 70 L54 70 C62 70, 66 64, 66 56 L66 32 C66 28, 60 28, 60 33 L60 44 M60 26 C60 20, 52 20, 52 26 L52 44 M52 20 C52 14, 44 14, 44 20 L44 44 M44 24 C44 18, 36 18, 36 24 L36 44"
            fill={GOLD}
            fillOpacity="0.25"
            stroke={NAVY}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M22 46 L68 38" stroke={GOLD} strokeWidth="3" strokeLinecap="round" strokeDasharray="4 4" />
        </>
      );

    // 6. 忄 Tâm đứng — Trái tim cảm xúc
    case 'rad-xin-side':
      return (
        <>
          <path
            d="M44 68 C44 68, 22 54, 22 36 C22 25, 31 20, 39 25 C42 27, 44 30, 44 30 C44 30, 46 27, 49 25 C57 20, 66 25, 66 36 C66 54, 44 68, 44 68 Z"
            fill={GOLD}
            fillOpacity="0.28"
            stroke={NAVY}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M28 45 L37 45 L41 34 L47 54 L51 45 L60 45"
            stroke={NAVY}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </>
      );

    // 7. 日 Nhật — Mặt trời
    case 'rad-ri':
      return (
        <>
          <circle
            cx="44"
            cy="44"
            r="19"
            fill={GOLD}
            fillOpacity="0.35"
            stroke={NAVY}
            strokeWidth="3.5"
          />
          <circle cx="44" cy="44" r="5" fill={NAVY} />
          <path
            d="M44 12 L44 19 M44 69 L44 76 M12 44 L19 44 M69 44 L76 44 M21 21 L26 26 M62 62 L67 67 M67 21 L62 26 M26 62 L21 67"
            stroke={GOLD}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </>
      );

    // 8. 月 Nguyệt — Trăng khuyết
    case 'rad-yue':
      return (
        <>
          <path
            d="M52 16 C34 18, 22 32, 24 50 C26 64, 38 73, 56 71 C43 65, 38 54, 39 42 C40 30, 46 22, 52 16 Z"
            fill={GOLD}
            fillOpacity="0.45"
            stroke={NAVY}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="62" cy="26" r="2.5" fill={GOLD} />
          <circle cx="67" cy="42" r="2" fill={NAVY} />
          <path d="M38 38 L52 38 M38 50 L50 50" stroke={NAVY} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 3" />
        </>
      );

    // 9. 木 Mộc — Cây cối
    case 'rad-mu-tree':
      return (
        <>
          <path d="M44 24 L44 72" stroke={NAVY} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M20 40 L68 40" stroke={NAVY} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M44 40 L24 68 M44 40 L64 68" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="44" cy="24" r="11" fill={GOLD} fillOpacity="0.35" stroke={GOLD} strokeWidth="2.5" />
          <circle cx="28" cy="30" r="8" fill={GOLD} fillOpacity="0.25" stroke={GOLD} strokeWidth="2" />
          <circle cx="60" cy="30" r="8" fill={GOLD} fillOpacity="0.25" stroke={GOLD} strokeWidth="2" />
        </>
      );

    // 10. 口 Khẩu — Cái miệng
    case 'rad-kou':
      return (
        <>
          <path
            d="M22 36 Q44 22 66 36 Q66 64 44 64 Q22 64 22 36 Z"
            fill={GOLD}
            fillOpacity="0.28"
            stroke={NAVY}
            strokeWidth="3.5"
          />
          <path d="M31 44 Q44 52 57 44" stroke={NAVY} strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <path d="M70 30 L78 24 M72 44 L80 44 M70 58 L78 64" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        </>
      );

    // 11. 人 Nhân — Hai chân đứng vững
    case 'rad-ren-full':
      return (
        <>
          <circle cx="44" cy="18" r="8" fill={GOLD} stroke={NAVY} strokeWidth="3" />
          <path d="M44 28 L22 72 M44 38 L66 72" stroke={NAVY} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M18 72 L70 72" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" />
        </>
      );

    // 12. 女 Nữ — Dáng người phụ nữ
    case 'rad-nv':
      return (
        <>
          <circle cx="44" cy="20" r="7.5" fill={GOLD} stroke={NAVY} strokeWidth="3" />
          <path
            d="M42 28 C36 40, 32 50, 56 66 M56 34 C54 50, 42 62, 24 68 M20 42 L68 42"
            stroke={NAVY}
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );

    // 13. 子 Tử — Em bé
    case 'rad-zi':
      return (
        <>
          <circle cx="44" cy="22" r="9" fill={GOLD} fillOpacity="0.45" stroke={NAVY} strokeWidth="3.2" />
          <path
            d="M44 31 L44 66 C44 72, 38 72, 34 68 M22 44 L66 44"
            stroke={NAVY}
            strokeWidth="3.8"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="22" cy="44" r="3" fill={GOLD} />
          <circle cx="66" cy="44" r="3" fill={GOLD} />
        </>
      );

    // 14. 目 Mục — Đôi mắt
    case 'rad-mu-eye':
      return (
        <>
          <path
            d="M14 44 Q44 20 74 44 Q44 68 14 44 Z"
            fill={GOLD}
            fillOpacity="0.22"
            stroke={NAVY}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="44" cy="44" r="10" fill={GOLD} stroke={NAVY} strokeWidth="3" />
          <circle cx="44" cy="44" r="4" fill={NAVY} />
        </>
      );

    // 15. 耳 Nhĩ — Vành tai
    case 'rad-er':
      return (
        <>
          <path
            d="M32 24 C46 14, 62 20, 62 36 C62 48, 52 52, 50 62 C48 70, 38 72, 34 64"
            stroke={NAVY}
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M38 34 C48 30, 52 36, 48 44 C44 50, 42 54, 42 58"
            stroke={GOLD}
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M22 36 L28 38 M20 46 L26 46 M22 56 L28 54" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" />
        </>
      );

    // 16. 足 Túc — Bàn chân bước chạy
    case 'rad-zu':
      return (
        <>
          <rect x="30" y="18" width="20" height="16" rx="4" fill={GOLD} fillOpacity="0.35" stroke={NAVY} strokeWidth="3" />
          <path
            d="M40 34 L40 58 M40 44 L58 44 M28 44 L24 68 M36 58 L64 70"
            stroke={NAVY}
            strokeWidth="3.8"
            strokeLinecap="round"
          />
        </>
      );

    // 17. 讠 Ngôn — Lời nói sóng âm
    case 'rad-yan':
      return (
        <>
          <path
            d="M22 30 H44 V50 H32 L24 58 V50 H22 Z"
            fill={GOLD}
            fillOpacity="0.35"
            stroke={NAVY}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M52 28 Q62 40 52 52 M60 22 Q74 40 60 58"
            stroke={NAVY}
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="33" cy="20" r="3" fill={GOLD} />
        </>
      );

    // 18. 身 Thân — Thân thể con người
    case 'rad-shen':
      return (
        <>
          <circle cx="44" cy="18" r="6" fill={GOLD} stroke={NAVY} strokeWidth="2.8" />
          <path
            d="M34 28 H54 V62 C54 68, 48 70, 44 68 M34 28 V52 M34 38 H54 M34 48 H54 M22 64 L64 38"
            stroke={NAVY}
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );

    // 19. 页 Hiệt — Đầu & trang sách
    case 'rad-ye-head':
      return (
        <>
          <path d="M24 20 H64 M44 20 L40 30" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <rect x="28" y="30" width="32" height="28" rx="3" fill={GOLD} fillOpacity="0.25" stroke={NAVY} strokeWidth="3" />
          <path d="M44 38 V52 M38 60 L26 72 M50 60 L62 72" stroke={NAVY} strokeWidth="3.2" strokeLinecap="round" />
        </>
      );

    // 20. 见 Kiến — Mắt trên chân đi gặp
    case 'rad-jian':
      return (
        <>
          <rect x="28" y="20" width="32" height="26" rx="4" fill={GOLD} fillOpacity="0.28" stroke={NAVY} strokeWidth="3.2" />
          <circle cx="44" cy="33" r="5" fill={NAVY} />
          <path d="M38 46 C36 58, 28 66, 20 70 M50 46 V64 C50 68, 54 70, 62 70 H68" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </>
      );

    // 21. 力 Lực — Cơ bắp cánh tay
    case 'rad-li-power':
      return (
        <>
          <path
            d="M22 32 H62 C62 52, 58 68, 48 70 L42 64 M44 18 C40 42, 32 58, 20 68"
            stroke={NAVY}
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="52" cy="40" r="7" fill={GOLD} fillOpacity="0.45" stroke={GOLD} strokeWidth="2.5" />
        </>
      );

    // 22. 父 Phụ — Đôi tay lao động
    case 'rad-ba-father':
      return (
        <>
          <path d="M34 20 L20 36 M54 20 L68 36" stroke={GOLD} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M56 36 L26 68 M32 36 L62 68" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
        </>
      );

    // 23. 白 Bạch — Tia nắng ban mai
    case 'rad-shi-clan':
      return (
        <>
          <path d="M44 14 L38 26" stroke={GOLD} strokeWidth="4" strokeLinecap="round" />
          <rect x="26" y="26" width="36" height="42" rx="4" fill={GOLD} fillOpacity="0.18" stroke={NAVY} strokeWidth="3.5" />
          <path d="M26 47 H62" stroke={NAVY} strokeWidth="3" />
        </>
      );

    // 24. 山 Sơn — Ba đỉnh núi
    case 'rad-shan':
      return (
        <>
          <path
            d="M14 66 L28 36 L38 52 L44 20 L52 52 L62 34 L74 66 Z"
            fill={GOLD}
            fillOpacity="0.3"
            stroke={NAVY}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path d="M44 20 L38 34 L50 34 Z" fill={GOLD} />
        </>
      );

    // 25. 土 Thổ — Tầng đất & mầm cây
    case 'rad-tu-earth':
      return (
        <>
          <path d="M44 18 V66 M24 42 H64 M16 66 H72" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
          <path d="M44 28 C38 22, 34 22, 34 26 M44 28 C50 22, 54 22, 54 26" stroke={GOLD} strokeWidth="3" strokeLinecap="round" fill="none" />
        </>
      );

    // 26. 钅 Kim — Thỏi kim loại lấp lánh
    case 'rad-jin-metal':
      return (
        <>
          <polygon points="28,66 36,42 54,42 62,66" fill={GOLD} fillOpacity="0.5" stroke={NAVY} strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M44 18 L24 38 M32 34 H58 M32 46 H56" stroke={NAVY} strokeWidth="3" strokeLinecap="round" />
          <path d="M62 20 L64 26 L70 28 L64 30 L62 36 L60 30 L54 28 L60 26 Z" fill={GOLD} />
        </>
      );

    // 27. 雨 Vũ — Mây và hạt mưa
    case 'rad-yu-rain':
      return (
        <>
          <path
            d="M24 36 C18 36, 16 28, 22 24 C25 16, 38 14, 46 20 C54 14, 68 18, 68 28 C72 30, 70 38, 64 38 Z"
            fill={GOLD}
            fillOpacity="0.3"
            stroke={NAVY}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M28 48 L24 58 M40 48 L36 58 M52 48 L48 58 M64 48 L60 58 M34 62 L30 70 M54 62 L50 70"
            stroke={NAVY}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      );

    // 28. 艹 Thảo — Hai chồi cỏ
    case 'rad-cao':
      return (
        <>
          <path d="M16 42 H72" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 20 V56 M56 20 V56" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 30 C24 22, 18 24, 22 32 M56 30 C64 22, 70 24, 66 32" stroke={GOLD} strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M22 66 H66" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" />
        </>
      );

    // 29. 石 Thạch — Tảng đá dưới vách núi
    case 'rad-shi-stone':
      return (
        <>
          <path d="M20 24 H68 M34 24 C30 42, 24 56, 16 66" stroke={NAVY} strokeWidth="3.8" strokeLinecap="round" />
          <polygon points="36,42 64,42 68,66 34,66" fill={GOLD} fillOpacity="0.35" stroke={NAVY} strokeWidth="3.2" strokeLinejoin="round" />
        </>
      );

    // 30. 风 Phong — Cánh buồm & gió thổi
    case 'rad-feng':
      return (
        <>
          <path d="M24 68 C26 46, 26 24, 26 24 H60 C60 44, 64 62, 70 68" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M34 38 C46 34, 52 40, 44 48 C38 54, 44 60, 56 56" stroke={GOLD} strokeWidth="3.2" strokeLinecap="round" fill="none" />
        </>
      );

    // 31. 夕 Tịch — Trăng non hoàng hôn
    case 'rad-xi-evening':
      return (
        <>
          <path d="M44 18 L24 44 M40 28 H62 L32 68" stroke={NAVY} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="44" cy="44" r="4" fill={GOLD} />
          <path d="M18 70 Q44 62 70 70" stroke={GOLD} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </>
      );

    // 32. 米 Mễ — Hạt gạo trắng
    case 'rad-mi-rice':
      return (
        <>
          <path d="M44 18 V70 M20 44 H68 M44 44 L22 66 M44 44 L66 66" stroke={NAVY} strokeWidth="3.2" strokeLinecap="round" />
          <ellipse cx="29" cy="29" rx="4" ry="6" transform="rotate(-30 29 29)" fill={GOLD} stroke={NAVY} strokeWidth="2" />
          <ellipse cx="59" cy="29" rx="4" ry="6" transform="rotate(30 59 29)" fill={GOLD} stroke={NAVY} strokeWidth="2" />
        </>
      );

    // 33. 冫 Băng — Tinh thể băng giá
    case 'rad-bing-ice':
      return (
        <>
          <path d="M26 26 L36 34 M24 60 L38 46" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
          <path d="M56 20 V68 M40 34 L72 54 M72 34 L40 54" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        </>
      );

    // 34. 广 Nghiễm — Mái hiên rộng
    case 'rad-guang':
      return (
        <>
          <path d="M46 16 V26 M22 26 H70 M22 26 C22 46, 20 60, 14 70" stroke={NAVY} strokeWidth="3.8" strokeLinecap="round" fill="none" />
          <rect x="34" y="40" width="32" height="26" rx="3" fill={GOLD} fillOpacity="0.28" stroke={NAVY} strokeWidth="2.8" />
        </>
      );

    // 35. 门 Môn — Hai cánh cửa
    case 'rad-men':
      return (
        <>
          <path d="M22 70 V22 H40 V70 M48 70 V22 H66 V70" stroke={NAVY} strokeWidth="3.5" strokeLinejoin="round" fill="none" />
          <circle cx="34" cy="46" r="2.8" fill={GOLD} />
          <circle cx="54" cy="46" r="2.8" fill={GOLD} />
        </>
      );

    // 36. 车 Xa — Xe cộ bánh lăn
    case 'rad-che':
      return (
        <>
          <path d="M22 26 H66 M44 16 V72 M26 52 H66" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="30" cy="60" r="8" fill={GOLD} fillOpacity="0.45" stroke={NAVY} strokeWidth="3" />
          <circle cx="58" cy="60" r="8" fill={GOLD} fillOpacity="0.45" stroke={NAVY} strokeWidth="3" />
        </>
      );

    // 37. 衤 Y — Áo quần
    case 'rad-yi-clothes':
      return (
        <>
          <path
            d="M32 22 L44 30 L56 22 L70 36 L60 44 L56 38 V68 H32 V38 L28 44 L18 36 Z"
            fill={GOLD}
            fillOpacity="0.28"
            stroke={NAVY}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path d="M44 30 V50" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" />
        </>
      );

    // 38. 饣 Thực — Bát cơm & đũa/muỗng
    case 'rad-shi-food':
      return (
        <>
          <path d="M22 44 H66 C64 62, 54 68, 44 68 C34 68, 24 62, 22 44 Z" fill={GOLD} fillOpacity="0.35" stroke={NAVY} strokeWidth="3.2" />
          <path d="M28 42 C32 32, 56 32, 60 42" stroke={NAVY} strokeWidth="2.8" fill="none" />
          <path d="M48 16 L62 40 M58 16 L68 40" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        </>
      );

    // 39. 刂 Đao — Lưỡi dao đứng
    case 'rad-dao-side':
      return (
        <>
          <path
            d="M34 22 V56 M56 16 V64 C56 70, 50 72, 44 66"
            stroke={NAVY}
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M56 16 C64 26, 64 44, 56 54" fill={GOLD} fillOpacity="0.4" stroke={GOLD} strokeWidth="2.5" />
        </>
      );

    // 40. 贝 Bối — Vỏ sò tiền tệ
    case 'rad-bei-shell':
      return (
        <>
          <path
            d="M24 38 C24 22, 64 22, 64 38 C64 56, 54 66, 44 66 C34 66, 24 56, 24 38 Z"
            fill={GOLD}
            fillOpacity="0.32"
            stroke={NAVY}
            strokeWidth="3.2"
          />
          <path d="M44 26 V64 M34 32 L38 62 M54 32 L50 62" stroke={NAVY} strokeWidth="2.2" strokeLinecap="round" />
        </>
      );

    // 41. 巾 Cân — Khăn vải vắt ngang
    case 'rad-jin-towel':
      return (
        <>
          <path d="M44 16 V72 M24 34 H64 V58 M24 34 V58" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <rect x="26" y="34" width="36" height="20" fill={GOLD} fillOpacity="0.26" />
        </>
      );

    // 42. ⺮ Trúc — Nhành lá tre
    case 'rad-zhu-bamboo':
      return (
        <>
          <path d="M30 22 V66 M58 22 V66" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M30 42 H58 M30 30 L18 42 M58 30 L70 42" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        </>
      );

    // 43. 田 Điền — Thửa ruộng 4 ô
    case 'rad-tian-field':
      return (
        <>
          <rect x="22" y="22" width="44" height="44" rx="3" fill={GOLD} fillOpacity="0.22" stroke={NAVY} strokeWidth="3.5" />
          <path d="M44 22 V66 M22 44 H66" stroke={NAVY} strokeWidth="3" />
        </>
      );

    // 44. 尸 Thi — Mái che không gian
    case 'rad-shi-roof':
      return (
        <>
          <path d="M24 22 H64 V40 H24 M24 22 C24 44, 22 58, 16 70" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M32 52 H64" stroke={GOLD} strokeWidth="3" strokeLinecap="round" strokeDasharray="4 4" />
        </>
      );

    // 45. 户 Hộ — Cánh cửa đơn
    case 'rad-hu-door':
      return (
        <>
          <path d="M42 16 L46 22 M26 26 H62 V42 H26 M26 26 C26 48, 24 60, 18 70" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="52" cy="34" r="3" fill={GOLD} />
        </>
      );

    // 46. 心 Tâm đáy — Buồng tim nâng cảm xúc
    case 'rad-xin-bottom':
      return (
        <>
          <path d="M20 48 L16 58 M32 42 C32 62, 38 66, 54 66 C60 66, 64 62, 62 56 M46 34 L52 44 M64 42 L72 52" stroke={NAVY} strokeWidth="3.8" strokeLinecap="round" fill="none" />
          <circle cx="48" cy="30" r="6" fill={GOLD} stroke={NAVY} strokeWidth="2.5" />
        </>
      );

    // 47. 辶 Sước — Con đường dẫn bước chân
    case 'rad-chuo':
      return (
        <>
          <circle cx="24" cy="24" r="4" fill={GOLD} stroke={NAVY} strokeWidth="2" />
          <path d="M18 40 H28 V56 C28 60, 38 68, 70 68" stroke={NAVY} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M40 30 L52 38 L44 46" stroke={GOLD} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      );

    // 48. 彳 Xích — Bước chân trên phố
    case 'rad-chi-step':
      return (
        <>
          <path d="M36 18 L20 34 M38 34 L20 52 M30 44 V70" stroke={NAVY} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M52 24 V66 M66 24 V66" stroke={GOLD} strokeWidth="2.8" strokeDasharray="4 5" strokeLinecap="round" />
        </>
      );

    // 49. 走 Tẩu — Người sải bước chạy
    case 'rad-zou':
      return (
        <>
          <circle cx="46" cy="18" r="6" fill={GOLD} stroke={NAVY} strokeWidth="2.8" />
          <path d="M44 26 V48 M30 36 H60 M24 48 H66 M44 48 L32 66 M44 54 L66 68 M34 56 L22 70" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
        </>
      );

    // 50. 攵 Phộc — Tay cầm thước chỉ dạy
    case 'rad-pu':
      return (
        <>
          <path d="M36 18 L26 42 M32 34 H62 M54 34 C50 50, 40 62, 24 68 M34 42 L64 68" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M54 20 L66 16" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        </>
      );

    // 51. 欠 Khiếm — Người ngửa đầu thở hơi / ca hát
    case 'rad-qian-yawn':
      return (
        <>
          <path d="M38 16 L24 38 M32 30 H62 L54 40 M44 36 C42 52, 34 62, 22 68 M44 48 L66 68" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M58 22 Q68 24 66 32" stroke={GOLD} strokeWidth="2.8" strokeLinecap="round" fill="none" />
        </>
      );

    // 52. 立 Lập — Người đứng thẳng trên đất
    case 'rad-li-stand':
    default:
      return (
        <>
          <circle cx="44" cy="20" r="6" fill={GOLD} stroke={NAVY} strokeWidth="2.8" />
          <path d="M26 32 H62 M34 32 L38 62 M54 32 L50 62 M18 66 H70" stroke={NAVY} strokeWidth="3.6" strokeLinecap="round" />
        </>
      );
  }
}

export function RadicalPictogramSvg({
  radicalId,
  radicalChar,
  className = 'h-20 w-20',
}: RadicalPictogramSvgProps) {
  return (
    <svg
      viewBox="0 0 88 88"
      fill="none"
      role="img"
      aria-label={`Hình minh họa tượng hình bộ thủ ${radicalChar}`}
      className={className}
    >
      <rect
        x="4"
        y="4"
        width="80"
        height="80"
        rx="16"
        fill="#FAF8F5"
        stroke="#D4AF37"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      {renderRadicalArtwork(radicalId)}
    </svg>
  );
}
