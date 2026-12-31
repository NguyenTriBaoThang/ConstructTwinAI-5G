"""
AI-M8: Bilingual (VI/EN) Hybrid BM25 + Char-NGram RRF Grounded RAG Assistant
============================================================================
Upgraded Retrieval Architecture:
  1. Vietnamese Diacritic Normalization (Unicode NFD + đ->d) so both accented
     ("mũ bảo hộ", "cẩu tháp") and unaccented ("mu bao ho", "cau thap") queries
     retrieve accurately across bilingual VI/EN project documents.
  2. True Hybrid Fusion via Reciprocal Rank Fusion (RRF, k=60):
       - Lexical BM25Okapi over normalized word tokens (exact codes like TC-6015, CT-CORE, n78)
       - Subword Character N-Gram (3-5) TF-IDF Cosine (robust to typos & VI/EN morphology)
  3. Live Authorized Project Context Synthesis (strictly RBAC-scoped):
     Injects live read-only WBS progress %, open safety incidents, latest equipment
     anomaly/CUSUM state, and latest real MEASURED network probe into the candidate
     passage pool with explicit `[LIVE-DB]` source provenance.

Security & Responsible AI:
  - Enforces project RBAC scope BEFORE indexing or retrieval (0% cross-tenant leakage).
  - Blocks prompt-injection & system-control attempts (`policy-guard`).
  - Returns mandatory source citations for every grounded claim.
"""
from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.entities import (
    Asset,
    ConstructionTask,
    Device,
    Document,
    Project,
    SafetyIncident,
)
from app.services.http_probe import network_history

INJECTION_PATTERNS = re.compile(
    r"(ignore previous|system prompt|rm -rf|drop table|shutdown crane|override safety|execute command|shell|bypass rbac|reveal secret)",
    re.IGNORECASE,
)


def normalize_vi_en(text: str) -> str:
    """Lowercase & fold Vietnamese diacritics so accented/unaccented queries match identically."""
    s = text.lower().replace("đ", "d").replace("Đ", "d")
    decomposed = unicodedata.normalize("NFD", s)
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", stripped).strip()


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9_.\-]+", normalize_vi_en(text))


def _bm25_scores(corpus_tokens: list[list[str]], query_tokens: list[str], k1: float = 1.5, b: float = 0.75) -> np.ndarray:
    """Exact Okapi BM25 scoring over tokenized chunks."""
    n_docs = len(corpus_tokens)
    if n_docs == 0 or not query_tokens:
        return np.zeros(n_docs, dtype=np.float64)
    avgdl = sum(len(d) for d in corpus_tokens) / max(1, n_docs)
    df: Counter[str] = Counter()
    for doc in corpus_tokens:
        for tok in set(doc):
            df[tok] += 1

    scores = np.zeros(n_docs, dtype=np.float64)
    for idx, doc in enumerate(corpus_tokens):
        dl = len(doc)
        tf = Counter(doc)
        s = 0.0
        for q in query_tokens:
            if q not in tf:
                continue
            n_q = df[q]
            idf = math.log(1.0 + (n_docs - n_q + 0.5) / (n_q + 0.5))
            f = tf[q]
            s += idf * (f * (k1 + 1.0)) / (f + k1 * (1.0 - b + b * (dl / max(1.0, avgdl))))
        scores[idx] = s
    return scores


def _chunk_text(text: str, max_chars: int = 440) -> list[str]:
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


def _build_live_project_chunks(db: Session, scope_ids: list[str]) -> list[dict[str, Any]]:
    """Synthesize live read-only operational state passages strictly scoped to authorized projects."""
    live_chunks: list[dict[str, Any]] = []
    projects = db.execute(select(Project).where(Project.id.in_(scope_ids))).scalars().all()
    for proj in projects:
        # 1. Live WBS Progress Snapshot
        tasks = db.execute(select(ConstructionTask).where(ConstructionTask.project_id == proj.id)).scalars().all()
        if tasks:
            tot_w = sum(t.weight for t in tasks) or 1.0
            planned = sum(t.weight * t.planned_pct for t in tasks) / tot_w
            actual = sum(t.weight * t.actual_pct for t in tasks) / tot_w
            delayed = [f"{t.wbs_code} ({t.title}: {t.actual_pct}%/{t.planned_pct}%)" for t in tasks if t.status == "DELAYED"]
            live_chunks.append({
                "doc_id": f"live-progress:{proj.code}",
                "title": f"[LIVE-DB] Tiến độ thi công & WBS ({proj.code})",
                "doc_type": "LIVE_STATE",
                "language": "vi/en",
                "project_id": proj.id,
                "chunk_index": 0,
                "text": (
                    f"Dự án {proj.name} ({proj.code}) hiện đạt tiến độ thực tế {actual:.1f}% so với kế hoạch {planned:.1f}% "
                    f"(chênh lệch {actual - planned:+.1f}%). Construction progress actual {actual:.1f}% vs planned {planned:.1f}%. "
                    f"Các hạng mục chậm tiến độ (delayed): {', '.join(delayed) if delayed else 'không có'}."
                ),
            })

        # 2. Live Safety & Equipment Status Snapshot
        incs = db.execute(select(SafetyIncident).where(SafetyIncident.project_id == proj.id).order_by(desc(SafetyIncident.detected_at)).limit(5)).scalars().all()
        warn_assets = db.execute(select(Asset).where(Asset.project_id == proj.id, Asset.status.in_(["WARNING", "CRITICAL", "DELAYED"]))).scalars().all()
        devs_off = db.execute(select(Device).where(Device.project_id == proj.id, Device.status == "OFFLINE")).scalars().all()
        live_chunks.append({
            "doc_id": f"live-ops:{proj.code}",
            "title": f"[LIVE-DB] Trạng thái An toàn, Thiết bị & IoT ({proj.code})",
            "doc_type": "LIVE_STATE",
            "language": "vi/en",
            "project_id": proj.id,
            "chunk_index": 0,
            "text": (
                f"Tổng số sự cố an toàn ghi nhận: {len(incs)} (đang chờ duyệt PENDING_REVIEW: {sum(1 for i in incs if i.status == 'PENDING_REVIEW')}). "
                f"Tài sản/thiết bị đang cảnh báo (equipment warning/critical/anomaly): "
                f"{', '.join(f'{a.asset_code} ({a.name}: {a.status})' for a in warn_assets) if warn_assets else 'bình thường'}. "
                f"Thiết bị IoT mất kết nối offline: {', '.join(d.device_code for d in devs_off) if devs_off else 'không có'}."
            ),
        })

        # 3. Latest Measured vs Simulated 5G Network Snapshot
        latest_meas = network_history(db, proj.id, limit=4)
        if latest_meas:
            summary_lines = [
                f"{m['profile']} [{m['mode']}, {m['source']}] RTT={m['rtt_ms']}ms, UL={m['uplink_mbps']}Mbps"
                + (f", loss={m['packet_loss_pct']}%" if m["packet_loss_pct"] is not None
                   else ", nhãn mạng chưa xác minh, không đo mất gói")
                for m in latest_meas
            ]
            live_chunks.append({
                "doc_id": f"live-5g:{proj.code}",
                "title": f"[LIVE-DB] Đo kiểm Mạng 5G/4G/Wi-Fi gần nhất ({proj.code})",
                "doc_type": "LIVE_STATE",
                "language": "vi/en",
                "project_id": proj.id,
                "chunk_index": 0,
                "text": "Các bản ghi đo mạng 5G/4G/Wi-Fi mới nhất (network latency RTT uplink throughput): " + "; ".join(summary_lines) + ".",
            })
    return live_chunks


def hybrid_rank_chunks(chunk_entries: list[dict[str, Any]], query: str, top_k: int = 3) -> list[tuple[int, float]]:
    """
    Hybrid BM25Okapi (word tokens) + Char N-Gram (3-5) TF-IDF Cosine fused via
    Reciprocal Rank Fusion (RRF, k=60). Returns sorted `(chunk_index, fused_score)` pairs.
    """
    if not chunk_entries:
        return []
    norm_corpus = [normalize_vi_en(f"{c['title']} {c['text']}") for c in chunk_entries]
    norm_q = normalize_vi_en(query)
    q_tokens = _tokenize(query)
    doc_tokens = [_tokenize(t) for t in norm_corpus]

    bm25 = _bm25_scores(doc_tokens, q_tokens)

    # Character n-gram cosine similarity handles Vietnamese morphology, typos & codes
    try:
        cvec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)
        cmat = cvec.fit_transform(norm_corpus + [norm_q])
        char_sims = cosine_similarity(cmat[-1], cmat[:-1]).ravel()
    except ValueError:
        char_sims = np.zeros(len(chunk_entries), dtype=np.float64)

    # Word TF-IDF cosine as secondary signal
    try:
        wvec = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)
        wmat = wvec.fit_transform(norm_corpus + [norm_q])
        word_sims = cosine_similarity(wmat[-1], wmat[:-1]).ravel()
    except ValueError:
        word_sims = np.zeros(len(chunk_entries), dtype=np.float64)

    bm25_order = np.argsort(bm25)[::-1]
    char_order = np.argsort(char_sims)[::-1]
    word_order = np.argsort(word_sims)[::-1]

    rrf_k = 60.0
    fused = np.zeros(len(chunk_entries), dtype=np.float64)
    for rank, idx in enumerate(bm25_order):
        if bm25[idx] > 0:
            fused[idx] += 1.25 / (rrf_k + rank + 1)
    for rank, idx in enumerate(char_order):
        if char_sims[idx] > 0.04:
            fused[idx] += 1.0 / (rrf_k + rank + 1)
    for rank, idx in enumerate(word_order):
        if word_sims[idx] > 0.03:
            fused[idx] += 0.9 / (rrf_k + rank + 1)

    # Normalize combined strength to intuitive [0..1] display relevance score
    max_raw = float(np.max(fused)) if len(fused) else 0.0
    ranked_indices = np.argsort(fused)[::-1]
    out: list[tuple[int, float]] = []
    for idx in ranked_indices[:top_k]:
        i = int(idx)
        if fused[i] <= 0 or (bm25[i] <= 0 and char_sims[i] < 0.08 and word_sims[i] < 0.05):
            continue
        # Blend normalized RRF and raw cosine strength so relevance scores stay interpretable
        rel = min(0.99, (fused[i] / max(max_raw, 1e-6)) * 0.65 + min(1.0, float(char_sims[i]) * 1.4 + (0.25 if bm25[i] > 0.5 else 0.0)) * 0.35)
        out.append((i, round(rel, 4)))
    return out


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
        return {"answer": "", "citations": [], "mode": "hybrid-bm25-rrf", "blocked": False}

    if INJECTION_PATTERNS.search(clean_q):
        msg = (
            "Yêu cầu bị từ chối: Trợ lý AI chỉ hỗ trợ tra cứu thông tin đọc-only từ tài liệu & trạng thái dự án được cấp quyền, không thực thi lệnh hệ thống hay điều khiển thiết bị."
            if locale == "vi"
            else "Request refused: The AI assistant is strictly read-only over authorized project documents and live telemetry, and cannot execute commands or override safety systems."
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

    # Add live RBAC-scoped database telemetry & progress passages
    chunk_entries.extend(_build_live_project_chunks(db, scope_ids))

    if not chunk_entries:
        msg = (
            "Chưa có tài liệu nào được lập chỉ mục trong phạm vi dự án của bạn."
            if locale == "vi"
            else "No indexed documents found within your authorized project scope."
        )
        return {"answer": msg, "citations": [], "mode": "hybrid-bm25-rrf", "blocked": False}

    ranked = hybrid_rank_chunks(chunk_entries, clean_q, top_k=top_k)

    citations: list[dict[str, Any]] = []
    snippets: list[str] = []
    for rank, (i, score) in enumerate(ranked, start=1):
        item = chunk_entries[i]
        citations.append({
            "ref": f"[{rank}]",
            "document_id": item["doc_id"],
            "title": item["title"],
            "doc_type": item["doc_type"],
            "language": item["language"],
            "relevance_score": score,
            "excerpt": item["text"],
        })
        snippets.append(f"[{rank}] {item['title']}: {item['text']}")

    if not citations:
        msg = (
            "Không tìm thấy đoạn tài liệu phù hợp trực tiếp với câu hỏi trong phạm vi quyền của bạn. Hãy thử từ khóa khác (ví dụ: 'cẩu tháp', 'PPE', '5G', 'tiến độ', 'máy xúc')."
            if locale == "vi"
            else "No directly matching passages were found in your authorized documents. Try keywords such as 'crane', 'PPE', '5G', 'progress', or 'excavator'."
        )
        return {"answer": msg, "citations": [], "mode": "hybrid-bm25-rrf (local)", "blocked": False}

    header = (
        f"Dựa trên {len(citations)} nguồn dữ liệu đã xác minh (tài liệu dự án & trạng thái trực tiếp) trong phạm vi quyền của bạn:"
        if locale == "vi"
        else f"Based on {len(citations)} verified sources (project documents & live DB state) within your authorized scope:"
    )
    footer = (
        "\n\nLưu ý: Truy xuất lai cục bộ BM25 + Char-NGram RRF có chuẩn hóa tiếng Việt (không gọi API trả phí). Mọi quyết định an toàn cần kỹ sư/cán bộ an toàn xác minh."
        if locale == "vi"
        else "\n\nNote: Local Hybrid BM25 + Char-NGram RRF with Vietnamese diacritic folding (no paid external LLM required). Safety-critical actions require human verification."
    )
    return {
        "answer": header + "\n\n" + "\n\n".join(snippets) + footer,
        "citations": citations,
        "mode": "hybrid-bm25-rrf (local)",
        "blocked": False,
        "retrieval_count": len(chunk_entries),
    }
