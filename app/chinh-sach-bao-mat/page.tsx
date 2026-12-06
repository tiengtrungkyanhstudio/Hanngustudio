import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalDocumentShell } from '@/components/LegalDocumentShell';
import { fetchServerSiteSettings } from '@/lib/siteSettings';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Chính sách bảo mật',
  description:
    'Chính sách bảo vệ dữ liệu cá nhân tuân thủ Nghị định 13/2023/NĐ-CP và quy chuẩn Google, Meta, Apple dành cho học viên.',
};

export default async function PrivacyPolicyPage() {
  const settings = await fetchServerSiteSettings();
  const siteName = settings.site_name || 'Hán Ngữ Studio';

  return (
    <LegalDocumentShell
      activePath="/chinh-sach-bao-mat"
      siteName={siteName}
      title="Chính sách bảo mật & Bảo vệ dữ liệu cá nhân"
      subtitle={`Văn bản này quy định cách ${siteName} (thuộc quyền sở hữu và biên soạn của Trương Đức Kỳ Anh - 张德棋英) thu thập, sử dụng và bảo vệ thông tin cá nhân theo Nghị định 13/2023/NĐ-CP và tiêu chuẩn Google, Meta, Apple.`}
    >
      <section className="space-y-2.5">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          01. Chủ thể quản lý &amp; Phạm vi áp dụng
        </h2>
        <p className="text-[var(--text-muted)]">
          Website <strong className="text-[var(--text-ink)]">{siteName}</strong> thuộc quyền sở hữu,
          xây dựng và biên soạn nội dung bởi{' '}
          <strong className="text-[var(--text-ink)]">Trương Đức Kỳ Anh (张德棋英)</strong>. Chính
          sách này áp dụng đối với toàn bộ khách truy cập, học viên đăng ký tài khoản và người
          tham gia tương tác tại các chuyên mục Bài học, Bài tập, Thi thử, Tài liệu, Đánh giá và
          Cộng đồng.
        </p>
      </section>

      <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-6">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          02. Dữ liệu cá nhân được thu thập (Nguyên tắc tối thiểu)
        </h2>
        <p className="text-[var(--text-muted)]">
          Tuân thủ nguyên tắc thu thập tối thiểu theo Nghị định 13/2023/NĐ-CP và quy chuẩn bảo
          mật của Google, Meta (Facebook) và Apple, hệ thống{' '}
          <strong className="text-[var(--text-ink)]">chỉ thu thập các thông tin cơ bản</strong> sau
          khi bạn chủ động đăng nhập hoặc gửi tương tác:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-[var(--text-muted)]">
          <li>
            <strong className="text-[var(--text-ink)]">Tên hiển thị:</strong> Tên học viên nhập khi
            đăng ký, hoặc tên hiển thị tạm thời do bạn tự chọn khi chat và viết bài trong Cộng đồng.
          </li>
          <li>
            <strong className="text-[var(--text-ink)]">Địa chỉ Email:</strong> Dùng làm định danh
            đăng nhập an toàn và xác thực quyền truy cập kho tài liệu học tập.
          </li>
          <li>
            <strong className="text-[var(--text-ink)]">Ảnh đại diện (nếu có):</strong> Chỉ tiếp
            nhận từ hồ sơ đăng nhập liên kết nếu bạn sử dụng phương thức đăng nhập cung cấp ảnh đại
            diện.
          </li>
          <li>
            <strong className="text-[var(--text-ink)]">Dữ liệu học tập &amp; tương tác:</strong>{' '}
            Tiến độ bài học, kết quả thi thử HSK, đánh giá trang, tin nhắn chat và bài viết bạn chủ
            động đăng lên diễn đàn cộng đồng.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-6">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          03. Mục đích sử dụng dữ liệu
        </h2>
        <p className="text-[var(--text-muted)]">
          Thông tin được thu thập chỉ phục vụ trực tiếp cho trải nghiệm học tiếng Trung của bạn, bao
          gồm:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-[var(--text-muted)]">
          <li>Lưu giữ tiến độ học tập, tốc độ đọc ưu tiên và kết quả các lượt thi thử HSK.</li>
          <li>
            Hiển thị tên/ảnh đại diện hợp lệ của bạn trong khung Chat thảo luận, mục Đánh giá và
            diễn đàn Cộng đồng.
          </li>
          <li>
            Xác thực phiên đăng nhập để cấp liên kết tải tài liệu PDF và Audio MP3 an toàn cho học
            viên.
          </li>
          <li>
            Bảo vệ an toàn hệ thống, ngăn chặn spam và xử lý yêu cầu hỗ trợ hoặc yêu cầu xóa dữ
            liệu từ người dùng.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-6">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          04. Cam kết bảo mật &amp; Không chia sẻ cho bên thứ ba
        </h2>
        <p className="text-[var(--text-muted)]">
          Toàn bộ dữ liệu đăng nhập và thông tin hồ sơ được truyền tải qua kết nối mã hóa HTTPS/TLS
          và kiểm soát truy cập chặt chẽ theo từng quyền người dùng (Row-Level Security).{' '}
          <strong className="text-[var(--text-ink)]">
            {siteName} và Trương Đức Kỳ Anh cam kết tuyệt đối không mua bán, cho thuê, trao đổi
            hay chia sẻ dữ liệu cá nhân của học viên cho bất kỳ bên thứ ba nào
          </strong>{' '}
          vì mục đích quảng cáo, tiếp thị chéo hoặc thương mại, trừ trường hợp có yêu cầu bắt buộc
          bằng văn bản từ cơ quan nhà nước có thẩm quyền theo quy định pháp luật Việt Nam.
        </p>
      </section>

      <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-6">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          05. Lưu trữ trình duyệt (LocalStorage) &amp; Quyền của chủ thể dữ liệu
        </h2>
        <p className="text-[var(--text-muted)]">
          Website sử dụng bộ nhớ cục bộ của trình duyệt (<code className="font-mono">localStorage</code>{' '}
          và <code className="font-mono">sessionStorage</code>) để ghi nhớ tên hiển thị chat, tốc độ
          đọc giọng Bắc Kinh (<code className="font-mono">0.7x / 1.0x / 1.2x</code>) và chế độ giao
          diện Sáng/Tối.
        </p>
        <p className="text-[var(--text-muted)]">
          Theo Điều 9 Nghị định 13/2023/NĐ-CP, bạn có đầy đủ quyền được biết, quyền đồng ý hoặc rút
          lại sự đồng ý, quyền truy cập, chỉnh sửa và quyền yêu cầu xóa vĩnh viễn dữ liệu cá nhân
          bất cứ lúc nào tại trang{' '}
          <Link
            href="/xoa-du-lieu"
            className="font-semibold text-[var(--accent-seal)] hover:underline"
          >
            Hướng dẫn xóa dữ liệu (/xoa-du-lieu)
          </Link>
          .
        </p>
      </section>
    </LegalDocumentShell>
  );
}
