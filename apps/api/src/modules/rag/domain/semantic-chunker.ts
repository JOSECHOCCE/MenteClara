export interface SemanticChunkOptions {
  maxChars?: number;
  overlapChars?: number;
}

export interface SemanticChunk {
  chunkIndex: number;
  content: string;
  tokenCount: number;
}

const DEFAULT_MAX_CHARS = 500;
const DEFAULT_OVERLAP_CHARS = 60;

/**
 * Estima la cantidad aproximada de tokens de un fragmento en español.
 */
export function estimateTokenCount(text: string): number {
  const normalized = text.trim();
  if (normalized.length === 0) {
    return 0;
  }
  const words = normalized.split(/\s+/).length;
  return Math.max(1, Math.ceil(words * 1.3));
}

function splitLongBlock(block: string, maxChars: number): string[] {
  if (block.length <= maxChars) {
    return [block];
  }

  const sentences = block
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const pieces: string[] = [];
  let current = '';

  const flushCurrent = (): void => {
    if (current.trim().length > 0) {
      pieces.push(current.trim());
      current = '';
    }
  };

  for (const sentence of sentences) {
    if (sentence.length > maxChars) {
      flushCurrent();
      const words = sentence.split(/\s+/);
      let slice = '';
      for (const word of words) {
        const candidate = slice.length > 0 ? `${slice} ${word}` : word;
        if (candidate.length > maxChars && slice.length > 0) {
          pieces.push(slice.trim());
          slice = word;
        } else {
          slice = candidate;
        }
      }
      if (slice.trim().length > 0) {
        pieces.push(slice.trim());
      }
      continue;
    }

    const candidate = current.length > 0 ? `${current} ${sentence}` : sentence;
    if (candidate.length > maxChars && current.length > 0) {
      flushCurrent();
      current = sentence;
    } else {
      current = candidate;
    }
  }

  flushCurrent();
  return pieces;
}

function extractOverlapTail(text: string, overlapChars: number): string {
  if (overlapChars <= 0 || text.length === 0) {
    return '';
  }
  if (text.length <= overlapChars) {
    return text.trim();
  }
  const rawTail = text.slice(-overlapChars);
  const firstSpace = rawTail.indexOf(' ');
  if (firstSpace > 0 && firstSpace < rawTail.length - 1) {
    return rawTail.slice(firstSpace + 1).trim();
  }
  return rawTail.trim();
}

/**
 * Segmentador semántico puro para documentos Markdown psicoeducativos:
 * conserva encabezados junto a su párrafo, respeta límites de oraciones y aplica solapamiento acotado.
 */
export function chunkMarkdownSemantically(
  contentMd: string,
  options?: SemanticChunkOptions,
): SemanticChunk[] {
  const normalized = contentMd.replace(/\r\n/g, '\n').trim();
  if (normalized.length === 0) {
    return [];
  }

  const maxChars = Math.max(80, Math.floor(options?.maxChars ?? DEFAULT_MAX_CHARS));
  const overlapChars = Math.max(
    0,
    Math.min(Math.floor(maxChars / 3), Math.floor(options?.overlapChars ?? DEFAULT_OVERLAP_CHARS)),
  );

  const rawBlocks = normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  // Combina encabezados Markdown cortos con el párrafo inmediatamente posterior para preservar contexto.
  const semanticUnits: string[] = [];
  for (let i = 0; i < rawBlocks.length; i += 1) {
    const block = rawBlocks[i]!;
    const next = rawBlocks[i + 1];
    if (/^#{1,6}\s+/.test(block) && next && !/^#{1,6}\s+/.test(next)) {
      const merged = `${block}\n${next}`;
      if (merged.length <= maxChars) {
        semanticUnits.push(merged);
        i += 1;
        continue;
      }
      semanticUnits.push(block);
      continue;
    }
    semanticUnits.push(block);
  }

  const boundedUnits = semanticUnits.flatMap((unit) => splitLongBlock(unit, maxChars));

  const rawChunks: string[] = [];
  let buffer = '';

  for (const unit of boundedUnits) {
    if (buffer.length === 0) {
      buffer = unit;
      continue;
    }

    const candidate = `${buffer}\n\n${unit}`;
    if (candidate.length <= maxChars) {
      buffer = candidate;
    } else {
      rawChunks.push(buffer.trim());
      buffer = unit;
    }
  }

  if (buffer.trim().length > 0) {
    rawChunks.push(buffer.trim());
  }

  const maxWithOverlap = maxChars + overlapChars;
  const finalContents: string[] = rawChunks.map((chunk, idx) => {
    if (idx === 0 || overlapChars <= 0) {
      return chunk;
    }
    const overlap = extractOverlapTail(rawChunks[idx - 1]!, overlapChars);
    if (overlap.length === 0) {
      return chunk;
    }
    const combined = `${overlap}\n${chunk}`;
    return combined.length <= maxWithOverlap ? combined : chunk;
  });

  return finalContents.map((content, chunkIndex) => ({
    chunkIndex,
    content,
    tokenCount: estimateTokenCount(content),
  }));
}
