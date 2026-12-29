import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkText } from '../src/chunk.js';
import { bm25, fuse, retrieve } from '../src/search.js';
import { answerQuestion, verifyCitations } from '../src/answer.js';

const chunks = [
  { id: '1', document: 'os.txt', text: 'A deadlock happens when processes wait for each other forever.' },
  { id: '2', document: 'db.txt', text: 'An index makes database lookups faster but slows down writes.' },
];
const results = [{ chunk: chunks[0] }];

test('chunks overlap', () => {
  const words = Array.from({ length: 200 }, (_, i) => `w${i}`).join(' ');
  const out = chunkText(words, 120, 30);
  assert.equal(out.length, 2);
  assert.ok(out[1].startsWith('w90 '));
});

test('keyword search finds the right passage', () => {
  assert.equal(bm25('What is a deadlock?', chunks)[0].chunk.id, '1');
});

test('fusion rewards agreement between rankings', () => {
  const a = { chunk: chunks[0] }, b = { chunk: chunks[1] };
  assert.equal(fuse([[b, a], [b, a]])[0].chunk.id, '2');
});

test('vectors can find a passage that shares no words', () => {
  const withVectors = [{ ...chunks[0], vector: [1, 0] }, { ...chunks[1], vector: [0, 1] }];
  assert.equal(retrieve('circular waiting', withVectors, [0, 1])[0].chunk.id, '2');
});

test('made-up quotes are rejected', () => {
  assert.equal(verifyCitations([{ passage: 1, quote: 'wait for each other forever' }], results).length, 1);
  assert.equal(verifyCitations([{ passage: 1, quote: 'deadlocks are always harmless' }], results).length, 0);
  assert.equal(verifyCitations([{ passage: 9, quote: 'wait for each other' }], results).length, 0);
});

test('unverifiable answers are hidden', async () => {
  const fake = async () => ({ answered: true, answer: 'Invented', citations: [{ passage: 1, quote: 'not in the notes' }] });
  const out = await answerQuestion('q', results, fake);
  assert.equal(out.answered, false);
  assert.notEqual(out.answer, 'Invented');
});
