"""Bulletproof Provider-Agnostic Multi-Model LLM Router with zero-crash JSON & plain-text fallback."""
import json
import logging
import os
import re
import time
from typing import Any

from config import load_models_config, settings
from db import log_audit

logger = logging.getLogger("nyaya.router")


def _clean_key(val: str) -> str:
    return (val or "").strip().strip('"').strip("'")


def safe_parse_response(raw_text: str) -> dict[str, Any]:
    """Parse LLM JSON safely; strip fences/control chars, and wrap raw text if JSON still fails."""
    cleaned = re.sub(r"<think>.*?</think>", "", raw_text or "", flags=re.DOTALL).strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, flags=re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    else:
        brace_start = cleaned.find("{")
        brace_end = cleaned.rfind("}")
        if brace_start != -1 and brace_end != -1 and brace_end > brace_start:
            cleaned = cleaned[brace_start : brace_end + 1]

    for attempt_str in (cleaned, re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", " ", cleaned)):
        try:
            parsed = json.loads(attempt_str, strict=False)
            if isinstance(parsed, dict):
                return parsed
        except Exception:
            pass

    logger.warning("Falling back to raw_text wrapper after JSON parse failure.")
    plain = re.sub(r"```(?:json)?|```", "", raw_text or "").strip()
    return {
        "case_summary": plain,
        "reply": plain,
        "case_nature": "Legal Consultation",
        "case_nature_reason": "Generated from retrieved Indian legal sources.",
    }


class MultiModelRouter:
    """Routes requests across Gemini and Groq (Qwen3 / Llama / GPT-OSS) with non-blocking fallback."""

    def __init__(self) -> None:
        self.routes_cfg = load_models_config().get("routes", {})

    def _gemini_key(self) -> str:
        return _clean_key(os.getenv("GEMINI_API_KEY", settings.GEMINI_API_KEY))

    def _groq_key(self) -> str:
        return _clean_key(os.getenv("GROQ_API_KEY", settings.GROQ_API_KEY))

    def _openrouter_key(self) -> str:
        return _clean_key(os.getenv("OPENROUTER_API_KEY", settings.OPENROUTER_API_KEY))

    def _is_provider_ready(self, provider: str) -> bool:
        if provider == "gemini":
            k = self._gemini_key()
            return bool(k and k != "your_gemini_api_key_here")
        if provider == "groq":
            return bool(self._groq_key())
        if provider == "openrouter":
            return bool(self._openrouter_key())
        return False

    def _resolve_model(self, spec: dict[str, Any]) -> tuple[str, str]:
        provider = spec.get("provider", "gemini")
        env_name = spec.get("model_env", "")
        model_id = _clean_key(os.getenv(env_name, "")) if env_name else ""
        if not model_id:
            model_id = spec.get("fallback_model", settings.GEMINI_FLASH_MODEL)
        return provider, model_id

    def _call_gemini(self, model_id: str, system_prompt: str, user_prompt: str) -> str:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=self._gemini_key())
        try:
            resp = client.models.generate_content(
                model=model_id,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    temperature=0.1,
                    response_mime_type="application/json",
                ),
            )
            return resp.text or "{}"
        except Exception as exc:
            logger.warning("Gemini JSON mode failed for %s (%r), retrying plain text.", model_id, exc)
            resp = client.models.generate_content(
                model=model_id,
                contents=f"{system_prompt}\n\n{user_prompt}",
            )
            return resp.text or ""

    def _call_openai_compat(
        self, base_url: str, api_key: str, model_id: str, system_prompt: str, user_prompt: str, timeout: float = 25.0
    ) -> str:
        from openai import OpenAI

        client = OpenAI(base_url=base_url, api_key=api_key, timeout=timeout)
        try:
            resp = client.chat.completions.create(
                model=model_id,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.1,
                max_tokens=4096,
                response_format={"type": "json_object"},
            )
        except Exception as exc:
            logger.warning("OpenAI-compat JSON mode failed for %s (%r), retrying plain text.", model_id, exc)
            resp = client.chat.completions.create(
                model=model_id,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.1,
                max_tokens=4096,
            )
        return resp.choices[0].message.content or ""

    def call_json(
        self,
        route_name: str,
        system_prompt: str,
        user_prompt: str,
        request_id: str,
        query_for_hash: str,
        stage: str,
        timeout: float = 25.0,
    ) -> tuple[dict[str, Any], str, str]:
        """Call primary model for route_name, falling back cleanly across Gemini & Groq models."""
        route = self.routes_cfg.get(route_name, {})
        candidates: list[tuple[str, str]] = []

        if self._is_provider_ready("gemini") and route_name != "verifier_crosscheck":
            for gm in (settings.GEMINI_FLASH_MODEL, "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash"):
                if gm and ("gemini", gm) not in candidates:
                    candidates.append(("gemini", gm))

        for key in ("primary", "fallback"):
            if key in route:
                prov, mid = self._resolve_model(route[key])
                if self._is_provider_ready(prov) and (prov, mid) not in candidates:
                    candidates.append((prov, mid))

        if self._is_provider_ready("groq"):
            for m in ("llama-3.3-70b-versatile", settings.GROQ_QWEN_MODEL, settings.GROQ_FAST_MODEL, "openai/gpt-oss-120b"):
                if m and ("groq", m) not in candidates:
                    candidates.append(("groq", m))

        if not candidates:
            raise RuntimeError("No LLM API key configured. Please set GEMINI_API_KEY or GROQ_API_KEY in .env.")

        last_err: Exception | None = None
        for provider, model_id in candidates:
            t0 = time.perf_counter()
            try:
                if provider == "gemini":
                    raw = self._call_gemini(model_id, system_prompt, user_prompt)
                elif provider == "groq":
                    raw = self._call_openai_compat(
                        "https://api.groq.com/openai/v1",
                        self._groq_key(),
                        model_id,
                        system_prompt,
                        user_prompt,
                        timeout=timeout,
                    )
                else:
                    raw = self._call_openai_compat(
                        "https://openrouter.ai/api/v1",
                        self._openrouter_key(),
                        model_id,
                        system_prompt,
                        user_prompt,
                        timeout=timeout,
                    )
                parsed = safe_parse_response(raw)
                latency_ms = int((time.perf_counter() - t0) * 1000)
                tokens_est = (len(system_prompt) + len(user_prompt) + len(raw)) // 4
                log_audit(
                    request_id=request_id,
                    query_text=query_for_hash,
                    stage=stage,
                    provider=provider,
                    model_id=model_id,
                    latency_ms=latency_ms,
                    tokens_est=tokens_est,
                    status="ok",
                )
                return parsed, provider, model_id
            except Exception as exc:
                latency_ms = int((time.perf_counter() - t0) * 1000)
                logger.error("Model %s/%s failed at stage %s: %r", provider, model_id, stage, exc)
                log_audit(
                    request_id=request_id,
                    query_text=query_for_hash,
                    stage=stage,
                    provider=provider,
                    model_id=model_id,
                    latency_ms=latency_ms,
                    status="fallback_error",
                )
                last_err = exc

        # Graceful fallback for intake_classifier so the pipeline never crashes at stage 1
        if stage == "intake":
            logger.warning("Returning fallback intake dict after all models failed: %r", last_err)
            return (
                {
                    "parties": [],
                    "incident_summary": query_for_hash[:300],
                    "dates_mentioned": [],
                    "relief_sought": "Legal guidance and procedural steps",
                    "missing_details": [],
                    "track": "General-Indian-Law",
                    "case_nature": "Legal Consultation",
                    "case_nature_reason": "Fallback classification applied.",
                    "complexity": "medium",
                },
                "fallback",
                "rule-based-intake",
            )

        logger.error("All models failed for route '%s' (stage=%s): %r", route_name, stage, last_err)
        return (
            {
                "case_summary": "Temporary AI provider rate-limit or connectivity issue. Please verify your API keys or retry in a few seconds.",
                "reply": "Temporary AI provider rate-limit or connectivity issue. Please retry in a few seconds.",
                "case_nature": "Legal Consultation",
                "case_nature_reason": f"Fallback response (last provider error: {last_err})",
            },
            "fallback",
            "safe-text-fallback",
        )

    def pick_analysis_route(self, user_mode: str, complexity: str) -> tuple[str, str]:
        if user_mode == "Law Student/Researcher" or complexity == "high":
            return "student_research_deep", f"{user_mode} ({complexity} complexity) -> deep statutory & constitutional analysis"
        if user_mode == "Advocate" or complexity == "medium":
            return "advocate_balanced", f"{user_mode} ({complexity} complexity) -> balanced precedent & opposing-arguments model"
        return "citizen_low_medium", f"{user_mode} ({complexity} complexity) -> fast plain-language guidance model"
