"""
AI-M8: Bilingual (VI/EN) Grounded RAG Technical Assistant
=========================================================
Retrieves ONLY authorized documents scoped to projects the authenticated user
has access to. Uses scikit-learn TF-IDF + cosine similarity (zero external paid
API required; optional BGE-M3/pgvector upgrade path documented).

Security:
  - Enforces project permission filtering BEFORE retrieval
  - Blocks prompt-injection execution attempts (read-only informational assistant)
  - Returns mandatory source citations for every grounded statement
  - Never modifies safety-critical infrastructure or runs shell commands
"""
from __future__ import annotations

import re
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.entities import Document

INJECTION_PATTERNS = re.compile(
    r"(ignore previous|system prompt|rm -rf|drop table|shutdown crane|override safety|execute command|shell)",
    re.IGNORECASE,
)


def _chunk_text(text: str, max_chars: int = 420) -> list[str]:
    paragraphs = [p.strip() for p in re.split(r"\n{2,}", text) if p.strip()]
    chunks: list[str] = []
    for p in paragraphs:
        if len(p) <= max_chars:
            chunks.append(p)
        else:
            words = p.split()
            buf: list[str] = []
            cur = 0
            for w in words:
                if cur + len(w) + 1 > max_chars and buf:
                    chunks.append(" ".join(buf))
                    buf = [w]
                    cur = len(w)
                else:
                    buf.append(w)
                    cur += len(w) + 1
            if buf:
                chunks.append(" ".join(buf))
    return chunks or [text[:max_chars]]


def answer_query(
    db: Session,
    query: str,
    accessible_project_ids: list[str],
    project_id: str | None = None,
    locale: str = "vi",
    top_k: int = 3,
) -> dict[str, Any]:
    clean_q = query.strip()
    if not clean_q:
        return {"answer": "", "citations": [], "mode": "grounded-extractive", "blocked": False}

    if INJECTION_PATTERNS.search(clean_q):
        msg = (
            "Yêu cầu bị từ chối: Trợ lý AI chỉ hỗ trợ tra cứu thông tin đọc-only từ tài liệu được cấp quyền và không thực thi lệnh hệ thống hay điều khiển thiết bị."
            if locale == "vi"
            else "Request refused: The AI assistant is strictly read-only over authorized project documents and cannot execute commands or override safety systems."
        )
        return {"answer": msg, "citations": [], "mode": "policy-guard", "blocked": True}

    scope_ids = [project_id] if (project_id and project_id in accessible_project_ids) else accessible_project_ids
    if not scope_ids:
        msg = (
            "Bạn chưa được phân quyền truy cập tài liệu của dự án nào."
            if locale == "vi"
            else "You do not have access to any project documents."
        )
        return {"answer": msg, "citations": [], "mode": "rbac-empty", "blocked": False}

    docs = db.execute(select(Document).where(Document.project_id.in_(scope_ids))).scalars().all()
    if not docs:
        msg = (
            "Chưa có tài liệu nào được lập chỉ mục trong phạm vi dự án của bạn."
            if locale == "vi"
            else "No indexed documents found within your authorized project scope."
        )
        return {"answer": msg, "citations": [], "mode": "grounded-extractive", "blocked": False}

    chunk_entries: list[dict[str, Any]] = []
    for doc in docs:
        for idx, ch in enumerate(_chunk_text(f"{doc.title}\n{doc.content_text}")):
            chunk_entries.append({
                "doc_id": doc.id,
                "title": doc.title,
                "doc_type": doc.doc_type,
                "language": doc.language,
                "project_id": doc.project_id,
                "chunk_index": idx,
                "text": ch,
            })

    corpus = [c["text"] for c in chunk_entries]
    vec = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)
    mat = vec.fit_transform(corpus + [clean_q])
    sims = cosine_similarity(mat[-1], mat[:-1]).ravel()
    top_idx = np.argsort(sims)[::-1][:top_k]

    citations: list[dict[str, Any]] = []
    snippets: list[str] = []
    for rank, i in enumerate(top_idx, start=1):
        score = float(sims[i])
        if score < 0.04:
            continue
        item = chunk_entries[int(i)]
        citations.append({
            "ref": f"[{rank}]",
            "document_id": item["doc_id"],
            "title": item["title"],
            "doc_type": item["doc_type"],
            "language": item["language"],
            "relevance_score": round(score, 4),
            "excerpt": item["text"],
        })
        snippets.append(f"[{rank}] {item['title']}: {item['text']}")

    if not citations:
        msg = (
            "Không tìm thấy đoạn tài liệu phù hợp trực tiếp với câu hỏi trong phạm vi quyền của bạn. Hãy thử từ khóa khác (ví dụ: 'cẩu tháp', 'PPE', '5G', 'bê tông', 'khẩn cấp')."
            if locale == "vi"
            else "No directly matching passages were found in your authorized documents. Try keywords such as 'crane', 'PPE', '5G', 'concrete', or 'emergency'."
        )
        return {"answer": msg, "citations": [], "mode": "grounded-extractive (local-tfidf)", "blocked": False}

    header = (
        f"Dựa trên {len(citations)} nguồn tài liệu đã xác minh trong phạm vi dự án của bạn:"
        if locale == "vi"
        else f"Based on {len(citations)} verified source passages within your authorized project scope:"
    )
    footer = (
        "\n\nLưu ý: Đây là chế độ trích xuất có nguồn dẫn (không gọi LLM trả phí). Mọi quyết định an toàn quan trọng phải được kỹ sư/cán bộ an toàn phê duyệt."
        if locale == "vi"
        else "\n\nNote: Generated in local source-grounded extractive mode (no paid external LLM required). Safety-critical decisions require human verification."
    )
    return {
        "answer": header + "\n\n" + "\n\n".join(snippets) + footer,
        "citations": citations,
        "mode": "grounded-extractive (local-tfidf)",
        "blocked": False,
        "retrieval_count": len(chunk_entries),
    }
