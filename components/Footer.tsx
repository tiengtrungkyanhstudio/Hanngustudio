import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-[#E5E0D8] bg-[#FAF9F6] py-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="font-display text-sm font-semibold text-[#1C1917]">Hán Ngữ Studio</p>
          <p className="mt-1 text-xs text-[#57534E]">
            Hệ thống bài giảng HSK, từ vựng chữ Hán – Pinyin và tài liệu luyện nghe đọc.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs text-[#57534E]">
          <Link href="/" className="hover:text-[#1C1917] transition-colors">
            Bài học công khai
          </Link>
          <Link href="/tai-lieu" className="hover:text-[#1C1917] transition-colors">
            Kho tài liệu
          </Link>
          <Link href="/sitemap.xml" className="hover:text-[#1C1917] transition-colors">
            Sitemap XML
          </Link>
        </div>
      </div>
    </footer>
  );
}
