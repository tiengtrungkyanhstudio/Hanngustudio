import Link from 'next/link';

export default function LessonNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <p className="font-hanzi text-4xl font-semibold text-[var(--accent-seal)]">找不到课程</p>
      <h1 className="font-display mt-3 text-2xl font-bold text-[var(--text-ink)]">
        Không tìm thấy bài học
      </h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">
        Bài học này có thể chưa được xuất bản hoặc đường dẫn không còn tồn tại.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--accent-seal)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-seal-hover)]"
      >
        Quay về trang chủ
      </Link>
    </div>
  );
}
