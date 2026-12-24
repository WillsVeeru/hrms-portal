"use client";

import { useState } from "react";
import type { CandidateApplication } from "./CandidateWorkspace";
import { exportCsv } from "./exportCsv";
import DownloadIcon from "./DownloadIcon";
import type { InterviewStage } from "./InterviewProcess";
import { assignmentOutcome, assignmentStatus } from "./candidateProgress";

type DayLabel = "Yesterday" | "Today" | "Tomorrow";

export default function InterviewSchedule({ candidates, jobs, todayKey, onOpenCandidate }: {
  candidates: CandidateApplication[];
  jobs: { id: string; title: string; interviewPlan?: InterviewStage[] }[];
  todayKey: string;
  onOpenCandidate: (req: string, email: string) => void;
}) {
  const [selectedDay, setSelectedDay] = useState<DayLabel>("Today");
  const days = (["Yesterday", "Today", "Tomorrow"] as const).map((label, offset) => {
    const date = todayKey ? new Date(`${todayKey}T12:00:00`) : null;
    if (date) date.setDate(date.getDate() + offset - 1);
    const key = date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}` : "";
    const interviews = candidates.filter(candidate => candidate.interviewAt?.slice(0, 10) === key && candidate.status === "Active")
      .sort((a, b) => (a.interviewAt ?? "").localeCompare(b.interviewAt ?? ""));
    const assignments = candidates.flatMap(candidate => (candidate.assignments ?? []).filter(assignment => assignment.dueAt.slice(0, 10) === key && !assignmentOutcome(assignment) && candidate.status === "Active").map(assignment => ({ candidate, assignment })))
      .sort((a, b) => a.assignment.dueAt.localeCompare(b.assignment.dueAt));
    return { label, key, interviews, assignments };
  });
  const day = days.find(item => item.label === selectedDay) ?? days[1];
  const activeRound = (candidate: CandidateApplication) => candidate.interviewRounds?.find(round => round.scheduledAt === candidate.interviewAt && !round.decision);
  const roundLabel = (candidate: CandidateApplication) => { const round = activeRound(candidate); return round ? `Round ${round.roundIndex + 1}: ${jobs.find(job => job.id === candidate.req)?.interviewPlan?.[round.roundIndex]?.name ?? "Interview"}` : "Round not assigned"; };

  return <section className="today-interviews panel schedule" aria-label="Interview schedule">
    <div className="today-interviews-heading"><div><h2>Interview schedule <span className="count">{days.reduce((total, item) => total + item.interviews.length + item.assignments.length, 0)}</span></h2><p>Interviews and assignments due yesterday, today, and tomorrow.</p></div>
      <button className="text-button export-button schedule-export" type="button" disabled={!day.interviews.length} onClick={() => exportCsv(`tekreant-interviews-${day.key}.csv`, ["Time", "Candidate", "Email", "Job", "Round", "Interviewer or panel", "Interview mode"], day.interviews.map(candidate => [candidate.interviewAt, candidate.name, candidate.email, jobs.find(job => job.id === candidate.req)?.title, roundLabel(candidate), activeRound(candidate)?.interviewer, candidate.callMode ? "Virtual" : "In person"]))}><DownloadIcon/>Export</button>
      <div className="interview-day-tabs" role="tablist" aria-label="Interview day">{days.map(item => <button key={item.label} type="button" role="tab" aria-selected={selectedDay === item.label} className={selectedDay === item.label ? "active" : ""} onClick={() => setSelectedDay(item.label)}>{item.label}<span>{item.interviews.length + item.assignments.length}</span></button>)}</div>
    </div>
    <div className="interview-day-grid"><div className="interview-day">
      <div className="interview-day-heading"><h3>{day.key ? new Date(`${day.key}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : day.label}</h3><span className="count">{day.interviews.length + day.assignments.length}</span></div>
      <div className="today-interviews-list">{day.interviews.map(candidate => <div className="schedule-row" key={`${candidate.req}:${candidate.email}`}>
        <span className="schedule-time">{new Date(candidate.interviewAt!).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
        <div className="schedule-person"><strong>{candidate.name}</strong><small className="schedule-round-label">{roundLabel(candidate)}</small><small>{jobs.find(job => job.id === candidate.req)?.title ?? candidate.req} · {activeRound(candidate)?.interviewer ? `Interviewer: ${activeRound(candidate)?.interviewer} · ` : ""}{candidate.callMode ? "Virtual" : "In person"}</small></div>
        <button className="schedule-candidates" type="button" onClick={() => onOpenCandidate(candidate.req, candidate.email)}>View candidate</button>
        {candidate.roomId && <a className="schedule-room secondary" href={`/interview/${encodeURIComponent(candidate.roomId)}?mode=${candidate.callMode ?? "video"}`} target="_blank" rel="noopener noreferrer">Open demo room</a>}
      </div>)}</div>
      {!day.interviews.length && !day.assignments.length && <p className="today-interviews-empty">No interviews or assignments due {day.label.toLowerCase()}.</p>}
      {day.assignments.length > 0 && <div className="schedule-assignments"><h3>Assignments due <span className="count">{day.assignments.length}</span></h3>{day.assignments.map(({ candidate, assignment }) => <div className="schedule-row assignment-due-row" key={`${candidate.req}:${candidate.email}:${assignment.afterRound}`}><span className="schedule-time">{new Date(assignment.dueAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span><div className="schedule-person"><strong>{candidate.name} · {assignment.title} <span className="assignment-due-chip">Due</span></strong><small>After round {assignment.afterRound + 1} · {assignment.mode} · {assignmentStatus(assignment)}</small><small>{jobs.find(job => job.id === candidate.req)?.title ?? candidate.req} · Reviewer: {assignment.reviewer}</small></div><button className="schedule-candidates" type="button" onClick={() => onOpenCandidate(candidate.req, candidate.email)}>View candidate</button></div>)}</div>}
    </div></div>
  </section>;
}
