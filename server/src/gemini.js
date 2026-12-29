import { config } from './config.js';

async function call(path, body, attempt = 1) {
  const res = await fetch(`${config.baseUrl}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
  if ([429, 503].includes(res.status) && attempt < 4) {
    console.warn(`Gemini busy (${res.status}), retrying...`);
    await new Promise((r) => setTimeout(r, attempt * 5000));
    return call(path, body, attempt + 1);
  }
  if (!res.ok) throw new Error(`Gemini API error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

export async function embed(texts) {
  const model = `models/${config.embedModel}`;
  const vectors = [];
  for (let i = 0; i < texts.length; i += 50) {
    const data = await call(`${model}:batchEmbedContents`, {
      requests: texts.slice(i, i + 50).map((text) => ({ model, content: { parts: [{ text }] } })),
    });
    vectors.push(...data.embeddings.map((e) => e.values));
  }
  return vectors;
}

export async function generateJson(system, prompt, schema) {
  const data = await call(`models/${config.model}:generateContent`, {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
  });
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('');
  if (!text) throw new Error('The model returned no text.');
  return JSON.parse(text);
}
