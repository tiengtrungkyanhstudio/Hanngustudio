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
    // 1. 人 / 亻 Nhân — Dáng người nghiêng mình sải bước chân tới trước
    case 'rad-ren':
      return (
        <>
          <circle cx="48" cy="19" r="7.5" fill={GOLD} stroke={NAVY} strokeWidth="3" />
          <path
            d="M44 27 C39 36, 33 46, 24 54 M42 32 L42 74 M42 41 L58 52 M42 52 L28 74 M42 54 L60 74"
            stroke={NAVY}
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M22 40 L34 29" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 4" />
        </>
      );

    // 2. 女 Nữ — Dáng người phụ nữ quỳ ngồi thanh nhã, hai tay đan trước ngực
    case 'rad-nv':
      return (
        <>
          <circle cx="44" cy="20" r="7.5" fill={GOLD} stroke={NAVY} strokeWidth="3" />
          <path
            d="M42 28 C36 40, 32 50, 56 66 M56 34 C54 50, 42 62, 24 68 M22 42 L66 42"
            stroke={NAVY}
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="44" cy="42" r="4" fill={GOLD} stroke={NAVY} strokeWidth="2" />
        </>
      );

    // 3. 子 Tử — Hình em bé quấn tã giang hai tay ra phía trước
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
          <path d="M36 52 H52" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
          <circle cx="22" cy="44" r="3" fill={GOLD} />
          <circle cx="66" cy="44" r="3" fill={GOLD} />
        </>
      );

    // 4. 大 Đại — Người dang rộng hai tay và hai chân hết cỡ
    case 'rad-da':
      return (
        <>
          <circle cx="44" cy="18" r="7" fill={GOLD} stroke={NAVY} strokeWidth="3" />
          <path
            d="M16 36 H72 M44 26 V46 M44 46 L20 72 M44 46 L68 72"
            stroke={NAVY}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M16 36 L22 30 M72 36 L66 30" stroke={GOLD} strokeWidth="2.8" strokeLinecap="round" />
        </>
      );

    // 5. 小 Tiểu — Một vật thể bị chia tách thành những hạt li ti hai bên
    case 'rad-xiao':
      return (
        <>
          <path
            d="M44 18 V68 C44 72, 40 72, 37 68"
            stroke={NAVY}
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="25" cy="46" r="5" fill={GOLD} stroke={NAVY} strokeWidth="2.5" />
          <circle cx="63" cy="46" r="5" fill={GOLD} stroke={NAVY} strokeWidth="2.5" />
          <path d="M33 34 L25 40 M55 34 L63 40" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 3" />
        </>
      );

    // 6. 王 Vương — Ba nét ngang Trời – Đất – Người nối liền bởi một trục dọc
    case 'rad-wang':
      return (
        <>
          <path
            d="M22 24 H66 M26 44 H62 M18 66 H70 M44 24 V66"
            stroke={NAVY}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <polygon points="34,20 38,13 44,18 50,13 54,20" fill={GOLD} stroke={NAVY} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="44" cy="44" r="4.5" fill={GOLD} stroke={NAVY} strokeWidth="2" />
        </>
      );

    // 7. 立 Lập — Dáng người đứng thẳng vững chãi trên mặt đất
    case 'rad-li-stand':
      return (
        <>
          <circle cx="44" cy="19" r="6.5" fill={GOLD} stroke={NAVY} strokeWidth="2.8" />
          <path
            d="M24 32 H64 M34 32 L38 64 M54 32 L50 64 M16 68 H72"
            stroke={NAVY}
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          <path d="M24 68 L30 74 M64 68 L58 74" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" />
        </>
      );

    // 8. 口 Khẩu — Khuôn miệng mở tròn khi phát âm hoặc ăn uống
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
          <path d="M31 45 Q44 53 57 45" stroke={NAVY} strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <path d="M70 30 L78 24 M72 44 L80 44 M70 58 L78 64" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        </>
      );

    // 9. 讠 / 言 Ngôn — Sóng âm phát ra từ khuôn miệng khi trò chuyện
    case 'rad-yan':
      return (
        <>
          <path
            d="M20 30 H44 V50 H32 L24 58 V50 H20 Z"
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
          <circle cx="32" cy="20" r="3.2" fill={GOLD} stroke={NAVY} strokeWidth="1.5" />
        </>
      );

    // 10. 心 / 忄 Tâm — Trái tim cùng các mạch máu đập ở lồng ngực
    case 'rad-xin':
      return (
        <>
          <path
            d="M44 68 C44 68, 20 53, 20 35 C20 24, 30 19, 39 24 C42 26, 44 29, 44 29 C44 29, 46 26, 49 24 C58 19, 68 24, 68 35 C68 53, 44 68, 44 68 Z"
            fill={GOLD}
            fillOpacity="0.3"
            stroke={NAVY}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M27 45 L36 45 L40 34 L46 54 L51 45 L61 45"
            stroke={NAVY}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </>
      );

    // 11. 手 / 扌 Thủ — Năm ngón tay xòe ra thực hiện động tác cầm nắm
    case 'rad-shou':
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

    // 12. 目 Mục — Con mắt xoay dọc với hai con ngươi ở giữa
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
          <circle cx="44" cy="44" r="10.5" fill={GOLD} stroke={NAVY} strokeWidth="3" />
          <circle cx="44" cy="44" r="4.2" fill={NAVY} />
        </>
      );

    // 13. 耳 Nhĩ — Hình vành tai người đang lắng nghe âm thanh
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

    // 14. 足 / ⻊ Túc — Đầu gối và bàn chân đang bước đi hoặc chạy nhảy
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
          <path d="M56 68 L68 68" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        </>
      );

    // 15. 日 Nhật — Vầng thái dương tròn trịa có tia sáng ở tâm
    case 'rad-ri':
      return (
        <>
          <circle cx="44" cy="44" r="19" fill={GOLD} fillOpacity="0.35" stroke={NAVY} strokeWidth="3.5" />
          <circle cx="44" cy="44" r="5" fill={NAVY} />
          <path
            d="M44 12 L44 19 M44 69 L44 76 M12 44 L19 44 M69 44 L76 44 M21 21 L26 26 M62 62 L67 67 M67 21 L62 26 M26 62 L21 67"
            stroke={GOLD}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </>
      );

    // 16. 月 Nguyệt — Vầng trăng khuyết lưỡi liềm treo trên bầu trời đêm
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
          <circle cx="62" cy="26" r="2.8" fill={GOLD} />
          <circle cx="67" cy="42" r="2.2" fill={NAVY} />
          <path d="M38 38 L52 38 M38 50 L50 50" stroke={NAVY} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 3" />
        </>
      );

    // 17. 氵 / 水 Thủy — Ba giọt nước bắn văng lên theo đường cong từ ngọn sóng
    case 'rad-shui':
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
          <path d="M26 69 C36 62, 46 56, 56 50" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
          <path
            d="M42 28 Q52 22 62 28 T76 28 M42 44 Q52 38 62 44 T76 44"
            stroke={NAVY}
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );

    // 18. 火 / 灬 Hỏa — Ngọn lửa lớn ở giữa kèm hai đốm tàn lửa bay lên hai bên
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
          <path d="M44 30 C48 40, 50 50, 44 62 C38 52, 40 40, 44 30 Z" fill={GOLD} stroke={NAVY} strokeWidth="2.5" />
          <circle cx="24" cy="40" r="3.5" fill={GOLD} stroke={NAVY} strokeWidth="2" />
          <circle cx="66" cy="36" r="3.5" fill={GOLD} stroke={NAVY} strokeWidth="2" />
          <path d="M24 72 L64 72" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
        </>
      );

    // 19. 木 Mộc — Thân cây thẳng đứng có cành vươn lên và rễ cắm xuống đất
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

    // 20. 土 Thổ — Nắm đất nhô lên trên mặt đất bằng phẳng
    case 'rad-tu':
      return (
        <>
          <path d="M44 18 V66 M24 42 H64 M16 66 H72" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
          <path
            d="M44 28 C38 22, 34 22, 34 26 M44 28 C50 22, 54 22, 54 26"
            stroke={GOLD}
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );

    // 21. 山 Sơn — Ba đỉnh núi nhấp nhô sừng sững giữa trời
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

    // 22. 雨 Vũ — Đám mây trên cao thả từng hạt mưa rơi xuống
    case 'rad-yu':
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

    // 23. 饣 / 食 Thực — Chiếc bát đựng đầy cơm thơm nóng
    case 'rad-shi-food':
      return (
        <>
          <path
            d="M22 44 H66 C64 62, 54 68, 44 68 C34 68, 24 62, 22 44 Z"
            fill={GOLD}
            fillOpacity="0.35"
            stroke={NAVY}
            strokeWidth="3.2"
          />
          <path d="M28 42 C32 32, 56 32, 60 42" stroke={NAVY} strokeWidth="2.8" fill="none" />
          <path d="M36 26 Q38 20 36 16 M46 25 Q48 19 46 15 M56 26 Q58 20 56 16" stroke={GOLD} strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </>
      );

    // 24. 艹 Thảo — Hai mầm cây non vươn lên từ mặt đất
    case 'rad-cao':
      return (
        <>
          <path d="M16 42 H72" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 20 V56 M56 20 V56" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <path
            d="M32 30 C24 22, 18 24, 22 32 M56 30 C64 22, 70 24, 66 32"
            stroke={GOLD}
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M22 66 H66" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" />
        </>
      );

    // 25. 宀 Miên — Phần nóc nhà che chở bên trên
    case 'rad-mian':
      return (
        <>
          <path d="M44 16 L44 26" stroke={GOLD} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M16 44 L44 24 L72 44" stroke={NAVY} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M20 44 L20 56 M68 44 L68 56" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <rect x="28" y="48" width="32" height="22" rx="3" fill={GOLD} fillOpacity="0.22" stroke={NAVY} strokeWidth="2.5" />
          <path d="M40 70 L40 58 L48 58 L48 70" stroke={NAVY} strokeWidth="2.5" fill="none" />
        </>
      );

    // 26. 门 Môn — Hai cánh cửa lớn mở vào gian nhà
    case 'rad-men':
      return (
        <>
          <path d="M22 70 V22 H40 V70 M48 70 V22 H66 V70" stroke={NAVY} strokeWidth="3.5" strokeLinejoin="round" fill="none" />
          <circle cx="34" cy="46" r="2.8" fill={GOLD} />
          <circle cx="54" cy="46" r="2.8" fill={GOLD} />
        </>
      );

    // 27. 广 Nghiễm — Mái nhà rộng một bên dùng làm cửa hàng hoặc nhà kho
    case 'rad-guang':
      return (
        <>
          <path d="M46 16 V26 M22 26 H70 M22 26 C22 46, 20 60, 14 70" stroke={NAVY} strokeWidth="3.8" strokeLinecap="round" fill="none" />
          <rect x="34" y="40" width="32" height="26" rx="3" fill={GOLD} fillOpacity="0.28" stroke={NAVY} strokeWidth="2.8" />
        </>
      );

    // 28. 车 Xa — Khung xe nhìn từ trên xuống với trục và hai bánh xe
    case 'rad-che':
      return (
        <>
          <path d="M22 26 H66 M44 16 V72 M26 52 H66" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="30" cy="60" r="8" fill={GOLD} fillOpacity="0.45" stroke={NAVY} strokeWidth="3" />
          <circle cx="58" cy="60" r="8" fill={GOLD} fillOpacity="0.45" stroke={NAVY} strokeWidth="3" />
        </>
      );

    // 29. 辶 Sước — Dấu chân bước đi trên con đường dài
    case 'rad-chuo':
      return (
        <>
          <circle cx="24" cy="24" r="4" fill={GOLD} stroke={NAVY} strokeWidth="2" />
          <path d="M18 40 H28 V56 C28 60, 38 68, 70 68" stroke={NAVY} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M40 30 L52 38 L44 46" stroke={GOLD} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      );

    // 30. 彳 Xích — Bước chân nhỏ tiến về phía trước trên phố
    case 'rad-chi':
      return (
        <>
          <path d="M36 18 L20 34 M38 34 L20 52 M30 44 V70" stroke={NAVY} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M52 24 V66 M66 24 V66" stroke={GOLD} strokeWidth="2.8" strokeDasharray="4 5" strokeLinecap="round" />
        </>
      );

    // 31. 钅 / 金 Kim — Thỏi kim loại quý nằm sâu trong lòng đất
    case 'rad-jin-metal':
      return (
        <>
          <polygon points="28,66 36,42 54,42 62,66" fill={GOLD} fillOpacity="0.5" stroke={NAVY} strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M44 18 L24 38 M32 34 H58 M32 46 H56" stroke={NAVY} strokeWidth="3" strokeLinecap="round" />
          <path d="M62 20 L64 26 L70 28 L64 30 L62 36 L60 30 L54 28 L60 26 Z" fill={GOLD} />
        </>
      );

    // 32. 贝 Bối — Vỏ sò thời cổ đại dùng làm tiền trao đổi hàng hóa
    case 'rad-bei':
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

    // 33. 纟 / 糸 Mịch — Cuộn chỉ tơ xoắn lại dùng để dệt vải
    case 'rad-mi-silk':
      return (
        <>
          <path
            d="M42 18 L28 34 H52 L32 52 H58"
            stroke={NAVY}
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <ellipse cx="44" cy="40" rx="16" ry="11" fill={GOLD} fillOpacity="0.28" stroke={GOLD} strokeWidth="2.5" />
          <path d="M24 66 Q44 58 64 66" stroke={NAVY} strokeWidth="3.4" strokeLinecap="round" fill="none" />
          <circle cx="58" cy="52" r="3.5" fill={GOLD} stroke={NAVY} strokeWidth="2" />
        </>
      );

    // 34. 衤 Y — Cổ áo và hai vạt áo khoác ngoài
    case 'rad-yi':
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

    // 35. 竹 / ⺮ Trúc — Hai nhánh lá tre rủ xuống thanh mảnh
    case 'rad-zhu':
      return (
        <>
          <path d="M30 22 V66 M58 22 V66" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M30 42 H58 M30 30 L18 42 M58 30 L70 42" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
          <path d="M26 54 L20 64 M62 54 L68 64" stroke={GOLD} strokeWidth="2.6" strokeLinecap="round" />
        </>
      );

    // 36. 刀 / 刂 Đao — Lưỡi dao sắc bén dùng để cắt chia
    case 'rad-dao':
    default:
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
