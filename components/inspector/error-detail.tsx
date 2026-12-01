export function ErrorDetail({ detail }: { detail?: string }) {
  if (!detail) return null;
  return (
    <details className="w-full text-left text-xs">
      <summary className="cursor-pointer text-muted-foreground select-none hover:text-foreground">
        상세 정보
      </summary>
      <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-muted/60 p-3 font-mono leading-5 whitespace-pre-wrap break-all text-muted-foreground">
        {detail}
      </pre>
    </details>
  );
}
