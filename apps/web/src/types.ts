export type UserMode = "Citizen" | "Advocate" | "Law Student/Researcher";

export interface IntakeResult {
  parties: string[];
  incident_summary: string;
  dates_mentioned: string[];
  relief_sought: string;
  missing_details: string[];
  track: string;
  complexity: string;
}

export interface ProvisionItem {
  provision: string;
  law_name: string;
  explanation: string;
  chunk_id: string;
}

export interface ConstitutionalArticleItem {
  article: string;
  title: string;
  protection_explanation: string;
  chunk_id: string;
}

export interface OpposingArgumentItem {
  attack: string;
  rebuttal: string;
}

export interface PrecedentItem {
  case_name: string;
  year?: number;
  court: string;
  principle: string;
  status_note: string;
  chunk_id: string;
}

export interface ArgumentsBlock {
  claimant_view: string[];
  defence_view: string[];
  evidence_gaps: string[];
}

export interface FilingStep {
  step_number: number;
  title: string;
  detail: string;
  chunk_id?: string | null;
}

export interface CitationItem {
  chunk_id: string;
  source: string;
  article_or_section: string;
  year: number;
  court: string;
  status_note: string;
  page: number;
  excerpt: string;
  verified: boolean;
  verification_note: string;
}

export interface VerificationSummary {
  total_draft_citations: number;
  verified_count: number;
  removed_unverified_count: number;
  verifier_model: string;
  cross_checked: boolean;
}

export interface RouteInfo {
  route_name: string;
  provider: string;
  model_id: string;
  reason: string;
}

export interface LiveSourceItem {
  title: string;
  url: string;
  snippet: string;
  domain: string;
}

export interface ReportResponse {
  request_id: string;
  status: "completed" | "refused_out_of_scope";
  user_mode: UserMode;
  track: string;
  routed_to: RouteInfo;
  intake: IntakeResult;
  case_summary: string;
  relevant_provisions: ProvisionItem[];
  constitutional_articles?: ConstitutionalArticleItem[];
  precedents: PrecedentItem[];
  arguments: ArgumentsBlock;
  opposing_arguments?: OpposingArgumentItem[];
  limitation_status?: string;
  evidence_score?: number;
  available_proofs?: string[];
  missing_proofs?: string[];
  sec63_bsa_required?: boolean;
  sec63_bsa_note?: string;
  where_to_approach?: string;
  evidence_timeline: string[];
  filing_roadmap: FilingStep[];
  statement_template?: string;
  next_steps: string[];
  complaint_draft?: string;
  case_nature?: string;
  case_nature_reason?: string;
  response_language?: string;
  citations: CitationItem[];
  live_sources?: LiveSourceItem[];
  verification_summary: VerificationSummary;
  disclaimer: string;
  lawyer_review_required: boolean;
}

export interface CorpusItem {
  chunk_id: string;
  doc_type: string;
  title: string;
  article_or_section: string;
  year: number;
  court: string;
  status_note: string;
  domain_tags: string[];
  page: number;
  text: string;
}

export interface MatterSummary {
  id: string;
  title: string;
  user_mode: UserMode;
  track: string;
  created_at: string;
}

export interface VoiceChatResponse {
  mode?: "initial_report" | "followup";
  request_id: string;
  transcript: string;
  language_code: string;
  reply: string;
  speaker: string;
  mime_type: string;
  audio_base64: string;
  live_sources?: LiveSourceItem[];
  model_used: string;
  report?: ReportResponse | null;
  disclaimer: string;
}

export interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  language_code: string;
  audio_base64?: string;
  mime_type?: string;
  live_sources?: LiveSourceItem[];
  model_used?: string;
}
