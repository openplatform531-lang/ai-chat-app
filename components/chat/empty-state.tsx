import { BookOpen, Code2, Languages, Lightbulb } from "lucide-react";

import { BrandMark } from "@/components/chat/brand-mark";

const SUGGESTIONS = [
  {
    icon: Lightbulb,
    title: "아이디어 정리",
    prompt: "주말에 할 만한 사이드 프로젝트 아이디어 5개를 추천해 줘.",
  },
  {
    icon: Code2,
    title: "코드 설명",
    prompt: "React의 useEffect와 useLayoutEffect 차이를 예제와 함께 설명해 줘.",
  },
  {
    icon: Languages,
    title: "자연스러운 번역",
    prompt: "\"오늘 회의는 내일로 미뤄졌습니다\"를 정중한 영어 이메일 문장으로 바꿔 줘.",
  },
  {
    icon: BookOpen,
    title: "쉽게 요약",
    prompt: "양자 컴퓨터가 무엇인지 중학생도 이해할 수 있게 설명해 줘.",
  },
];

type EmptyStateProps = {
  onPick: (prompt: string) => void;
};

export function EmptyState({ onPick }: EmptyStateProps) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center px-4 py-12">
      <BrandMark className="size-12 rounded-2xl [&_svg]:size-6" />
      <h2 className="mt-5 text-center text-2xl font-semibold tracking-tight sm:text-3xl">
        <span className="bg-linear-to-r from-brand to-brand-2 bg-clip-text text-transparent">
          무엇을 도와드릴까요?
        </span>
      </h2>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        질문을 입력하거나 아래 예시로 시작해 보세요.
      </p>

      <ul className="mt-8 grid w-full gap-3 sm:grid-cols-2">
        {SUGGESTIONS.map(({ icon: Icon, title, prompt }) => (
          <li key={title}>
            <button
              type="button"
              onClick={() => onPick(prompt)}
              className="group flex h-full w-full flex-col gap-1.5 rounded-2xl border border-border bg-card p-4 text-left transition-all outline-none hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md hover:shadow-brand/5 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <Icon className="size-4 text-brand" aria-hidden />
                {title}
              </span>
              <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                {prompt}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
