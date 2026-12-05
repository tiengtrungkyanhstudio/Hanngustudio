import Link from 'next/link';

export default function LessonNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <p className="font-hanzi text-4xl font-semibold text-[#B91C1C]">找不到课程</p>
      <h1 className="font-display mt-3 text-2xl font-bold text-[#1C1917]">
        Không tìm thấy bài học
      </h1>
      <p className="mt-2 text-sm text-[#57534E]">
        Bài học này có thể chưa được xuất bản hoặc đường dẫn không còn tồn tại.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#B91C1C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#991B1B]"
      >
        Quay về trang chủ
      </Link>
    </div>
  );
}
