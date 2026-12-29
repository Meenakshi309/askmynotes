import express from 'express';
import multer from 'multer';
import { extractText, getDocumentProxy } from 'unpdf';
import { config } from './config.js';
import { chunkText } from './chunk.js';
import { retrieve } from './search.js';
import { embed } from './gemini.js';
import { answerQuestion } from './answer.js';
import { listDocs, allChunks, addDoc, removeDoc } from './store.js';

const app = express();
app.use(express.json({ limit: '100kb' }));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// Embeddings are a bonus: if they fail, keyword search still works.
async function tryEmbed(texts) {
  if (!config.apiKey) return null;
  try {
    return await embed(texts);
  } catch (err) {
    console.warn('Embedding failed, using keyword search only:', err.message);
    return null;
  }
}

app.get('/api/status', (_req, res) => res.json({ ai: Boolean(config.apiKey), model: config.model }));
app.get('/api/documents', (_req, res) => res.json(listDocs()));

app.post('/api/documents', upload.single('file'), async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'Choose a file.' });
    const name = Buffer.from(file.originalname, 'latin1').toString('utf8');
    let text;
    if (/\.pdf$/i.test(name)) {
      const pdf = await getDocumentProxy(new Uint8Array(file.buffer));
      text = (await extractText(pdf, { mergePages: true })).text;
    } else if (/\.(txt|md)$/i.test(name)) {
      text = file.buffer.toString('utf8');
    } else {
      return res.status(400).json({ error: 'Upload a PDF, TXT or MD file.' });
    }
    const chunks = chunkText(text);
    if (!chunks.length) return res.status(400).json({ error: 'No text found. Scanned PDFs are not supported.' });
    if (chunks.length > 300) return res.status(400).json({ error: 'File is too large. Upload one chapter at a time.' });
    const vectors = await tryEmbed(chunks);
    addDoc(name, chunks, vectors);
    res.status(201).json({ name, passages: chunks.length, semantic: Boolean(vectors) });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/documents/:id', (req, res) => {
  removeDoc(req.params.id);
  res.status(204).end();
});

app.post('/api/ask', async (req, res, next) => {
  try {
    const question = String(req.body?.question || '').trim();
    if (!question || question.length > 500) return res.status(400).json({ error: 'Ask a question of up to 500 characters.' });
    const chunks = allChunks();
    if (!chunks.length) return res.status(400).json({ error: 'Upload some notes first.' });

    const queryVector = (await tryEmbed([question]))?.[0];
    const results = retrieve(question, chunks, queryVector);
    const sources = results.map((r, i) => ({ passage: i + 1, document: r.chunk.document, text: r.chunk.text }));

    if (!config.apiKey) {
      return res.json({
        answered: false,
        answer: sources.length ? 'Demo mode: add a Gemini API key for AI answers. The closest passages are below.' : 'No matching passage found.',
        citations: [],
        sources,
      });
    }
    res.json({ ...(await answerQuestion(question, results)), sources });
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, res, _next) => {
  console.error(err.message);
  const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 500;
  res.status(status).json({ error: status === 413 ? 'File must be under 5 MB.' : 'Something went wrong. Check the server terminal.' });
});

// Local use only: there is no login, so do not expose this to the internet.
app.listen(config.port, '127.0.0.1', () => {
  console.log(`API on http://localhost:${config.port} (${config.apiKey ? 'AI mode' : 'demo mode'})`);
});
