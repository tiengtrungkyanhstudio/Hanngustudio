import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalDocumentShell } from '@/components/LegalDocumentShell';
import { DataDeletionTool } from '@/components/DataDeletionTool';
import { fetchServerSiteSettings } from '@/lib/siteSettings';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Hướng dẫn xóa dữ liệu người dùng',
  description:
    'Quy trình tự xóa dữ liệu cá nhân trên web hoặc gửi yêu cầu tới Quản trị viên để xóa vĩnh viễn lịch sử học tập, bài đăng và tài khoản (tuân thủ Meta, Apple và Nghị định 13/2023/NĐ-CP).',
};

export default async function DataDeletionPage() {
  const settings = await fetchServerSiteSettings();
  const siteName = settings.site_name || 'Hán Ngữ Studio';

  return (
    <LegalDocumentShell
      activePath="/xoa-du-lieu"
      siteName={siteName}
      title="Hướng dẫn xóa dữ liệu người dùng"
      subtitle={`Trang thông tin chính thức đáp ứng tiêu chuẩn kiểm duyệt dữ liệu của Facebook (Meta), Apple và Nghị định 13/2023/NĐ-CP dành cho người dùng tại ${siteName}.`}
    >
      <section className="space-y-2.5">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          01. Phạm vi dữ liệu có thể yêu cầu xóa
        </h2>
        <p className="text-[var(--text-muted)]">
          Theo quyền của chủ thể dữ liệu, bạn có thể tự xóa hoặc yêu cầu Quản trị viên xóa vĩnh
          viễn toàn bộ dữ liệu liên quan đến bạn trên hệ thống{' '}
          <strong className="text-[var(--text-ink)]">{siteName}</strong>, bao gồm:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-[var(--text-muted)]">
          <li>Thông tin tài khoản &amp; Hồ sơ cá nhân (tên hiển thị, email, ảnh đại diện nếu có).</li>
          <li>Lịch sử học tập, kết quả các lượt luyện tập và thi thử HSK.</li>
          <li>Bài đăng trên diễn đàn Cộng đồng, tin nhắn trong khung Chat và nhận xét Đánh giá.</li>
          <li>
            Dữ liệu lưu cục bộ trên trình duyệt (tên hiển thị chat, tốc độ phát âm, bài viết đã
            thích).
          </li>
        </ul>
      </section>

      <section className="space-y-4 border-t border-[var(--border-hairline)] pt-6">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          02. Cách 1: Tự xóa dữ liệu ngay trên website (Hồ sơ cá nhân &amp; Trình duyệt)
        </h2>
        <ol className="list-decimal space-y-2 pl-5 text-[var(--text-muted)]">
          <li>
            Nếu bạn đang đăng nhập tài khoản học viên, hãy sử dụng công cụ{' '}
            <strong className="text-[var(--text-ink)]">Quản lý &amp; Xóa dữ liệu nhanh</strong> bên
            dưới để gỡ tên hiển thị trong mục Hồ sơ cá nhân và đăng xuất ngay lập tức.
          </li>
          <li>
            Bấm nút <strong className="text-[var(--text-ink)]">Xóa dữ liệu trình duyệt</strong> để
            xóa sạch tên chat, trạng thái thích bài viết và cấu hình học tập lưu trên thiết bị của
            bạn.
          </li>
          <li>
            Nếu bạn từng cấp quyền đăng nhập qua tài khoản liên kết (Google, Facebook/Meta hoặc
            Apple), bạn cũng có thể thu hồi quyền truy cập ứng dụng trực tiếp trong phần{' '}
            <em>Cài đặt bảo mật &amp; Ứng dụng đã kết nối</em> trên tài khoản nền tảng tương ứng.
          </li>
        </ol>

        <DataDeletionTool siteName={siteName} />
      </section>

      <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-6">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          03. Cách 2: Gửi yêu cầu tới Quản trị viên để xóa vĩnh viễn trên máy chủ
        </h2>
        <p className="text-[var(--text-muted)]">
          Để xóa triệt để tài khoản xác thực (Auth ID, email), toàn bộ lịch sử bài đăng trên diễn
          đàn Cộng đồng và tin nhắn Chat lưu trên cơ sở dữ liệu Supabase:
        </p>
        <ol className="list-decimal space-y-2 pl-5 text-[var(--text-muted)]">
          <li>
            Bấm nút <strong className="text-[var(--text-ink)]">Sao chép mẫu yêu cầu</strong> ở mục
            số 3 phía trên và điền đúng địa chỉ email tài khoản bạn đã sử dụng.
          </li>
          <li>
            Gửi mẫu yêu cầu tới Quản trị viên{' '}
            <strong className="text-[var(--text-ink)]">Trương Đức Kỳ Anh (张德棋英)</strong> thông
            qua kênh liên hệ chính thức tại mục{' '}
            <Link
              href="/cong-dong"
              className="font-semibold text-[var(--accent-seal)] hover:underline"
            >
              Cộng đồng (/cong-dong)
            </Link>{' '}
            (Nhóm Zalo / Facebook Group chính thức) hoặc nhắn trực tiếp cho Quản trị viên trong
            khung thảo luận.
          </li>
          <li>
            Sau khi xác minh chính chủ tài khoản, Quản trị viên sẽ tiến hành xóa vĩnh viễn toàn bộ
            dữ liệu liên quan trong vòng <strong className="text-[var(--text-ink)]">72 giờ làm việc</strong>{' '}
            và thông báo hoàn tất tới bạn.
          </li>
        </ol>
      </section>

      <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-6">
        <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
          04. Lưu ý sau khi xóa dữ liệu
        </h2>
        <p className="text-[var(--text-muted)]">
          Hành động xóa vĩnh viễn không thể hoàn tác. Sau khi hoàn tất, lịch sử học tập, kết quả
          thi thử và quyền truy cập kho tài liệu học viên của tài khoản đó sẽ bị hủy bỏ hoàn toàn;
          nếu có nhu cầu sử dụng lại, bạn có thể{' '}
          <Link
            href="/dang-ky"
            className="font-semibold text-[var(--accent-seal)] hover:underline"
          >
            đăng ký tài khoản mới
          </Link>{' '}
          bất cứ lúc nào.
        </p>
      </section>
    </LegalDocumentShell>
  );
}
