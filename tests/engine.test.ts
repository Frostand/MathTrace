import assert from "node:assert/strict";
import test from "node:test";
import { addDays, calculateSkillMastery, deadlineUrgency, generateDailyAssignment, getMode, nextReviewDate, redistributeMissedDay, skillPriority, updateReviewAfterRedo } from "../app/lib/engine";
import { createSeedState } from "../app/lib/seed";
import type { Attempt, ReviewSchedule } from "../app/lib/types";

const SAMPLE_NOW = "2026-07-29T12:00:00.000Z";

test("spaced-review dates follow 1, 3, 7, and 21 day intervals", () => {
  assert.equal(nextReviewDate("2026-07-29", 0, [1,3,7,21]), "2026-07-30");
  assert.equal(nextReviewDate("2026-07-29", 1, [1,3,7,21]), "2026-08-01");
  assert.equal(nextReviewDate("2026-07-29", 2, [1,3,7,21]), "2026-08-05");
  assert.equal(nextReviewDate("2026-07-29", 3, [1,3,7,21]), "2026-08-19");
});

test("failed redo resets the interval and increases priority", () => {
  const review: ReviewSchedule = { id:"r",problemId:"p",dueDate:"2026-08-05",stage:2,priority:3,important:true,status:"scheduled" };
  const reset = updateReviewAfterRedo(review, "incorrect", "2026-08-05", [1,3,7,21]);
  assert.equal(reset.stage, 0);
  assert.equal(reset.dueDate, "2026-08-06");
  assert.equal(reset.priority, 4);
});

test("successful delayed redo advances to the next spaced interval", () => {
  const review: ReviewSchedule = { id:"r",problemId:"p",dueDate:"2026-08-01",stage:1,priority:4,important:true,status:"scheduled" };
  const advanced = updateReviewAfterRedo(review, "independent", "2026-08-03", [1,3,7,21]);
  assert.equal(advanced.stage, 2);
  assert.equal(advanced.dueDate, "2026-08-10");
  assert.equal(advanced.priority, 3);
});

test("one correct problem cannot produce full mastery", () => {
  const state = createSeedState(SAMPLE_NOW);
  state.attempts = [{ id:"solo",problemId:"problem-4",sessionId:"s",date:"2026-07-29",status:"independent",answer:"D",seconds:60,confidence:5,hintUsed:false,solutionViewed:false,takeaway:"",isRedo:false }];
  const mastery = calculateSkillMastery(state, "transformations", "2026-07-29");
  assert.equal(mastery.evidenceCount, 1);
  assert.ok(mastery.score <= 52, `score was ${mastery.score}`);
});

test("daily prioritization raises an overdue weak skill", () => {
  const state = createSeedState(SAMPLE_NOW);
  const overdue = skillPriority(state, "probability", "2026-07-29");
  const untested = skillPriority(state, "transformations", "2026-07-29");
  assert.ok(overdue > untested);
});

test("deadline urgency increases as October 1 approaches", () => {
  assert.ok(deadlineUrgency("2026-09-25", "2026-10-01") > deadlineUrgency("2026-07-29", "2026-10-01"));
});

test("missed work is redistributed to a review day without an oversized backlog", () => {
  const state = createSeedState(SAMPLE_NOW);
  const next = redistributeMissedDay(state, "2026-08-03");
  assert.equal(next.studyDays.find(day=>day.date==="2026-08-03")?.status, "rescheduled");
  const catchUp = next.studyDays.find(day=>day.date>"2026-08-03"&&day.kind==="review");
  assert.ok(catchUp?.changeNote?.includes("Catch-up"));
  assert.ok((catchUp?.practiceTarget ?? 99) <= 12);
});

test("time-budget resizing changes work rather than hiding the same load", () => {
  const state = createSeedState(SAMPLE_NOW);
  const short = generateDailyAssignment(state, "2026-07-29", 30);
  const long = generateDailyAssignment(state, "2026-07-29", 90);
  assert.equal(short.budgetMinutes, 30);
  assert.equal(long.budgetMinutes, 90);
  assert.ok(short.redoProblemIds.length < long.redoProblemIds.length);
  assert.ok(short.practiceProblemIds.length <= long.practiceProblemIds.length);
  assert.equal(Object.values(short.allocations).reduce((a,b)=>a+b,0), 30);
});

test("Competition Mode begins on October 1", () => {
  assert.equal(getMode("2026-09-30", "2026-10-01"), "content");
  assert.equal(getMode("2026-10-01", "2026-10-01"), "competition");
  assert.equal(generateDailyAssignment(createSeedState(SAMPLE_NOW), "2026-10-01", 90).mode, "competition");
});

test("independent evidence receives more mastery credit than assisted evidence", () => {
  const state = createSeedState(SAMPLE_NOW);
  const base: Omit<Attempt,"status"|"id"> = { problemId:"problem-4",sessionId:"s",date:"2026-07-29",answer:"D",seconds:150,confidence:4,hintUsed:false,solutionViewed:false,takeaway:"",isRedo:true };
  state.attempts = [{...base,id:"a",status:"assisted",hintUsed:true}];
  const assisted = calculateSkillMastery(state,"transformations","2026-07-29").score;
  state.attempts = [{...base,id:"b",status:"independent"}];
  const independent = calculateSkillMastery(state,"transformations","2026-07-29").score;
  assert.ok(independent > assisted);
});

test("date arithmetic is stable across month boundaries", () => {
  assert.equal(addDays("2026-07-31", 1), "2026-08-01");
});
