import type { ProblemReference, TestSession } from "./types";
import { addDays } from "./engine";

export type DiagnosticChoice = "A" | "B" | "C" | "D" | "E";
export type DiagnosticResponseKind = "multiple-choice" | "short-answer";
export type DiagnosticSourceFamily = "AMC" | "Purple Comet" | "CEMC" | "HMMT" | "SMT";

export const DIAGNOSTIC_CHOICES: DiagnosticChoice[] = ["A", "B", "C", "D", "E"];

export const MIXED_CONTEST_DIAGNOSTIC = {
  title: "Cross-Contest Mixed Diagnostic",
  sessionLabel: "Cross-Contest Mixed Diagnostic",
  attribution: "Official contest PDFs shown in one MathTrace preview; problem text is not copied into the app.",
} as const;

// Preserved so an in-progress or completed session from the former AMC-only
// queue keeps its original questions and answer key.
export const MIXED_AMC_DIAGNOSTIC = {
  title: "Mixed AMC 10/12 Diagnostic",
  sessionLabel: "Mixed AMC 10/12 Diagnostic",
  archiveUrl: "https://live.poshenloh.com/past-contests",
  attribution: "Question-only PDFs displayed from LIVE by Po-Shen Loh, where the problems are used with official MAA permission.",
} as const;

export const LEGACY_OFFICIAL_AMC_SAMPLE = {
  title: "2022 AMC 10A",
  sessionLabel: "Official 2022 AMC 10A · Questions 1–12",
  problemsUrl: "https://maa.org/wp-content/uploads/2024/08/2022_AMC10A-Problems.pdf",
  solutionsUrl: "https://maa.org/wp-content/uploads/2024/08/2022-AMC-10A-solutions.pdf",
  samplePageUrl: "https://maa.org/resource/sample-competition-2022-amc-10-a/",
  attribution: "© 2022 Mathematical Association of America",
} as const;

export interface DiagnosticQuestion {
  id: string;
  slot: number;
  year: number;
  contest: string;
  sourceFamily: DiagnosticSourceFamily;
  number: number;
  topic: string;
  skillId: string;
  difficulty: ProblemReference["difficulty"];
  responseKind: DiagnosticResponseKind;
  correctAnswer: string;
  acceptedAnswers?: string[];
  answerPlaceholder?: string;
  problemPage: number;
  sourcePdfUrl: string;
  sourcePageUrl: string;
  reviewUrl: string;
  sourceLabel: string;
}

function livePdf(family: "amc10" | "amc12", edition: string) {
  return `https://live.poshenloh.com/images/past-contests/pdf/${family}-${edition}-exam.pdf`;
}

function liveContest(family: "amc10" | "amc12", edition: string) {
  return `https://live.poshenloh.com/past-contests/${family}/${edition}`;
}

function mixedQuestion(
  slot: number,
  year: number,
  contest: ProblemReference["contest"],
  number: number,
  topic: string,
  skillId: string,
  difficulty: ProblemReference["difficulty"],
  correctAnswer: DiagnosticChoice,
  problemPage: number,
): DiagnosticQuestion {
  const family = contest.startsWith("AMC 10") ? "amc10" : "amc12";
  const edition = `${year}${contest.endsWith("A") ? "A" : "B"}`;
  const sourcePageUrl = liveContest(family, edition);
  return {
    id: `${year}-${contest.toLowerCase().replaceAll(" ", "")}-${String(number).padStart(2, "0")}`,
    slot,
    year,
    contest,
    sourceFamily: "AMC",
    number,
    topic,
    skillId,
    difficulty,
    correctAnswer,
    responseKind: "multiple-choice",
    problemPage,
    sourcePdfUrl: livePdf(family, edition),
    sourcePageUrl,
    reviewUrl: `${sourcePageUrl}/problem/${number}`,
    sourceLabel: "LIVE by Po-Shen Loh · official MAA permission",
  };
}

function shortAnswerQuestion({
  slot,
  year,
  contest,
  sourceFamily,
  number,
  topic,
  skillId,
  difficulty,
  correctAnswer,
  acceptedAnswers,
  answerPlaceholder = "Enter exact answer",
  problemPage,
  sourcePdfUrl,
  sourcePageUrl,
  reviewUrl,
  sourceLabel,
}: Omit<DiagnosticQuestion, "id" | "responseKind">): DiagnosticQuestion {
  return {
    id: `${year}-${contest.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}-${String(number).padStart(2, "0")}`,
    slot,
    year,
    contest,
    sourceFamily,
    number,
    topic,
    skillId,
    difficulty,
    responseKind: "short-answer",
    correctAnswer,
    acceptedAnswers,
    answerPlaceholder,
    problemPage,
    sourcePdfUrl,
    sourcePageUrl,
    reviewUrl,
    sourceLabel,
  };
}

// This is a mixed queue, not a slice of one contest. Only factual metadata,
// answer keys, and page coordinates live in MathTrace; each statement is
// rendered from a question-only PDF hosted by a licensed source at runtime.
export const AMC_DIAGNOSTIC_QUESTIONS: DiagnosticQuestion[] = [
  mixedQuestion(1, 2024, "AMC 10A", 7, "Factors and casework", "casework", 2, "B", 4),
  mixedQuestion(2, 2023, "AMC 10B", 11, "Diophantine counting", "diophantine", 3, "B", 6),
  mixedQuestion(3, 2022, "AMC 10A", 14, "Restricted pairings", "combinations", 3, "E", 9),
  mixedQuestion(4, 2021, "AMC 10B", 9, "Coordinate transformations", "transformations", 2, "D", 6),
  mixedQuestion(5, 2020, "AMC 10A", 16, "Geometric probability", "probability", 4, "B", 9),
  mixedQuestion(6, 2019, "AMC 10B", 12, "Number bases", "bases", 3, "C", 7),
  mixedQuestion(7, 2018, "AMC 12A", 8, "Similarity and area scaling", "similarity", 2, "E", 5),
  mixedQuestion(8, 2017, "AMC 10A", 18, "Probability states", "probability", 4, "D", 10),
  mixedQuestion(9, 2016, "AMC 10B", 6, "Digit extremal arguments", "recognition", 2, "B", 4),
  mixedQuestion(10, 2015, "AMC 12B", 10, "Triangle casework", "casework", 3, "C", 5),
  mixedQuestion(11, 2014, "AMC 10A", 20, "Digit patterns", "recognition", 5, "D", 12),
  mixedQuestion(12, 2013, "AMC 10B", 15, "Area scaling", "area", 3, "B", 8),
];

const PURPLE_COMET_2024_PROBLEMS = "https://purplecomet.org/files/2024HS_English.pdf";
const PURPLE_COMET_2024_PAGE = "https://www.purplecomet.org/contest/2024/HS";
const PURPLE_COMET_2024_ANSWERS = "https://www.purplecomet.org/answerlist/2024/2";
const CSMC_2024_PROBLEMS = "https://cemc.uwaterloo.ca/sites/default/files/documents/2024/2024CSMC.pdf";
const CSMC_2024_SOLUTIONS = "https://cemc.uwaterloo.ca/sites/default/files/documents/2024/2024CSMCSolution.pdf";
const CSMC_2024_PAGE = "https://cemc.uwaterloo.ca/contests/csimc";
const HMMT_2024_PROBLEMS = "https://hmmt-archive.s3.amazonaws.com/tournaments/2024/nov/gen/problems.pdf";
const HMMT_2024_SOLUTIONS = "https://hmmt-archive.s3.amazonaws.com/tournaments/2024/nov/gen/solutions.pdf";
const HMMT_2024_PAGE = "https://www.hmmt.org/www/archive/281";
const SMT_2022_PROBLEMS = "https://sumo.stanford.edu/pdfs/smt2022/general-problems.pdf";
const SMT_2022_SOLUTIONS = "https://sumo.stanford.edu/pdfs/smt2022/general-solutions.pdf";
const SMT_ARCHIVE = "https://sumo.stanford.edu/smt/";

// The active queue deliberately crosses contest families and response formats.
// Only metadata, answer keys, and page coordinates are stored here; every
// statement stays inside its official source PDF in the single preview pane.
export const DIAGNOSTIC_QUESTIONS: DiagnosticQuestion[] = [
  mixedQuestion(1, 2024, "AMC 10A", 7, "Factors and casework", "casework", 2, "B", 4),
  shortAnswerQuestion({
    slot: 2, year: 2024, contest: "Purple Comet HS", sourceFamily: "Purple Comet", number: 7,
    topic: "Number bases", skillId: "bases", difficulty: 3, correctAnswer: "262",
    answerPlaceholder: "Enter integer", problemPage: 2, sourcePdfUrl: PURPLE_COMET_2024_PROBLEMS,
    sourcePageUrl: PURPLE_COMET_2024_PAGE, reviewUrl: PURPLE_COMET_2024_ANSWERS,
    sourceLabel: "Purple Comet! Math Meet · official high-school archive",
  }),
  mixedQuestion(3, 2023, "AMC 10B", 11, "Diophantine counting", "diophantine", 3, "B", 6),
  shortAnswerQuestion({
    slot: 4, year: 2024, contest: "CEMC CSMC", sourceFamily: "CEMC", number: 3,
    topic: "Bounded counting", skillId: "combinations", difficulty: 1, correctAnswer: "12",
    answerPlaceholder: "Enter integer", problemPage: 2, sourcePdfUrl: CSMC_2024_PROBLEMS,
    sourcePageUrl: CSMC_2024_PAGE, reviewUrl: officialPdfPage(CSMC_2024_SOLUTIONS, 2),
    sourceLabel: "University of Waterloo CEMC · official contest archive",
  }),
  mixedQuestion(5, 2018, "AMC 12A", 8, "Similarity and area scaling", "similarity", 2, "E", 5),
  shortAnswerQuestion({
    slot: 6, year: 2024, contest: "HMMT General", sourceFamily: "HMMT", number: 1,
    topic: "Consecutive integers", skillId: "recognition", difficulty: 2, correctAnswer: "42",
    answerPlaceholder: "Enter integer", problemPage: 1, sourcePdfUrl: HMMT_2024_PROBLEMS,
    sourcePageUrl: HMMT_2024_PAGE, reviewUrl: officialPdfPage(HMMT_2024_SOLUTIONS, 1),
    sourceLabel: "Harvard–MIT Mathematics Tournament · official archive",
  }),
  mixedQuestion(7, 2015, "AMC 12B", 10, "Triangle casework", "casework", 3, "C", 5),
  shortAnswerQuestion({
    slot: 8, year: 2022, contest: "SMT General", sourceFamily: "SMT", number: 3,
    topic: "Telescoping sums", skillId: "sequences", difficulty: 3, correctAnswer: "9/19",
    answerPlaceholder: "Enter exact value, e.g. 9/19", problemPage: 1, sourcePdfUrl: SMT_2022_PROBLEMS,
    sourcePageUrl: SMT_ARCHIVE, reviewUrl: officialPdfPage(SMT_2022_SOLUTIONS, 2),
    sourceLabel: "Stanford Math Tournament · official archive",
  }),
  mixedQuestion(9, 2022, "AMC 10A", 14, "Restricted pairings", "combinations", 3, "E", 9),
  shortAnswerQuestion({
    slot: 10, year: 2024, contest: "Purple Comet HS", sourceFamily: "Purple Comet", number: 16,
    topic: "Restricted sequences", skillId: "combinations", difficulty: 4, correctAnswer: "546",
    answerPlaceholder: "Enter integer", problemPage: 3, sourcePdfUrl: PURPLE_COMET_2024_PROBLEMS,
    sourcePageUrl: PURPLE_COMET_2024_PAGE, reviewUrl: PURPLE_COMET_2024_ANSWERS,
    sourceLabel: "Purple Comet! Math Meet · official high-school archive",
  }),
  shortAnswerQuestion({
    slot: 11, year: 2024, contest: "CEMC CSMC", sourceFamily: "CEMC", number: 4,
    topic: "Ordered factorizations", skillId: "casework", difficulty: 2, correctAnswer: "38",
    answerPlaceholder: "Enter integer", problemPage: 2, sourcePdfUrl: CSMC_2024_PROBLEMS,
    sourcePageUrl: CSMC_2024_PAGE, reviewUrl: officialPdfPage(CSMC_2024_SOLUTIONS, 3),
    sourceLabel: "University of Waterloo CEMC · official contest archive",
  }),
  mixedQuestion(12, 2019, "AMC 10B", 12, "Number bases", "bases", 3, "C", 7),
];

const legacyAnswers: Array<[DiagnosticChoice, number, number]> = [
  ["D", 2, 2], ["B", 2, 2], ["E", 2, 3], ["E", 2, 3], ["C", 2, 4], ["A", 3, 4],
  ["B", 3, 5], ["D", 3, 5], ["D", 3, 6], ["E", 3, 7], ["C", 4, 7], ["A", 4, 8],
];

export const LEGACY_DIAGNOSTIC_QUESTIONS: DiagnosticQuestion[] = legacyAnswers.map(([correctAnswer, problemPage, solutionPage], index) => ({
  id: `legacy-2022-amc10a-${String(index + 1).padStart(2, "0")}`,
  slot: index + 1,
  year: 2022,
  contest: "AMC 10A",
  sourceFamily: "AMC",
  number: index + 1,
  topic: "Legacy single-contest baseline",
  skillId: "recognition",
  difficulty: Math.min(5, Math.max(1, Math.ceil((index + 1) / 5))) as ProblemReference["difficulty"],
  correctAnswer,
  responseKind: "multiple-choice",
  problemPage,
  sourcePdfUrl: LEGACY_OFFICIAL_AMC_SAMPLE.problemsUrl,
  sourcePageUrl: LEGACY_OFFICIAL_AMC_SAMPLE.samplePageUrl,
  reviewUrl: officialPdfPage(LEGACY_OFFICIAL_AMC_SAMPLE.solutionsUrl, solutionPage),
  sourceLabel: LEGACY_OFFICIAL_AMC_SAMPLE.attribution,
}));

export function officialPdfPage(url: string, page: number) {
  return `${url}#page=${page}&zoom=page-width`;
}

export function diagnosticPdfPage(question: DiagnosticQuestion) {
  return officialPdfPage(question.sourcePdfUrl, question.problemPage);
}

export function diagnosticDifficultyLabel(difficulty: ProblemReference["difficulty"]) {
  return ({ 1: "Warm-up", 2: "Foundation", 3: "Core", 4: "Challenge", 5: "Stretch" } as const)[difficulty];
}

export function diagnosticQuestionsForTest(test?: TestSession) {
  if (test?.contest.startsWith(LEGACY_OFFICIAL_AMC_SAMPLE.sessionLabel)) return LEGACY_DIAGNOSTIC_QUESTIONS;
  if (test && (
    test.contest.startsWith(MIXED_AMC_DIAGNOSTIC.sessionLabel)
    || test.contest.startsWith("AMC Mixed Diagnostic")
    || test.contest.startsWith("MathTrace AMC-Style Diagnostic")
  )) return AMC_DIAGNOSTIC_QUESTIONS;
  return DIAGNOSTIC_QUESTIONS;
}

export function normalizeDiagnosticAnswer(answer: string) {
  return answer
    .trim()
    .toLowerCase()
    .replaceAll(/[−–—]/g, "-")
    .replaceAll(/[\s,]/g, "");
}

export function isDiagnosticAnswerCorrect(question: DiagnosticQuestion, selected?: string) {
  if (!selected?.trim()) return false;
  const normalized = normalizeDiagnosticAnswer(selected);
  return [question.correctAnswer, ...(question.acceptedAnswers ?? [])]
    .some((answer) => normalizeDiagnosticAnswer(answer) === normalized);
}

export function gradeDiagnosticAnswers(
  answers: TestSession["answers"],
  elapsedSeconds: number,
  date: string,
  questions: DiagnosticQuestion[] = DIAGNOSTIC_QUESTIONS,
): TestSession["answers"] {
  return Object.fromEntries(questions.map((question) => {
    const slot = String(question.slot);
    const current = answers[slot] ?? { status: "skipped", seconds: 0, confidence: 3 };
    const selected = current.selectedAnswer;
    const status = !selected?.trim() ? "skipped" : isDiagnosticAnswerCorrect(question, selected) ? "independent" : "incorrect";
    return [slot, {
      ...current,
      status,
      seconds: elapsedSeconds,
      redoDates: status === "independent" ? undefined : [3, 7, 21].map((days) => addDays(date, days)),
    }];
  }));
}
