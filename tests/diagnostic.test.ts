import test from "node:test";
import assert from "node:assert/strict";
import type { TestSession } from "../app/lib/types";
import { testAnalysis } from "../app/MathTraceApp";
import {
  AMC_DIAGNOSTIC_QUESTIONS,
  DIAGNOSTIC_QUESTIONS,
  MIXED_AMC_DIAGNOSTIC,
  MIXED_CONTEST_DIAGNOSTIC,
  diagnosticDifficultyLabel,
  diagnosticPdfPage,
  diagnosticQuestionsForTest,
  gradeDiagnosticAnswers,
  normalizeDiagnosticAnswer,
} from "../app/lib/diagnostic";

test("diagnostic mixes AMC and four peer contest families in one source-backed queue", () => {
  assert.equal(DIAGNOSTIC_QUESTIONS.length, 12);
  assert.equal(new Set(DIAGNOSTIC_QUESTIONS.map((question) => question.id)).size, 12);
  assert.deepEqual(DIAGNOSTIC_QUESTIONS.map((question) => question.slot), Array.from({ length: 12 }, (_, index) => index + 1));
  assert.deepEqual(new Set(DIAGNOSTIC_QUESTIONS.map((question) => question.sourceFamily)), new Set(["AMC", "Purple Comet", "CEMC", "HMMT", "SMT"]));
  assert.deepEqual(new Set(DIAGNOSTIC_QUESTIONS.filter((question) => question.sourceFamily === "AMC").map((question) => question.contest)), new Set(["AMC 10A", "AMC 10B", "AMC 12A", "AMC 12B"]));
  assert.equal(DIAGNOSTIC_QUESTIONS.filter((question) => question.responseKind === "multiple-choice").length, 6);
  assert.equal(DIAGNOSTIC_QUESTIONS.filter((question) => question.responseKind === "short-answer").length, 6);
  assert.deepEqual(DIAGNOSTIC_QUESTIONS.filter((question) => question.responseKind === "short-answer").map((question) => question.correctAnswer), ["262", "12", "42", "9/19", "546", "38"]);
  assert.ok(new Set(DIAGNOSTIC_QUESTIONS.map((question) => question.skillId)).size >= 7);
  assert.ok(DIAGNOSTIC_QUESTIONS.every((question) => /^https:\/\//.test(question.sourcePdfUrl)));
  assert.ok(DIAGNOSTIC_QUESTIONS.every((question) => ["live.poshenloh.com", "purplecomet.org", "cemc.uwaterloo.ca", "hmmt-archive.s3.amazonaws.com", "sumo.stanford.edu"].includes(new URL(question.sourcePdfUrl).hostname)));
  assert.ok(DIAGNOSTIC_QUESTIONS.every((question) => diagnosticPdfPage(question).endsWith(`#page=${question.problemPage}&zoom=page-width`)));
  assert.ok(DIAGNOSTIC_QUESTIONS.every((question) => !("statement" in question)));
  assert.equal(diagnosticDifficultyLabel(2), "Foundation");
  assert.equal(diagnosticDifficultyLabel(5), "Stretch");
});

test("20-minute diagnostic grades both A-E and normalized short answers", () => {
  const answers: TestSession["answers"] = Object.fromEntries(
    Array.from({ length: 12 }, (_, index) => [
      String(index + 1),
      {
        status: "skipped",
        seconds: (index + 1) * 60,
        confidence: 3,
        selectedAnswer: index < 9
          ? DIAGNOSTIC_QUESTIONS[index].correctAnswer === "9/19"
            ? " 9 / 19 "
            : ` ${DIAGNOSTIC_QUESTIONS[index].correctAnswer} `
          : index < 11
            ? "wrong"
            : undefined,
      },
    ]),
  );
  const graded = gradeDiagnosticAnswers(answers, 1200, "2026-08-16");

  const result = testAnalysis({
    id: "diagnostic",
    contest: `${MIXED_CONTEST_DIAGNOSTIC.sessionLabel} · Improvement band`,
    date: "2026-08-16",
    durationSeconds: 1200,
    status: "completed",
    startedAt: "2026-08-16T17:00:00.000Z",
    completedAt: "2026-08-16T17:20:00.000Z",
    answers: graded,
  });

  assert.equal(graded["1"].status, "independent");
  assert.equal(graded["10"].status, "incorrect");
  assert.equal(graded["12"].status, "skipped");
  assert.deepEqual(graded["10"].redoDates, ["2026-08-19", "2026-08-23", "2026-09-06"]);
  assert.equal(result.total, 12);
  assert.equal(result.correct, 9);
  assert.equal(result.accuracy, 75);
  assert.equal(result.band, "Improvement");
  assert.deepEqual(result.redoDates, ["2026-08-19", "2026-08-23", "2026-09-06"]);
  assert.deepEqual(result.ranges.map((range) => range.label), ["Q1–4", "Q5–8", "Q9–12"]);
  assert.equal(normalizeDiagnosticAnswer(" 1,234 "), "1234");
  assert.equal(normalizeDiagnosticAnswer(" 9 / 19 "), "9/19");
});

test("AMC-only sessions retain their original queue and answer key", () => {
  const oldSession: TestSession = {
    id: "old-amc",
    contest: MIXED_AMC_DIAGNOSTIC.sessionLabel,
    date: "2026-08-16",
    durationSeconds: 0,
    status: "running",
    startedAt: "2026-08-16T17:00:00.000Z",
    answers: Object.fromEntries(Array.from({ length: 12 }, (_, index) => [String(index + 1), { status: "skipped", seconds: 0, confidence: 3 }])),
  };
  const newSession = { ...oldSession, id: "new-mixed", contest: MIXED_CONTEST_DIAGNOSTIC.sessionLabel };

  assert.equal(diagnosticQuestionsForTest(oldSession), AMC_DIAGNOSTIC_QUESTIONS);
  assert.equal(diagnosticQuestionsForTest(newSession), DIAGNOSTIC_QUESTIONS);
  assert.ok(diagnosticQuestionsForTest(oldSession).every((question) => question.sourceFamily === "AMC"));
});
