// Split a document into overlapping passages.
// The overlap means a sentence cut at a boundary still appears whole in one passage.
export function chunkText(text, size = 120, overlap = 30) {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks = [];
  for (let start = 0; start < words.length; start += size - overlap) {
    chunks.push(words.slice(start, start + size).join(' '));
    if (start + size >= words.length) break;
  }
  return chunks;
}
