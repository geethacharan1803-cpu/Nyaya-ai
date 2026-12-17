"""SQLite persistence layer for matters, reports, feedback, and DPDP-aligned audit logs."""
import hashlib
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from config import settings


def get_connection() -> sqlite3.Connection:
    settings.SQLITE_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(settings.SQLITE_DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_connection()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS matters (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                user_mode TEXT NOT NULL,
                track TEXT NOT NULL,
                query_hash TEXT NOT NULL,
                report_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                request_id TEXT NOT NULL,
                query_hash TEXT NOT NULL,
                stage TEXT NOT NULL,
                provider TEXT NOT NULL,
                model_id TEXT NOT NULL,
                latency_ms INTEGER NOT NULL,
                tokens_est INTEGER DEFAULT 0,
                verified_count INTEGER DEFAULT 0,
                removed_count INTEGER DEFAULT 0,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS feedback (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                matter_id TEXT,
                rating TEXT NOT NULL,
                comment TEXT,
                created_at TEXT NOT NULL
            );
            """
        )
        conn.commit()
    finally:
        conn.close()


def hash_text(text: str) -> str:
    """Hash sensitive user input for DPDP Act 2023-aligned audit logging."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def log_audit(
    request_id: str,
    query_text: str,
    stage: str,
    provider: str,
    model_id: str,
    latency_ms: int,
    tokens_est: int = 0,
    verified_count: int = 0,
    removed_count: int = 0,
    status: str = "ok",
) -> None:
    conn = get_connection()
    try:
        conn.execute(
            """
            INSERT INTO audit_logs (
                request_id, query_hash, stage, provider, model_id,
                latency_ms, tokens_est, verified_count, removed_count, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                request_id,
                hash_text(query_text),
                stage,
                provider,
                model_id,
                latency_ms,
                tokens_est,
                verified_count,
                removed_count,
                status,
                datetime.now(timezone.utc).isoformat(),
            ),
        )
        conn.commit()
    finally:
        conn.close()


def save_matter(matter_id: str, title: str, user_mode: str, track: str, query_text: str, report: dict[str, Any]) -> None:
    conn = get_connection()
    try:
        conn.execute(
            """
            INSERT OR REPLACE INTO matters (id, title, user_mode, track, query_hash, report_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                matter_id,
                title,
                user_mode,
                track,
                hash_text(query_text),
                json.dumps(report, ensure_ascii=False),
                datetime.now(timezone.utc).isoformat(),
            ),
        )
        conn.commit()
    finally:
        conn.close()


def list_matters(limit: int = 20) -> list[dict[str, Any]]:
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT id, title, user_mode, track, created_at FROM matters ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def get_matter(matter_id: str) -> dict[str, Any] | None:
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM matters WHERE id = ?", (matter_id,)).fetchone()
        if not row:
            return None
        data = dict(row)
        data["report"] = json.loads(data.pop("report_json"))
        return data
    finally:
        conn.close()


def save_feedback(matter_id: str | None, rating: str, comment: str | None = None) -> None:
    conn = get_connection()
    try:
        conn.execute(
            "INSERT INTO feedback (matter_id, rating, comment, created_at) VALUES (?, ?, ?, ?)",
            (matter_id, rating, (comment or "")[:500], datetime.now(timezone.utc).isoformat()),
        )
        conn.commit()
    finally:
        conn.close()


def count_today_requests() -> int:
    conn = get_connection()
    try:
        today_prefix = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        row = conn.execute(
            "SELECT COUNT(DISTINCT request_id) AS cnt FROM audit_logs WHERE created_at LIKE ?",
            (f"{today_prefix}%",),
        ).fetchone()
        return int(row["cnt"]) if row else 0
    finally:
        conn.close()
