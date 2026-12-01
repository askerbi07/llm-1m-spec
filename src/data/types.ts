/** Единые типы данных. UI и Markdown-экспорт читают одни и те же структуры. */

export type Status = 'fact' | 'estimate' | 'assumption' | 'unverified' | 'decision';
export type OSPlatform = 'windows' | 'linux';

export const STATUS_LABELS: Record<Status, string> = {
  fact: 'ФАКТ',
  estimate: 'ОЦЕНКА',
  assumption: 'ДОПУЩЕНИЕ',
  unverified: 'НЕ ПРОВЕРЕНО',
  decision: 'РЕШЕНИЕ',
};

export const STATUS_HINTS: Record<Status, string> = {
  fact: 'проверено по источнику',
  estimate: 'расчёт / коридор с допущениями',
  assumption: 'принято без ответа пользователя',
  unverified: 'источник не найден / требует замера',
  decision: 'архитектурный выбор, Decision Register',
};

export interface HardwareFact {
  id: string;
  name: string;
  specs: string[];
  role: string;
  status: Status;
  source?: string;
}

export interface ClarifyingQuestion {
  id: string;
  question: string;
  whyItMatters: string;
  defaultAssumption: string;
  impact: string;
  status: Status;
}

export interface DecisionRecord {
  id: string;
  question: string;
  decision: string;
  rationale: string;
  status: Status;
  supersedes?: string;
}

export interface ModelProfile {
  id: string;
  name: string;
  engine: 'lmstudio' | 'strata' | 'cpu';
  role: string;
  nativeContext?: number;
  weightsGB: Record<string, number>;
  kvKBPerTokenFp16?: number;
  recommendedContext: number;
  recommendedKvQuant: 'FP16' | 'Q8_0' | 'Q4_0';
  notes: string[];
  status: Status;
}

export interface ConfigSnippet {
  id: string;
  title: string;
  platform: OSPlatform | 'all';
  language: string;
  code: string;
  warnings?: string[];
  status: Status;
}

export interface ConfigTab {
  id: string;
  label: string;
  intro: string;
  snippets: ConfigSnippet[];
}

export interface BenchmarkRow {
  effectiveContext: string;
  activeVramTokens: string;
  decodeTokSec: string;
  ttftRag: string;
  ttftRaw: string;
  ttftColdRestore: string;
  vramUsed: string;
  verdict: string;
  status: Status;
}

export interface RoadmapPhase {
  id: string;
  title: string;
  duration: string;
  goal: string;
  steps: string[];
  acceptance: string;
}

export interface FailurePoint {
  id: string;
  point: string;
  symptom: string;
  diagnosis: string;
  fix: string;
}

export interface Alternative {
  rank: string;
  title: string;
  impact: string;
  details: string;
  caveat?: string;
  status: Status;
}

export interface FactcheckRow {
  claim: string;
  found: string;
  status: Status;
  ref?: string;
}

export interface MetricRow {
  metric: string;
  target: string;
  how: string;
  status: Status;
}

export interface PortRow {
  port: string;
  service: string;
  owner: string;
  note: string;
}

export interface FlowStep {
  id: string;
  title: string;
  detail: string;
}

export interface WhereItLives {
  item: string;
  layer: string;
  note: string;
  status: Status;
}

export interface LayerSpec {
  id: 'L1' | 'L2' | 'L3';
  name: string;
  medium: string;
  stores: string;
  speed: string;
  rule: string;
  details: string[];
}

export interface BottleneckRow {
  operation: string;
  cost: string;
  risk: string;
  mitigation: string;
  status: Status;
}

export interface RiskBlock {
  id: string;
  title: string;
  items: string[];
}

export interface SourceItem {
  id: string;
  name: string;
  location: string;
  note: string;
}

export interface MeasurementItem {
  id: string;
  what: string;
  how: string;
}

export interface DisclaimerItem {
  text: string;
}
