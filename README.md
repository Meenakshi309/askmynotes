# AskMyNotes

Upload study notes, ask a question, and get an answer backed by quotes from your own notes. If the notes do not contain the answer, it says so.

**Stack:** React, Vite, Node.js, Express, Gemini API (generation and embeddings).

## Run it
Needs Node.js 20.19+ or 22.12+ (check with `node -v`).

    npm run setup
    copy server\.env.example server\.env     (Windows)
    cp server/.env.example server/.env       (Mac or Linux)

Paste a free API key from Google AI Studio into `server/.env`, then:

    npm run dev

Open http://localhost:5173 and upload `sample-notes.txt`.
Without a key the app runs in demo mode: keyword search only.

    npm test        # unit tests
    npm run eval    # search and answer quality on 10 test questions

## How it works
1. **Chunk:** notes are split into 120-word passages that overlap by 30 words.
2. **Retrieve:** BM25 matches words; embeddings match meaning; Reciprocal Rank Fusion merges the two rankings.
3. **Generate:** only the top 4 passages go to the model, with rules to use nothing else and to return JSON.
4. **Verify:** the server checks that every quote really appears in the cited passage. If none does, the answer is hidden.

This pattern is called Retrieval-Augmented Generation (RAG).

## Explain it in 30 seconds
"A chatbot can make things up about your syllabus. My app first finds the relevant parts of your notes, lets the AI answer only from those, and then checks its quotes in code before showing them."

## Likely interview questions
- **Why not send the whole file to the model?** It costs more, and it is harder to see which part supports the answer.
- **Why two kinds of search?** Keywords catch exact terms; embeddings catch the same idea in different words.
- **Why overlap passages?** So an idea on a boundary is not cut in half.
- **Why fuse ranks, not scores?** The two scores are on different scales.
- **Does quote checking stop all wrong answers?** No. It proves the quote exists, not that the answer follows from it.
- **How do you handle instructions hidden in a file?** The prompt treats passages as data. This reduces the risk but does not remove it.

## Results
On a small set of 10 test questions:
- Hit@1 (right passage ranked first): 4/8 with keyword search, 7/8 with hybrid search.
- Answered or refused correctly: 10/10.

## Limitations
- Single user, no login, runs only on your computer.
- Passages are stored in a JSON file, not a vector database.
- Scanned PDFs have no text to read.
- Search compares every passage, which suits notes but not millions of documents.
- With a key, your note text is sent to Google. Do not upload private documents.

## Push to GitHub
Create an empty repository named `askmynotes`, then:

    git init
    git add .
    git status        # server/.env must NOT be listed
    git commit -m "AskMyNotes: RAG study assistant with verified citations"
    git branch -M main
    git remote add origin https://github.com/Meenakshi309/askmynotes.git
    git push -u origin main
