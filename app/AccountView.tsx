"use client";

import type { CandidateApplication } from "./CandidateWorkspace";
import { exportCsv } from "./exportCsv";
import DownloadIcon from "./DownloadIcon";
import { candidateStage } from "./candidateProgress";
import type { InterviewStage } from "./InterviewProcess";

type Requisition = { id: string; title: string; approval: string; manager: string; openings: number; hiringReason?: "New position" | "Replacement"; reviewer?: string; interviewPlan?: InterviewStage[] };
type Profile = { name: string; initials: string; role: string };

export default function AccountView({ profile, tab, requisitions, candidates, onOpenRequisition, onOpenCandidates }: {
  profile: Profile;
  tab: string;
  requisitions: Requisition[];
  candidates: CandidateApplication[];
  onOpenRequisition: (id: string) => void;
  onOpenCandidates: (id: string) => void;
}) {
  const mine = requisitions.filter(req => req.manager === profile.name);
  const approvals = requisitions.filter(req => (req.reviewer ?? "Ananya Rao") === profile.name && req.manager !== profile.name);
  const scope = profile.role === "HR Admin" ? requisitions : mine;
  const interviews = candidates.filter(candidate => candidate.interviewAt && candidate.status === "Active").sort((a, b) => (a.interviewAt ?? "").localeCompare(b.interviewAt ?? ""));
  const hires = candidates.filter(candidate => candidate.status === "Hired");
  const jobTitle = (id: string) => requisitions.find(req => req.id === id)?.title ?? id;
  const candidateRows = tab === "Recent hires" ? hires : candidates;
  return <section className="account-page" aria-label="My account">
    <div className="account-content" role="tabpanel">
      {tab === "Profile" && <div className="profile-activity" aria-label={`${profile.name} activity`}><div className="profile-overview-heading"><div><div><h2>Activity</h2><p>Requisitions, interviews, and recent hires</p></div></div></div>
          <div className="profile-overview-grid"><article className="profile-overview-card"><h3>{profile.role === "HR Admin" ? "Requisitions in scope" : "Raised requisitions"} <span>{scope.length} requests</span></h3>{scope.slice(0, 6).map(req => <button key={req.id} onClick={() => onOpenRequisition(req.id)}><span className="account-requisition-heading"><strong>{req.title}</strong><span className={`account-approval-status ${req.approval.toLowerCase().replaceAll(" ", "-")}`}>{req.approval}</span></span><small>{req.hiringReason ?? "Not specified"} · {req.openings} {req.openings === 1 ? "position" : "positions"} · {req.id}</small></button>)}{!scope.length && <p>No requisitions to show.</p>}</article>
            {(profile.role === "Level 2 Manager" || approvals.length > 0) && <article className="profile-overview-card approval-overview-card"><h3>Assigned approvals <span>{approvals.length} requests</span></h3>{approvals.slice(0, 6).map(req => <button key={req.id} onClick={() => onOpenRequisition(req.id)}><span className="account-requisition-heading"><strong>{req.title}</strong><span className={`account-approval-status ${req.approval.toLowerCase().replaceAll(" ", "-")}`}>{req.approval}</span></span><small>{req.hiringReason ?? "Not specified"} · {req.id}</small></button>)}{!approvals.length && <p>No requests assigned for review.</p>}</article>}
            <article className="profile-overview-card"><h3>Interviews <span>{interviews.length} scheduled</span></h3>{interviews.map(candidate => <button key={`${candidate.req}-${candidate.email}`} onClick={() => onOpenCandidates(candidate.req)}><strong>{candidate.name}</strong><small>{candidate.interviewAt ? new Date(candidate.interviewAt).toLocaleString() : jobTitle(candidate.req)}</small></button>)}{!interviews.length && <p>No interviews scheduled.</p>}</article>
            <article className="profile-overview-card hired-overview-card"><h3>Recent hires <span>{hires.length} hires</span></h3>{hires.map(candidate => <button key={`${candidate.req}-${candidate.email}`} onClick={() => onOpenCandidates(candidate.req)}><strong>{candidate.name}</strong><small>{jobTitle(candidate.req)}</small></button>)}{!hires.length && <p>No candidates hired yet.</p>}</article></div></div>}
      {(tab === "My requisitions" || tab === "Approvals") && <><h2>{tab}</h2><div className="account-list">{(tab === "Approvals" ? approvals : mine).map(req => <button type="button" key={req.id} onClick={() => onOpenRequisition(req.id)}><span className="account-requisition-heading"><strong>{req.title}</strong><span className={`account-approval-status ${req.approval.toLowerCase().replaceAll(" ", "-")}`}>{req.approval}</span></span><small>{req.hiringReason ?? "Not specified"} · {req.openings} {req.openings === 1 ? "position" : "positions"} · {req.id}</small></button>)}</div>{!(tab === "Approvals" ? approvals : mine).length && <p className="account-empty">No requisitions to show.</p>}</>}
      {["Job candidates", "Recent hires"].includes(tab) && <><div className="account-list-heading"><h2>{tab}</h2>{tab === "Recent hires" && <button className="text-button export-button" type="button" disabled={!hires.length} onClick={() => exportCsv("tekreant-recent-hires.csv", ["Candidate", "Email", "Job", "Requisition ID", "Status"], hires.map(candidate => [candidate.name, candidate.email, jobTitle(candidate.req), candidate.req, candidate.status]))}><DownloadIcon/>Export</button>}</div><div className="account-list">{candidateRows.map(candidate => <button type="button" key={`${candidate.req}-${candidate.email}`} onClick={() => onOpenCandidates(candidate.req)}><strong>{candidate.name}</strong><small>{jobTitle(candidate.req)} · {candidateStage(candidate,requisitions.find(req=>req.id===candidate.req)?.interviewPlan)}</small></button>)}</div>{!candidateRows.length && <p className="account-empty">No {tab.toLowerCase()} to show.</p>}</>}
    </div>
  </section>;
}
