interface TextUnit {
  text: string;
  newParagraph: boolean;
}

function joinUnits(units: TextUnit[]): string {
  let out = '';
  for (let i = 0; i < units.length; i += 1) {
    const unit = units[i];
    if (i > 0) {
      out += unit.newParagraph ? '\n\n' : ' ';
    }
    out += unit.text;
  }
  return out.trim();
}

function buildSentenceUnits(text: string): TextUnit[] {
  const paragraphs = text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const units: TextUnit[] = [];
  for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
    const matches = paragraphs[pIdx].match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*|$)/g) ?? [];
    const sentences = matches.map((s) => s.trim()).filter(Boolean);
    for (let sIdx = 0; sIdx < sentences.length; sIdx += 1) {
      units.push({
        text: sentences[sIdx],
        newParagraph: pIdx > 0 && sIdx === 0,
      });
    }
  }
  return units;
}

function buildWordUnits(text: string): TextUnit[] {
  const paragraphs = text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const units: TextUnit[] = [];
  for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
    const words = paragraphs[pIdx].split(/\s+/).filter(Boolean);
    for (let wIdx = 0; wIdx < words.length; wIdx += 1) {
      units.push({
        text: words[wIdx],
        newParagraph: pIdx > 0 && wIdx === 0,
      });
    }
  }
  return units;
}

function partitionUnitsDP(units: TextUnit[], k: number): string[] {
  const n = units.length;
  if (k <= 1 || n <= 1) {
    return [joinUnits(units)];
  }
  if (k >= n) {
    return units.map((u) => u.text.trim()).filter(Boolean);
  }

  const sepCost: number[] = new Array(n);
  const prefix: number[] = new Array(n + 1);
  prefix[0] = 0;

  for (let i = 0; i < n; i += 1) {
    const sep = i === 0 ? 0 : units[i].newParagraph ? 2 : 1;
    sepCost[i] = sep;
    prefix[i + 1] = prefix[i] + sep + units[i].text.length;
  }

  const chunkLength = (start: number, end: number): number =>
    prefix[end] - prefix[start] - sepCost[start];

  const totalLength = chunkLength(0, n);
  const idealLength = totalLength / k;

  const dp: number[][] = Array.from({ length: k + 1 }, () =>
    new Array<number>(n + 1).fill(Number.POSITIVE_INFINITY)
  );
  const splitAt: number[][] = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let j = 1; j <= n; j += 1) {
    const diff = chunkLength(0, j) - idealLength;
    dp[1][j] = diff * diff;
  }

  for (let p = 2; p <= k; p += 1) {
    const maxJ = n - (k - p);
    for (let j = p; j <= maxJ; j += 1) {
      let bestCost = Number.POSITIVE_INFINITY;
      let bestSplit = p - 1;
      for (let i = p - 1; i < j; i += 1) {
        const diff = chunkLength(i, j) - idealLength;
        const candidate = dp[p - 1][i] + diff * diff;
        if (candidate < bestCost) {
          bestCost = candidate;
          bestSplit = i;
        }
      }
      dp[p][j] = bestCost;
      splitAt[p][j] = bestSplit;
    }
  }

  const chunks: string[] = new Array(k);
  let end = n;
  for (let p = k; p >= 1; p -= 1) {
    const start = p === 1 ? 0 : splitAt[p][end];
    chunks[p - 1] = joinUnits(units.slice(start, end));
    end = start;
  }

  return chunks.filter((chunk) => chunk.length > 0);
}

export function splitTextIntoSlides(content: string, slideCount: number): string[] {
  const trimmed = content.trim();
  if (!trimmed || slideCount <= 1) {
    return trimmed ? [trimmed] : [''];
  }

  const targetSlides = Math.min(5, Math.max(1, Math.round(slideCount)));
  if (targetSlides === 1) {
    return [trimmed];
  }

  const sentenceUnits = buildSentenceUnits(trimmed);
  const idealLength = trimmed.length / targetSlides;
  const maxSentenceLength = sentenceUnits.reduce((max, u) => Math.max(max, u.text.length), 0);

  if (sentenceUnits.length >= targetSlides && maxSentenceLength <= idealLength * 1.85) {
    return partitionUnitsDP(sentenceUnits, targetSlides);
  }

  const wordUnits = buildWordUnits(trimmed);
  const effectiveCount = Math.min(targetSlides, wordUnits.length);
  if (effectiveCount <= 1) {
    return [trimmed];
  }

  return partitionUnitsDP(wordUnits, effectiveCount);
}
