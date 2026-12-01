export type MediaImage = {
  src: string;
  mimeType?: string;
  alt?: string;
};

export type ParsedMcpContent = {
  text: string;
  images: MediaImage[];
};

/** MCP tool/resource content 배열에서 텍스트와 이미지를 분리한다. */
export function parseMcpContentBlocks(content: unknown): ParsedMcpContent {
  if (!Array.isArray(content)) return { text: "", images: [] };

  const texts: string[] = [];
  const images: MediaImage[] = [];

  for (const block of content) {
    if (typeof block !== "object" || block === null) continue;
    const item = block as Record<string, unknown>;
    const type = typeof item.type === "string" ? item.type : "";

    if (type === "text" && typeof item.text === "string" && item.text) {
      texts.push(item.text);
      continue;
    }

    if (type === "image") {
      const image = imageFromBlock(item);
      if (image) images.push(image);
      continue;
    }

    if (type === "resource" && typeof item.resource === "object" && item.resource) {
      const resource = item.resource as Record<string, unknown>;
      if (typeof resource.text === "string" && resource.text) texts.push(resource.text);
      const blob = imageFromResource(resource);
      if (blob) images.push(blob);
    }
  }

  return { text: texts.join("\n\n"), images };
}

/** Gemini AFC / MCP callTool 응답 페이로드에서 표시용 텍스트·이미지를 뽑는다. */
export function parseToolPayload(payload: unknown): ParsedMcpContent {
  if (payload === undefined || payload === null) return { text: "(빈 결과)", images: [] };
  if (typeof payload === "string") {
    const embedded = extractDataUrlImages(payload);
    return embedded.images.length > 0
      ? { text: embedded.text || "(이미지)", images: embedded.images }
      : { text: payload, images: [] };
  }

  const record = payload as Record<string, unknown>;
  const source = "error" in record ? record.error : record;
  if (typeof source !== "object" || source === null) {
    return { text: String(source), images: [] };
  }

  const tool = source as Record<string, unknown>;
  if (Array.isArray(tool.content)) {
    const parsed = parseMcpContentBlocks(tool.content);
    if (parsed.text || parsed.images.length > 0) {
      return {
        text: parsed.text || (parsed.images.length > 0 ? "(이미지)" : "(빈 결과)"),
        images: parsed.images,
      };
    }
  }

  try {
    return { text: JSON.stringify(source, null, 2), images: [] };
  } catch {
    return { text: String(source), images: [] };
  }
}

/** 인스펙터 JSON 미리보기용: base64 이미지 필드는 짧게 줄인다. */
export function summarizeResultForDisplay(result: unknown): {
  json: string;
  images: MediaImage[];
} {
  const images: MediaImage[] = [];
  collectImages(result, images);
  return {
    json: JSON.stringify(result, replacer, 2),
    images,
  };
}

function imageFromBlock(item: Record<string, unknown>): MediaImage | null {
  const mimeType = typeof item.mimeType === "string" ? item.mimeType : "image/png";
  if (typeof item.data === "string" && item.data) {
    const data = stripDataUrlPrefix(item.data);
    return {
      src: data.startsWith("data:") ? data : `data:${mimeType};base64,${data}`,
      mimeType,
      alt: typeof item.alt === "string" ? item.alt : undefined,
    };
  }
  const href =
    (typeof item.url === "string" && item.url) ||
    (typeof item.uri === "string" && item.uri) ||
    "";
  if (href.startsWith("data:") || href.startsWith("http://") || href.startsWith("https://") || href.startsWith("blob:")) {
    return { src: href, mimeType, alt: typeof item.alt === "string" ? item.alt : undefined };
  }
  return null;
}

function imageFromResource(resource: Record<string, unknown>): MediaImage | null {
  const mimeType = typeof resource.mimeType === "string" ? resource.mimeType : "";
  if (!mimeType.startsWith("image/")) return null;
  if (typeof resource.blob === "string" && resource.blob) {
    return { src: `data:${mimeType};base64,${stripDataUrlPrefix(resource.blob)}`, mimeType };
  }
  if (typeof resource.uri === "string" && resource.uri.startsWith("data:")) {
    return { src: resource.uri, mimeType };
  }
  return null;
}

function extractDataUrlImages(text: string): ParsedMcpContent {
  const images: MediaImage[] = [];
  const without = text.replace(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+/g, (match) => {
    images.push({ src: match.replace(/\s+/g, ""), mimeType: match.slice(5, match.indexOf(";")) });
    return "";
  });
  return { text: without.trim(), images };
}

function collectImages(value: unknown, out: MediaImage[], depth = 0) {
  if (depth > 6 || value === null || value === undefined) return;
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item === "object" && item !== null && "type" in item)) {
      out.push(...parseMcpContentBlocks(value).images);
      return;
    }
    value.forEach((item) => collectImages(item, out, depth + 1));
    return;
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (record.type === "image") {
      const image = imageFromBlock(record);
      if (image) out.push(image);
      return;
    }
    if (Array.isArray(record.content)) {
      out.push(...parseMcpContentBlocks(record.content).images);
      for (const [key, nested] of Object.entries(record)) {
        if (key === "content") continue;
        collectImages(nested, out, depth + 1);
      }
      return;
    }
    for (const nested of Object.values(record)) collectImages(nested, out, depth + 1);
  }
}

function replacer(_key: string, value: unknown) {
  if (typeof value === "string" && value.length > 120 && looksLikeBase64(value)) {
    return `${value.slice(0, 24)}…(${value.length} chars)`;
  }
  return value;
}

function looksLikeBase64(value: string) {
  if (value.startsWith("data:image/")) return true;
  return value.length > 200 && /^[A-Za-z0-9+/=\s]+$/.test(value.slice(0, 80));
}

function stripDataUrlPrefix(value: string) {
  const marker = "base64,";
  const index = value.indexOf(marker);
  return index >= 0 ? value.slice(index + marker.length) : value;
}
