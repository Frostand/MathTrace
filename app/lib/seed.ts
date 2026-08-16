import type { AppState, CurriculumUnit, ProblemReference, Skill, StudyDay } from "./types";
import { AMC_DIAGNOSTIC_QUESTIONS } from "./diagnostic";

const OMEGA_URL = "https://www.omegalearn.org/mastering-amc1012";

const skillRows: Array<[string, Skill["domain"], string, number, string[]?]> = [
  ["linear", "Algebra", "Linear equations", 0.82], ["systems", "Algebra", "Systems", 0.82, ["linear"]],
  ["quadratics", "Algebra", "Quadratics", 0.95], ["vieta", "Algebra", "Vieta’s formulas", 0.82, ["quadratics"]],
  ["polynomials", "Algebra", "Polynomials", 0.88, ["quadratics"]], ["functions", "Algebra", "Functions", 0.78],
  ["sequences", "Algebra", "Sequences", 0.8], ["inequalities", "Algebra", "Inequalities", 0.82, ["linear"]],
  ["rates", "Algebra", "Rates and motion", 0.76, ["linear"]], ["statistics", "Algebra", "Statistics", 0.65],
  ["divisibility", "Number theory", "Divisibility", 0.86], ["prime", "Number theory", "Prime factorization", 0.82],
  ["gcd", "Number theory", "GCD and LCM", 0.82, ["divisibility"]], ["modular", "Number theory", "Modular arithmetic", 0.96, ["divisibility"]],
  ["diophantine", "Number theory", "Diophantine equations", 0.78, ["gcd", "linear"]], ["bases", "Number theory", "Number bases", 0.66],
  ["cycles", "Number theory", "Units digits and cycles", 0.88, ["modular"]],
  ["angles", "Geometry", "Angles", 0.78], ["similarity", "Geometry", "Similar triangles", 0.94, ["angles"]],
  ["congruence", "Geometry", "Congruence", 0.78, ["angles"]], ["circles", "Geometry", "Circles", 0.94, ["angles", "similarity"]],
  ["coordinate", "Geometry", "Coordinate geometry", 0.84, ["linear"]], ["area", "Geometry", "Area", 0.9],
  ["volume", "Geometry", "Volume", 0.62, ["area"]], ["transformations", "Geometry", "Transformations", 0.58],
  ["fcp", "Counting & probability", "Fundamental counting principle", 0.95],
  ["permutations", "Counting & probability", "Permutations", 0.88, ["fcp"]],
  ["combinations", "Counting & probability", "Combinations", 0.96, ["fcp"]],
  ["complement", "Counting & probability", "Complementary counting", 0.82, ["fcp"]],
  ["inclusion", "Counting & probability", "Inclusion–exclusion", 0.76, ["fcp"]],
  ["casework", "Counting & probability", "Casework", 0.91, ["fcp"]],
  ["probability", "Counting & probability", "Probability", 0.96, ["fcp"]],
  ["expected", "Counting & probability", "Expected value", 0.7, ["probability"]],
  ["pacing", "Strategy", "Pacing and triage", 0.9], ["recognition", "Strategy", "Strategy recognition", 0.95],
];

export const seedSkills: Skill[] = skillRows.map(([id, domain, name, importance, prerequisiteIds = []]) => ({
  id, domain, name, importance, prerequisiteIds,
}));

const chapters: Array<[number, string, string, string[]]> = [
  [1, "Permutations and Combinations", "9–26", ["permutations", "combinations"]],
  [2, "Probability", "27–40", ["probability"]], [3, "Casework", "41–62", ["casework"]],
  [4, "Inclusion–Exclusion", "63–76", ["inclusion"]], [5, "Stars and Bars", "77–90", ["combinations"]],
  [6, "Combinatorial Identities", "91–104", ["combinations"]], [7, "Geometric Counting", "105–123", ["fcp", "area"]],
  [8, "Geometric Probability", "124–133", ["probability", "area"]], [9, "Expected Value", "134–142", ["expected"]],
  [10, "Recursion", "143–153", ["sequences"]], [11, "Probability States", "154–167", ["probability"]],
  [12, "Algebraic Manipulations", "168–182", ["linear", "quadratics"]], [13, "Vieta’s Formulas", "183–193", ["vieta"]],
  [14, "Polynomial Roots", "194–208", ["polynomials"]], [15, "Arithmetic Sequences", "209–216", ["sequences"]],
  [16, "Geometric Sequences", "217–223", ["sequences"]], [17, "Special Sequences", "224–233", ["sequences"]],
  [18, "Mean, Median, and Mode", "234–241", ["statistics"]], [19, "Systems of Equations", "242–252", ["systems"]],
  [20, "Speed, Distance, and Time", "253–261", ["rates"]], [21, "Primes and Factors", "262–275", ["prime"]],
  [22, "Divisibility and Legendre’s Formula", "276–282", ["divisibility"]], [23, "GCD and LCM", "283–291", ["gcd"]],
  [24, "Modular Arithmetic", "292–307", ["modular", "cycles"]], [25, "Algebraic Number Theory", "308–320", ["divisibility", "polynomials"]],
  [26, "Diophantine Equations", "321–329", ["diophantine"]], [27, "Bases", "330–338", ["bases"]],
  [28, "Miscellaneous Number Theory", "339–348", ["modular", "divisibility"]], [29, "Angle Chasing", "349–368", ["angles"]],
  [30, "Triangle Area and Length", "369–386", ["area"]], [31, "Special Triangles", "387–399", ["angles", "area"]],
  [32, "Similar Triangles", "400–430", ["similarity"]], [33, "Quadrilaterals", "431–455", ["angles", "area"]],
  [34, "Circles", "456–496", ["circles"]], [35, "Polygons", "497–513", ["angles", "area"]],
  [36, "Three-Dimensional Geometry", "514–551", ["volume"]], [37, "Area and Length of Complex Shapes", "552–575", ["area"]],
  [38, "Coordinate Geometry", "576–592", ["coordinate"]], [39, "Floor and Ceiling Functions", "593–600", ["functions"]],
  [40, "Inequalities", "601–611", ["inequalities"]], [45, "Additional Techniques and Strategies", "679–688", ["recognition", "pacing"]],
];

function topicForChapter(chapter: number): CurriculumUnit["topic"] {
  if (chapter <= 11) return "Counting & probability";
  if (chapter <= 20 || chapter >= 39) return chapter === 45 ? "Strategy" : "Algebra";
  if (chapter <= 28) return "Number theory";
  return "Geometry";
}

export const seedCurriculum: CurriculumUnit[] = chapters.map(([chapter, section, pages, skillIds], index) => ({
  id: `omega-${chapter}`,
  order: index + 1,
  topic: topicForChapter(chapter),
  chapter: `Chapter ${chapter}`,
  section,
  pages,
  resourceUrl: OMEGA_URL,
  estimatedMinutes: chapter === 45 ? 35 : 30,
  prerequisiteSkillIds: seedSkills.filter((skill) => skillIds.includes(skill.id)).flatMap((skill) => skill.prerequisiteIds),
  skillIds,
  goals: [
    `Recognize when ${section.toLowerCase()} is the right tool`,
    "Reconstruct the key rule or formula without notes",
    "Apply the idea to an unfamiliar AMC-style reference",
  ],
  essential: chapter <= 40 || chapter === 45,
  completed: false,
}));

const planRows: Array<[string, number | null, number, StudyDay["kind"]]> = [
  ["Calibrate with a mixed baseline", null, 6, "diagnostic"],
  ["Counting foundations", 1, 8, "learn"],
  ["Probability and casework", 2, 8, "learn"],
  ["Combinatorial structures", 3, 10, "learn"],
  ["Retrieval review: counting", null, 12, "review"],
  ["Algebraic manipulation", 12, 10, "learn"],
  ["Sequences and systems", 15, 10, "learn"],
  ["Repair block: algebra", null, 8, "repair"],
  ["Number theory foundations", 21, 10, "learn"],
  ["Modular arithmetic", 24, 10, "learn"],
  ["Number theory retrieval", null, 12, "review"],
  ["Angles and similarity", 29, 10, "learn"],
  ["Area and length", 30, 10, "learn"],
  ["Geometry retrieval", null, 12, "review"],
  ["Coordinate geometry", 38, 10, "learn"],
  ["Techniques and pacing", 45, 12, "learn"],
  ["Mixed content diagnostic", null, 20, "diagnostic"],
  ["Weak-area repair", null, 10, "repair"],
  ["Competition set and review", null, 25, "test"],
];

function dateAt(anchor: string, offset: number) {
  const date = new Date(`${anchor}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function studyDaysFor(anchor: string): StudyDay[] {
  const deadline = dateAt(anchor, planRows.length - 1);
  return planRows.map(([title, chapter, practiceTarget, kind], index) => {
    const date = dateAt(anchor, index);
    return {
      id: `day-${date}`,
      date,
      mode: date >= deadline ? "competition" : "content",
      kind,
      title,
      curriculumUnitId: chapter ? `omega-${chapter}` : undefined,
      plannedMinutes: kind === "test" ? 105 : kind === "review" ? 75 : 60,
      practiceTarget,
      status: index === 0 ? "today" : "upcoming",
      originalDate: date,
    };
  });
}

export const seedProblems: ProblemReference[] = AMC_DIAGNOSTIC_QUESTIONS.map((question) => ({
  id: `problem-${question.slot}`,
  year: question.year,
  contest: question.contest,
  number: question.number,
  sourceUrl: question.reviewUrl,
  skillIds: [question.skillId],
  difficulty: question.difficulty,
  expectedSeconds: 120 + question.difficulty * 45,
  correctAnswer: question.correctAnswer,
  notes: `${question.topic}. Question-only PDF page ${question.problemPage}.`,
}));

export function createSeedState(now = new Date().toISOString()): AppState {
  const anchor = now.slice(0, 10);
  const deadline = dateAt(anchor, planRows.length - 1);
  const priorDay = dateAt(anchor, -1);
  const twoDaysAgo = dateAt(anchor, -2);
  const threeDaysAgo = dateAt(anchor, -3);
  return {
    version: 1,
    settings: {
      id: "sample", deadline, scope: "AMC 10/12", weekdayMinutes: 45, weekendMinutes: 60,
      restDay: 0, timezone: "UTC", reviewIntervals: [1, 3, 7, 21],
    },
    studyDays: studyDaysFor(anchor),
    curriculumUnits: seedCurriculum.map((unit) => ({ ...unit, goals: [...unit.goals] as [string, string, string] })),
    skills: seedSkills.map((skill) => ({ ...skill })),
    problems: seedProblems.map((problem) => ({ ...problem })),
    attempts: [
      { id: "attempt-1", problemId: "problem-1", sessionId: "session-sample", date: twoDaysAgo, status: "incorrect", answer: "D", seconds: 310, confidence: 4, hintUsed: false, solutionViewed: true, mistakeCategory: "Did not recognize the strategy", takeaway: "Classify the structure before choosing a counting method.", isRedo: false },
      { id: "attempt-2", problemId: "problem-2", sessionId: "session-sample", date: priorDay, status: "assisted", answer: "B", seconds: 260, confidence: 2, hintUsed: true, solutionViewed: false, takeaway: "Normalize the constraint before counting positive solutions.", isRedo: false },
      { id: "attempt-3", problemId: "problem-4", sessionId: "session-sample", date: priorDay, status: "independent", answer: "D", seconds: 145, confidence: 4, hintUsed: false, solutionViewed: false, takeaway: "Work backward through inverse transformations in reverse order.", isRedo: false },
      { id: "attempt-4", problemId: "problem-5", sessionId: "session-sample", date: threeDaysAgo, status: "incorrect", answer: "C", seconds: 420, confidence: 3, hintUsed: false, solutionViewed: true, mistakeCategory: "Missing concept", takeaway: "Reduce a repeating pattern to one representative case before comparing areas.", isRedo: false },
    ],
    reviews: [
      { id: "review-1", problemId: "problem-1", dueDate: anchor, stage: 0, priority: 4, important: true, status: "scheduled", lastAttemptId: "attempt-1" },
      { id: "review-2", problemId: "problem-2", dueDate: anchor, stage: 0, priority: 3, important: false, status: "scheduled", lastAttemptId: "attempt-2" },
      { id: "review-3", problemId: "problem-5", dueDate: priorDay, stage: 0, priority: 5, important: true, status: "scheduled", lastAttemptId: "attempt-4" },
    ],
    sessions: [{ id: "session-sample", date: priorDay, mode: "content", budgetMinutes: 45, startedAt: `${priorDay}T19:00:00.000Z`, completedAt: `${priorDay}T19:43:00.000Z`, reflection: "Classify the structure before reaching for a formula.", plannedWorkCompleted: true }],
    sessionTasks: [],
    milestones: [
      ["milestone-comb", "Counting and probability checkpoint", dateAt(anchor, 4)], ["milestone-algebra", "Algebra checkpoint", dateAt(anchor, 8)],
      ["milestone-nt", "Number theory checkpoint", dateAt(anchor, 12)], ["milestone-geometry", "Geometry checkpoint", dateAt(anchor, 16)],
      ["milestone-content", "Content phase checkpoint", dateAt(anchor, 17)], ["milestone-competition", "Competition mode begins", deadline],
    ].map(([id, title, targetDate]) => ({ id, title, targetDate, status: "upcoming" as const })),
    tests: [],
    updatedAt: now,
  };
}
