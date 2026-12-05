import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownRendererProps {
  content: string | null | undefined;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  if (!content || !content.trim()) {
    return (
      <p className="text-sm text-[#57534E]">
        Nội dung bài giảng đang được cập nhật.
      </p>
    );
  }

  return (
    <div className="space-y-4 text-[15px] leading-[1.75] text-[#1C1917]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h2 className="font-display mt-6 text-2xl font-bold text-[#1C1917] first:mt-0">
              {children}
            </h2>
          ),
          h2: ({ children }) => (
            <h2 className="font-display mt-6 border-b border-[#E5E0D8] pb-2 text-xl font-semibold text-[#1C1917] first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-5 text-base font-semibold text-[#1C1917]">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="text-[#1C1917]/90">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc space-y-1.5 pl-5 text-[#1C1917]/90">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1.5 pl-5 text-[#1C1917]/90">{children}</ol>
          ),
          blockquote: ({ children }) => (
            <blockquote className="rounded-lg border border-[#E5E0D8] bg-[#F3F1EC] px-4 py-3 text-sm text-[#1C1917]">
              {children}
            </blockquote>
          ),
          code: ({ children }) => (
            <code className="rounded bg-[#F3F1EC] px-1.5 py-0.5 font-mono text-[13px] text-[#991B1B]">
              {children}
            </code>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto rounded-lg border border-[#E5E0D8]">
              <table className="w-full border-collapse text-left text-sm">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#F3F1EC] text-xs font-semibold text-[#57534E]">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="border-b border-[#E5E0D8] px-3 py-2.5">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border-b border-[#E5E0D8] px-3 py-2.5">{children}</td>
          ),
          a: ({ href, children }) => {
            const safeHref =
              href && /^https?:\/\//i.test(href) ? href : '#';
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#B91C1C] underline underline-offset-2 hover:text-[#991B1B]"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
