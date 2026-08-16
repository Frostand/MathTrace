export type StudyMode = "content" | "competition";
export type DayStatus = "completed" | "today" | "upcoming" | "overdue" | "rescheduled";
export type DayKind = "learn" | "review" | "diagnostic" | "test" | "repair";
export type AttemptStatus = "independent" | "assisted" | "solution_viewed" | "incorrect" | "skipped";
export type MistakeCategory =
  | "Missing concept"
  | "Did not recognize the strategy"
  | "Algebra or calculation error"
  | "Misread the problem"
  | "Time-management error"
  | "Guessed"
  | "Other";

export interface UserSettings {
  id: string;
  deadline: string;
  scope: "AMC 10" | "AMC 10/12";
  weekdayMinutes: number;
  weekendMinutes: number;
  restDay: number;
  timezone: string;
  reviewIntervals: number[];
}

export interface StudyDay {
  id: string;
  date: string;
  mode: StudyMode;
  kind: DayKind;
  title: string;
  curriculumUnitId?: string;
  plannedMinutes: number;
  practiceTarget: number;
  status: DayStatus;
  originalDate: string;
  changeNote?: string;
  completedAt?: string;
}

export interface CurriculumUnit {
  id: string;
  order: number;
  topic: string;
  chapter: string;
  section: string;
  pages: string;
  resourceUrl: string;
  videoUrl?: string;
  estimatedMinutes: number;
  prerequisiteSkillIds: string[];
  skillIds: string[];
  goals: [string, string, string];
  essential: boolean;
  completed: boolean;
  memoryExplanation?: string;
  formulaNotes?: string;
}

export interface Skill {
  id: string;
  domain: "Algebra" | "Number theory" | "Geometry" | "Counting & probability" | "Strategy";
  name: string;
  importance: number;
  prerequisiteIds: string[];
}

export interface ProblemReference {
  id: string;
  year: number;
  contest: string;
  number: number;
  sourceUrl: string;
  skillIds: string[];
  difficulty: 1 | 2 | 3 | 4 | 5;
  expectedSeconds: number;
  correctAnswer?: string;
  notes?: string;
}

export interface Attempt {
  id: string;
  problemId: string;
  sessionId: string;
  date: string;
  status: AttemptStatus;
  answer: string;
  correctAnswer?: string;
  seconds: number;
  confidence: number;
  hintUsed: boolean;
  solutionViewed: boolean;
  mistakeCategory?: MistakeCategory;
  takeaway: string;
  isRedo: boolean;
}

export interface ReviewSchedule {
  id: string;
  problemId: string;
  dueDate: string;
  stage: number;
  priority: number;
  important: boolean;
  status: "scheduled" | "dismissed" | "completed";
  lastAttemptId?: string;
}

export interface StudySession {
  id: string;
  date: string;
  mode: StudyMode;
  budgetMinutes: number;
  startedAt: string;
  completedAt?: string;
  reflection?: string;
  plannedWorkCompleted: boolean;
}

export interface SessionTask {
  id: string;
  sessionId: string;
  type: "redo" | "learn" | "practice" | "reflect";
  referenceId?: string;
  status: "pending" | "completed";
  allocatedMinutes: number;
  reason: string;
}

export interface Milestone {
  id: string;
  title: string;
  targetDate: string;
  status: "upcoming" | "completed" | "overdue";
  completionDate?: string;
  notes?: string;
}

export interface TestSession {
  id: string;
  contest: string;
  date: string;
  durationSeconds: number;
  status: "running" | "completed";
  startedAt: string;
  completedAt?: string;
  answers: Record<string, {
    status: AttemptStatus;
    seconds: number;
    confidence: number;
    selectedAnswer?: string;
    errorType?: "K" | "P" | "E" | "T";
    redoDates?: string[];
  }>;
}

export interface AppState {
  version: 1;
  settings: UserSettings;
  studyDays: StudyDay[];
  curriculumUnits: CurriculumUnit[];
  skills: Skill[];
  problems: ProblemReference[];
  attempts: Attempt[];
  reviews: ReviewSchedule[];
  sessions: StudySession[];
  sessionTasks: SessionTask[];
  milestones: Milestone[];
  tests: TestSession[];
  updatedAt: string;
}

export interface SkillMastery {
  skillId: string;
  score: number;
  evidenceCount: number;
  recentAccuracy: number;
  redoSuccess: number;
  speedScore: number;
  confidenceCalibration: number;
  consistency: number;
  trend: "up" | "steady" | "down";
  medianSeconds: number;
  lastPracticed?: string;
}

export interface DailyAssignment {
  date: string;
  mode: StudyMode;
  budgetMinutes: number;
  redoProblemIds: string[];
  curriculumUnitId?: string;
  practiceProblemIds: string[];
  allocations: { redo: number; learn: number; practice: number; reflect: number };
  reasons: Record<string, string>;
  changeSummary?: string;
}
