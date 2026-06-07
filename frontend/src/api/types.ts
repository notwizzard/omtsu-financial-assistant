export type Necessity = "essential" | "desirable" | "emotional" | "impulsive";
export type Regularity = "one_time" | "recurring" | "subscription";
export type GoalImpact = "aligned" | "neutral" | "harmful";
export type UploadStatus = "pending" | "processing" | "done" | "failed";

export interface OnboardingProfile {
  income_band: "<50k" | "50-100k" | "100-200k" | "200-400k" | ">400k" | "skip";
  primary_goal: "save_cushion" | "pay_off_debt" | "big_purchase" | "invest" | "just_track";
  saving_intensity: "relaxed" | "balanced" | "strict";
  household: "single" | "couple" | "family_kids" | "skip";
  weak_spots: string;
  notes: string;
}

export interface User {
  id: string;
  onboarded: boolean;
  profile: Partial<OnboardingProfile>;
}

export interface Expense {
  id: string;
  name: string;
  merchant: string | null;
  amount: number;
  currency: string;
  spent_on: string;
  category: string;
  necessity: Necessity;
  regularity: Regularity;
  goal_impact: GoalImpact;
  confidence: number | null;
  reasoning: string | null;
}

export interface UploadFileOut {
  id: string;
  original_filename: string | null;
  content_type: string | null;
  size_bytes: number | null;
}

export interface Upload {
  id: string;
  comment: string | null;
  spent_on: string | null;
  date_from_document: boolean;
  status: UploadStatus;
  error: string | null;
  created_at: string;
  processed_at: string | null;
  files: UploadFileOut[];
  expenses?: Expense[];
}

export interface Bucket {
  key: string;
  label: string;
  amount: number;
  count: number;
  share: number;
}

export interface TimePoint {
  date: string;
  amount: number;
}

export interface Signal {
  level: "info" | "warning" | "positive";
  title: string;
  detail: string;
  category: string | null;
  change_pct: number | null;
}

export interface ExpensePage {
  items: Expense[];
  total: number;
  has_more: boolean;
}

export interface ExpenseUpdate {
  name?: string;
  merchant?: string | null;
  amount?: number;
  spent_on?: string;
  category?: string;
  necessity?: Necessity;
  regularity?: Regularity;
  goal_impact?: GoalImpact;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AnalyticsRange {
  min: string | null;
  max: string | null;
  count: number;
}

export interface AnalyticsSummary {
  period_start: string;
  period_end: string;
  total: number;
  count: number;
  avg_check: number;
  prev_total: number;
  total_change_pct: number | null;
  by_category: Bucket[];
  by_necessity: Bucket[];
  by_regularity: Bucket[];
  by_goal_impact: Bucket[];
  timeseries: TimePoint[];
  top_merchants: Bucket[];
  signals: Signal[];
}
