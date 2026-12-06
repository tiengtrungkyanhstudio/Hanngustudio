import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalDocumentShell } from '@/components/LegalDocumentShell';
import { fetchServerSiteSettings } from '@/lib/siteSettings';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Điều khoản sử dụng & Quy tắc cộng đồng',
  description:
    'Quy định bản quyền nội dung học tập thuộc Trương Đức Kỳ Anh (张德棋英) và quy tắc ứng xử trong Chat, Diễn đàn Cộng đồng.',
};

export default async function TermsOfUsePage() {
  const settings = await fetchServerSiteSettings();
  const siteName = settings.site_name || 'Hán Ngữ Studio';

  return (
    <LegalDocumentShell
      activePath="/dieu-khoan-su-dung"
      siteName={siteName}
      title="Điều khoản sử dụng &amp; Quy tắc cộng đồng"
      subtitle={`Các điều khoản dưới đây điều chỉnh việc truy cập tài nguyên học tập và tham gia thảo luận trên ${siteName}, thuộc quyền sở hữu trí tuệ của Trương Đức Kỳ Anh (张德棋英).`}
    >
      <section className="space-y-2.5">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          01. Chấp thuận điều khoản
        </h2>
        <p className="text-[var(--text-muted)]">
          Khi truy cập website, làm bài tập, tham gia thi thử HSK, tải tài liệu hoặc gửi bình luận
          tại khung Chat và mục Cộng đồng, bạn xác nhận đã đọc, hiểu và đồng ý tuân thủ toàn bộ quy
          định trong Điều khoản sử dụng này cũng như{' '}
          <Link
            href="/chinh-sach-bao-mat"
            className="font-semibold text-[var(--accent-seal)] hover:underline"
          >
            Chính sách bảo mật
          </Link>
          .
        </p>
      </section>

      <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-6">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          02. Bản quyền nội dung &amp; Tài nguyên bài giảng
        </h2>
        <p className="text-[var(--text-muted)]">
          Toàn bộ nội dung bài giảng, giáo trình, bảng từ vựng Hán tự kèm Pinyin, ngân hàng câu hỏi
          bài tập/thi thử, tài liệu PDF/Audio MP3, giao diện và tư liệu biên soạn trên website{' '}
          <strong className="text-[var(--text-ink)]">{siteName}</strong> thuộc{' '}
          <strong className="text-[var(--text-ink)]">
            bản quyền hợp pháp của tác giả Trương Đức Kỳ Anh (张德棋英)
          </strong>
          .
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-[var(--text-muted)]">
          <li>
            Học viên được phép sử dụng tài nguyên trên website cho mục đích tự học, ôn luyện và
            nghiên cứu cá nhân phi thương mại.
          </li>
          <li>
            Nghiêm cấm sao chép, trích xuất hàng loạt, re-upload, phân phối lại hoặc thương mại hóa
            bài giảng và kho tài liệu khi chưa có sự đồng ý bằng văn bản của tác giả.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-6">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          03. Trách nhiệm về nội dung do người dùng đăng tải
        </h2>
        <p className="text-[var(--text-muted)]">
          Khi sử dụng khung Chat thảo luận trực tiếp, mục Đánh giá &amp; Góp ý hoặc đăng bài tại
          chuyên mục{' '}
          <Link
            href="/cong-dong"
            className="font-semibold text-[var(--accent-seal)] hover:underline"
          >
            Cộng đồng (/cong-dong)
          </Link>
          , người dùng hoàn toàn tự chịu trách nhiệm trước pháp luật và cộng đồng về tính xác thực,
          tính hợp pháp của mọi văn bản, thông tin và đường dẫn do mình đăng tải.
        </p>
      </section>

      <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-6">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          04. Các hành vi bị nghiêm cấm trong Cộng đồng
        </h2>
        <p className="text-[var(--text-muted)]">
          Để giữ môi trường học tập văn minh và an toàn cho tất cả học viên, hệ thống nghiêm cấm:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-[var(--text-muted)]">
          <li>
            <strong className="text-[var(--text-ink)]">Spam &amp; Quảng cáo trái phép:</strong> Gửi
            tin nhắn lặp lại hàng loạt, chèn liên kết rác, bán hàng, lôi kéo nhóm hoặc quảng cáo dịch
            vụ không liên quan.
          </li>
          <li>
            <strong className="text-[var(--text-ink)]">Công kích &amp; Xúc phạm:</strong> Quấy rối,
            bôi nhọ danh dự, mạt sát cá nhân, phân biệt đối xử hoặc dùng ngôn từ thù ghét đối với học
            viên khác và ban quản trị.
          </li>
          <li>
            <strong className="text-[var(--text-ink)]">Nội dung vi phạm pháp luật:</strong> Phát
            tán thông tin trái pháp luật nước Cộng hòa Xã hội Chủ nghĩa Việt Nam, nội dung đồi trụy,
            lừa đảo, mã độc hoặc xâm phạm quyền riêng tư của người khác.
          </li>
          <li>
            <strong className="text-[var(--text-ink)]">Mạo danh Quản trị viên:</strong> Đặt tên
            hiển thị gây nhầm lẫn là Quản trị viên hoặc tác giả Trương Đức Kỳ Anh để trục lợi.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-6">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          05. Quyền kiểm duyệt và xử lý vi phạm của Admin
        </h2>
        <p className="text-[var(--text-muted)]">
          Quản trị viên (Admin) của <strong className="text-[var(--text-ink)]">{siteName}</strong> có
          toàn quyền kiểm duyệt, ghim thông báo hữu ích,{' '}
          <strong className="text-[var(--text-ink)]">
            xóa bỏ ngay lập tức mọi tin nhắn chat, đánh giá hoặc bài viết cộng đồng vi phạm quy tắc
          </strong>{' '}
          mà không cần thông báo trước, đồng thời{' '}
          <strong className="text-[var(--text-ink)]">
            tạm khóa hoặc khóa vĩnh viễn tài khoản vi phạm
          </strong>{' '}
          nhằm bảo vệ cộng đồng học viên chung.
        </p>
      </section>
    </LegalDocumentShell>
  );
}
