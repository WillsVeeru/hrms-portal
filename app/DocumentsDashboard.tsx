"use client";

import { useState } from "react";
import CustomSelect from "./CustomSelect";
import CandidateWorkspace, { type CandidateApplication } from "./CandidateWorkspace";
import type { InterviewStage } from "./InterviewProcess";

type Job = { id: string; title: string; recruiter: string; status: string; approval?: string; interviewPlan?: InterviewStage[] };

export default function DocumentsDashboard({ candidates, jobs, role, viewerName, interviewers, onChange, onOpenJob }: {
  candidates: CandidateApplication[];
  jobs: Job[];
  role: string;
  viewerName: string;
  interviewers: string[];
  onChange: (candidate: CandidateApplication, changes: Partial<CandidateApplication>, event: string) => void;
  onOpenJob: (id: string) => void;
}) {
  const [selected, setSelected] = useState<{ email: string; req: string } | null>(null);
  const [filter, setFilter] = useState("All");
  const items = candidates.filter(candidate => candidate.postInterview);
  const filtered = items.filter(candidate => filter === "All" || (candidate.postInterview?.joiningOutcome && candidate.postInterview.status === "Completed" ? candidate.postInterview.joiningOutcome : candidate.postInterview?.status) === filter);
  const statuses = ["All", "Requested", "Submitted", "Correction requested", "Verified", "Offer sent", "Signed submitted", "Signed correction requested", "Awaiting joining", "Unresponsive", "Withdrawn", "No-show", "Joined"];

  if (role !== "HR Admin") return <section className="documents-dashboard"><div className="documents-dashboard-heading"><span>DOCUMENTS</span><h1>Document review</h1><p>HR manages candidate document collection, verification, and offer documents here.</p></div><div className="documents-dashboard-empty">Document records are available to HR Admin profiles.</div></section>;

  if (selected) return <section className="documents-dashboard"><div className="documents-dashboard-heading"><span>DOCUMENTS</span><h1>Candidate document review</h1></div><CandidateWorkspace key={`${selected.req}:${selected.email}`} applications={candidates} jobs={jobs} role={role} viewerName={viewerName} availableInterviewers={interviewers} initialActive={selected} onBackToDocuments={() => setSelected(null)} onChange={onChange} onOpenJob={onOpenJob}/></section>;

  return <section className="documents-dashboard"><div className="documents-dashboard-heading"><span>DOCUMENTS</span><h1>Document collection & offers</h1><p>Track submissions, corrections, verification, and signed offers after the final interview round.</p><a className="documents-preview-link" href="/candidate/preview" target="_blank" rel="noopener noreferrer">Preview candidate journey ↗</a></div><div className="documents-dashboard-summary"><div><strong>{items.length}</strong><span>In process</span></div><div><strong>{items.filter(candidate => candidate.postInterview?.status === "Submitted").length}</strong><span>Awaiting document review</span></div><div><strong>{items.filter(candidate => candidate.postInterview?.status === "Signed submitted").length}</strong><span>Signed offers to review</span></div></div><div className="documents-dashboard-table"><div className="documents-dashboard-toolbar"><h2>Candidate documents <span className="count">{filtered.length}</span></h2><label>Show <CustomSelect aria-label="Filter by document status" value={filter} onChange={setFilter} options={statuses.map(status => ({ value: status, label: status === "All" ? "All statuses" : status }))}/></label></div><div className="table-scroll"><table><thead><tr><th>Candidate</th><th>Job</th><th>Requested documents</th><th>Current step</th><th>Last activity</th><th/></tr></thead><tbody>{filtered.map(candidate => { const process = candidate.postInterview!; return <tr key={`${candidate.req}:${candidate.email}`}><td><strong>{candidate.name}</strong><small className="candidate-job-id">{candidate.email}</small></td><td>{jobs.find(job => job.id === candidate.req)?.title ?? candidate.req}<small className="candidate-job-id">{candidate.req}</small></td><td>{process.requestedDocuments.join(", ")}</td><td><span className="documents-status">{process.status === "Completed" ? process.joiningOutcome ?? "Awaiting joining" : process.status}</span></td><td>{new Date(process.completedAt ?? process.acceptedAt ?? process.compensation?.sentAt ?? process.verifiedAt ?? process.submittedAt ?? process.requestedAt).toLocaleDateString()}</td><td><button className="text-button" onClick={() => setSelected({ email: candidate.email, req: candidate.req })}>Review →</button></td></tr>; })}</tbody></table></div>{!filtered.length && <p className="documents-dashboard-empty">{items.length ? "No candidates match this status." : "Candidates will appear here after HR creates a document request following their final interview round."}</p>}</div></section>;
}
