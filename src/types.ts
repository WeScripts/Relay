export type StepPhase = 'start' | 'finish' | 'meta';

export type StepStatus =
  | 'working'
  | 'done'
  | 'error'
  | 'blocked'
  | 'waiting_user'
  | 'skipped'
  | 'canceled'
  | 'note';

export type AgentRole =
  | 'planner'
  | 'coder'
  | 'tester'
  | 'reviewer'
  | 'ops'
  | 'docs'
  | 'custom';

export interface StepMetrics {
  duration_ms?: number;
  model?: string;
  tokens?: number;
  files_touched?: number;
}

export interface FeedPost {
  id: string;
  schema: number;
  task_id: string;
  agent: string;
  channel: string;
  role: AgentRole | string;
  step: number;
  phase: StepPhase;
  parent_step: number | null;
  status: StepStatus;
  milestone: boolean;
  closeout: boolean;
  text: string;
  metrics?: StepMetrics;
  pinned?: boolean;
  starred?: boolean;
  archived?: boolean;
  created_at: string;
  received_at: string;
  idempotency_key: string;
}

export interface CreatePostInput {
  schema?: number;
  task_id?: string;
  agent: string;
  channel: string;
  role?: AgentRole | string;
  step?: number;
  phase?: StepPhase;
  parent_step?: number | null;
  status?: StepStatus;
  milestone?: boolean;
  closeout?: boolean;
  text: string;
  metrics?: StepMetrics;
  created_at?: string;
  idempotency_key?: string;
}

export type RelayTab = 'stream' | 'runs' | 'velocity' | 'prompt' | 'api';

export type TimeWindow = 'all' | '5m' | '15m' | '1h' | '6h' | '24h' | '7d';

export interface ChannelRun {
  channel: string;
  taskId: string;
  agents: string[];
  latestStatus: StepStatus;
  totalSteps: number;
  doneSteps: number;
  errorSteps: number;
  retrySteps: number;
  milestones: number;
  startedAt: string;
  updatedAt: string;
  durationMs: number;
  posts: FeedPost[];
}

export interface AgentVelocityStat {
  agent: string;
  totalPosts: number;
  doneCount: number;
  errorCount: number;
  activeMinutes: number;
  stepsPerMinute: number;
  avgDurationMs: number;
  totalTokens: number;
  channels: string[];
  sparkline: number[];
  latestStatus: StepStatus;
  lastActiveAt: string;
}

export interface SavedView {
  id: string;
  name: string;
  agents: string[];
  channels: string[];
  statuses: StepStatus[];
  timeWindow: TimeWindow;
  search: string;
}
