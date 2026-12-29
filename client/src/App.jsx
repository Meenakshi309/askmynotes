import { useEffect, useState } from 'react';

async function api(path, options) {
  const res = await fetch(`/api${path}`, options);
  const data = res.status === 204 ? null : await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || 'Cannot reach the server. Is it running?');
  return data;
}

export default function App() {
  const [status, setStatus] = useState(null);
  const [docs, setDocs] = useState([]);
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function run(label, action) {
    setBusy(label);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  const refresh = async () => setDocs(await api('/documents'));

  useEffect(() => {
    run('load', async () => {
      setStatus(await api('/status'));
      await refresh();
    });
  }, []);

  function upload(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    run('upload', async () => {
      await api('/documents', { method: 'POST', body });
      await refresh();
    });
  }

  function remove(id) {
    run('delete', async () => {
      await api(`/documents/${id}`, { method: 'DELETE' });
      setResult(null);
      await refresh();
    });
  }

  function ask(e) {
    e.preventDefault();
    setResult(null);
    run('ask', async () => {
      setResult(
        await api('/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question }),
        }),
      );
    });
  }

  return (
    <main>
      <header>
        <h1>AskMyNotes</h1>
        <p>Answers from your notes, with proof.</p>
        {status && <span className="badge">{status.ai ? status.model : 'Demo mode (no API key)'}</span>}
      </header>

      <section className="card">
        <h2>Your notes</h2>
        <label className="upload">
          {busy === 'upload' ? 'Reading…' : 'Upload PDF, TXT or MD'}
          <input type="file" accept=".pdf,.txt,.md" onChange={upload} disabled={Boolean(busy)} />
        </label>
        <ul>
          {docs.map((d) => (
            <li key={d.id}>
              <span>{d.name} <small>{d.passages} passages</small></span>
              <button className="link" onClick={() => remove(d.id)}>Remove</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <form onSubmit={ask}>
          <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about your notes" maxLength={500} />
          <button disabled={Boolean(busy) || !question.trim() || !docs.length}>{busy === 'ask' ? 'Thinking…' : 'Ask'}</button>
        </form>
        {error && <p className="error">{error}</p>}
        {result && (
          <>
            <p className={result.answered ? 'answer' : 'answer muted'}>{result.answer}</p>
            {result.citations.map((c, i) => (
              <blockquote key={i}>
                “{c.quote}”
                <small>Verified in passage {c.passage}, {c.document}</small>
              </blockquote>
            ))}
            {result.sources.length > 0 && (
              <details>
                <summary>Passages searched ({result.sources.length})</summary>
                {result.sources.map((s) => (
                  <p key={s.passage}><b>{s.passage}. {s.document}</b><br />{s.text}</p>
                ))}
              </details>
            )}
          </>
        )}
      </section>
    </main>
  );
}
