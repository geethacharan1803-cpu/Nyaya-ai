"""Pydantic schemas for NYAYA AI requests, agent outputs, and verified reports."""
from typing import Literal
from pydantic import BaseModel, Field


UserMode = Literal["Citizen", "Advocate", "Law Student/Researcher"]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., max_length=4000)


class ReportRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=4000, description="Plain-language legal problem")
    user_mode: UserMode = "Citizen"
    follow_up_answers: str | None = Field(default=None, max_length=1500)
    chat_history: list[ChatMessage] = Field(default_factory=list)
    response_language: Literal["en-IN", "te-IN", "hi-IN"] = "en-IN"


class IntakeResult(BaseModel):
    parties: list[str] = Field(default_factory=list)
    incident_summary: str = ""
    dates_mentioned: list[str] = Field(default_factory=list)
    relief_sought: str = ""
    missing_details: list[str] = Field(default_factory=list)
    track: str = "General-Indian-Law"
    case_nature: str = "Legal Consultation"
    case_nature_reason: str = ""
    complexity: Literal["low", "medium", "high"] = "medium"


class ProvisionItem(BaseModel):
    provision: str
    law_name: str
    explanation: str
    chunk_id: str


class ConstitutionalArticleItem(BaseModel):
    article: str
    title: str
    protection_explanation: str
    chunk_id: str = "LIVE_WEB"


class OpposingArgumentItem(BaseModel):
    attack: str
    rebuttal: str


class PrecedentItem(BaseModel):
    case_name: str
    year: int | None = None
    court: str = ""
    principle: str
    status_note: str = "In force"
    chunk_id: str


class ArgumentsBlock(BaseModel):
    claimant_view: list[str] = Field(default_factory=list)
    defence_view: list[str] = Field(default_factory=list)
    evidence_gaps: list[str] = Field(default_factory=list)


class FilingStep(BaseModel):
    step_number: int
    title: str
    detail: str
    chunk_id: str | None = None


class CitationItem(BaseModel):
    chunk_id: str
    source: str
    article_or_section: str
    year: int
    court: str
    status_note: str
    page: int
    excerpt: str
    verified: bool
    verification_note: str


class VerificationSummary(BaseModel):
    total_draft_citations: int
    verified_count: int
    removed_unverified_count: int
    verifier_model: str
    cross_checked: bool


class RouteInfo(BaseModel):
    route_name: str
    provider: str
    model_id: str
    reason: str


class LiveSourceItem(BaseModel):
    title: str
    url: str
    snippet: str
    domain: str


class ReportResponse(BaseModel):
    request_id: str
    status: Literal["completed", "refused_out_of_scope"]
    user_mode: UserMode
    track: str
    routed_to: RouteInfo
    intake: IntakeResult
    case_summary: str
    relevant_provisions: list[ProvisionItem] = Field(default_factory=list)
    constitutional_articles: list[ConstitutionalArticleItem] = Field(default_factory=list)
    precedents: list[PrecedentItem] = Field(default_factory=list)
    arguments: ArgumentsBlock = Field(default_factory=ArgumentsBlock)
    opposing_arguments: list[OpposingArgumentItem] = Field(default_factory=list)
    limitation_status: str = ""
    evidence_score: int = 50
    available_proofs: list[str] = Field(default_factory=list)
    missing_proofs: list[str] = Field(default_factory=list)
    sec63_bsa_required: bool = False
    sec63_bsa_note: str = ""
    where_to_approach: str = ""
    evidence_timeline: list[str] = Field(default_factory=list)
    filing_roadmap: list[FilingStep] = Field(default_factory=list)
    statement_template: str = ""
    next_steps: list[str] = Field(default_factory=list)
    complaint_draft: str = ""
    case_nature: str = ""
    case_nature_reason: str = ""
    response_language: str = "en-IN"
    citations: list[CitationItem] = Field(default_factory=list)
    live_sources: list[LiveSourceItem] = Field(default_factory=list)
    verification_summary: VerificationSummary
    disclaimer: str = (
        "Informational support only. Not legal advice or a court decision. "
        "Lawyer review recommended for high-stakes matters."
    )
    lawyer_review_required: bool = True


class FeedbackRequest(BaseModel):
    matter_id: str | None = None
    rating: Literal["helpful", "wrong_citation", "incomplete"]
    comment: str | None = Field(default=None, max_length=500)


class FollowUpChatRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=4000)
    user_mode: UserMode = "Citizen"
    language_code: Literal["en-IN", "te-IN", "hi-IN"] = "en-IN"
    chat_history: list[ChatMessage] = Field(default_factory=list)


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=3000)
    language_code: Literal["en-IN", "te-IN", "hi-IN"] = "en-IN"
