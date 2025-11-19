import os
from typing import List, Dict, Optional, Tuple

class RagIndex:
    def __init__(self):
        self.docs: List[Dict] = []
        self.tokenized: List[List[str]] = []
        self.vocab: Dict[str, int] = {}

    def _tokenize(self, text: str) -> List[str]:
        return [t.lower() for t in text.split() if t.strip()]

    def clear(self):
        self.docs = []
        self.tokenized = []
        self.vocab = {}

    def ingest_dir(self, dir_path: str, exts: Tuple[str, ...] = (".md", ".txt")) -> int:
        count = 0
        for root, _, files in os.walk(dir_path):
            for f in files:
                if any(f.lower().endswith(ext) for ext in exts):
                    p = os.path.join(root, f)
                    try:
                        with open(p, "r", encoding="utf-8", errors="ignore") as fh:
                            content = fh.read()
                        title = os.path.basename(p)
                        self.docs.append({"path": p, "title": title, "content": content})
                        toks = self._tokenize(content)
                        self.tokenized.append(toks)
                        for t in set(toks):
                            self.vocab[t] = self.vocab.get(t, 0) + 1
                        count += 1
                    except Exception:
                        pass
        return count

    def add_text(self, title: str, content: str):
        toks = self._tokenize(content)
        self.docs.append({"path": None, "title": title, "content": content})
        self.tokenized.append(toks)
        for t in set(toks):
            self.vocab[t] = self.vocab.get(t, 0) + 1

    def search(self, query: str, k: int = 3) -> List[Dict]:
        if not self.tokenized:
            return []
        tokens = set(self._tokenize(query))
        scores = []
        for i, toks in enumerate(self.tokenized):
            overlap = sum(1 for t in toks if t in tokens)
            scores.append(overlap)
        idxs = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)[:k]
        results = []
        for i in idxs:
            d = self.docs[i]
            preview = d["content"][:500]
            results.append({"path": d["path"], "title": d["title"], "score": float(scores[i]), "preview": preview})
        return results

    def build_context(self, query: str, k: int = 3, max_chars: int = 1500) -> str:
        results = self.search(query, k)
        parts = []
        for r in results:
            parts.append(f"Source: {r['title']}\n{r['preview']}")
        context = "\n\n".join(parts)
        return context[:max_chars]

rag_index = RagIndex()
