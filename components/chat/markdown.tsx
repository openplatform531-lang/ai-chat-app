import type { ComponentProps, ElementType } from "react";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import remarkCjkFriendly from "remark-cjk-friendly";
import remarkCjkFriendlyGfmStrikethrough from "remark-cjk-friendly-gfm-strikethrough";
import remarkGfm from "remark-gfm";

const remarkPlugins = [remarkGfm, remarkCjkFriendly, remarkCjkFriendlyGfmStrikethrough];

function styled<T extends ElementType>(Tag: T, className: string, extra?: ComponentProps<T>) {
  function Styled({ node, ...props }: ComponentProps<T> & ExtraProps) {
    void node;
    const Element = Tag as ElementType;
    return <Element className={className} {...extra} {...props} />;
  }
  return Styled;
}

const components: Components = {
  p: styled("p", "my-3 leading-7 first:mt-0 last:mb-0"),
  h1: styled("h3", "mt-6 mb-3 text-xl font-semibold first:mt-0"),
  h2: styled("h3", "mt-6 mb-3 text-lg font-semibold first:mt-0"),
  h3: styled("h4", "mt-5 mb-2 text-base font-semibold first:mt-0"),
  ul: styled("ul", "my-3 list-disc space-y-1.5 pl-6 marker:text-muted-foreground"),
  ol: styled("ol", "my-3 list-decimal space-y-1.5 pl-6 marker:text-muted-foreground"),
  li: styled("li", "pl-1 leading-7"),
  strong: styled("strong", "font-semibold"),
  a: styled(
    "a",
    "font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand",
    { target: "_blank", rel: "noopener noreferrer" },
  ),
  blockquote: styled("blockquote", "my-4 border-l-2 border-brand/50 pl-4 text-muted-foreground"),
  hr: styled("hr", "my-6 border-border"),
  code: styled("code", "rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.85em]"),
  pre: styled(
    "pre",
    "my-4 overflow-x-auto rounded-xl border border-border bg-muted/50 p-4 font-mono text-[13px] leading-6 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-[inherit]",
  ),
  table: ({ node, ...props }) => {
    void node;
    return (
      <div className="my-4 overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm" {...props} />
      </div>
    );
  },
  th: styled("th", "border-b border-border bg-muted/50 px-3 py-2 text-left font-medium"),
  td: styled("td", "border-b border-border px-3 py-2"),
};

export function MarkdownText({ children }: { children: string }) {
  return (
    <div className="text-[15px] break-words text-foreground">
      <Markdown remarkPlugins={remarkPlugins} components={components}>
        {children}
      </Markdown>
    </div>
  );
}
