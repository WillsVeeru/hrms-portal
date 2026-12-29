"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { InterviewStage } from "./InterviewProcess";
import type { CandidateApplication, CandidateAssignment, CandidateRound } from "./CandidateWorkspace";
import { assignmentReceived, assignmentOutcome, assignmentShared, assignmentStatus, candidateStepComplete } from "./candidateProgress";
import PanelSelect from "./PanelSelect";
import CustomSelect from "./CustomSelect";
import { FileActions, readAssignmentBrief } from "./candidateFiles";

const RATING_OPTIONS = [1, 2, 3, 4, 5].map(value => ({ value: String(value), label: `${value} / 5` }));
const RECOMMENDATION_OPTIONS = ["Proceed", "Hold", "Reject"].map(value => ({ value, label: value }));
const INTERVIEW_CALL_OPTIONS = [{ value: "video", label: "Virtual" }, { value: "in-person", label: "In person" }];
const FEEDBACK_CRITERIA = [{ key: "communication", label: "Communication" }] as const;
const ASSIGNMENT_MODE_OPTIONS = ["Online", "Take-home", "On-site"].map(value => ({ value, label: value }));
function emailDraft(to: string, subject: string, body: string) {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
function candidateAssignmentDraft(candidate: CandidateApplication, assignment: CandidateAssignment, jobTitle: string) {
  return emailDraft(candidate.email, `Assignment: ${assignment.title} - ${jobTitle}`, `Hi ${candidate.name},\n\nPlease complete the ${assignment.mode.toLowerCase()} assignment for ${jobTitle}.\n\nTask: ${assignment.title}\nInstructions: ${assignment.instructions}${assignment.deliverables ? `\nExpected deliverables: ${assignment.deliverables}` : ""}${assignment.estimatedHours ? `\nEstimated time: ${assignment.estimatedHours} hour(s)` : ""}${assignment.briefLink ? `\nTask brief link: ${assignment.briefLink}` : ""}\nDeadline: ${new Date(assignment.dueAt).toLocaleString()}\n\nPlease reply to this email with a link to your completed work. Make sure the reviewer can access the link.\n\nRegards,\nRecruitment team`);
}
function reviewerAssignmentDraft(candidate: CandidateApplication, assignment: CandidateAssignment, jobTitle: string) {
  return emailDraft(assignment.reviewerEmail ?? "", `Review assignment: ${candidate.name} - ${jobTitle}`, `Hi ${assignment.reviewer},\n\n${candidate.name} has completed the assignment for ${jobTitle}.\n\nTask: ${assignment.title}\nSubmission: ${assignment.submission}${assignment.deliverables ? `\nExpected deliverables: ${assignment.deliverables}` : ""}${assignment.evaluationCriteria ? `\nEvaluation criteria: ${assignment.evaluationCriteria}` : ""}\n\nPlease review the work and record your rating, feedback, and recommendation in HRMS.\n\nRegards,\nRecruitment team`);
}
function hrAssignmentDraft(candidate: CandidateApplication, assignment: CandidateAssignment, jobTitle: string) {
  return emailDraft("", `Assignment task for HR review: ${candidate.name} - ${jobTitle}`, `Hi HR team,\n\nI have proposed an assignment for ${candidate.name} after interview round ${assignment.afterRound + 1}.\n\nTask: ${assignment.title}\nMode: ${assignment.mode}\nDeadline: ${new Date(assignment.dueAt).toLocaleString()}\nReviewer: ${assignment.reviewer}\n\nInstructions:\n${assignment.instructions}${assignment.deliverables ? `\n\nExpected deliverables: ${assignment.deliverables}` : ""}${assignment.evaluationCriteria ? `\nEvaluation criteria: ${assignment.evaluationCriteria}` : ""}${assignment.briefLink ? `\nTask brief link: ${assignment.briefLink}` : ""}${assignment.briefFile ? `\nUploaded brief: ${assignment.briefFile.name} (open in HRMS)` : ""}\n\nPlease review the task in HRMS before emailing it to the candidate.\n\nRegards,\n${assignment.proposedBy ?? assignment.reviewer}`);
}
import { HR_USERS, feedbackComplete, isHrRound, panelHasHr } from "./recruitmentConfig";
import PostInterviewWorkflow from "./PostInterviewWorkflow";
import InterviewStatusBar from "./InterviewStatusBar";

export default function CandidateInterviewWorkflow({ candidate, plan, jobTitle, viewerName, availableInterviewers, role, jobOpen, onChange }: {
  candidate: CandidateApplication;
  plan: InterviewStage[];
  jobTitle: string;
  viewerName: string;
  availableInterviewers: string[];
  role: string;
  jobOpen: boolean;
  onChange: (changes: Partial<CandidateApplication>, event: string) => void;
}) {
  const [error, setError] = useState("");
  const [assignmentError, setAssignmentError] = useState("");
  const [submissionError, setSubmissionError] = useState<{ afterRound: number; message: string } | null>(null);
  const [assignmentAfterRound, setAssignmentAfterRound] = useState<number | null>(null);
  const [editingAssignmentAfterRound, setEditingAssignmentAfterRound] = useState<number | null>(null);
  const rounds = candidate.interviewRounds ?? [];
  const assignments = candidate.assignments ?? [];
  const hr = role === "HR Admin";
  const allPassed = plan.length > 0 && plan.every((_, index) => candidateStepComplete(candidate, index));
  const currentIndex = plan.findIndex((_, index) => !candidateStepComplete(candidate, index));

  // Catch-up for rounds whose panel already agreed on Proceed before automatic completion existed.
  const stuck = jobOpen && candidate.status === "Active" && currentIndex >= 0 ? rounds.find(round => round.roundIndex === currentIndex) : undefined;
  const stuckReady = !!stuck && !stuck.decision && !panelHasHr(stuck) && !!stuck.feedbacks?.length && feedbackComplete(stuck, plan[currentIndex]) && stuck.feedbacks.every(item => item.recommendation === "Proceed");
  const autoCompleted = useRef("");
  useEffect(() => {
    if (!stuck || !stuckReady) return;
    const guard = `${candidate.req}:${candidate.email}:${stuck.roundIndex}`;
    if (autoCompleted.current === guard) return; // effects can run twice in development
    autoCompleted.current = guard;
    const at = new Date().toISOString();
    const reason = "All panel feedback recommends Proceed";
    onChange({ interviewRounds: [...rounds.filter(item => item.roundIndex !== stuck.roundIndex), { ...stuck, decision: "Proceed" as const, decidedAt: at, decidedBy: "Panel feedback", decisionReason: reason, decisionHistory: [...(stuck.decisionHistory ?? []), { decision: "Proceed" as const, reason, by: "Panel feedback", at }] }].sort((a, b) => a.roundIndex - b.roundIndex), stage: stuck.roundIndex === plan.length - 1 ? "Documents" : "Interview", status: "Active" as const, interviewAt: undefined, roomId: undefined, callMode: undefined }, `Round ${stuck.roundIndex + 1} completed automatically: all panel feedback recommends Proceed`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stuckReady, stuck?.roundIndex]);

  const reviewedWithoutOutcome = assignments.find(assignment => assignment.reviewedAt && assignment.recommendation && !assignment.decision);
  const assignmentCatchUp = useRef("");
  useEffect(() => {
    if (!reviewedWithoutOutcome || (!hr && reviewedWithoutOutcome.reviewer.toLowerCase() !== viewerName.toLowerCase())) return;
    const guard = `${candidate.req}:${candidate.email}:${reviewedWithoutOutcome.afterRound}:${reviewedWithoutOutcome.reviewedAt}`;
    if (assignmentCatchUp.current === guard) return;
    assignmentCatchUp.current = guard;
    const decision = reviewedWithoutOutcome.recommendation!;
    onChange({ assignments: assignments.map(item => item === reviewedWithoutOutcome ? { ...item, decision, decisionReason: undefined, decidedBy: item.reviewedBy ?? item.reviewer, decidedAt: item.reviewedAt } : item), ...(decision === "Reject" ? { status: "Rejected" as const } : {}) }, `Assignment outcome recorded from reviewer feedback: ${decision}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewedWithoutOutcome?.reviewedAt, hr, viewerName]);

  function saveAssignment(afterRound: number, changes: Partial<NonNullable<CandidateApplication["assignments"]>[number]>, message: string, extra: Partial<CandidateApplication> = {}) {
    const previous = assignments.find(item => item.afterRound === afterRound);
    if (!previous) return;
    onChange({ ...extra, assignments: [...assignments.filter(item => item.afterRound !== afterRound), { ...previous, ...changes }].sort((a, b) => a.afterRound - b.afterRound) }, message);
    setError("");
  }

  async function assignTask(event: FormEvent<HTMLFormElement>, afterRound: number) {
    event.preventDefault();
    const existing = assignments.find(item => item.afterRound === afterRound);
    const canEdit = existing && !assignmentReceived(existing) && existing.proposedBy?.toLowerCase() === viewerName.toLowerCase();
    const canCreate = !existing && currentIndex === afterRound + 1 && rounds.find(round => round.roundIndex === afterRound)?.decision === "Proceed";
    if (hr || !jobOpen || candidate.status !== "Active" || afterRound >= plan.length - 1 || rounds.some(round => round.roundIndex === afterRound + 1) || (!canEdit && !canCreate)) { setAssignmentError("This task proposal can no longer be saved. Refresh the candidate and try again."); return; }
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const instructions = String(data.get("instructions") ?? "").trim();
    const deliverables = String(data.get("deliverables") ?? "").trim();
    const evaluationCriteria = String(data.get("evaluationCriteria") ?? "").trim();
    const estimatedHoursText = String(data.get("estimatedHours") ?? "").trim();
    const estimatedHours = estimatedHoursText ? Number(estimatedHoursText) : undefined;
    const briefLink = String(data.get("briefLink") ?? "").trim();
    const briefUpload = data.get("briefFile");
    const dueAt = String(data.get("dueAt") ?? "");
    const reviewer = String(data.get("reviewer") ?? "").trim();
    const reviewerEmail = String(data.get("reviewerEmail") ?? "").trim();
    const mode = String(data.get("mode") ?? "Online") as "Online" | "Take-home" | "On-site";
    if (!title || !instructions || !deliverables || !evaluationCriteria || !dueAt || !reviewer || !availableInterviewers.some(name => name.toLowerCase() === reviewer.toLowerCase()) || HR_USERS.some(name => name.toLowerCase() === reviewer.toLowerCase())) { setAssignmentError("Add a title, instructions, deliverables, evaluation criteria, deadline, and a non-HR reviewer."); return; }
    if (estimatedHours !== undefined && (!Number.isFinite(estimatedHours) || estimatedHours <= 0)) { setAssignmentError("Estimated time must be greater than zero."); return; }
    if (briefLink && !/^https?:\/\//i.test(briefLink)) { setAssignmentError("Task brief link must start with https:// or http://."); return; }
    if (!Number.isFinite(new Date(dueAt).getTime()) || new Date(dueAt).getTime() <= Date.now()) { setAssignmentError("The deadline has passed. Choose a future date and time, then assign the task."); return; }
    let briefFile = data.get("removeBrief") === "on" ? undefined : existing?.briefFile;
    if (briefUpload instanceof File && briefUpload.size > 0) {
      try { briefFile = await readAssignmentBrief(briefUpload); }
      catch (error) { setAssignmentError(error instanceof Error ? error.message : "Unable to save the task brief."); return; }
    }
    const now = new Date().toISOString();
    const proposed: CandidateAssignment = { ...existing, afterRound, title, instructions, deliverables, evaluationCriteria, estimatedHours, briefLink, briefFile, dueAt, reviewer, reviewerEmail, mode, assignedAt: existing?.assignedAt ?? now, proposedBy: viewerName, proposedAt: now };
    onChange({ assignments: [...assignments.filter(item => item.afterRound !== afterRound), proposed].sort((a, b) => a.afterRound - b.afterRound) }, `${mode} assignment task proposed by ${viewerName} after round ${afterRound + 1}: ${title}`);
    setAssignmentAfterRound(null);
    setEditingAssignmentAfterRound(null);
    setAssignmentError("");
    setError("");
  }

  function receiveAssignment(afterRound: number) {
    const assignment = assignments.find(item => item.afterRound === afterRound);
    if (!hr || !jobOpen || candidate.status !== "Active" || !assignment?.proposedBy || assignmentReceived(assignment)) return;
    saveAssignment(afterRound, { receivedAt: new Date().toISOString(), receivedBy: viewerName }, `HR received assignment details after round ${afterRound + 1}`);
  }

  function markSentToCandidate(afterRound: number) {
    const assignment = assignments.find(item => item.afterRound === afterRound);
    if (!hr || !jobOpen || candidate.status !== "Active" || !assignment || !assignmentReceived(assignment) || assignment.sentToCandidateAt) return;
    saveAssignment(afterRound, { sentToCandidateAt: new Date().toISOString(), sentToCandidateBy: viewerName }, `HR marked assignment details sent to candidate after round ${afterRound + 1}`);
  }

  function shareAssignment(event: FormEvent<HTMLFormElement>, afterRound: number) {
    event.preventDefault();
    const assignment = assignments.find(item => item.afterRound === afterRound);
    const reviewer = String(new FormData(event.currentTarget).get("reviewer") ?? "").trim();
    if (!hr || !jobOpen || candidate.status !== "Active" || !assignment || !assignmentReceived(assignment) || !assignment.submittedAt || assignment.reviewedAt || !availableInterviewers.some(name => name.toLowerCase() === reviewer.toLowerCase()) || HR_USERS.some(name => name.toLowerCase() === reviewer.toLowerCase()) || (assignmentShared(assignment) && reviewer === assignment.reviewer)) return;
    saveAssignment(afterRound, { reviewer, reviewerEmail: reviewer === assignment.reviewer ? assignment.reviewerEmail : undefined, sharedAt: new Date().toISOString(), sharedBy: viewerName }, `HR shared candidate submission with ${reviewer} in HRMS`);
  }

  function recordSubmission(event: FormEvent<HTMLFormElement>, afterRound: number) {
    event.preventDefault();
    const assignment = assignments.find(item => item.afterRound === afterRound);
    if (!hr || !jobOpen || candidate.status !== "Active" || !assignment || !assignmentReceived(assignment) || !assignment.sentToCandidateAt) return;
    const submission = String(new FormData(event.currentTarget).get("submission") ?? "").trim();
    if (!/^https?:\/\//i.test(submission)) { setSubmissionError({ afterRound, message: "Paste the completed-work link from the candidate's email (starting with https://)." }); return; }
    saveAssignment(afterRound, { submission, submittedAt: new Date().toISOString() }, `Candidate submission link recorded after round ${afterRound + 1}`);
    setSubmissionError(null);
  }

  function reviewAssignment(event: FormEvent<HTMLFormElement>, afterRound: number) {
    event.preventDefault();
    const assignment = assignments.find(item => item.afterRound === afterRound);
    if (hr || !assignment?.submittedAt || !assignmentShared(assignment) || (assignment.reviewedAt && assignmentOutcome(assignment) !== "Hold") || assignment.reviewer.toLowerCase() !== viewerName.toLowerCase() || !jobOpen || candidate.status !== "Active") return;
    const data = new FormData(event.currentTarget);
    const rating = Number(data.get("rating"));
    const recommendation = String(data.get("recommendation")) as "Proceed" | "Hold" | "Reject";
    const feedback = String(data.get("feedback") ?? "").trim();
    if (!feedback || rating < 1 || rating > 5 || !["Proceed", "Hold", "Reject"].includes(recommendation)) { setError("Add a rating, recommendation, and feedback."); return; }
    const reviewedAt = new Date().toISOString();
    saveAssignment(afterRound, { rating, recommendation, feedback, reviewedBy: viewerName, reviewedAt, decision: recommendation, decisionReason: undefined, decidedBy: viewerName, decidedAt: reviewedAt }, `Assignment reviewed by ${viewerName}: ${recommendation}`, recommendation === "Reject" ? { status: "Rejected" } : {});
  }

  function saveRound(round: CandidateRound, message: string, extra: Partial<CandidateApplication> = {}) {
    onChange({ ...extra, interviewRounds: [...rounds.filter(item => item.roundIndex !== round.roundIndex), round].sort((a, b) => a.roundIndex - b.roundIndex) }, message);
    setError("");
  }

  function schedule(event: FormEvent<HTMLFormElement>, index: number, previous?: CandidateRound) {
    event.preventDefault();
    if (!hr || !jobOpen || index !== currentIndex || candidate.status !== "Active") return;
    const data = new FormData(event.currentTarget);
    const at = String(data.get("at") ?? "");
    const interviewer = String(data.get("interviewer") ?? "").trim();
    const panel = interviewer.split(",").map(name => name.trim()).filter(Boolean);
    const meetingDetails = String(data.get("meetingDetails") ?? "").trim();
    const mode = data.get("mode") === "in-person" ? "in-person" : "video";
    if (!at || !panel.length) { setError("Add the interview date and assigned interviewer."); return; }
    const roomId = mode === "in-person" ? undefined : previous?.roomId ?? crypto.randomUUID();
    saveRound({ roundIndex: index, scheduledAt: at, interviewer, mode, meetingDetails, roomId }, `Round ${index + 1} scheduled with ${interviewer}`, { stage: "Interview", interviewAt: at, roomId, callMode: mode === "in-person" ? undefined : mode });
  }

  function submitFeedback(event: FormEvent<HTMLFormElement>, round: CandidateRound) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const behalf = String(data.get("onBehalfOf") ?? "").trim();
    const panelNames = round.interviewer.split(",").map(name => name.trim()).filter(Boolean);
    const author = hr && behalf ? behalf : viewerName;
    const outsider = !availableInterviewers.some(name => name.toLowerCase() === author.toLowerCase());
    if (!panelNames.some(name => name.toLowerCase() === author.toLowerCase()) || round.feedbacks?.some(feedback => feedback.submittedBy.toLowerCase() === author.toLowerCase()) || (author !== viewerName && !outsider)) return;
    const communication = Number(data.get("communication"));
    const rating = Number(data.get("rating"));
    const recommendation = String(data.get("recommendation")) as "Proceed" | "Hold" | "Reject";
    const notes = String(data.get("notes") ?? "").trim();
    if (!notes || [communication, rating].some(value => !Number.isInteger(value) || value < 1 || value > 5) || !["Proceed", "Hold", "Reject"].includes(recommendation)) { setError("Complete both ratings, recommendation, and feedback."); return; }
    const feedbacks = [...(round.feedbacks ?? []), { rating, communication, recommendation, notes, submittedBy: author, submittedAt: new Date().toISOString(), ...(author !== viewerName ? { recordedBy: viewerName } : {}) }];
    const panel = round.interviewer.split(",").map(name => name.trim()).filter(Boolean);
    const soloHr = hr && jobOpen && round.roundIndex === currentIndex && panel.length > 0 && panel.every(name => HR_USERS.some(user => user.toLowerCase() === name.toLowerCase()));
    if (soloHr) {
      // HR is the only reviewer: the recommendation is the HR decision, so it is recorded once.
      const at = new Date().toISOString();
      const finalRound = round.roundIndex === plan.length - 1;
      saveRound({ ...round, feedbacks, decision: recommendation, decidedAt: at, decidedBy: viewerName, decisionReason: notes, decisionHistory: [...(round.decisionHistory ?? []), { decision: recommendation, reason: notes, by: viewerName, at }] }, `Round ${round.roundIndex + 1} feedback submitted and HR ${recommendation.toLowerCase()} decision recorded by ${viewerName}`, { ...(recommendation === "Reject" ? { status: "Rejected" as const, stage: "Interview" } : recommendation === "Proceed" && finalRound ? { stage: "Documents", status: "Active" as const } : { stage: "Interview", status: "Active" as const }), interviewAt: undefined, roomId: undefined, callMode: undefined });
      return;
    }
    const updated = { ...round, feedbacks };
    const stage = plan[round.roundIndex];
    if (!panelHasHr(round) && !round.decision && round.roundIndex === currentIndex && jobOpen && candidate.status === "Active" && feedbackComplete(updated, stage) && feedbacks.every(item => item.recommendation === "Proceed")) {
      // HR is not on the panel, so there is no HR decision step: when every panelist recommends Proceed, the round completes automatically.
      const at = new Date().toISOString();
      const reason = "All panel feedback recommends Proceed";
      saveRound({ ...updated, decision: "Proceed", decidedAt: at, decidedBy: "Panel feedback", decisionReason: reason, decisionHistory: [...(round.decisionHistory ?? []), { decision: "Proceed", reason, by: "Panel feedback", at }] }, `Round ${round.roundIndex + 1} feedback submitted by ${author}${author !== viewerName ? ` (recorded by ${viewerName})` : ""}; round completed automatically`, { stage: round.roundIndex === plan.length - 1 ? "Documents" : "Interview", status: "Active" as const, interviewAt: undefined, roomId: undefined, callMode: undefined });
      return;
    }
    saveRound(updated, `Round ${round.roundIndex + 1} feedback submitted by ${author}${author !== viewerName ? ` (recorded by ${viewerName})` : ""}`, { recommendation: recommendation === "Reject" ? "Do not proceed" : recommendation });
  }

  function decide(round: CandidateRound, decision: "Proceed" | "Hold" | "Reject", reason: string) {
    if (!hr || !jobOpen || round.decision || round.roundIndex !== currentIndex || !feedbackComplete(round, plan[round.roundIndex])) return;
    if ((decision === "Hold" || decision === "Reject") && !reason.trim()) { setError(`Enter a reason to ${decision.toLowerCase()} this candidate.`); return; }
    const finalRound = round.roundIndex === plan.length - 1;
    const at = new Date().toISOString();
    const entry = { decision, reason: reason.trim(), by: viewerName, at };
    saveRound({ ...round, decision, decidedAt: at, decidedBy: viewerName, decisionReason: reason.trim(), decisionHistory: [...(round.decisionHistory ?? []), entry] }, `HR ${decision.toLowerCase()} decision for round ${round.roundIndex + 1}${reason.trim() ? `: ${reason.trim()}` : ""}`, { ...(decision === "Reject" ? { status: "Rejected" as const, stage: "Interview" } : decision === "Proceed" && finalRound ? { stage: "Documents", status: "Active" as const } : { stage: "Interview", status: "Active" as const }), interviewAt: undefined, roomId: undefined, callMode: undefined });
  }

  function finalDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hr || !jobOpen || !allPassed || candidate.status !== "Active" || candidate.finalApproval || !candidate.finalTerms) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const decision = submitter?.value;
    if (decision !== "Approved" && decision !== "Rejected") return;
    const comment = String(new FormData(event.currentTarget).get("comment") ?? "").trim();
    if (decision === "Rejected" && !comment) { setError("Enter a reason to reject this candidate."); return; }
    onChange({ finalApproval: { decision, comment, by: viewerName, at: new Date().toISOString() }, ...(decision === "Rejected" ? { status: "Rejected" as const } : { stage: "Documents" }) }, `Final approval ${decision.toLowerCase()} by ${viewerName}${comment ? `: ${comment}` : ""}`);
    setError("");
  }

  function submitFinalTerms(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hr || !jobOpen || !allPassed || candidate.status !== "Active" || candidate.finalApproval) return;
    const data = new FormData(event.currentTarget);
    const ctc = Number(data.get("finalCtc"));
    const joiningDate = String(data.get("joiningDate") ?? "");
    if (!Number.isFinite(ctc) || ctc <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(joiningDate) || Number.isNaN(new Date(`${joiningDate}T00:00:00`).getTime())) {
      setError("Enter a valid finalized CTC and joining date.");
      return;
    }
    onChange({ finalTerms: { ctc, currency: "INR", joiningDate, submittedAt: new Date().toISOString(), submittedBy: viewerName } }, `Finalized CTC and joining date sent for final approval by ${viewerName}`);
    setError("");
  }

  function submitDecision(event: FormEvent<HTMLFormElement>, round: CandidateRound) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const decision = submitter?.value;
    if (decision !== "Proceed" && decision !== "Hold" && decision !== "Reject") return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "");
    decide(round, decision, reason);
  }

  return <section className="candidate-round-workflow" aria-label="Candidate interview rounds">
    <div className="candidate-round-heading"><h3>Interview rounds</h3></div>
    <InterviewStatusBar candidate={candidate} plan={plan} showHandoff={hr}/>
    {plan.map((stage, index) => {
      const round = rounds.find(item => item.roundIndex === index);
      const assignment = assignments.find(item => item.afterRound === index);
      const isCurrent = index === currentIndex;
      const assigned = round?.interviewer.split(",").some(name => name.trim().toLowerCase() === viewerName.trim().toLowerCase());
      const canSchedule = hr && jobOpen && isCurrent && candidate.status === "Active" && !round?.feedbacks?.length;
      const hrViewer = HR_USERS.some(name => name.toLowerCase() === viewerName.trim().toLowerCase());
      const outsidersPending = round && hr && jobOpen && candidate.status === "Active" && !round.decision ? round.interviewer.split(",").map(name => name.trim()).filter(name => name && !availableInterviewers.some(available => available.toLowerCase() === name.toLowerCase()) && !round.feedbacks?.some(feedback => feedback.submittedBy.toLowerCase() === name.toLowerCase())) : [];
      const ownFeedback = jobOpen && assigned && (isHrRound(stage) || !hrViewer) && !!round && !round.feedbacks?.some(feedback => feedback.submittedBy === viewerName) && candidate.status === "Active";
      const canFeedback = ownFeedback || outsidersPending.length > 0;
      const panelComplete = feedbackComplete(round, stage);
      return <article className="candidate-round" id={`interview-round-${index + 1}`} key={index}>
        <div className="candidate-round-summary">
          <div className="candidate-round-title"><div><small>ROUND {index + 1}</small><h4>{stage.name}</h4><p>{stage.mode ?? "Virtual"} · Owner: {stage.interviewer}{isHrRound(stage) ? " · HR feedback required" : ""}</p></div><span className={`candidate-round-status ${round?.decision?.toLowerCase() ?? ""}`}>{candidate.status === "Position Filled" && !round?.decision ? "Position filled" : round?.decision === "Reject" ? "Rejected" : round?.decision ?? (panelComplete ? "Awaiting HR decision" : round?.feedbacks?.length ? "Awaiting panel feedback" : round ? "Scheduled" : isCurrent ? "Ready to schedule" : "Locked")}</span></div>
          {round && <div className="candidate-round-details"><div><span>Date and time</span><strong>{round.cancelledAt ? "Interview cancelled" : new Date(round.scheduledAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</strong></div><div><span>Interviewer</span><strong>{round.interviewer}</strong></div><div><span>Mode</span><strong>{round.mode === "in-person" ? "In person" : "Virtual"}</strong></div>{!round.cancelledAt && round.meetingDetails && <div><span>Meeting details</span><strong>{round.meetingDetails}</strong></div>}{!round.cancelledAt && round.roomId && <a className="candidate-round-room" href={`/interview/${encodeURIComponent(round.roomId)}?mode=${round.mode}`} target="_blank" rel="noopener noreferrer">Open demo room <span aria-hidden="true">↗</span></a>}</div>}
        </div>
        {canSchedule && <form className={`candidate-round-form ${round ? "candidate-round-reschedule" : ""}`} onSubmit={event => schedule(event, index, round)}>{round && <div className="candidate-round-reschedule-notice"><span aria-hidden="true">?</span><div><strong>Change scheduled interview</strong><small>Update the date, interviewer, mode, or meeting details below.</small></div></div>}<label><span>Date and time <b className="required-mark" aria-hidden="true">*</b></span><input name="at" type="datetime-local" required defaultValue={round?.scheduledAt ?? ""}/></label><div className="candidate-round-field"><span>Interviewer <b className="required-mark" aria-hidden="true">*</b></span><PanelSelect name="interviewer" required people={availableInterviewers} defaultValue={round?.interviewer ?? ""} placeholder="Select interviewer"/></div><label>Mode<CustomSelect name="mode" defaultValue={round?.mode === "in-person" ? "in-person" : "video"} className="field-select" aria-label="Mode" options={INTERVIEW_CALL_OPTIONS}/></label><label><span>Meeting details <b className="required-mark" aria-hidden="true">*</b></span><input name="meetingDetails" required placeholder="Location or meeting notes" defaultValue={round?.meetingDetails ?? ""}/></label><button className={round ? "candidate-reschedule-button" : "secondary"} type="submit">{round ? "Save schedule changes" : "Schedule round"}</button></form>}
        {canFeedback && round && <form className="candidate-round-form candidate-feedback-form" onSubmit={event => submitFeedback(event, round)}>{outsidersPending.length > 0 && <label className="candidate-round-notes"><span>Feedback from <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="onBehalfOf" required defaultValue={ownFeedback ? "" : outsidersPending[0]} className="field-select" aria-label="Feedback from" placeholder="Select interviewer" options={[...(ownFeedback ? [{ value: "", label: `Myself (${viewerName})` }] : []), ...outsidersPending.map(name => ({ value: name, label: `${name} · recorded by HR` }))]}/></label>}<div className="candidate-feedback-ratings">{FEEDBACK_CRITERIA.map(criterion => <label key={criterion.key}><span>{criterion.label} <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name={criterion.key} required defaultValue="" className="field-select" aria-label={`${criterion.label} rating`} placeholder="Select rating" options={RATING_OPTIONS}/></label>)}</div><label><span>Overall rating <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="rating" required defaultValue="" className="field-select" aria-label="Overall rating" placeholder="Select overall rating" options={RATING_OPTIONS}/></label><label><span>{hr && round && round.interviewer.split(",").every(name => HR_USERS.some(user => user.toLowerCase() === name.trim().toLowerCase())) ? "Recommendation / HR decision" : "Recommendation"} <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="recommendation" required defaultValue="" className="field-select" aria-label="Recommendation" placeholder="Select recommendation" options={RECOMMENDATION_OPTIONS}/></label><label className="candidate-round-notes"><span>Feedback <b className="required-mark" aria-hidden="true">*</b></span><textarea name="notes" required placeholder="Interview findings and next steps"/></label><button className="primary" type="submit">{hr && round && round.interviewer.split(",").every(name => HR_USERS.some(user => user.toLowerCase() === name.trim().toLowerCase())) ? "Submit feedback & decision" : "Submit feedback"}</button></form>}
        {round?.feedbacks?.map(feedback => <div className="candidate-round-feedback" key={feedback.submittedBy}><strong>{feedback.submittedBy}{feedback.recordedBy ? ` (recorded by ${feedback.recordedBy})` : ""}: {feedback.rating}/5 · {feedback.recommendation}</strong>{feedback.communication && <div className="candidate-feedback-scores"><span>Communication {feedback.communication}/5</span></div>}<p>{feedback.notes}</p></div>)}
        {round?.decisionHistory?.map((entry, entryIndex) => <div className={`candidate-round-decision-record ${entry.decision.toLowerCase()}`} key={`${entry.at}-${entryIndex}`}><strong>Round {index + 1}: {entry.decision === "Reject" ? "Rejected" : entry.decision}</strong><span>{new Date(entry.at).toLocaleString()} · HR reviewer: {entry.by}</span>{entry.reason && <p>{entry.reason}</p>}</div>)}
        {hr && jobOpen && isCurrent && round && !round.decision && panelComplete && candidate.status === "Active" && <form className="candidate-round-review" onSubmit={event => submitDecision(event, round)}><label>HR decision comment<textarea name="reason" placeholder="Required for Hold or Reject; optional for Proceed"/></label><div className="candidate-round-decisions"><span>HR decision</span>{(["Proceed", "Hold", "Reject"] as const).map(decision => <button className={decision === "Reject" ? "secondary" : "primary"} key={decision} name="decision" value={decision} type="submit">{decision}</button>)}</div></form>}
        {!hr && availableInterviewers.some(name => name.toLowerCase() === viewerName.toLowerCase()) && jobOpen && candidate.status === "Active" && round?.decision === "Proceed" && index < plan.length - 1 && currentIndex === index + 1 && !rounds.some(item => item.roundIndex === index + 1) && !assignment && <button className="secondary candidate-assignment-toggle" type="button" onClick={() => { setAssignmentError(""); setEditingAssignmentAfterRound(null); setAssignmentAfterRound(assignmentAfterRound === index ? null : index); }}>+ Propose task before round {index + 2}</button>}
        {assignmentAfterRound === index && (!assignment || editingAssignmentAfterRound === index) && <form className="candidate-round-form candidate-assignment-form" onSubmit={event => { void assignTask(event, index); }}>
          <label><span>Assignment title <b className="required-mark" aria-hidden="true">*</b></span><input name="title" required defaultValue={assignment?.title ?? ""} placeholder="e.g. Product design exercise"/></label>
          <label>Mode<CustomSelect name="mode" defaultValue={assignment?.mode ?? "Online"} className="field-select" aria-label="Mode" options={ASSIGNMENT_MODE_OPTIONS}/></label>
          <label><span>Deadline <b className="required-mark" aria-hidden="true">*</b></span><input name="dueAt" type="datetime-local" required defaultValue={assignment?.dueAt ?? ""} onChange={() => setAssignmentError("")}/></label>
          <label><span>Reviewer <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="reviewer" required defaultValue={assignment?.reviewer && !HR_USERS.some(name => name.toLowerCase() === assignment.reviewer.toLowerCase()) ? assignment.reviewer : ""} className="field-select" aria-label="Reviewer" placeholder="Select reviewer" options={availableInterviewers.filter(name => !HR_USERS.some(hrName => hrName.toLowerCase() === name.toLowerCase())).map(name => ({ value: name, label: name }))}/></label>
          <label>Reviewer email (optional)<input name="reviewerEmail" type="email" defaultValue={assignment?.reviewerEmail ?? ""} placeholder="reviewer@company.com"/></label>
          <label>Estimated time (hours)<input name="estimatedHours" type="number" min="0.5" step="0.5" defaultValue={assignment?.estimatedHours ?? ""} placeholder="e.g. 4"/></label>
          <label className="candidate-round-notes"><span>Task instructions <b className="required-mark" aria-hidden="true">*</b></span><textarea name="instructions" required defaultValue={assignment?.instructions ?? ""} placeholder="What should the candidate do?"/></label>
          <label className="candidate-round-notes"><span>Expected deliverables <b className="required-mark" aria-hidden="true">*</b></span><textarea name="deliverables" required defaultValue={assignment?.deliverables ?? ""} placeholder="e.g. Design file, explanation, and working prototype link"/></label>
          <label className="candidate-round-notes"><span>Evaluation criteria <b className="required-mark" aria-hidden="true">*</b></span><textarea name="evaluationCriteria" required defaultValue={assignment?.evaluationCriteria ?? ""} placeholder="What should the reviewer assess?"/></label>
          <label className="candidate-round-notes">Shareable task brief link (optional)<input name="briefLink" type="url" defaultValue={assignment?.briefLink ?? ""} placeholder="https://"/></label>
          <label className="candidate-round-notes">Upload task brief (optional)<input name="briefFile" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"/><small>PDF, Word, PowerPoint, Excel, or TXT · up to 5 MB · stored in this browser</small></label>
          {assignment?.briefFile && <div className="candidate-round-notes candidate-assignment-existing-file"><span>Current brief: {assignment.briefFile.name}</span><FileActions file={assignment.briefFile}/><label><input name="removeBrief" type="checkbox"/> Remove current brief</label></div>}
          <button className="primary" type="submit">{assignment ? "Update task proposal" : "Send task"}</button>
          {assignmentError && <p className="candidate-edit-error candidate-assignment-error" role="alert">{assignmentError}</p>}
        </form>}
        {assignment && <section className="candidate-assignment" aria-label={`Assignment after round ${index + 1}`}>
          <div className="candidate-assignment-heading"><div><small>AFTER ROUND {index + 1} · {assignment.mode.toUpperCase()} ASSIGNMENT</small><h4>{assignment.title}</h4></div><strong>{assignmentStatus(assignment)}</strong></div>
          <div className="candidate-assignment-content">
            <div className="candidate-assignment-instructions"><span className="candidate-assignment-label">Task instructions</span><p>{assignment.instructions}</p></div>
            {(assignment.deliverables || assignment.evaluationCriteria || assignment.estimatedHours) && <div className="candidate-assignment-summary">
              {assignment.deliverables && <div><span className="candidate-assignment-label">Expected deliverables</span><p>{assignment.deliverables}</p></div>}
              {assignment.evaluationCriteria && <div><span className="candidate-assignment-label">Evaluation criteria</span><p>{assignment.evaluationCriteria}</p></div>}
              {assignment.estimatedHours && <div><span className="candidate-assignment-label">Estimated time</span><p>{assignment.estimatedHours} hour(s)</p></div>}
            </div>}
            {(assignment.briefLink || assignment.briefFile) && <div className="candidate-assignment-documents"><span className="candidate-assignment-label">Task brief</span>{assignment.briefFile && <div className="candidate-assignment-brief"><strong title={assignment.briefFile.name}>{assignment.briefFile.name}</strong><FileActions file={assignment.briefFile}/></div>}{assignment.briefLink && <a href={assignment.briefLink} target="_blank" rel="noopener noreferrer">Open task brief link ↗</a>}</div>}
            <div className="candidate-assignment-meta"><div><span>Deadline</span><strong>{new Date(assignment.dueAt).toLocaleString()}</strong></div><div><span>Reviewer</span><strong>{assignment.reviewer}</strong></div>{assignment.proposedBy && <div><span>Task proposed by</span><strong>{assignment.proposedBy}</strong></div>}{(assignment.receivedBy || assignment.hrApprovedBy) && <div><span>Received by HR</span><strong>{assignment.receivedBy ?? assignment.hrApprovedBy}</strong></div>}{assignment.sentToCandidateAt && <div><span>Sent to candidate</span><strong>{new Date(assignment.sentToCandidateAt).toLocaleString()}</strong></div>}</div>
          </div>
          {!assignmentReceived(assignment) && jobOpen && candidate.status === "Active" && <div className="candidate-assignment-actions">
            {hr && <button className="primary" type="button" onClick={() => receiveAssignment(index)}>Mark received</button>}
            {!hr && assignment.proposedBy?.toLowerCase() === viewerName.toLowerCase() && <button className="secondary" type="button" onClick={() => { setAssignmentError(""); setAssignmentAfterRound(index); setEditingAssignmentAfterRound(index); }}>Edit task proposal</button>}
            {!hr && assignment.proposedBy?.toLowerCase() === viewerName.toLowerCase() && <a className="secondary" href={hrAssignmentDraft(candidate, assignment, jobTitle)}>Prepare HR email (optional)</a>}
          </div>}
          {hr && assignmentReceived(assignment) && jobOpen && candidate.status === "Active" && !assignment.cancelledAt && <div className="candidate-assignment-actions">
            {!assignment.submittedAt && <a className="secondary" href={candidateAssignmentDraft(candidate, assignment, jobTitle)}>Send details to candidate</a>}
            {!assignment.sentToCandidateAt && <button className="primary" type="button" onClick={() => markSentToCandidate(index)}>Mark sent to candidate</button>}
            {assignmentShared(assignment) && !HR_USERS.some(name => name.toLowerCase() === assignment.reviewer.toLowerCase()) && <a className="secondary" href={reviewerAssignmentDraft(candidate, assignment, jobTitle)}>Prepare reviewer email (optional)</a>}
          </div>}
          {hr && jobOpen && candidate.status === "Active" && assignment.submittedAt && !assignment.reviewedAt && <form className="candidate-round-form candidate-submission-form" onSubmit={event => shareAssignment(event, index)}><label><span>Send candidate task link to reviewer <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="reviewer" required defaultValue={HR_USERS.some(name => name.toLowerCase() === assignment.reviewer.toLowerCase()) ? "" : assignment.reviewer} className="field-select" aria-label="Reviewer to share task link with" placeholder="Select reviewer" options={availableInterviewers.filter(name => !HR_USERS.some(hrName => hrName.toLowerCase() === name.toLowerCase())).map(name => ({ value: name, label: name }))}/></label><button className="primary" type="submit">{assignmentShared(assignment) ? "Change reviewer" : "Send task link to reviewer"}</button></form>}
          {hr && assignmentReceived(assignment) && assignment.sentToCandidateAt && !assignment.submittedAt && <p className="candidate-assignment-note">When the candidate replies, record the completed-work link below.</p>}
          {hr && assignmentShared(assignment) && !assignment.reviewerEmail && !HR_USERS.some(name => name.toLowerCase() === assignment.reviewer.toLowerCase()) && <p className="candidate-assignment-note">Add the reviewer address in your email app if you use the optional draft.</p>}
          {assignment.submission && (hr || assignmentShared(assignment)) && <div className="candidate-assignment-submission"><div><span className="candidate-assignment-label">Candidate submission</span>{assignment.submittedAt && <small>Received {new Date(assignment.submittedAt).toLocaleString()}</small>}</div>{/^https?:\/\//i.test(assignment.submission) ? <a href={assignment.submission} target="_blank" rel="noopener noreferrer">Open completed work ↗</a> : <span>{assignment.submission}</span>}</div>}
          {assignment.feedback && <div className="candidate-round-feedback"><strong>{assignment.reviewedBy}: {assignment.rating}/5 · {assignment.recommendation}</strong><p>{assignment.feedback}</p></div>}
          {assignmentOutcome(assignment) && <div className={`candidate-round-decision-record ${assignmentOutcome(assignment)?.toLowerCase() ?? ""}`}><strong>Assignment outcome: {assignmentOutcome(assignment) === "Reject" ? "Rejected" : assignmentOutcome(assignment)}</strong><span>{(assignment.decidedAt ?? assignment.reviewedAt) && new Date(assignment.decidedAt ?? assignment.reviewedAt!).toLocaleString()} · {assignment.decidedBy ?? assignment.reviewedBy ?? assignment.reviewer}</span>{assignment.decisionReason && <p>{assignment.decisionReason}</p>}</div>}
          {hr && jobOpen && candidate.status === "Active" && assignmentReceived(assignment) && assignment.sentToCandidateAt && !assignment.submittedAt && <form className="candidate-round-form candidate-submission-form" onSubmit={event => recordSubmission(event, index)}><label className="candidate-round-notes"><span>Completed-work link from candidate&apos;s email <b className="required-mark" aria-hidden="true">*</b></span><input name="submission" type="url" required placeholder="https://" onChange={() => setSubmissionError(null)}/></label><button className="secondary" type="submit">Record candidate link</button>{submissionError?.afterRound === index && <p className="candidate-edit-error candidate-assignment-error" role="alert">{submissionError.message}</p>}</form>}
          {!hr && jobOpen && candidate.status === "Active" && assignment.submittedAt && assignmentShared(assignment) && (!assignment.reviewedAt || assignmentOutcome(assignment) === "Hold") && assignment.reviewer.toLowerCase() === viewerName.toLowerCase() && <form className="candidate-round-form candidate-assignment-review" onSubmit={event => reviewAssignment(event, index)}><div className="candidate-assignment-review-heading"><h5>Reviewer feedback</h5><p>Assess the submitted work and record your recommendation.</p></div><label><span>Rating <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="rating" required defaultValue={assignment.rating ? String(assignment.rating) : ""} className="field-select" aria-label="Rating" placeholder="Select rating" options={RATING_OPTIONS}/></label><label><span>Recommendation <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="recommendation" required defaultValue={assignment.recommendation ?? ""} className="field-select" aria-label="Recommendation" placeholder="Select recommendation" options={RECOMMENDATION_OPTIONS}/></label><label className="candidate-round-notes"><span>Reviewer feedback <b className="required-mark" aria-hidden="true">*</b></span><textarea name="feedback" required defaultValue={assignment.feedback ?? ""}/></label><button className="primary" type="submit">{assignment.reviewedAt ? "Update review" : "Submit review"}</button></form>}
        </section>}
      </article>;
    })}
    {allPassed && (hr || candidate.finalTerms) && <section className="final-terms-card" aria-label="Finalized compensation and joining date"><div className="candidate-round-heading"><h3>Finalized CTC and joining date</h3><span>{candidate.finalTerms ? "Sent for final approval" : "Awaiting HR"}</span></div><p className="form-hint">HR confirms these details before the final selection is approved.</p>{candidate.finalTerms && <div className="final-terms-summary"><div><small>Finalized CTC</small><strong>{candidate.finalTerms.currency} {candidate.finalTerms.ctc.toLocaleString("en-IN")}</strong></div><div><small>Date of joining</small><strong>{new Date(`${candidate.finalTerms.joiningDate}T00:00:00`).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}</strong></div><p>Sent by {candidate.finalTerms.submittedBy} on {new Date(candidate.finalTerms.submittedAt).toLocaleString()}</p></div>}{hr && jobOpen && candidate.status === "Active" && !candidate.finalApproval && <form className="final-terms-form" onSubmit={submitFinalTerms}><label><span>Finalized CTC (annual, INR) <b className="required-mark" aria-hidden="true">*</b></span><input name="finalCtc" type="number" min="1" step="1" required defaultValue={candidate.finalTerms?.ctc ?? ""} /></label><label><span>Date of joining <b className="required-mark" aria-hidden="true">*</b></span><input name="joiningDate" type="date" required defaultValue={candidate.finalTerms?.joiningDate ?? ""} /></label><button className="primary" type="submit">{candidate.finalTerms ? "Update details for final approval" : "Send for final approval"}</button></form>}</section>}
    {allPassed && (candidate.finalTerms || candidate.finalApproval) && <section className="final-approval-card" aria-label="Final approval"><div className="candidate-round-heading"><h3>Final approval</h3><span>{candidate.finalApproval ? candidate.finalApproval.decision : "Awaiting HR"}</span></div><p className="form-hint">All interview rounds are complete. Review the overall feedback and confirm the final selection.</p>{plan.map((stage, index) => { const round = rounds.find(item => item.roundIndex === index); const ratings = round?.feedbacks?.map(item => item.rating) ?? []; return <div className="final-approval-round" key={index}><strong>Round {index + 1}: {stage.name} · {round?.decision ?? "—"}{ratings.length ? ` · avg ${(ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)}/5` : ""}</strong>{round?.feedbacks?.length ? round.feedbacks.map(item => <p key={item.submittedBy}>{item.submittedBy}: {item.rating}/5 · {item.recommendation} — {item.notes}</p>) : <p>{isHrRound(stage) ? "No feedback recorded." : "No panel feedback required from HR for this round."}</p>}{round?.decisionReason && <p>HR comment: {round.decisionReason}</p>}</div>; })}{candidate.finalApproval ? <div className="candidate-round-decision-record"><strong>Final decision: {candidate.finalApproval.decision}</strong><span>{new Date(candidate.finalApproval.at).toLocaleString()} · {candidate.finalApproval.by}</span>{candidate.finalApproval.comment && <p>{candidate.finalApproval.comment}</p>}</div> : hr && jobOpen && candidate.status === "Active" && <form className="candidate-round-review" onSubmit={finalDecision}><label>Final approval comment<textarea name="comment" placeholder="Required to reject; optional to approve"/></label><div className="candidate-round-decisions"><span>Final selection</span><button className="primary" name="decision" value="Approved" type="submit">Approve selection</button><button className="secondary" name="decision" value="Rejected" type="submit">Reject</button></div></form>}</section>}
    {allPassed && hr && (candidate.finalApproval?.decision === "Approved" || !!candidate.postInterview) && (candidate.status === "Active" || !!candidate.postInterview) && <PostInterviewWorkflow key={`${candidate.req}:${candidate.email}`} candidate={candidate} jobTitle={jobTitle} reviewer={viewerName} onChange={onChange}/>}
    {error && <p className="candidate-edit-error" role="alert">{error}</p>}
  </section>;
}
