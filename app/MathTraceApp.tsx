"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  BookOpenText,
  CalendarDays,
  ClipboardList,
  Library,
  RotateCcw,
  Settings as SettingsIcon,
  Timer,
  type LucideIcon,
} from "lucide-react";
import type { AppState, AttemptStatus, MistakeCategory, ProblemReference, SkillMastery, TestSession } from "./lib/types";
import { addDays, calculateSkillMastery, generateDailyAssignment, getMode, moveStudyDay, reviewFromAttempt, summarizeSession, updateReviewAfterRedo, updateTomorrowPlan } from "./lib/engine";
import {
  DIAGNOSTIC_CHOICES,
  DIAGNOSTIC_QUESTIONS,
  LEGACY_OFFICIAL_AMC_SAMPLE,
  MIXED_AMC_DIAGNOSTIC,
  MIXED_CONTEST_DIAGNOSTIC,
  diagnosticDifficultyLabel,
  diagnosticPdfPage,
  diagnosticQuestionsForTest,
  gradeDiagnosticAnswers,
} from "./lib/diagnostic";
import { createSeedState } from "./lib/seed";
import { exportAppState, importAppState, loadAppState, saveAppState } from "./lib/persistence";

type View = "today" | "plan" | "practice" | "mistakes" | "skills" | "tests" | "sources" | "settings";
const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const NAV: Array<{ id: View; label: string; icon: LucideIcon }> = [
  { id: "today", label: "Today", icon: ClipboardList },
  { id: "plan", label: "Plan", icon: CalendarDays },
  { id: "practice", label: "Practice", icon: BookOpenText },
  { id: "mistakes", label: "Mistake Lab", icon: RotateCcw },
  { id: "skills", label: "Skills", icon: BarChart3 },
  { id: "tests", label: "Tests", icon: Timer },
  { id: "sources", label: "Sources", icon: Library },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];
const MISTAKES: MistakeCategory[] = ["Missing concept","Did not recognize the strategy","Algebra or calculation error","Misread the problem","Time-management error","Guessed","Other"];

function uid(prefix: string) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
function formatDate(date: string) { return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)); }
function formatClock(seconds: number) { return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`; }

export function MathTraceApp() {
  const [state, setState] = useState<AppState | null>(null);
  const [view, setView] = useState<View>("today");
  const [budget, setBudget] = useState(60);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "offline">("saving");
  const [source, setSource] = useState("Loading your study record…");
  const hydrated = useRef(false);

  useEffect(() => { loadAppState().then(({ state: loaded, source: loadedSource }) => { setState(loaded); setBudget(new Date(`${TODAY}T12:00:00Z`).getUTCDay() % 6 === 0 ? loaded.settings.weekendMinutes : loaded.settings.weekdayMinutes); setSource(loadedSource === "seed" ? "Fictional sample data" : "Saved in this browser"); if (new URLSearchParams(window.location.search).get("mode") === "diagnostic") setView("tests"); hydrated.current = true; }); }, []);
  useEffect(() => {
    if (!state || !hydrated.current) return;
    setSaveState("saving");
    const timer = window.setTimeout(() => saveAppState(state).then((result) => setSaveState(result.online ? "saved" : "offline")), 350);
    return () => window.clearTimeout(timer);
  }, [state]);

  if (!state) return <div className="loading-shell"><div className="brand-mark">M</div><p>Preparing today’s trace…</p></div>;
  const update = (recipe: (draft: AppState) => void) => setState((current) => { const next = structuredClone(current!); recipe(next); next.updatedAt = new Date().toISOString(); return next; });

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setView("today")} aria-label="Go to Today"><span className="brand-mark">M</span><span><b>MathTrace</b><small>Practice log</small></span></button>
        <nav aria-label="Main navigation">{NAV.map(({id,label,icon:Icon}) => <button key={id} className={view===id?"active":""} onClick={() => setView(id)}><Icon aria-hidden="true" size={18} strokeWidth={1.9}/>{label}{id==="mistakes" && <em>{state.reviews.filter(r=>r.status==="scheduled"&&r.dueDate<=TODAY).length}</em>}</button>)}</nav>
        <div className="sidebar-foot"><span className={`sync-dot ${saveState}`} />{saveState === "saved" ? "All changes saved" : saveState === "offline" ? "Saved offline" : "Saving…"}<small>{source}</small></div>
      </aside>
      <main className="main">
        {view === "today" && <Today state={state} update={update} budget={budget} setBudget={setBudget} />}
        {view === "plan" && <Plan state={state} update={update} />}
        {view === "practice" && <Practice state={state} update={update} />}
        {view === "mistakes" && <MistakeLab state={state} update={update} />}
        {view === "skills" && <SkillMap state={state} />}
        {view === "tests" && <Tests state={state} update={update} />}
        {view === "sources" && <Sources state={state} update={update} />}
        {view === "settings" && <Settings state={state} setState={setState} update={update} setBudget={setBudget} />}
      </main>
      <nav className="mobile-nav" aria-label="Mobile navigation">{NAV.map(({id,label,icon:Icon}) => <button key={id} className={view===id?"active":""} onClick={() => setView(id)}><Icon aria-hidden="true" size={19} strokeWidth={1.9}/>{label}</button>)}</nav>
    </div>
  );
}

function PageHeader({ context, title, description, actions }: { context?: string; title: string; description?: string; actions?: React.ReactNode }) {
  return <header className="page-header"><div><h1>{title}</h1>{description && <p className="lede">{description}</p>}{context && <p className="page-context">{context}</p>}</div>{actions && <div className="header-actions">{actions}</div>}</header>;
}

function ModePill({ mode }: { mode: "content" | "competition" }) { return <span className={`mode-pill ${mode}`}>{mode === "content" ? "Content Mastery" : "Competition Mode"}</span>; }
function Reason({ children }: { children: React.ReactNode }) { return <p className="reason"><span>Why</span>{children}</p>; }

function Today({ state, update, budget, setBudget }: { state: AppState; update: (fn:(s:AppState)=>void)=>void; budget:number; setBudget:(n:number)=>void }) {
  const assignment = useMemo(() => generateDailyAssignment(state, TODAY, budget), [state, budget]);
  const unit = state.curriculumUnits.find((item) => item.id === assignment.curriculumUnitId);
  const summary = summarizeSession(state, TODAY);
  const daysToDeadline = Math.max(0, Math.ceil((Date.parse(`${state.settings.deadline}T12:00:00Z`) - Date.parse(`${TODAY}T12:00:00Z`)) / 86_400_000));
  const completedUnits = state.curriculumUnits.filter((item) => item.completed).length;
  const sessionId = state.sessions.find((session) => session.date === TODAY)?.id ?? `session-${TODAY}`;
  const [reflection, setReflection] = useState(state.sessions.find((session)=>session.date===TODAY)?.reflection ?? "");
  const [customBudget, setCustomBudget] = useState("");

  const completeLesson = () => update((draft) => { const target = draft.curriculumUnits.find((item)=>item.id===unit?.id); if(target) target.completed = !target.completed; });
  const completeSession = () => {
    if (!reflection.trim()) return;
    update((draft) => {
      const existing = draft.sessions.find((session)=>session.date===TODAY);
      if (existing) { existing.completedAt = new Date().toISOString(); existing.reflection = reflection.trim(); existing.plannedWorkCompleted = true; }
      else draft.sessions.push({ id:sessionId,date:TODAY,mode:assignment.mode,budgetMinutes:budget,startedAt:new Date().toISOString(),completedAt:new Date().toISOString(),reflection:reflection.trim(),plannedWorkCompleted:true });
      const day = draft.studyDays.find((item)=>item.date===TODAY); if(day){day.status="completed";day.completedAt=new Date().toISOString();}
      const adjusted = updateTomorrowPlan(draft, TODAY); Object.assign(draft, adjusted);
    });
  };

  return <>
    <PageHeader context={formatDate(TODAY)} title="Today" description="Your next lesson, practice set, and due reviews in one place." actions={<><ModePill mode={assignment.mode}/><label className="budget-control"><span>Time today</span><select value={[30,45,60,90].includes(budget)?budget:"custom"} onChange={(event)=>event.target.value!=="custom"&&setBudget(Number(event.target.value))}><option value={30}>30 min</option><option value={45}>45 min</option><option value={60}>60 min</option><option value={90}>90 min</option><option value="custom">Custom</option></select></label>{![30,45,60,90].includes(budget)&&<input className="custom-minutes" type="number" min="20" max="180" value={customBudget||budget} aria-label="Custom minutes" onChange={(e)=>setCustomBudget(e.target.value)} onBlur={()=>setBudget(Math.max(20,Math.min(180,Number(customBudget)||60)))}/>}</>}/>
    <section className="pace-strip">
      <div><strong>{daysToDeadline}</strong><span>days to content deadline</span></div>
      <div><strong>{completedUnits}/{state.curriculumUnits.length}</strong><span>Omega units complete</span></div>
      <div><strong>{state.reviews.filter(r=>r.status==="scheduled"&&r.dueDate<=TODAY).length}</strong><span>redos due now</span></div>
      <div className="pace-meter"><span><b style={{width:`${Math.round(completedUnits/state.curriculumUnits.length*100)}%`}}/></span><small>{completedUnits ? "Progress is recorded from completed units." : "Your plan begins tomorrow; today is calibration."}</small></div>
    </section>
    {assignment.changeSummary && <div className="change-note"><b>Adaptive change</b>{assignment.changeSummary}</div>}
    <section className="session-layout">
      <div className="session-main">
        <Stage number="1" title="Warm-up redos" minutes={assignment.allocations.redo} subtitle="Old notes stay hidden until you commit an attempt.">
          {assignment.redoProblemIds.length ? assignment.redoProblemIds.map((id)=><AttemptCard key={id} problem={state.problems.find(p=>p.id===id)!} state={state} update={update} sessionId={sessionId} isRedo reason={assignment.reasons[id]}/>) : <EmptyState text="No reviews are overdue. Use this time for one mixed recall problem."/>}
        </Stage>
        <Stage number="2" title="Learn" minutes={assignment.allocations.learn} subtitle={assignment.mode==="competition"?"Textbook work is only used to repair a specific miss in Competition Mode.":"Protect forward progress through the Omega sequence."}>
          {unit ? <div className="lesson-card"><div className="lesson-top"><div><span className="topic-label">{unit.topic}</span><h3>{unit.chapter} · {unit.section}</h3><p>Pages {unit.pages} · {unit.estimatedMinutes} min</p></div><a className="source-button" href={unit.resourceUrl} target="_blank" rel="noreferrer">Open Omega ↗</a></div><Reason>{assignment.reasons[unit.id]}</Reason><ul className="goals">{unit.goals.map(goal=><li key={goal}>{goal}</li>)}</ul><div className="lesson-fields"><label>Explain it from memory<textarea value={unit.memoryExplanation??""} placeholder="Close the book. What is the idea and when does it apply?" onChange={(e)=>update(s=>{s.curriculumUnits.find(u=>u.id===unit.id)!.memoryExplanation=e.target.value;})}/></label><label>Formula or recognition rule<textarea value={unit.formulaNotes??""} placeholder="Write the smallest useful cue—not a copied solution." onChange={(e)=>update(s=>{s.curriculumUnits.find(u=>u.id===unit.id)!.formulaNotes=e.target.value;})}/></label></div><label className="check-row"><input type="checkbox" checked={unit.completed} onChange={completeLesson}/><span><b>Lesson complete</b><small>I can explain the idea without looking.</small></span></label></div> : <EmptyState text={assignment.mode==="competition"?"No general lesson today. Review a specific concept only if the test analysis points to it.":"Your next curriculum unit will appear after the plan is adjusted."}/>} 
        </Stage>
        <Stage number="3" title="Targeted practice" minutes={assignment.allocations.practice} subtitle={`${assignment.practiceProblemIds.length} references selected from today’s topic and current weak skills.`}>
          <div className="problem-list">{assignment.practiceProblemIds.map((id,index)=><AttemptCard key={id} index={index+1} problem={state.problems.find(p=>p.id===id)!} state={state} update={update} sessionId={sessionId} reason={assignment.reasons[id]}/>)}</div>
        </Stage>
        <Stage number="4" title="Session reflection" minutes={assignment.allocations.reflect} subtitle="Convert today’s work into a useful adjustment for tomorrow.">
          <div className="reflection-grid"><Metric label="Attempted" value={summary.attempted}/><Metric label="Independent" value={`${summary.accuracy}%`}/><Metric label="With assistance" value={`${summary.assistedAccuracy}%`}/><Metric label="Avg. time" value={formatClock(summary.averageSeconds)}/><Metric label="Added to redo" value={summary.addedToRedo}/></div>
          <label className="reflection-prompt">What is the most useful pattern or lesson from today?<textarea value={reflection} onChange={(e)=>setReflection(e.target.value)} placeholder="Example: Before counting, ask whether order matters and whether cases overlap."/></label>
          <button className="primary wide" disabled={!reflection.trim()} onClick={completeSession}>Complete session & update tomorrow</button>
          {state.sessions.some((session)=>session.date===TODAY&&session.completedAt) && <p className="success-message">Session complete. Tomorrow’s workload now reflects today’s independent accuracy.</p>}
        </Stage>
      </div>
      <aside className="session-rail"><h2>Session map</h2>{[["Redos",assignment.allocations.redo],["Learn",assignment.allocations.learn],["Practice",assignment.allocations.practice],["Reflect",assignment.allocations.reflect]].map(([label,minutes],index)=><div className="rail-row" key={String(label)}><span>{index+1}</span><b>{label}</b><small>{minutes} min</small></div>)}<div className="rail-total"><span>Total</span><b>{budget} min</b></div><p>Roughly 70% moves the planned topic forward and 30% protects retention.</p></aside>
    </section>
  </>;
}

function Stage({number,title,minutes,subtitle,children}:{number:string;title:string;minutes:number;subtitle:string;children:React.ReactNode}) { return <section className="stage"><header><div><span>{number}</span><div><h2>{title}</h2><p>{subtitle}</p></div></div><em>{minutes} min</em></header>{children}</section>; }
function Metric({label,value}:{label:string;value:string|number}) { return <div className="metric"><strong>{value}</strong><span>{label}</span></div>; }
function EmptyState({text}:{text:string}) { return <div className="empty-state">{text}</div>; }

function AttemptCard({ problem, state, update, sessionId, isRedo=false, reason, index }: { problem:ProblemReference; state:AppState; update:(fn:(s:AppState)=>void)=>void; sessionId:string; isRedo?:boolean; reason?:string; index?:number }) {
  const prior = state.attempts.filter(a=>a.problemId===problem.id).sort((a,b)=>b.date.localeCompare(a.date))[0];
  const submitted = state.attempts.some(a=>a.problemId===problem.id&&a.date===TODAY&&a.sessionId===sessionId&&a.isRedo===isRedo);
  const [answer,setAnswer]=useState(""); const [status,setStatus]=useState<AttemptStatus>("independent"); const [confidence,setConfidence]=useState(3);
  const [hint,setHint]=useState(false); const [solution,setSolution]=useState(false); const [mistake,setMistake]=useState<MistakeCategory|"">(""); const [takeaway,setTakeaway]=useState("");
  const [seconds,setSeconds]=useState(0); const [running,setRunning]=useState(false);
  useEffect(()=>{ if(!running)return; const timer=window.setInterval(()=>setSeconds(s=>s+1),1000); return()=>window.clearInterval(timer); },[running]);
  const submit=()=>{ if(submitted)return; const finalStatus:AttemptStatus=solution?"solution_viewed":hint&&status==="independent"?"assisted":status; update(draft=>{ const attempt={id:uid("attempt"),problemId:problem.id,sessionId,date:TODAY,status:finalStatus,answer,correctAnswer:problem.correctAnswer,seconds,confidence,hintUsed:hint,solutionViewed:solution,mistakeCategory:mistake||undefined,takeaway,isRedo}; draft.attempts.push(attempt); const existing=draft.reviews.find(r=>r.problemId===problem.id&&r.status==="scheduled"); if(isRedo&&existing){Object.assign(existing,updateReviewAfterRedo(existing,finalStatus,TODAY,draft.settings.reviewIntervals),{lastAttemptId:attempt.id});} else {const review=reviewFromAttempt(attempt,draft);if(review){const old=draft.reviews.find(r=>r.problemId===problem.id);if(old)Object.assign(old,review);else draft.reviews.push(review);}} }); setRunning(false); };
  return <article className={`attempt-card ${submitted?"submitted":""}`}><div className="problem-head"><div><span className="problem-number">{index??"Redo"}</span><div><h3>{problem.year} {problem.contest} · Problem {problem.number}</h3><p>{problem.skillIds.map(id=>state.skills.find(s=>s.id===id)?.name).filter(Boolean).join(" · ")} · Difficulty {problem.difficulty}/5</p></div></div><a href={problem.sourceUrl} target="_blank" rel="noreferrer">Open source ↗</a></div>{reason&&<Reason>{reason}</Reason>}
    {!submitted ? <><div className="attempt-controls"><button className={`timer-button ${running?"running":""}`} onClick={()=>setRunning(!running)}><span>{running?"Stop":"Start"} timer</span><b>{formatClock(seconds)}</b></button><label>Answer<input value={answer} onChange={e=>setAnswer(e.target.value.toUpperCase().slice(0,4))} placeholder="A–E"/></label><label>Outcome<select value={status} onChange={e=>setStatus(e.target.value as AttemptStatus)}><option value="independent">Independent</option><option value="incorrect">Incorrect</option><option value="skipped">Skipped</option><option value="assisted">Assisted</option><option value="solution_viewed">Solution viewed</option></select></label></div><div className="attempt-meta"><fieldset><legend>Confidence</legend>{[1,2,3,4,5].map(value=><button type="button" className={confidence===value?"selected":""} key={value} onClick={()=>setConfidence(value)}>{value}</button>)}</fieldset><label className="toggle"><input type="checkbox" checked={hint} onChange={e=>setHint(e.target.checked)}/>Hint used</label><label className="toggle"><input type="checkbox" checked={solution} onChange={e=>setSolution(e.target.checked)}/>Solution viewed</label></div><div className="attempt-notes"><label>Mistake category<select value={mistake} onChange={e=>setMistake(e.target.value as MistakeCategory)}><option value="">Choose if relevant</option>{MISTAKES.map(item=><option key={item}>{item}</option>)}</select></label><label>Personal takeaway<input value={takeaway} onChange={e=>setTakeaway(e.target.value)} placeholder="What will you notice or do next time?"/></label></div><button className="primary submit-attempt" onClick={submit}>Submit attempt</button></> : <div className="attempt-result"><span>Recorded</span><b>{state.attempts.filter(a=>a.problemId===problem.id&&a.date===TODAY).at(-1)?.status.replaceAll("_"," ")}</b>{isRedo&&prior?.takeaway&&<p><strong>Previous takeaway:</strong> {prior.takeaway}</p>}</div>}
  </article>;
}

function Plan({state,update}:{state:AppState;update:(fn:(s:AppState)=>void)=>void}) {
  const [editing,setEditing]=useState<string|null>(null); const [date,setDate]=useState("");
  const visible=state.studyDays.filter(day=>day.date>=TODAY).slice(0,18);
  return <><PageHeader context="Upcoming study days" title="Plan to deadline" description="The editable sample sequence stays visible; missed work is redistributed into realistic catch-up blocks." actions={<ModePill mode={getMode(TODAY,state.settings.deadline)}/>}/><div className="plan-layout"><section className="timeline"><div className="timeline-head"><h2>Next 18 study days</h2><span>{state.studyDays.filter(d=>d.status==="completed").length} complete</span></div>{visible.map(day=><article key={day.id} className={`plan-row ${day.status} ${day.date===TODAY?"current":""}`}><time>{formatDate(day.date)}</time><span className="timeline-dot"/><div><span className={`status-label ${day.status}`}>{day.date===TODAY?"Today":day.status}</span><h3>{day.title}</h3><p>{day.practiceTarget} problems · {day.plannedMinutes} min · {day.kind}</p>{day.changeNote&&<small>{day.changeNote}</small>}</div>{editing===day.id?<div className="move-form"><input type="date" value={date} onChange={e=>setDate(e.target.value)}/><button onClick={()=>{if(date)update(s=>Object.assign(s,moveStudyDay(s,day.id,date)));setEditing(null);}}>Save</button><button onClick={()=>setEditing(null)}>Cancel</button></div>:<button className="text-button" onClick={()=>{setEditing(day.id);setDate(day.date);}}>Move</button>}</article>)}</section><aside className="milestones"><h2>Milestones</h2>{state.milestones.map(m=><div key={m.id}><span className={m.status}/><div><b>{m.title}</b><small>{formatDate(m.targetDate)}</small></div><label><input type="checkbox" checked={m.status==="completed"} onChange={e=>update(s=>{const target=s.milestones.find(x=>x.id===m.id)!;target.status=e.target.checked?"completed":"upcoming";target.completionDate=e.target.checked?TODAY:undefined;})}/><i/></label></div>)}</aside></div></>;
}

function Practice({state,update}:{state:AppState;update:(fn:(s:AppState)=>void)=>void}) {
  const [contest,setContest]=useState("All"); const [year,setYear]=useState("All"); const [number,setNumber]=useState(""); const [difficulty,setDifficulty]=useState("All"); const [topic,setTopic]=useState("All"); const [status,setStatus]=useState("All"); const [open,setOpen]=useState<string|null>(null);
  const filtered=state.problems.filter(problem=>(contest==="All"||problem.contest===contest)&&(year==="All"||problem.year===Number(year))&&(!number||problem.number===Number(number))&&(difficulty==="All"||problem.difficulty===Number(difficulty))&&(topic==="All"||problem.skillIds.includes(topic))&&(status==="All"||(status==="Never attempted"&&!state.attempts.some(a=>a.problemId===problem.id))||(status==="Incorrect"&&state.attempts.some(a=>a.problemId===problem.id&&a.status==="incorrect"))||(status==="Assisted"&&state.attempts.some(a=>a.problemId===problem.id&&a.status==="assisted"))||(status==="Solution viewed"&&state.attempts.some(a=>a.problemId===problem.id&&a.status==="solution_viewed"))||(status==="Due for redo"&&state.reviews.some(r=>r.problemId===problem.id&&r.status==="scheduled"&&r.dueDate<=TODAY))));
  return <><PageHeader context="Contest and curriculum references" title="Practice library" description="Filter metadata, open the licensed source, and capture your own attempt history."/><div className="filter-bar"><label>Contest<select value={contest} onChange={e=>setContest(e.target.value)}><option>All</option>{[...new Set(state.problems.map(p=>p.contest))].map(c=><option key={c}>{c}</option>)}</select></label><label>Year<select value={year} onChange={e=>setYear(e.target.value)}><option>All</option>{[...new Set(state.problems.map(p=>p.year))].sort((a,b)=>b-a).map(y=><option key={y}>{y}</option>)}</select></label><label>Problem<input type="number" min="1" max="25" value={number} onChange={e=>setNumber(e.target.value)} placeholder="Any"/></label><label>Difficulty<select value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option>All</option>{[1,2,3,4,5].map(d=><option key={d}>{d}</option>)}</select></label><label>Topic<select value={topic} onChange={e=>setTopic(e.target.value)}><option>All</option>{state.skills.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Attempt<select value={status} onChange={e=>setStatus(e.target.value)}><option>All</option><option>Never attempted</option><option>Incorrect</option><option>Assisted</option><option>Solution viewed</option><option>Due for redo</option></select></label><span>{filtered.length} references</span></div><div className="library-table"><div className="library-header"><span>Source</span><span>Topic</span><span>History</span><span>Action</span></div>{filtered.map(problem=>{const attempts=state.attempts.filter(a=>a.problemId===problem.id);return <div className="library-row" key={problem.id}><div><b>{problem.year} {problem.contest} #{problem.number}</b><small>Difficulty {problem.difficulty}/5</small></div><div>{problem.skillIds.map(id=>state.skills.find(s=>s.id===id)?.name).join(", ")}</div><div>{attempts.length?<><b>{attempts.at(-1)?.status.replaceAll("_"," ")}</b><small>{attempts.length} attempt{attempts.length===1?"":"s"}</small></>:<span className="muted">Never attempted</span>}</div><div><a href={problem.sourceUrl} target="_blank" rel="noreferrer">Source ↗</a><button onClick={()=>setOpen(open===problem.id?null:problem.id)}>{open===problem.id?"Close":"Work"}</button></div>{open===problem.id&&<div className="inline-attempt"><AttemptCard problem={problem} state={state} update={update} sessionId={`practice-${TODAY}`}/></div>}</div>})}</div></>;
}

function MistakeLab({state,update}:{state:AppState;update:(fn:(s:AppState)=>void)=>void}) {
  const due=state.reviews.filter(r=>r.status==="scheduled").sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
  const categories=MISTAKES.map(name=>({name,count:state.attempts.filter(a=>a.mistakeCategory===name).length})).filter(x=>x.count).sort((a,b)=>b.count-a.count);
  const slow=state.attempts.filter(a=>{const p=state.problems.find(x=>x.id===a.problemId);return a.status==="independent"&&a.seconds>(p?.expectedSeconds??240)*1.4;});
  const miscali=state.attempts.filter(a=>(a.confidence>=4&&a.status!=="independent")||(a.confidence<=2&&a.status==="independent"));
  return <><PageHeader context="Review queue" title="Mistake Lab" description="A solved solution is not mastery. Only a clean delayed redo retires an error."/><div className="lab-grid"><section className="redo-queue"><header><h2>Redo queue</h2><span>{due.filter(r=>r.dueDate<=TODAY).length} due now</span></header>{due.map(review=>{const p=state.problems.find(x=>x.id===review.problemId)!;return <article key={review.id}><div><span className={review.dueDate<=TODAY?"overdue":"upcoming"}>{review.dueDate<=TODAY?"Due":"Upcoming"}</span><h3>{p.year} {p.contest} · #{p.number}</h3><p>{p.skillIds.map(id=>state.skills.find(s=>s.id===id)?.name).join(" · ")} · Stage {review.stage+1}</p></div><time>{formatDate(review.dueDate)}</time><div className="queue-actions"><button onClick={()=>update(s=>{s.reviews.find(r=>r.id===review.id)!.dueDate=addDays(TODAY,1);})}>Tomorrow</button><button onClick={()=>update(s=>{s.reviews.find(r=>r.id===review.id)!.status="dismissed";})}>Dismiss</button></div></article>})}</section><div className="lab-side"><section><h2>Repeated patterns</h2>{categories.length?categories.map(item=><div className="bar-row" key={item.name}><span>{item.name}</span><i><b style={{width:`${Math.min(100,item.count*28)}%`}}/></i><em>{item.count}</em></div>):<EmptyState text="Mistake categories will accumulate here."/>}</section><section><h2>Recognition rules</h2>{state.attempts.filter(a=>a.takeaway).slice(-5).reverse().map(a=><blockquote key={a.id}>{a.takeaway}<cite>{state.problems.find(p=>p.id===a.problemId)?.contest} #{state.problems.find(p=>p.id===a.problemId)?.number}</cite></blockquote>)}</section><section className="two-col-stats"><div><strong>{slow.length}</strong><span>Correct but slow</span></div><div><strong>{miscali.length}</strong><span>Confidence mismatch</span></div></section></div></div></>;
}

function SkillMap({state}:{state:AppState}) {
  const rows=state.skills.map(skill=>({skill,mastery:calculateSkillMastery(state,skill.id,TODAY)})).sort((a,b)=>a.skill.domain.localeCompare(b.skill.domain)||a.mastery.score-b.mastery.score);
  return <><PageHeader context="Recent attempts and delayed redos" title="Skill map" description="Scores are recency-weighted and capped when evidence is thin."/><div className="mastery-legend"><span><i className="weak"/>Repair next</span><span><i className="developing"/>Developing</span><span><i className="strong"/>Reliable</span><p>Independent accuracy 45% · delayed redo 20% · speed 15% · calibration 10% · consistency 10%</p></div><div className="skill-table"><div className="skill-header"><span>Skill</span><span>Mastery</span><span>Evidence</span><span>Accuracy</span><span>Redo</span><span>Median</span><span>Next action</span></div>{rows.map(({skill,mastery})=><div className="skill-row" key={skill.id}><div><small>{skill.domain}</small><b>{skill.name}</b></div><div className="mastery-cell"><strong>{mastery.score}%</strong><span><b className={mastery.score<45?"weak":mastery.score<70?"developing":"strong"} style={{width:`${mastery.score}%`}}/></span></div><span>{mastery.evidenceCount}</span><span>{mastery.recentAccuracy}%</span><span>{mastery.redoSuccess}%</span><span>{mastery.medianSeconds?formatClock(mastery.medianSeconds):"—"}</span><span>{nextAction(mastery)}</span></div>)}</div></>;
}
function nextAction(m:SkillMastery){if(!m.evidenceCount)return"Get a baseline";if(m.score<45)return"Untimed repair";if(m.redoSuccess<65)return"Delayed redo";if(m.speedScore<65)return"Speed set";return"Mixed maintenance";}

const DIAGNOSTIC_COUNT = DIAGNOSTIC_QUESTIONS.length;
const DIAGNOSTIC_SECONDS = 20 * 60;

function isDiagnosticTest(test?: TestSession) {
  return Boolean(test && Object.keys(test.answers).length === DIAGNOSTIC_COUNT && (
    test.contest.startsWith(MIXED_CONTEST_DIAGNOSTIC.sessionLabel)
    || test.contest.startsWith(MIXED_AMC_DIAGNOSTIC.sessionLabel)
    || test.contest.startsWith(LEGACY_OFFICIAL_AMC_SAMPLE.sessionLabel)
    || test.contest.startsWith("AMC Mixed Diagnostic")
    || test.contest.startsWith("MathTrace AMC-Style Diagnostic")
  ));
}

function diagnosticBand(correct: number) {
  if (correct >= 10) return "Stretch";
  if (correct >= 8) return "Improvement";
  if (correct >= 6) return "Reliable";
  return "Automatic";
}

function DiagnosticAnswerRow({ question, active, selected, onActivate, onSelect, onClear }: {
  question: (typeof DIAGNOSTIC_QUESTIONS)[number];
  active: boolean;
  selected?: string;
  onActivate: () => void;
  onSelect: (answer: string) => void;
  onClear: () => void;
}) {
  return <div className={`diagnostic-answer-row ${active?"active":""}`} role="group" aria-label={`Mixed slot ${question.slot}, ${question.year} ${question.contest} problem ${question.number}`} onFocus={onActivate}>
    <button className="diagnostic-answer-reference" type="button" aria-label={`Show ${question.year} ${question.contest} problem ${question.number}`} aria-pressed={active} onClick={onActivate}>
      <b>{question.slot}</b><span>{question.year} {question.contest}<small>Problem {question.number}</small></span>
    </button>
    {question.responseKind==="multiple-choice"?<div className="official-answer-choices">
      {DIAGNOSTIC_CHOICES.map((choice)=><label className={selected===choice?"selected":""} key={choice}>
        <input type="radio" name={`diagnostic-${question.slot}`} value={choice} checked={selected===choice} aria-label={`Mixed slot ${question.slot}, answer ${choice}`} onChange={()=>{onActivate();onSelect(choice);}}/>
        <span>{choice}</span>
      </label>)}
    </div>:<label className="short-answer-control">
      <span>Short answer</span>
      <input value={selected??""} inputMode="text" autoComplete="off" spellCheck={false} placeholder={question.answerPlaceholder??"Enter exact answer"} aria-label={`Mixed slot ${question.slot}, short answer`} onFocus={onActivate} onChange={event=>onSelect(event.target.value)}/>
    </label>}
    <button className="clear-diagnostic-answer" type="button" aria-label={`Clear answer for mixed slot ${question.slot}`} disabled={!selected?.trim()} onClick={()=>{onActivate();onClear();}}>Clear</button>
  </div>;
}

function Tests({state,update}:{state:AppState;update:(fn:(s:AppState)=>void)=>void}) {
  const requestedDiagnostic = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("mode") === "diagnostic";
  const [testKind,setTestKind]=useState<"diagnostic"|"full">(requestedDiagnostic?"diagnostic":"full");
  const [contest,setContest]=useState("2024 AMC 10A");
  const running=state.tests.find(t=>t.status==="running");
  const latest=state.tests.find(t=>t.status==="completed");
  const runningId=running?.id;
  const runningDiagnostic=isDiagnosticTest(running);
  const runningDiagnosticQuestions=diagnosticQuestionsForTest(running);
  const timeLimit=runningDiagnostic?DIAGNOSTIC_SECONDS:75*60;
  const [elapsed,setElapsed]=useState(running?.durationSeconds??0);
  const [activeDiagnosticSlot,setActiveDiagnosticSlot]=useState(1);
  const activeDiagnosticQuestion=runningDiagnosticQuestions.find(question=>question.slot===activeDiagnosticSlot)??runningDiagnosticQuestions[0];
  useEffect(()=>{
    if(!runningId)return;
    const id=window.setInterval(()=>setElapsed(v=>{
      if(v>=timeLimit){window.clearInterval(id);return v;}
      return v+1;
    }),1000);
    return()=>clearInterval(id);
  },[runningId,timeLimit]);

  const start=()=>{
    const diagnostic=testKind==="diagnostic";
    const count=diagnostic?DIAGNOSTIC_COUNT:25;
    setElapsed(0);
    if(diagnostic)setActiveDiagnosticSlot(1);
    update(s=>s.tests.unshift({
      id:uid("test"),
      contest:diagnostic?MIXED_CONTEST_DIAGNOSTIC.sessionLabel:contest,
      date:TODAY,
      durationSeconds:0,
      status:"running",
      startedAt:new Date().toISOString(),
      answers:Object.fromEntries(Array.from({length:count},(_,i)=>[String(i+1),{status:"skipped",seconds:0,confidence:3}]))
    }));
  };
  const answer=(number:string,status:AttemptStatus)=>update(s=>{
    const test=s.tests.find(t=>t.id===running?.id);
    if(!test)return;
    const current=test.answers[number];
    test.answers[number]={...current,status,seconds:elapsed,errorType:status==="independent"?undefined:current.errorType,redoDates:status==="independent"?undefined:current.redoDates};
  });
  const confidence=(number:string,value:number)=>update(s=>{const test=s.tests.find(t=>t.id===running?.id);if(test)test.answers[number]={...test.answers[number],confidence:value};});
  const selectDiagnosticAnswer=(number:string,value?:string)=>update(s=>{
    const test=s.tests.find(t=>t.id===running?.id);
    if(!test)return;
    const next={...test.answers[number],seconds:elapsed};
    if(value)next.selectedAnswer=value;
    else delete next.selectedAnswer;
    test.answers[number]=next;
  });
  const finish=()=>update(s=>{
    const test=s.tests.find(t=>t.id===running?.id);
    if(!test)return;
    const diagnostic=isDiagnosticTest(test);
    const diagnosticQuestions=diagnosticQuestionsForTest(test);
    if(diagnostic)test.answers=gradeDiagnosticAnswers(test.answers,Math.min(elapsed,DIAGNOSTIC_SECONDS),TODAY,diagnosticQuestions);
    const correct=Object.values(test.answers).filter(a=>a.status==="independent").length;
    test.status="completed";
    test.completedAt=new Date().toISOString();
    test.durationSeconds=Math.min(elapsed,diagnostic?DIAGNOSTIC_SECONDS:75*60);
    if(diagnostic){
      const sessionLabel=test.contest.startsWith(LEGACY_OFFICIAL_AMC_SAMPLE.sessionLabel)
        ? LEGACY_OFFICIAL_AMC_SAMPLE.sessionLabel
        : test.contest.startsWith(MIXED_AMC_DIAGNOSTIC.sessionLabel)
          || test.contest.startsWith("AMC Mixed Diagnostic")
          || test.contest.startsWith("MathTrace AMC-Style Diagnostic")
          ? MIXED_AMC_DIAGNOSTIC.sessionLabel
          : MIXED_CONTEST_DIAGNOSTIC.sessionLabel;
      test.contest=`${sessionLabel} · ${diagnosticBand(correct)} band`;
    }
  });
  const analysis=latest?testAnalysis(latest):null;
  const latestDiagnostic=isDiagnosticTest(latest);
  const latestDiagnosticQuestions=diagnosticQuestionsForTest(latest);
  const answeredDiagnostic=runningDiagnostic?Object.values(running!.answers).filter(item=>item.selectedAnswer?.trim()).length:0;
  const diagnosticReview=latestDiagnostic?latestDiagnosticQuestions.flatMap((question)=>{
    const result=latest?.answers[String(question.slot)];
    if(result?.status==="independent")return [];
    return [{question,result}];
  }):[];
  const activeDiagnosticIndex=runningDiagnosticQuestions.findIndex(question=>question.slot===activeDiagnosticQuestion.slot);
  const moveDiagnostic=(direction:-1|1)=>{
    const next=Math.min(runningDiagnosticQuestions.length-1,Math.max(0,activeDiagnosticIndex+direction));
    setActiveDiagnosticSlot(runningDiagnosticQuestions[next].slot);
  };

  return <>
    <PageHeader context="Mixed and full-length practice" title="Timed tests" description="Work one mixed queue from AMC and peer contests while MathTrace keeps a single preview, timer, answer sheet, and error trail." actions={!running&&<button className="primary" onClick={start}>{testKind==="diagnostic"?"Start mixed 20-minute set":"Start 75-minute test"}</button>}/>
    {running?<section className={`test-run ${runningDiagnostic?"diagnostic-paper":""}`}>
      <header><div><span>{elapsed>=timeLimit?"Time — stop solving":"In progress"}</span><h2>{running.contest}</h2></div><strong>{formatClock(elapsed)} <small>/ {formatClock(timeLimit)}</small></strong></header>
      {runningDiagnostic?<>
        <div className="diagnostic-instructions"><p>One preview mixes AMC 10/12 A/B, Purple Comet, CEMC, HMMT, and SMT. Select a slot; MathTrace loads its official source and automatically shows either A–E or a short-answer field. Plain-language topic and level labels replace the old C3/type codes.</p><b aria-live="polite">{answeredDiagnostic} of {DIAGNOSTIC_COUNT} answered</b></div>
        <div className="diagnostic-workspace">
          <section className="diagnostic-source-panel">
            <header><div><span>Mixed slot {activeDiagnosticQuestion.slot} of {runningDiagnosticQuestions.length}</span><h3>{activeDiagnosticQuestion.year} {activeDiagnosticQuestion.contest} · Problem {activeDiagnosticQuestion.number}</h3><p>{activeDiagnosticQuestion.topic} · {diagnosticDifficultyLabel(activeDiagnosticQuestion.difficulty)}</p></div><a href={diagnosticPdfPage(activeDiagnosticQuestion)} target="_blank" rel="noreferrer">Open full size ↗</a></header>
            <nav className="diagnostic-source-nav" aria-label="Mixed problem navigation"><button type="button" disabled={activeDiagnosticIndex===0} onClick={()=>moveDiagnostic(-1)}>← Previous</button><span>Official source PDF · page {activeDiagnosticQuestion.problemPage}</span><button type="button" disabled={activeDiagnosticIndex===runningDiagnosticQuestions.length-1} onClick={()=>moveDiagnostic(1)}>Next →</button></nav>
            <iframe key={activeDiagnosticQuestion.id} src={diagnosticPdfPage(activeDiagnosticQuestion)} title={`${activeDiagnosticQuestion.year} ${activeDiagnosticQuestion.contest} problem ${activeDiagnosticQuestion.number}`} loading="eager" referrerPolicy="strict-origin-when-cross-origin" />
            <footer><span>{activeDiagnosticQuestion.sourceLabel}</span><a href={activeDiagnosticQuestion.sourcePageUrl} target="_blank" rel="noreferrer">Contest source ↗</a></footer>
          </section>
          <aside className="diagnostic-answer-sheet">
            <header><div><span>One answer sheet</span><h3>12 cross-contest problems</h3></div><b>{answeredDiagnostic}/{DIAGNOSTIC_COUNT}</b></header>
            <div>{runningDiagnosticQuestions.map((question)=><DiagnosticAnswerRow key={question.id} question={question} active={question.slot===activeDiagnosticQuestion.slot} selected={running.answers[String(question.slot)]?.selectedAnswer} onActivate={()=>setActiveDiagnosticSlot(question.slot)} onSelect={(choice)=>selectDiagnosticAnswer(String(question.slot),choice)} onClear={()=>selectDiagnosticAnswer(String(question.slot))}/>)}</div>
          </aside>
        </div>
      </>:<>
        <p>Open the contest source in a separate tab, then record each result here.</p>
        <a className="source-button" href="https://live.poshenloh.com/past-contests" target="_blank" rel="noreferrer">Open contest archive ↗</a>
        <div className="test-grid">{Object.entries(running.answers).map(([number,data])=><div key={number}><b>{number}</b><select aria-label={`Problem ${number} result`} value={data.status} onChange={e=>answer(number,e.target.value as AttemptStatus)}><option value="skipped">Blank</option><option value="independent">Correct</option><option value="incorrect">Incorrect</option></select><select aria-label={`Problem ${number} confidence`} value={data.confidence} onChange={e=>confidence(number,Number(e.target.value))}>{[1,2,3,4,5].map(value=><option value={value} key={value}>Confidence {value}</option>)}</select></div>)}</div>
      </>}
      <button className="primary wide finish-diagnostic" onClick={finish}>Finish {runningDiagnostic?`and grade${answeredDiagnostic<DIAGNOSTIC_COUNT?` · ${DIAGNOSTIC_COUNT-answeredDiagnostic} blank`:""}`:"test & analyze"}</button>
    </section>:<section className="test-setup diagnostic-setup">
      <div className="test-kind" role="group" aria-label="Test type"><button className={testKind==="diagnostic"?"active":""} onClick={()=>setTestKind("diagnostic")}>20-minute calibration</button><button className={testKind==="full"?"active":""} onClick={()=>setTestKind("full")}>Full AMC</button></div>
      {testKind==="full"?<label>Contest reference<input value={contest} onChange={e=>setContest(e.target.value)} /></label>:<div className="diagnostic-brief"><b>12 official problems · AMC 10/12 A/B + four peer contest families · 20 minutes</b><span>One preview → one answer sheet → A–E and exact short-answer grading</span></div>}
    </section>}
    {analysis&&<section className="test-analysis"><h2>Latest analysis · {latest?.contest}</h2><div className="analysis-metrics"><Metric label={latestDiagnostic?"Accuracy":"Raw score"} value={latestDiagnostic?`${analysis.accuracy}%`:analysis.score}/><Metric label="Correct" value={analysis.correct}/><Metric label="Incorrect" value={analysis.incorrect}/><Metric label="Blank" value={analysis.blank}/><Metric label={latestDiagnostic?"Practice level":"Correct, uncertain"} value={latestDiagnostic?analysis.band:analysis.uncertain}/><Metric label="Time" value={formatClock(latest!.durationSeconds)}/></div><div className="range-grid">{analysis.ranges.map(r=><div key={r.label}><b>{r.label}</b><span>{r.correct}/{r.total} correct</span><i><b style={{width:`${r.total? r.correct/r.total*100:0}%`}}/></i></div>)}</div>{latestDiagnostic?<><h3 className="analysis-subhead">Review missed questions</h3>{diagnosticReview.length?<div className="diagnostic-review">{diagnosticReview.map(({question,result})=><article key={question.id}><span>Slot {question.slot} · {question.year} {question.contest} · Problem {question.number}</span><p><b>Topic:</b> {question.topic}</p><p><b>Your answer:</b> {result?.selectedAnswer??"Blank"}</p><p><b>Correct answer:</b> {question.correctAnswer}</p><div className="diagnostic-review-links"><a href={diagnosticPdfPage(question)} target="_blank" rel="noreferrer">View official source ↗</a><a href={question.reviewUrl} target="_blank" rel="noreferrer">Open solution / key ↗</a></div></article>)}</div>:<div className="perfect-diagnostic">All 12 correct. Move to a harder mixed set next.</div>}<div className="analysis-callout"><b>What happens next</b><p>{analysis.redoDates.length?`MathTrace saved review dates for ${analysis.redoDates.map(date=>formatDate(date)).join(" · ")}.`:"No redos needed."} Your next topic cycle should use the {analysis.band} practice level.</p></div></>:<><h3 className="analysis-subhead">Pacing by 15-minute segment</h3><div className="pacing-grid">{analysis.segments.map(segment=><div key={segment.label}><b>{segment.answered}</b><span>{segment.label}</span></div>)}</div><div className="analysis-callout"><b>Review prescription</b><p>{analysis.incorrect+analysis.blank===0?"Recheck confidence and time use; a perfect raw result still needs transfer practice.":`Reconstruct ${analysis.incorrect} misses before taking another full test. Start with the earliest miss: it often reveals a pacing or recognition leak.`}</p></div></>}</section>}
  </>;
}

export function testAnalysis(test:TestSession){
  const values=Object.entries(test.answers);
  const total=values.length;
  const diagnostic=isDiagnosticTest(test);
  const correct=values.filter(([,a])=>a.status==="independent").length;
  const incorrect=values.filter(([,a])=>a.status==="incorrect").length;
  const blank=total-correct-incorrect;
  const uncertain=values.filter(([,a])=>a.status==="independent"&&a.confidence<=2).length;
  const rangeSize=diagnostic?4:10;
  const ranges=Array.from({length:Math.ceil(total/rangeSize)},(_,index)=>{
    const a=index*rangeSize+1;
    const b=Math.min(total,(index+1)*rangeSize);
    return{label:`Q${a}–${b}`,total:b-a+1,correct:values.filter(([n,x])=>Number(n)>=a&&Number(n)<=b&&x.status==="independent").length};
  });
  const segmentMinutes=diagnostic?[5,10,15,20]:[15,30,45,60,75];
  const segments=segmentMinutes.map((minute,index)=>({label:`${index*(diagnostic?5:15)}–${minute} min`,answered:values.filter(([,a])=>a.status!=="skipped"&&a.seconds>index*(diagnostic?300:900)&&a.seconds<=minute*60).length}));
  return{
    total,correct,incorrect,blank,uncertain,
    accuracy:total?Math.round(correct/total*100):0,
    band:diagnosticBand(correct),
    score:Math.round((correct*6+blank*1.5)*10)/10,
    ranges,segments,
    redoDates:[...new Set(values.flatMap(([,answer])=>answer.redoDates??[]))].sort(),
  };
}

function Sources({state,update}:{state:AppState;update:(fn:(s:AppState)=>void)=>void}) {
  const [selected,setSelected]=useState(state.curriculumUnits[0]?.id); const unit=state.curriculumUnits.find(u=>u.id===selected); const [showAdd,setShowAdd]=useState(false); const [showSkillAdd,setShowSkillAdd]=useState(false);
  const textFields = [["Chapter","chapter"],["Section","section"],["Pages","pages"],["Resource URL","resourceUrl"]] as const;
  const addProblem=(form:FormData)=>{const contest=String(form.get("contest")) as ProblemReference["contest"];update(s=>s.problems.push({id:uid("problem"),year:Number(form.get("year")),contest,number:Number(form.get("number")),sourceUrl:String(form.get("url")),skillIds:[String(form.get("skill"))],difficulty:Number(form.get("difficulty")) as ProblemReference["difficulty"],expectedSeconds:240}));setShowAdd(false);};
  const addSkill=(form:FormData)=>{const name=String(form.get("name")).trim();if(!name)return;update(s=>s.skills.push({id:uid("skill"),name,domain:String(form.get("domain")) as AppState["skills"][number]["domain"],importance:Number(form.get("importance"))||.7,prerequisiteIds:[]}));setShowSkillAdd(false);};
  return <><PageHeader context="Reference metadata" title="Sources" description="Chapter references and contest coordinates live here; copyrighted problem and textbook content stays at the source." actions={<button className="primary" onClick={()=>setShowAdd(!showAdd)}>{showAdd?"Cancel":"Add problem reference"}</button>}/>{showAdd&&<form className="add-form" action={addProblem}><label>Year<input name="year" type="number" defaultValue="2024" min="2000" max="2026" required/></label><label>Contest<select name="contest"><option>AMC 10A</option><option>AMC 10B</option><option>AMC 12A</option><option>AMC 12B</option></select></label><label>Problem<input name="number" type="number" min="1" max="25" required/></label><label>Skill<select name="skill">{state.skills.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label><label>Difficulty<select name="difficulty">{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label><label className="span-2">Source URL<input name="url" type="url" defaultValue="https://live.poshenloh.com/past-contests" required/></label><button className="primary" type="submit">Save reference</button></form>}<div className="sources-grid"><section><header><h2>Omega curriculum map</h2><a href="https://www.omegalearn.org/mastering-amc1012" target="_blank" rel="noreferrer">Official source ↗</a></header><div className="source-list">{state.curriculumUnits.map(u=><button key={u.id} className={selected===u.id?"active":""} onClick={()=>setSelected(u.id)}><span>{u.chapter}</span><b>{u.section}</b><small>pp. {u.pages} · {u.topic}</small></button>)}</div></section>{unit&&<section className="source-editor"><h2>Edit curriculum metadata</h2><p>Change references when Omega releases a new edition. These fields never contain full textbook content.</p>{textFields.map(([label,key])=><label key={key}>{label}<input value={unit[key]} onChange={e=>update(s=>{const target=s.curriculumUnits.find(u=>u.id===unit.id);if(target)target[key]=e.target.value;})}/></label>)}<label>Estimated minutes<input type="number" value={unit.estimatedMinutes} onChange={e=>update(s=>{s.curriculumUnits.find(u=>u.id===unit.id)!.estimatedMinutes=Number(e.target.value)})}/></label><label>Video link (optional)<input type="url" value={unit.videoUrl??""} onChange={e=>update(s=>{s.curriculumUnits.find(u=>u.id===unit.id)!.videoUrl=e.target.value})}/></label><div className="editor-note">Changes save automatically to this browser.</div></section>}</div><section className="problem-source-summary"><div><h2>Contest references</h2><p>{state.problems.length} metadata-only references across AMC 10A/10B and AMC 12A/12B.</p></div><a href="https://live.poshenloh.com/past-contests" target="_blank" rel="noreferrer">Open Po-Shen Loh archive ↗</a></section><section className="taxonomy-manager"><header><div><h2>Editable skill taxonomy</h2><p>Rename skills inline or add a more specific subskill.</p></div><button onClick={()=>setShowSkillAdd(!showSkillAdd)}>{showSkillAdd?"Cancel":"Add skill"}</button></header>{showSkillAdd&&<form action={addSkill}><input name="name" placeholder="Skill name" required/><select name="domain"><option>Algebra</option><option>Number theory</option><option>Geometry</option><option>Counting & probability</option><option>Strategy</option></select><input name="importance" type="number" min="0.1" max="1" step="0.05" defaultValue="0.7"/><button className="primary" type="submit">Save</button></form>}<div>{state.skills.map(skill=><label key={skill.id}><span>{skill.domain}</span><input value={skill.name} onChange={e=>update(s=>{s.skills.find(item=>item.id===skill.id)!.name=e.target.value})}/></label>)}</div></section></>;
}

function Settings({state,setState,update,setBudget}:{state:AppState;setState:(s:AppState)=>void;update:(fn:(s:AppState)=>void)=>void;setBudget:(n:number)=>void}) {
  const fileRef=useRef<HTMLInputElement>(null); const [message,setMessage]=useState("");
  const exportData=()=>{const blob=new Blob([exportAppState(state)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`mathtrace-${TODAY}.json`;a.click();URL.revokeObjectURL(url);};
  const importData=async(file?:File)=>{if(!file)return;try{const imported=importAppState(await file.text());setState(imported);setMessage("Import restored successfully.");}catch(error){setMessage(error instanceof Error?error.message:"Import failed.");}};
  return <><PageHeader context="Stored in this browser" title="Settings" description="MathTrace stores the editable sample and your study record in this browser. No account or connection is required."/><div className="settings-grid"><section><h2>Study plan</h2><label>Content deadline<input type="date" value={state.settings.deadline} onChange={e=>update(s=>s.settings.deadline=e.target.value)}/></label><label>Scope<select value={state.settings.scope} onChange={e=>update(s=>s.settings.scope=e.target.value as AppState["settings"]["scope"])}><option>AMC 10</option><option>AMC 10/12</option></select></label><div className="field-pair"><label>Weekday minutes<input type="number" min="20" max="180" value={state.settings.weekdayMinutes} onChange={e=>{const value=Number(e.target.value);update(s=>s.settings.weekdayMinutes=value);setBudget(value)}}/></label><label>Weekend minutes<input type="number" min="20" max="240" value={state.settings.weekendMinutes} onChange={e=>update(s=>s.settings.weekendMinutes=Number(e.target.value))}/></label></div><label>Review day<select value={state.settings.restDay} onChange={e=>update(s=>s.settings.restDay=Number(e.target.value))}>{["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].map((d,i)=><option value={i} key={d}>{d}</option>)}</select></label><label>Timezone<input value={state.settings.timezone} onChange={e=>update(s=>s.settings.timezone=e.target.value)}/></label><label>Redo intervals<input value={state.settings.reviewIntervals.join(", ")} onChange={e=>{const values=e.target.value.split(",").map(Number).filter(n=>n>0);if(values.length)update(s=>s.settings.reviewIntervals=values)}}/><small>Days after attempt: first, second, third, maintenance.</small></label></section><section><h2>Data portability</h2><p>Export the complete study record, including attempts, review schedules, mastery evidence, and source metadata.</p><div className="button-row"><button onClick={exportData}>Export JSON</button><button onClick={()=>fileRef.current?.click()}>Import JSON</button><input ref={fileRef} type="file" accept="application/json" hidden onChange={e=>importData(e.target.files?.[0])}/></div><button className="danger-button" onClick={()=>{if(window.confirm("Reset this browser to the fictional sample?")){const fresh=createSeedState();setState(fresh);setBudget(fresh.settings.weekdayMinutes);setMessage("Sample data restored.");}}}>Reset sample data</button><small>Import validates the MathTrace format before replacing the current record.</small></section><section><h2>Mode rules</h2><div className="rule-row"><span>Before the deadline</span><b>Content Mastery</b><p>Planned curriculum progression plus 30% review.</p></div><div className="rule-row"><span>At the deadline</span><b>Competition Mode</b><p>Full tests, review, weak-topic repair, timed sets, and error-log cycles.</p></div><div className="rule-row"><span>Mastery credit</span><b>Independent only</b><p>Hints and viewed solutions always schedule a redo.</p></div></section></div>{message&&<div className="toast" role="status">{message}</div>}</>;
}
