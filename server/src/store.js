import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const DIR = new URL('../data/', import.meta.url);
const FILE = new URL('store.json', DIR);

let docs = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : [];

function save() {
  mkdirSync(DIR, { recursive: true });
  const tmp = new URL('store.tmp', DIR);
  writeFileSync(tmp, JSON.stringify(docs));
  renameSync(tmp, FILE);
}

export const listDocs = () => docs.map((d) => ({ id: d.id, name: d.name, passages: d.chunks.length }));

export const allChunks = () => docs.flatMap((d) => d.chunks);

export function addDoc(name, texts, vectors) {
  const id = randomUUID();
  docs.push({
    id,
    name,
    chunks: texts.map((text, i) => ({ id: `${id}-${i}`, document: name, text, vector: vectors?.[i] })),
  });
  save();
  return id;
}

export function removeDoc(id) {
  docs = docs.filter((d) => d.id !== id);
  save();
}
