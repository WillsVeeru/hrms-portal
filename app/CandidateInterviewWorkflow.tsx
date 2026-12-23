"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { InterviewStage } from "./InterviewProcess";
import type { CandidateApplication, CandidateRound } from "./CandidateWorkspace";
import { candidateStepComplete } from "./candidateProgress";
import PanelSelect from "./PanelSelect";
import CustomSelect from "./CustomSelect";

const RATING_OPTIONS = [1, 2, 3, 4, 5].map(value => ({ value: String(value), label: `${value} / 5` }));
const RECOMMENDATION_OPTIONS = ["Proceed", "Hold", "Reject"].map(value => ({ value, label: value }));
const INTERVIEW_CALL_OPTIONS = [{ value: "video", label: "Video" }, { value: "audio", label: "Audio" }, { value: "in-person", label: "In person" }];
const ASSIGNMENT_MODE_OPTIONS = ["Online", "Take-home", "On-site"].map(value => ({ value, label: value }));
import { HR_USERS, feedbackComplete, isHrRound, panelHasHr } from "./recruitmentConfig";
import PostInterviewWorkflow from "./PostInterviewWorkflow";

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
  const [assignmentAfterRound, setAssignmentAfterRound] = useState<number | null>(null);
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

  function saveAssignment(afterRound: number, changes: Partial<NonNullable<CandidateApplication["assignments"]>[number]>, message: string, extra: Partial<CandidateApplication> = {}) {
    const previous = assignments.find(item => item.afterRound === afterRound);
    if (!previous) return;
    onChange({ ...extra, assignments: [...assignments.filter(item => item.afterRound !== afterRound), { ...previous, ...changes }].sort((a, b) => a.afterRound - b.afterRound) }, message);
    setError("");
  }

  function assignTask(event: FormEvent<HTMLFormElement>, afterRound: number) {
    event.preventDefault();
    if (!hr || !jobOpen || candidate.status !== "Active" || afterRound >= plan.length - 1 || currentIndex !== afterRound + 1 || rounds.some(round => round.roundIndex === afterRound + 1) || assignments.some(item => item.afterRound === afterRound)) return;
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const instructions = String(data.get("instructions") ?? "").trim();
    const dueAt = String(data.get("dueAt") ?? "");
    const reviewer = String(data.get("reviewer") ?? "").trim();
    const mode = String(data.get("mode") ?? "Online") as "Online" | "Take-home" | "On-site";
    if (!title || !instructions || !dueAt || !reviewer || !availableInterviewers.some(name => name.toLowerCase() === reviewer.toLowerCase())) { setError("Add a title, instructions, deadline, and an available reviewer."); return; }
    if (new Date(dueAt).getTime() <= Date.now()) { setError("Set an assignment deadline in the future."); return; }
    onChange({ assignments: [...assignments, { afterRound, title, instructions, dueAt, reviewer, mode, assignedAt: new Date().toISOString() }].sort((a, b) => a.afterRound - b.afterRound) }, `${mode} assignment assigned after round ${afterRound + 1}: ${title}`);
    setAssignmentAfterRound(null);
    setError("");
  }

  function recordSubmission(event: FormEvent<HTMLFormElement>, afterRound: number) {
    event.preventDefault();
    if (!hr || !jobOpen || candidate.status !== "Active") return;
    const submission = String(new FormData(event.currentTarget).get("submission") ?? "").trim();
    if (!submission) { setError("Record the submission link or receipt details."); return; }
    saveAssignment(afterRound, { submission, submittedAt: new Date().toISOString() }, `Assignment submission recorded after round ${afterRound + 1}`);
  }

  function reviewAssignment(event: FormEvent<HTMLFormElement>, afterRound: number) {
    event.preventDefault();
    const assignment = assignments.find(item => item.afterRound === afterRound);
    if (!assignment?.submittedAt || assignment.reviewedAt || assignment.reviewer.toLowerCase() !== viewerName.toLowerCase() || !jobOpen || candidate.status !== "Active") return;
    const data = new FormData(event.currentTarget);
    const rating = Number(data.get("rating"));
    const recommendation = String(data.get("recommendation")) as "Proceed" | "Hold" | "Reject";
    const feedback = String(data.get("feedback") ?? "").trim();
    if (!feedback || rating < 1 || rating > 5 || !["Proceed", "Hold", "Reject"].includes(recommendation)) { setError("Add a rating, recommendation, and feedback."); return; }
    saveAssignment(afterRound, { rating, recommendation, feedback, reviewedBy: viewerName, reviewedAt: new Date().toISOString() }, `Assignment reviewed by ${viewerName}`);
  }

  function decideAssignment(event: FormEvent<HTMLFormElement>, afterRound: number) {
    event.preventDefault();
    const assignment = assignments.find(item => item.afterRound === afterRound);
    if (!hr || !jobOpen || !assignment?.reviewedAt || candidate.status !== "Active") return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const decision = submitter?.value as "Proceed" | "Hold" | "Reject";
    if (!["Proceed", "Hold", "Reject"].includes(decision)) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (decision !== "Proceed" && !reason) { setError(`Enter a reason to ${decision.toLowerCase()} this candidate.`); return; }
    saveAssignment(afterRound, { decision, decisionReason: reason, decidedBy: viewerName, decidedAt: new Date().toISOString() }, `HR ${decision.toLowerCase()} decision after assignment following round ${afterRound + 1}${reason ? `: ${reason}` : ""}`, decision === "Reject" ? { status: "Rejected" } : {});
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
    const mode = String(data.get("mode") ?? "video") as CandidateRound["mode"];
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
    const rating = Number(data.get("rating"));
    const recommendation = String(data.get("recommendation")) as "Proceed" | "Hold" | "Reject";
    const notes = String(data.get("notes") ?? "").trim();
    if (!notes || rating < 1 || rating > 5 || !["Proceed", "Hold", "Reject"].includes(recommendation)) { setError("Complete the rating, recommendation, and feedback."); return; }
    const feedbacks = [...(round.feedbacks ?? []), { rating, recommendation, notes, submittedBy: author, submittedAt: new Date().toISOString(), ...(author !== viewerName ? { recordedBy: viewerName } : {}) }];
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
    if (!hr || !jobOpen || round.roundIndex !== currentIndex || !feedbackComplete(round, plan[round.roundIndex])) return;
    if ((decision === "Hold" || decision === "Reject") && !reason.trim()) { setError(`Enter a reason to ${decision.toLowerCase()} this candidate.`); return; }
    const finalRound = round.roundIndex === plan.length - 1;
    const at = new Date().toISOString();
    const entry = { decision, reason: reason.trim(), by: viewerName, at };
    saveRound({ ...round, decision, decidedAt: at, decidedBy: viewerName, decisionReason: reason.trim(), decisionHistory: [...(round.decisionHistory ?? []), entry] }, `HR ${decision.toLowerCase()} decision for round ${round.roundIndex + 1}${reason.trim() ? `: ${reason.trim()}` : ""}`, { ...(decision === "Reject" ? { status: "Rejected" as const, stage: "Interview" } : decision === "Proceed" && finalRound ? { stage: "Documents", status: "Active" as const } : { stage: "Interview", status: "Active" as const }), interviewAt: undefined, roomId: undefined, callMode: undefined });
  }

  function finalDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hr || !jobOpen || !allPassed || candidate.status !== "Active" || candidate.finalApproval) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const decision = submitter?.value;
    if (decision !== "Approved" && decision !== "Rejected") return;
    const comment = String(new FormData(event.currentTarget).get("comment") ?? "").trim();
    if (decision === "Rejected" && !comment) { setError("Enter a reason to reject this candidate."); return; }
    onChange({ finalApproval: { decision, comment, by: viewerName, at: new Date().toISOString() }, ...(decision === "Rejected" ? { status: "Rejected" as const } : { stage: "Documents" }) }, `Final approval ${decision.toLowerCase()} by ${viewerName}${comment ? `: ${comment}` : ""}`);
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
    <div className="candidate-round-heading"><h3>Interview rounds</h3><span>{rounds.filter(round => round.decision === "Proceed").length} of {plan.length} completed</span></div>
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
      return <article className="candidate-round" key={index}>
        <div className="candidate-round-title"><div><small>ROUND {index + 1}</small><h4>{stage.name}</h4><p>{stage.mode ?? "Virtual"} · Owner: {stage.interviewer} · {isHrRound(stage) ? "HR feedback required" : "HR feedback not required"}</p></div><span className="candidate-round-status">{candidate.status === "Position Filled" && !round?.decision ? "Position filled" : round?.decision ?? (panelComplete ? "Awaiting HR decision" : round?.feedbacks?.length ? "Awaiting panel feedback" : round ? "Scheduled" : isCurrent ? "Ready to schedule" : "Locked")}</span></div>
        {round && <div className="candidate-round-details"><span>{round.cancelledAt ? "Interview cancelled" : new Date(round.scheduledAt).toLocaleString()}</span><span>Interviewer: {round.interviewer}</span><span>{round.mode === "in-person" ? "In person" : round.mode === "audio" ? "Audio" : "Video"}</span>{!round.cancelledAt && round.meetingDetails && <span>{round.meetingDetails}</span>}{!round.cancelledAt && round.roomId && <a href={`/interview/${encodeURIComponent(round.roomId)}?mode=${round.mode}`} target="_blank" rel="noopener noreferrer">Open demo room</a>}</div>}
        {canSchedule && <form className="candidate-round-form" onSubmit={event => schedule(event, index, round)}><label><span>Date and time <b className="required-mark" aria-hidden="true">*</b></span><input name="at" type="datetime-local" required defaultValue={round?.scheduledAt ?? ""}/></label><div className="candidate-round-field"><span>Interviewer <b className="required-mark" aria-hidden="true">*</b></span><PanelSelect name="interviewer" required people={availableInterviewers} defaultValue={round?.interviewer ?? ""} placeholder="Select interviewer"/></div><label>Mode<CustomSelect name="mode" defaultValue={round?.mode ?? "video"} className="field-select" aria-label="Mode" options={INTERVIEW_CALL_OPTIONS}/></label><label><span>Meeting details <b className="required-mark" aria-hidden="true">*</b></span><input name="meetingDetails" required placeholder="Location or meeting notes" defaultValue={round?.meetingDetails ?? ""}/></label><button className="secondary" type="submit">{round ? "Update schedule" : "Schedule round"}</button></form>}
        {canFeedback && round && <form className="candidate-round-form" onSubmit={event => submitFeedback(event, round)}>{outsidersPending.length > 0 && <label className="candidate-round-notes"><span>Feedback from <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="onBehalfOf" required defaultValue={ownFeedback ? "" : outsidersPending[0]} className="field-select" aria-label="Feedback from" placeholder="Select interviewer" options={[...(ownFeedback ? [{ value: "", label: `Myself (${viewerName})` }] : []), ...outsidersPending.map(name => ({ value: name, label: `${name} · recorded by HR` }))]}/></label>}<label><span>Rating <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="rating" required defaultValue="" className="field-select" aria-label="Rating" placeholder="Select rating" options={RATING_OPTIONS}/></label><label><span>{hr && round && round.interviewer.split(",").every(name => HR_USERS.some(user => user.toLowerCase() === name.trim().toLowerCase())) ? "Recommendation / HR decision" : "Recommendation"} <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="recommendation" required defaultValue="" className="field-select" aria-label="Recommendation" placeholder="Select recommendation" options={RECOMMENDATION_OPTIONS}/></label><label className="candidate-round-notes"><span>Feedback <b className="required-mark" aria-hidden="true">*</b></span><textarea name="notes" required placeholder="Interview findings and next steps"/></label><button className="primary" type="submit">{hr && round && round.interviewer.split(",").every(name => HR_USERS.some(user => user.toLowerCase() === name.trim().toLowerCase())) ? "Submit feedback & decision" : "Submit feedback"}</button></form>}
        {round?.feedbacks?.map(feedback => <div className="candidate-round-feedback" key={feedback.submittedBy}><strong>{feedback.submittedBy}{feedback.recordedBy ? ` (recorded by ${feedback.recordedBy})` : ""}: {feedback.rating}/5 · {feedback.recommendation}</strong><p>{feedback.notes}</p></div>)}
        {round?.decisionHistory?.map((entry, entryIndex) => <div className="candidate-round-decision-record" key={`${entry.at}-${entryIndex}`}><strong>Round {index + 1}: {entry.decision}</strong><span>{new Date(entry.at).toLocaleString()} · HR reviewer: {entry.by}</span>{entry.reason && <p>{entry.reason}</p>}</div>)}
        {hr && jobOpen && isCurrent && round && panelComplete && candidate.status === "Active" && <form className="candidate-round-review" onSubmit={event => submitDecision(event, round)}><label>HR decision comment<textarea name="reason" placeholder="Required for Hold or Reject; optional for Proceed"/></label><div className="candidate-round-decisions"><span>HR decision</span>{(["Proceed", "Hold", "Reject"] as const).map(decision => <button className={decision === "Reject" ? "secondary" : "primary"} key={decision} name="decision" value={decision} type="submit">{decision}</button>)}</div></form>}
        {hr && jobOpen && candidate.status === "Active" && round?.decision === "Proceed" && index < plan.length - 1 && currentIndex === index + 1 && !rounds.some(item => item.roundIndex === index + 1) && !assignment && <button className="secondary candidate-assignment-toggle" type="button" onClick={() => setAssignmentAfterRound(assignmentAfterRound === index ? null : index)}>+ Add assignment before round {index + 2}</button>}
        {assignmentAfterRound === index && !assignment && <form className="candidate-round-form candidate-assignment-form" onSubmit={event => assignTask(event, index)}><label><span>Assignment title <b className="required-mark" aria-hidden="true">*</b></span><input name="title" required placeholder="e.g. Product design exercise"/></label><label>Mode<CustomSelect name="mode" defaultValue="Online" className="field-select" aria-label="Assignment mode" options={ASSIGNMENT_MODE_OPTIONS}/></label><label><span>Deadline <b className="required-mark" aria-hidden="true">*</b></span><input name="dueAt" type="datetime-local" required/></label><label><span>Reviewer <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="reviewer" required defaultValue="" className="field-select" aria-label="Reviewer" placeholder="Select reviewer" options={availableInterviewers.map(name => ({ value: name, label: name }))}/></label><label className="candidate-round-notes"><span>Instructions <b className="required-mark" aria-hidden="true">*</b></span><textarea name="instructions" required placeholder="Describe the task and how to submit it"/></label><button className="primary" type="submit">Assign task</button></form>}
        {assignment && <section className="candidate-assignment" aria-label={`Assignment after round ${index + 1}`}><div className="candidate-assignment-heading"><div><small>AFTER ROUND {index + 1} · {assignment.mode.toUpperCase()} ASSIGNMENT</small><h4>{assignment.title}</h4></div><strong>{assignment.cancelledAt ? "Cancelled" : assignment.decision ?? (assignment.reviewedAt ? "Awaiting HR decision" : assignment.submittedAt ? "Awaiting review" : "Awaiting submission")}</strong></div><p>{assignment.instructions}</p><div className="candidate-round-details"><span>Due: {new Date(assignment.dueAt).toLocaleString()}</span><span>Reviewer: {assignment.reviewer}</span></div>{assignment.submission && <p><strong>Submission:</strong> {assignment.submission} · {assignment.submittedAt && new Date(assignment.submittedAt).toLocaleString()}</p>}{assignment.feedback && <div className="candidate-round-feedback"><strong>{assignment.reviewedBy}: {assignment.rating}/5 · {assignment.recommendation}</strong><p>{assignment.feedback}</p></div>}{assignment.decision && <div className="candidate-round-decision-record"><strong>HR decision: {assignment.decision}</strong><span>{assignment.decidedAt && new Date(assignment.decidedAt).toLocaleString()} · {assignment.decidedBy}</span>{assignment.decisionReason && <p>{assignment.decisionReason}</p>}</div>}
          {hr && jobOpen && candidate.status === "Active" && !assignment.submittedAt && <form className="candidate-round-form" onSubmit={event => recordSubmission(event, index)}><label className="candidate-round-notes"><span>Submission link or receipt details <b className="required-mark" aria-hidden="true">*</b></span><textarea name="submission" required placeholder="Link to online work, file reference, or on-site receipt"/></label><button className="secondary" type="submit">Record submission</button></form>}
          {jobOpen && candidate.status === "Active" && assignment.submittedAt && !assignment.reviewedAt && assignment.reviewer.toLowerCase() === viewerName.toLowerCase() && <form className="candidate-round-form" onSubmit={event => reviewAssignment(event, index)}><label><span>Rating <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="rating" required defaultValue="" className="field-select" aria-label="Rating" placeholder="Select rating" options={RATING_OPTIONS}/></label><label><span>Recommendation <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect name="recommendation" required defaultValue="" className="field-select" aria-label="Recommendation" placeholder="Select recommendation" options={RECOMMENDATION_OPTIONS}/></label><label className="candidate-round-notes"><span>Reviewer feedback <b className="required-mark" aria-hidden="true">*</b></span><textarea name="feedback" required/></label><button className="primary" type="submit">Submit review</button></form>}
          {hr && jobOpen && candidate.status === "Active" && assignment.reviewedAt && assignment.decision !== "Proceed" && <form className="candidate-round-review" onSubmit={event => decideAssignment(event, index)}><label>HR decision comment<textarea name="reason" placeholder="Required for Hold or Reject"/></label><div className="candidate-round-decisions"><span>HR decision</span>{(["Proceed", "Hold", "Reject"] as const).map(decision => <button className={decision === "Reject" ? "secondary" : "primary"} key={decision} name="decision" value={decision} type="submit">{decision}</button>)}</div></form>}
        </section>}
      </article>;
    })}
    {allPassed && (hr || candidate.finalApproval) && <section className="final-approval-card" aria-label="Final approval"><div className="candidate-round-heading"><h3>Final approval</h3><span>{candidate.finalApproval ? candidate.finalApproval.decision : "Awaiting HR"}</span></div><p className="form-hint">All interview rounds are complete. Review the overall feedback and confirm the final selection.</p>{plan.map((stage, index) => { const round = rounds.find(item => item.roundIndex === index); const ratings = round?.feedbacks?.map(item => item.rating) ?? []; return <div className="final-approval-round" key={index}><strong>Round {index + 1}: {stage.name} · {round?.decision ?? "—"}{ratings.length ? ` · avg ${(ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)}/5` : ""}</strong>{round?.feedbacks?.length ? round.feedbacks.map(item => <p key={item.submittedBy}>{item.submittedBy}: {item.rating}/5 · {item.recommendation} — {item.notes}</p>) : <p>{isHrRound(stage) ? "No feedback recorded." : "No panel feedback required from HR for this round."}</p>}{round?.decisionReason && <p>HR comment: {round.decisionReason}</p>}</div>; })}{candidate.finalApproval ? <div className="candidate-round-decision-record"><strong>Final decision: {candidate.finalApproval.decision}</strong><span>{new Date(candidate.finalApproval.at).toLocaleString()} · {candidate.finalApproval.by}</span>{candidate.finalApproval.comment && <p>{candidate.finalApproval.comment}</p>}</div> : hr && jobOpen && candidate.status === "Active" && <form className="candidate-round-review" onSubmit={finalDecision}><label>Final approval comment<textarea name="comment" placeholder="Required to reject; optional to approve"/></label><div className="candidate-round-decisions"><span>Final selection</span><button className="primary" name="decision" value="Approved" type="submit">Approve selection</button><button className="secondary" name="decision" value="Rejected" type="submit">Reject</button></div></form>}</section>}
    {allPassed && hr && (candidate.finalApproval?.decision === "Approved" || !!candidate.postInterview) && (candidate.status === "Active" || !!candidate.postInterview) && <PostInterviewWorkflow candidate={candidate} jobTitle={jobTitle} reviewer={viewerName} onChange={onChange}/>}
    {error && <p className="candidate-edit-error" role="alert">{error}</p>}
  </section>;
}
