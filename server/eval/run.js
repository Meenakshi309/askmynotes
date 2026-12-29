import { readFileSync } from 'node:fs';
import { config } from '../src/config.js';
import { retrieve } from '../src/search.js';
import { embed } from '../src/gemini.js';
import { answerQuestion } from '../src/answer.js';

const load = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const chunks = load('notes.json').map((text, i) => ({ id: String(i), document: 'eval', text }));
const questions = load('questions.json');
const inNotes = questions.filter((q) => q.expect !== null);

// Hit@1: is the correct passage ranked first?
const hits = (vectors) =>
  inNotes.filter((q) => retrieve(q.q, chunks, vectors?.[questions.indexOf(q)], 1)[0]?.chunk.id === String(q.expect)).length;

console.log(`Keyword search  hit@1: ${hits()}/${inNotes.length}`);

if (!config.apiKey) {
  console.log('Add GEMINI_API_KEY to server/.env to evaluate hybrid search and answers.');
  process.exit(0);
}

const chunkVectors = await embed(chunks.map((c) => c.text));
chunks.forEach((c, i) => (c.vector = chunkVectors[i]));
const questionVectors = await embed(questions.map((q) => q.q));
console.log(`Hybrid search   hit@1: ${hits(questionVectors)}/${inNotes.length}`);

let correct = 0;
for (const [i, q] of questions.entries()) {
  const out = await answerQuestion(q.q, retrieve(q.q, chunks, questionVectors[i]));
  const ok = out.answered === (q.expect !== null);
  if (ok) correct++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${q.q}`);
  await new Promise((r) => setTimeout(r, 4000)); // stay within free-tier rate limits
}
console.log(`Answered or refused correctly: ${correct}/${questions.length}`);
