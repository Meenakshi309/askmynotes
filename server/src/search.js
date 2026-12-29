const STOP = new Set('a an and are as at be by can do does for from how in is it of on or that the this to was what when where which who why with'.split(' '));

export const tokenize = (text) =>
  (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => !STOP.has(w));

// BM25: a passage scores higher when it contains the query words often,
// especially rare words, without being rewarded just for being long.
export function bm25(query, chunks, k1 = 1.5, b = 0.75) {
  const docs = chunks.map((c) => tokenize(c.text));
  const avgLen = docs.reduce((sum, d) => sum + d.length, 0) / (docs.length || 1);
  const terms = [...new Set(tokenize(query))];
  const docsWith = Object.fromEntries(terms.map((t) => [t, docs.filter((d) => d.includes(t)).length]));

  return chunks
    .map((chunk, i) => {
      let score = 0;
      for (const t of terms) {
        const tf = docs[i].filter((w) => w === t).length;
        if (!tf) continue;
        const idf = Math.log(1 + (docs.length - docsWith[t] + 0.5) / (docsWith[t] + 0.5));
        score += (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * docs[i].length) / avgLen));
      }
      return { chunk, score };
    })
    .filter((r) => r.score > 0)
    .sort((x, y) => y.score - x.score);
}

export function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na * nb) || 1);
}

// Reciprocal Rank Fusion: combine two rankings using only positions,
// because BM25 scores and cosine similarities are on different scales.
export function fuse(rankings, k = 60) {
  const scores = new Map();
  for (const ranking of rankings) {
    ranking.forEach(({ chunk }, rank) => {
      const entry = scores.get(chunk.id) || { chunk, score: 0 };
      entry.score += 1 / (k + rank + 1);
      scores.set(chunk.id, entry);
    });
  }
  return [...scores.values()].sort((a, b) => b.score - a.score);
}

export function retrieve(query, chunks, queryVector, topK = 4) {
  const keyword = bm25(query, chunks);
  if (!queryVector) return keyword.slice(0, topK);
  const semantic = chunks
    .filter((c) => c.vector)
    .map((chunk) => ({ chunk, score: cosine(queryVector, chunk.vector) }))
    .sort((a, b) => b.score - a.score);
  return fuse([keyword, semantic]).slice(0, topK);
}
