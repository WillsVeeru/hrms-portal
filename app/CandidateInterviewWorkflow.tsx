"use client";

import { useState, type FormEvent } from "react";
import type { InterviewStage } from "./InterviewProcess";
import type { CandidateApplication, CandidateRound } from "./CandidateWorkspace";
import { candidateStepComplete } from "./candidateProgress";

export default function CandidateInterviewWorkflow({ candidate, plan, viewerName, availableInterviewers, role, jobOpen, onChange }: {
  candidate: CandidateApplication;
  plan: InterviewStage[];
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
    if (panel.some(name => !availableInterviewers.some(available => available.toLowerCase() === name.toLowerCase()))) { setError("Assign names from the available user profiles."); return; }
    const roomId = mode === "in-person" ? undefined : previous?.roomId ?? crypto.randomUUID();
    saveRound({ roundIndex: index, scheduledAt: at, interviewer, mode, meetingDetails, roomId }, `Round ${index + 1} scheduled with ${interviewer}`, { stage: "Interview", interviewAt: at, roomId, callMode: mode === "in-person" ? undefined : mode });
  }

  function submitFeedback(event: FormEvent<HTMLFormElement>, round: CandidateRound) {
    event.preventDefault();
    if (!round.interviewer.split(",").some(name => name.trim().toLowerCase() === viewerName.trim().toLowerCase()) || round.feedbacks?.some(feedback => feedback.submittedBy === viewerName)) return;
    const data = new FormData(event.currentTarget);
    const rating = Number(data.get("rating"));
    const recommendation = String(data.get("recommendation")) as "Proceed" | "Hold" | "Reject";
    const notes = String(data.get("notes") ?? "").trim();
    if (!notes || rating < 1 || rating > 5 || !["Proceed", "Hold", "Reject"].includes(recommendation)) { setError("Complete the rating, recommendation, and feedback."); return; }
    saveRound({ ...round, feedbacks: [...(round.feedbacks ?? []), { rating, recommendation, notes, submittedBy: viewerName, submittedAt: new Date().toISOString() }] }, `Round ${round.roundIndex + 1} feedback submitted by ${viewerName}`, { recommendation: recommendation === "Reject" ? "Do not proceed" : recommendation });
  }

  function decide(round: CandidateRound, decision: "Proceed" | "Hold" | "Reject", reason: string) {
    if (!hr || !jobOpen || !round.feedbacks?.length || round.roundIndex !== currentIndex || !round.interviewer.split(",").every(name => round.feedbacks?.some(feedback => feedback.submittedBy.toLowerCase() === name.trim().toLowerCase()))) return;
    if ((decision === "Hold" || decision === "Reject") && !reason.trim()) { setError(`Enter a reason to ${decision.toLowerCase()} this candidate.`); return; }
    const finalRound = round.roundIndex === plan.length - 1;
    const at = new Date().toISOString();
    const entry = { decision, reason: reason.trim(), by: viewerName, at };
    saveRound({ ...round, decision, decidedAt: at, decidedBy: viewerName, decisionReason: reason.trim(), decisionHistory: [...(round.decisionHistory ?? []), entry] }, `HR ${decision.toLowerCase()} decision for round ${round.roundIndex + 1}${reason.trim() ? `: ${reason.trim()}` : ""}`, { ...(decision === "Reject" ? { status: "Rejected" as const, stage: "Interview" } : decision === "Proceed" && finalRound ? { stage: "Offer", status: "Active" as const } : { stage: "Interview", status: "Active" as const }), interviewAt: undefined, roomId: undefined, callMode: undefined });
  }

  function submitDecision(event: FormEvent<HTMLFormElement>, round: CandidateRound) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const decision = submitter?.value;
    if (decision !== "Proceed" && decision !== "Hold" && decision !== "Reject") return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "");
    decide(round, decision, reason);
  }

  function saveOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hr || !allPassed || !jobOpen || candidate.offer?.status === "Accepted") return;
    const data = new FormData(event.currentTarget);
    const salary = String(data.get("salary") ?? "").trim();
    const currency = String(data.get("currency") ?? "INR");
    const startDate = String(data.get("startDate") ?? "");
    const note = String(data.get("note") ?? "").trim();
    if (!salary || !startDate) { setError("Add compensation and a proposed start date."); return; }
    onChange({ offer: { salary, currency, startDate, note, status: "Draft", updatedAt: new Date().toISOString() }, stage: "Offer" }, "Offer draft saved");
    setError("");
  }

  function setOfferStatus(status: "Sent" | "Accepted" | "Declined") {
    if (!hr || !allPassed || !jobOpen || !candidate.offer) return;
    if (status === "Sent" && candidate.offer.status !== "Draft") return;
    if ((status === "Accepted" || status === "Declined") && candidate.offer.status !== "Sent") return;
    onChange({ offer: { ...candidate.offer, status, updatedAt: new Date().toISOString() }, ...(status === "Declined" ? { status: "Withdrawn" as const } : {}) }, `Offer marked ${status.toLowerCase()}`);
  }

  return <section className="candidate-round-workflow" aria-label="Candidate interview rounds">
    <div className="candidate-round-heading"><h3>Interview rounds</h3><span>{rounds.filter(round => round.decision === "Proceed").length} of {plan.length} completed</span></div>
    {plan.map((stage, index) => {
      const round = rounds.find(item => item.roundIndex === index);
      const assignment = assignments.find(item => item.afterRound === index);
      const isCurrent = index === currentIndex;
      const assigned = round?.interviewer.split(",").some(name => name.trim().toLowerCase() === viewerName.trim().toLowerCase());
      const canSchedule = hr && jobOpen && isCurrent && candidate.status === "Active" && !round?.feedbacks?.length;
      const canFeedback = jobOpen && assigned && !!round && !round.feedbacks?.some(feedback => feedback.submittedBy === viewerName) && candidate.status === "Active";
      const panelComplete = !!round?.feedbacks?.length && round.interviewer.split(",").every(name => round.feedbacks?.some(feedback => feedback.submittedBy.toLowerCase() === name.trim().toLowerCase()));
      return <article className="candidate-round" key={index}>
        <div className="candidate-round-title"><div><small>ROUND {index + 1}</small><h4>{stage.name}</h4><p>{stage.mode ?? "Virtual"} · Owner: {stage.interviewer}</p></div><span className="candidate-round-status">{candidate.status === "Position Filled" && !round?.decision ? "Position filled" : round?.decision ?? (panelComplete ? "Awaiting HR decision" : round?.feedbacks?.length ? "Awaiting panel feedback" : round ? "Scheduled" : isCurrent ? "Ready to schedule" : "Locked")}</span></div>
        {round && <div className="candidate-round-details"><span>{round.cancelledAt ? "Interview cancelled" : new Date(round.scheduledAt).toLocaleString()}</span><span>Interviewer: {round.interviewer}</span><span>{round.mode === "in-person" ? "In person" : round.mode === "audio" ? "Audio" : "Video"}</span>{!round.cancelledAt && round.meetingDetails && <span>{round.meetingDetails}</span>}{!round.cancelledAt && round.roomId && <a href={`/interview/${encodeURIComponent(round.roomId)}?mode=${round.mode}`} target="_blank" rel="noopener noreferrer">Open demo room</a>}</div>}
        {canSchedule && <form className="candidate-round-form" onSubmit={event => schedule(event, index, round)}><label>Date and time<input name="at" type="datetime-local" required defaultValue={round?.scheduledAt ?? ""}/></label><label>Assigned interviewer or panel<input name="interviewer" required placeholder="Names separated by commas" defaultValue={round?.interviewer ?? ""}/><small>Available: {availableInterviewers.join(", ")}</small></label><label>Mode<select name="mode" defaultValue={round?.mode ?? "video"}><option value="video">Video</option><option value="audio">Audio</option><option value="in-person">In person</option></select></label><label>Meeting details<input name="meetingDetails" required placeholder="Location or meeting notes" defaultValue={round?.meetingDetails ?? ""}/></label><button className="secondary" type="submit">{round ? "Update schedule" : "Schedule round"}</button></form>}
        {canFeedback && <form className="candidate-round-form" onSubmit={event => submitFeedback(event, round)}><label>Rating<select name="rating" required defaultValue=""><option value="" disabled>Select rating</option>{[1,2,3,4,5].map(value => <option key={value} value={value}>{value} / 5</option>)}</select></label><label>Recommendation<select name="recommendation" required defaultValue=""><option value="" disabled>Select recommendation</option><option value="Proceed">Proceed</option><option value="Hold">Hold</option><option value="Reject">Reject</option></select></label><label className="candidate-round-notes">Feedback<textarea name="notes" required placeholder="Interview findings and next steps"/></label><button className="primary" type="submit">Submit feedback</button></form>}
        {round?.feedbacks?.map(feedback => <div className="candidate-round-feedback" key={feedback.submittedBy}><strong>{feedback.submittedBy}: {feedback.rating}/5 · {feedback.recommendation}</strong><p>{feedback.notes}</p></div>)}
        {round?.decisionHistory?.map((entry, entryIndex) => <div className="candidate-round-decision-record" key={`${entry.at}-${entryIndex}`}><strong>Round {index + 1}: {entry.decision}</strong><span>{new Date(entry.at).toLocaleString()} · HR reviewer: {entry.by}</span>{entry.reason && <p>{entry.reason}</p>}</div>)}
        {hr && jobOpen && isCurrent && panelComplete && candidate.status === "Active" && <form className="candidate-round-review" onSubmit={event => submitDecision(event, round)}><label>HR decision comment<textarea name="reason" placeholder="Required for Hold or Reject; optional for Proceed"/></label><div className="candidate-round-decisions"><span>HR decision</span>{(["Proceed", "Hold", "Reject"] as const).map(decision => <button className={decision === "Reject" ? "secondary" : "primary"} key={decision} name="decision" value={decision} type="submit">{decision}</button>)}</div></form>}
        {hr && jobOpen && candidate.status === "Active" && round?.decision === "Proceed" && index < plan.length - 1 && currentIndex === index + 1 && !rounds.some(item => item.roundIndex === index + 1) && !assignment && <button className="secondary candidate-assignment-toggle" type="button" onClick={() => setAssignmentAfterRound(assignmentAfterRound === index ? null : index)}>+ Add assignment before round {index + 2}</button>}
        {assignmentAfterRound === index && !assignment && <form className="candidate-round-form candidate-assignment-form" onSubmit={event => assignTask(event, index)}><label>Assignment title<input name="title" required placeholder="e.g. Product design exercise"/></label><label>Mode<select name="mode"><option value="Online">Online</option><option value="Take-home">Take-home</option><option value="On-site">On-site</option></select></label><label>Deadline<input name="dueAt" type="datetime-local" required/></label><label>Reviewer<select name="reviewer" required defaultValue=""><option value="" disabled>Select reviewer</option>{availableInterviewers.map(name => <option key={name} value={name}>{name}</option>)}</select></label><label className="candidate-round-notes">Instructions<textarea name="instructions" required placeholder="Describe the task and how to submit it"/></label><button className="primary" type="submit">Assign task</button></form>}
        {assignment && <section className="candidate-assignment" aria-label={`Assignment after round ${index + 1}`}><div className="candidate-assignment-heading"><div><small>AFTER ROUND {index + 1} · {assignment.mode.toUpperCase()} ASSIGNMENT</small><h4>{assignment.title}</h4></div><strong>{assignment.cancelledAt ? "Cancelled" : assignment.decision ?? (assignment.reviewedAt ? "Awaiting HR decision" : assignment.submittedAt ? "Awaiting review" : "Awaiting submission")}</strong></div><p>{assignment.instructions}</p><div className="candidate-round-details"><span>Due: {new Date(assignment.dueAt).toLocaleString()}</span><span>Reviewer: {assignment.reviewer}</span></div>{assignment.submission && <p><strong>Submission:</strong> {assignment.submission} · {assignment.submittedAt && new Date(assignment.submittedAt).toLocaleString()}</p>}{assignment.feedback && <div className="candidate-round-feedback"><strong>{assignment.reviewedBy}: {assignment.rating}/5 · {assignment.recommendation}</strong><p>{assignment.feedback}</p></div>}{assignment.decision && <div className="candidate-round-decision-record"><strong>HR decision: {assignment.decision}</strong><span>{assignment.decidedAt && new Date(assignment.decidedAt).toLocaleString()} · {assignment.decidedBy}</span>{assignment.decisionReason && <p>{assignment.decisionReason}</p>}</div>}
          {hr && jobOpen && candidate.status === "Active" && !assignment.submittedAt && <form className="candidate-round-form" onSubmit={event => recordSubmission(event, index)}><label className="candidate-round-notes">Submission link or receipt details<textarea name="submission" required placeholder="Link to online work, file reference, or on-site receipt"/></label><button className="secondary" type="submit">Record submission</button></form>}
          {jobOpen && candidate.status === "Active" && assignment.submittedAt && !assignment.reviewedAt && assignment.reviewer.toLowerCase() === viewerName.toLowerCase() && <form className="candidate-round-form" onSubmit={event => reviewAssignment(event, index)}><label>Rating<select name="rating" required defaultValue=""><option value="" disabled>Select rating</option>{[1,2,3,4,5].map(value => <option key={value} value={value}>{value} / 5</option>)}</select></label><label>Recommendation<select name="recommendation" required defaultValue=""><option value="" disabled>Select recommendation</option><option value="Proceed">Proceed</option><option value="Hold">Hold</option><option value="Reject">Reject</option></select></label><label className="candidate-round-notes">Reviewer feedback<textarea name="feedback" required/></label><button className="primary" type="submit">Submit review</button></form>}
          {hr && jobOpen && candidate.status === "Active" && assignment.reviewedAt && assignment.decision !== "Proceed" && <form className="candidate-round-review" onSubmit={event => decideAssignment(event, index)}><label>HR decision comment<textarea name="reason" placeholder="Required for Hold or Reject"/></label><div className="candidate-round-decisions"><span>HR decision</span>{(["Proceed", "Hold", "Reject"] as const).map(decision => <button className={decision === "Reject" ? "secondary" : "primary"} key={decision} name="decision" value={decision} type="submit">{decision}</button>)}</div></form>}
        </section>}
      </article>;
    })}
    {allPassed && <div className="candidate-offer"><h3>Selection and offer</h3><p>All required rounds are complete. HR can record the offer and track its response.</p>
      {hr && jobOpen && (!candidate.offer || candidate.offer.status === "Draft") && <form className="candidate-round-form" onSubmit={saveOffer}><label>Compensation<input name="salary" type="number" min="1" required defaultValue={candidate.offer?.salary ?? ""}/></label><label>Currency<select name="currency" defaultValue={candidate.offer?.currency ?? "INR"}><option value="INR">INR</option><option value="USD">USD</option><option value="EUR">EUR</option></select></label><label>Proposed start date<input name="startDate" type="date" required defaultValue={candidate.offer?.startDate ?? ""}/></label><label>Offer note<input name="note" defaultValue={candidate.offer?.note ?? ""} placeholder="Optional terms or context"/></label><button className="secondary" type="submit">Save offer draft</button></form>}
      {candidate.offer && <div className="candidate-offer-status"><strong>Offer: {candidate.offer.status}</strong><span>{candidate.offer.currency} {candidate.offer.salary} · Start {candidate.offer.startDate}</span>{candidate.offer.note && <p>{candidate.offer.note}</p>}</div>}
      {hr && jobOpen && candidate.offer?.status === "Draft" && <button className="primary" type="button" onClick={() => setOfferStatus("Sent")}>Mark offer sent</button>}
      {hr && jobOpen && candidate.offer?.status === "Sent" && <div className="candidate-round-decisions"><button className="primary" type="button" onClick={() => setOfferStatus("Accepted")}>Mark accepted</button><button className="secondary" type="button" onClick={() => setOfferStatus("Declined")}>Mark declined</button></div>}
      {candidate.offer?.status === "Accepted" && <p className="candidate-round-complete">Offer accepted. HR can mark this candidate Hired.</p>}
    </div>}
    {error && <p className="candidate-edit-error" role="alert">{error}</p>}
  </section>;
}
