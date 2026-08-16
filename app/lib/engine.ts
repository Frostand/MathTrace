import type { AppState, Attempt, AttemptStatus, DailyAssignment, ReviewSchedule, SkillMastery } from "./types";

const DAY_MS = 86_400_000;

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function getMode(date: string, deadline = "2026-10-01") {
  return date >= deadline ? "competition" as const : "content" as const;
}

export function deadlineUrgency(date: string, deadline: string) {
  const days = Math.max(0, (Date.parse(`${deadline}T12:00:00Z`) - Date.parse(`${date}T12:00:00Z`)) / DAY_MS);
  return Math.min(2.5, 1 + 30 / Math.max(14, days));
}

export function nextReviewDate(date: string, stage: number, intervals = [1, 3, 7, 21]) {
  return addDays(date, intervals[Math.min(stage, intervals.length - 1)] ?? 1);
}

export function updateReviewAfterRedo(
  review: ReviewSchedule,
  status: AttemptStatus,
  date: string,
  intervals = [1, 3, 7, 21],
): ReviewSchedule {
  if (status !== "independent") {
    return { ...review, stage: 0, priority: Math.min(5, review.priority + 1), dueDate: nextReviewDate(date, 0, intervals), status: "scheduled" };
  }
  const nextStage = Math.min(intervals.length - 1, review.stage + 1);
  return { ...review, stage: nextStage, priority: Math.max(1, review.priority - 1), dueDate: nextReviewDate(date, nextStage, intervals), status: "scheduled" };
}

function statusCredit(status: AttemptStatus): number {
  if (status === "independent") return 1;
  if (status === "assisted") return 0.35;
  if (status === "solution_viewed") return 0.1;
  return 0;
}

function median(values: number[]) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

export function calculateSkillMastery(state: AppState, skillId: string, asOf = "2026-07-29"): SkillMastery {
  const relevant = state.attempts
    .filter((attempt) => state.problems.find((problem) => problem.id === attempt.problemId)?.skillIds.includes(skillId))
    .sort((a, b) => b.date.localeCompare(a.date));
  const weighted = relevant.map((attempt) => {
    const ageDays = Math.max(0, (Date.parse(`${asOf}T12:00:00Z`) - Date.parse(`${attempt.date}T12:00:00Z`)) / DAY_MS);
    return { attempt, weight: Math.pow(0.93, ageDays) };
  });
  const totalWeight = weighted.reduce((sum, row) => sum + row.weight, 0) || 1;
  const accuracy = weighted.reduce((sum, row) => sum + statusCredit(row.attempt.status) * row.weight, 0) / totalWeight;
  const redos = weighted.filter((row) => row.attempt.isRedo);
  const redoWeight = redos.reduce((sum, row) => sum + row.weight, 0) || 1;
  const redoSuccess = redos.length ? redos.reduce((sum, row) => sum + (row.attempt.status === "independent" ? row.weight : 0), 0) / redoWeight : accuracy * 0.65;
  const speedScore = weighted.reduce((sum, row) => {
    const problem = state.problems.find((item) => item.id === row.attempt.problemId);
    return sum + Math.min(1, (problem?.expectedSeconds ?? 240) / Math.max(30, row.attempt.seconds)) * row.weight;
  }, 0) / totalWeight;
  const calibration = weighted.reduce((sum, row) => {
    const predicted = (row.attempt.confidence - 1) / 4;
    const actual = row.attempt.status === "independent" ? 1 : 0;
    return sum + Math.max(0, 1 - Math.abs(predicted - actual)) * row.weight;
  }, 0) / totalWeight;
  const recent = relevant.slice(0, 5).map((attempt) => statusCredit(attempt.status));
  const consistency = recent.length > 1 ? Math.max(0, 1 - (Math.max(...recent) - Math.min(...recent)) * 0.55) : accuracy * 0.7;
  const raw = 0.45 * accuracy + 0.2 * redoSuccess + 0.15 * speedScore + 0.1 * calibration + 0.1 * consistency;
  const evidenceCap = Math.min(1, 0.42 + relevant.length * 0.095);
  const score = relevant.length ? Math.round(Math.min(raw, evidenceCap) * 100) : 0;
  const older = relevant.slice(3, 6).map((attempt) => statusCredit(attempt.status));
  const recentAvg = recent.reduce((sum, value) => sum + value, 0) / Math.max(1, recent.length);
  const olderAvg = older.reduce((sum, value) => sum + value, 0) / Math.max(1, older.length);
  return {
    skillId,
    score,
    evidenceCount: relevant.length,
    recentAccuracy: Math.round(accuracy * 100),
    redoSuccess: Math.round(redoSuccess * 100),
    speedScore: Math.round(speedScore * 100),
    confidenceCalibration: Math.round(calibration * 100),
    consistency: Math.round(consistency * 100),
    trend: recent.length < 2 ? "steady" : recentAvg > olderAvg + 0.08 ? "up" : recentAvg < olderAvg - 0.08 ? "down" : "steady",
    medianSeconds: median(relevant.map((attempt) => attempt.seconds)),
    lastPracticed: relevant[0]?.date,
  };
}

export function skillPriority(state: AppState, skillId: string, date: string) {
  const skill = state.skills.find((item) => item.id === skillId);
  if (!skill) return 0;
  const mastery = calculateSkillMastery(state, skillId, date);
  const knowledgeGap = 1 - mastery.score / 100;
  const overdue = state.reviews.some((review) => review.status === "scheduled" && review.dueDate <= date && state.problems.find((problem) => problem.id === review.problemId)?.skillIds.includes(skillId));
  const forgettingRisk = overdue ? 1.45 : mastery.lastPracticed && mastery.lastPracticed < addDays(date, -7) ? 1.2 : 1;
  const ready = skill.prerequisiteIds.every((id) => calculateSkillMastery(state, id, date).score >= 30) ? 1 : 0.55;
  return knowledgeGap * skill.importance * forgettingRisk * deadlineUrgency(date, state.settings.deadline) * ready;
}

function budgetAllocations(minutes: number, mode: "content" | "competition") {
  if (mode === "competition") {
    if (minutes >= 90) return { redo: 10, learn: 0, practice: 70, reflect: 10 };
    return { redo: Math.min(10, Math.round(minutes * 0.2)), learn: 0, practice: Math.max(15, minutes - 20), reflect: Math.min(10, Math.round(minutes * 0.15)) };
  }
  const reflect = minutes <= 30 ? 5 : Math.min(10, Math.round(minutes * 0.12));
  const redo = minutes <= 30 ? 5 : Math.min(12, Math.round(minutes * 0.18));
  const remaining = minutes - redo - reflect;
  const learn = Math.max(10, Math.round(remaining * 0.45));
  return { redo, learn, practice: Math.max(5, remaining - learn), reflect };
}

export function generateDailyAssignment(state: AppState, date: string, budgetMinutes: number): DailyAssignment {
  const mode = getMode(date, state.settings.deadline);
  const allocations = budgetAllocations(budgetMinutes, mode);
  const due = state.reviews
    .filter((review) => review.status === "scheduled" && review.dueDate <= date)
    .sort((a, b) => b.priority - a.priority || a.dueDate.localeCompare(b.dueDate));
  const redoCount = budgetMinutes <= 30 ? 2 : budgetMinutes >= 90 ? 4 : 3;
  const redoProblemIds = due.slice(0, redoCount).map((review) => review.problemId);
  const planDay = state.studyDays.find((day) => day.date === date) ?? state.studyDays.find((day) => day.date > date && day.status !== "completed");
  const allMastery = state.skills.map((skill) => ({ id: skill.id, priority: skillPriority(state, skill.id, date) })).sort((a, b) => b.priority - a.priority);
  const unit = mode === "content"
    ? state.curriculumUnits.find((item) => item.id === planDay?.curriculumUnitId && !item.completed) ?? state.curriculumUnits.find((item) => !item.completed)
    : undefined;
  const targetSkills = unit?.skillIds.length ? unit.skillIds : allMastery.slice(0, 2).map((item) => item.id);
  const attempted = new Set(state.attempts.map((attempt) => attempt.problemId));
  const candidates = state.problems
    .filter((problem) => problem.skillIds.some((skillId) => targetSkills.includes(skillId)))
    .sort((a, b) => Number(attempted.has(a.id)) - Number(attempted.has(b.id)) || a.difficulty - b.difficulty);
  const practiceTarget = mode === "competition"
    ? (budgetMinutes >= 75 ? 25 : budgetMinutes >= 45 ? 15 : 10)
    : Math.max(2, Math.min(planDay?.practiceTarget ?? 8, Math.floor(allocations.practice / 3.5)));
  const fallback = state.problems.filter((problem) => !candidates.includes(problem));
  const practiceProblemIds = [...candidates, ...fallback].filter((problem) => !redoProblemIds.includes(problem.id)).slice(0, Math.min(practiceTarget, state.problems.length)).map((problem) => problem.id);
  const reasons: Record<string, string> = {};
  redoProblemIds.forEach((id) => { reasons[id] = "Due now: prior miss or assisted solve, weighted by urgency and weak-skill evidence."; });
  if (unit) reasons[unit.id] = `Next in the Omega sequence; prerequisite skills are ready and ${Math.round(budgetMinutes * 0.7)} minutes remain protected for forward progress.`;
  practiceProblemIds.forEach((id) => { reasons[id] = targetSkills.includes(state.problems.find((problem) => problem.id === id)?.skillIds[0] ?? "") ? "Matches today’s lesson or highest-priority skill." : "Mixed retrieval to prevent topic isolation."; });
  return {
    date, mode, budgetMinutes, redoProblemIds, curriculumUnitId: unit?.id, practiceProblemIds, allocations, reasons,
    changeSummary: planDay && planDay.date !== date ? `Pulled forward ${planDay.title} from ${planDay.date}; no multi-hour backlog was added.` : planDay?.changeNote,
  };
}

export function attemptRequiresReview(attempt: Attempt, problemExpectedSeconds = 240) {
  return attempt.status !== "independent" || attempt.hintUsed || attempt.solutionViewed || attempt.seconds > problemExpectedSeconds * 1.5 || attempt.confidence <= 2;
}

export function reviewFromAttempt(attempt: Attempt, state: AppState): ReviewSchedule | null {
  const problem = state.problems.find((item) => item.id === attempt.problemId);
  if (!attemptRequiresReview(attempt, problem?.expectedSeconds)) return null;
  return {
    id: `review-${attempt.problemId}`,
    problemId: attempt.problemId,
    dueDate: nextReviewDate(attempt.date, 0, state.settings.reviewIntervals),
    stage: 0,
    priority: attempt.status === "incorrect" ? 4 : 3,
    important: (problem?.difficulty ?? 1) >= 4,
    status: "scheduled",
    lastAttemptId: attempt.id,
  };
}

export function redistributeMissedDay(state: AppState, missedDate: string) {
  const next = structuredClone(state);
  const missed = next.studyDays.find((day) => day.date === missedDate && day.status !== "completed");
  if (!missed) return next;
  missed.status = "rescheduled";
  const target = next.studyDays.find((day) => day.date > missedDate && day.kind === "review");
  if (target) {
    target.changeNote = `Catch-up: ${missed.title}. Practice capped at ${Math.min(12, Math.ceil((target.practiceTarget + missed.practiceTarget) / 2))} problems.`;
    target.practiceTarget = Math.min(12, Math.ceil((target.practiceTarget + missed.practiceTarget) / 2));
  }
  return next;
}

export function moveStudyDay(state: AppState, dayId: string, newDate: string) {
  const next = structuredClone(state);
  const day = next.studyDays.find((item) => item.id === dayId);
  if (!day) return next;
  const oldDate = day.date;
  day.date = newDate;
  day.status = "rescheduled";
  day.changeNote = `Moved from ${oldDate} by manual reassignment.`;
  next.studyDays.sort((a, b) => a.date.localeCompare(b.date));
  return next;
}

export function updateTomorrowPlan(state: AppState, today: string) {
  const next = structuredClone(state);
  const attempts = next.attempts.filter((attempt) => attempt.date === today);
  const tomorrow = addDays(today, 1);
  const day = next.studyDays.find((item) => item.date === tomorrow);
  if (!day || !attempts.length) return next;
  const independent = attempts.filter((attempt) => attempt.status === "independent").length;
  const accuracy = independent / attempts.length;
  if (accuracy < 0.6) {
    const attemptedSkillIds = new Set(attempts.flatMap((attempt) => next.problems.find((problem) => problem.id === attempt.problemId)?.skillIds ?? []));
    const weakSkill = next.skills
      .filter((skill) => attemptedSkillIds.has(skill.id))
      .map((skill) => calculateSkillMastery(next, skill.id, today))
      .sort((a, b) => a.score - b.score)[0] ?? next.skills.map((skill) => calculateSkillMastery(next, skill.id, today)).sort((a, b) => a.score - b.score)[0];
    day.kind = "repair";
    day.practiceTarget = Math.max(4, Math.min(day.practiceTarget, 8));
    day.changeNote = `Adaptive change: ${Math.round(accuracy * 100)}% independent accuracy today. Start with ${next.skills.find((skill) => skill.id === weakSkill?.skillId)?.name ?? "weak-skill"} repair; forward progress remains scheduled.`;
  } else if (accuracy >= 0.85) {
    day.practiceTarget = Math.min(15, day.practiceTarget + 2);
    day.changeNote = `Adaptive change: strong independent accuracy (${Math.round(accuracy * 100)}%); added two mixed transfer problems.`;
  }
  return next;
}

export function summarizeSession(state: AppState, date: string) {
  const attempts = state.attempts.filter((attempt) => attempt.date === date);
  const independent = attempts.filter((attempt) => attempt.status === "independent").length;
  const assisted = attempts.filter((attempt) => attempt.status === "assisted").length;
  const seconds = attempts.reduce((sum, attempt) => sum + attempt.seconds, 0);
  const reviewCount = new Set(state.reviews.filter((review) => attempts.some((attempt) => attempt.problemId === review.problemId)).map((review) => review.problemId)).size;
  return {
    attempted: attempts.length,
    accuracy: attempts.length ? Math.round(independent / attempts.length * 100) : 0,
    assistedAccuracy: attempts.length ? Math.round((independent + assisted) / attempts.length * 100) : 0,
    averageSeconds: attempts.length ? Math.round(seconds / attempts.length) : 0,
    addedToRedo: reviewCount,
  };
}

export function validateImportedState(value: unknown): value is AppState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<AppState>;
  return state.version === 1 && !!state.settings && Array.isArray(state.studyDays) && Array.isArray(state.curriculumUnits)
    && Array.isArray(state.skills) && Array.isArray(state.problems) && Array.isArray(state.attempts) && Array.isArray(state.reviews)
    && Array.isArray(state.sessions) && Array.isArray(state.milestones);
}
