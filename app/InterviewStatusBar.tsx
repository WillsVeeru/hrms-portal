"use client";

import type { CandidateApplication } from "./CandidateWorkspace";
import type { InterviewStage } from "./InterviewProcess";
import { assignmentOutcome, candidateStepComplete } from "./candidateProgress";

export default function InterviewStatusBar({ candidate, plan, showHandoff }: { candidate: CandidateApplication; plan: InterviewStage[]; showHandoff: boolean }) {
  if (!plan.length) return null;
  const process = candidate.postInterview;
  const roundsDone = plan.every((_, index) => candidateStepComplete(candidate, index));
  const documentsDone = Boolean(process && ["Verified", "Offer sent", "Signed submitted", "Signed correction requested", "Completed"].includes(process.status));
  const offerDone = process?.status === "Completed";
  const joined = process?.joiningOutcome === "Joined" || candidate.status === "Hired";
  const steps = plan.map((stage, index) => {
    const round = candidate.interviewRounds?.find(item => item.roundIndex === index);
    const assignment = candidate.assignments?.find(item => item.afterRound === index);
    const done = candidateStepComplete(candidate, index);
    const status = done ? "Completed"
      : round?.decision === "Reject" ? "Rejected"
      : round?.decision === "Hold" ? "On hold"
      : round?.decision === "Proceed" && assignment && assignmentOutcome(assignment) !== "Proceed" ? "Task pending"
      : round?.scheduledAt ? round.feedbacks?.length ? "Feedback pending" : "Scheduled"
      : index > 0 && !candidateStepComplete(candidate, index - 1) ? "Locked"
      : "Ready to schedule";
    return { label: stage.name, status, done, href: `#interview-round-${index + 1}` };
  });
  steps.push(
    { label: "Documents", status: documentsDone ? "Completed" : process?.status === "Submitted" ? "HR review" : process?.status === "Correction requested" ? "Correction requested" : process ? "Collecting" : roundsDone ? candidate.finalApproval?.decision === "Approved" ? "Ready" : "Awaiting approval" : "Locked", done: documentsDone, href: showHandoff && (candidate.finalApproval?.decision === "Approved" || process) ? "#candidate-documents" : "" },
    { label: "Compensation & offer", status: offerDone ? "Completed" : process?.status === "Signed submitted" ? "Signed offer review" : process?.status === "Offer sent" ? "Offer sent" : documentsDone ? "Ready" : "Locked", done: offerDone, href: showHandoff && process ? "#candidate-offer" : "" },
    { label: "Joining", status: joined ? "Completed" : process?.joiningOutcome ?? (offerDone ? "Awaiting joining" : "Locked"), done: joined, href: showHandoff && process ? "#candidate-joining" : "" },
    { label: "Hired", status: candidate.status === "Hired" ? "Hired" : "Pending", done: candidate.status === "Hired", href: showHandoff && candidate.status === "Hired" ? "#candidate-hired" : "" },
  );
  const completed = steps.filter(step => step.done).length;
  const current = steps.findIndex(step => !step.done);

  return <section className="interview-status-bar" aria-label="Hiring progress">
    <div className="interview-status-heading"><strong>Hiring progress</strong><span>{completed} of {steps.length} completed</span></div>
    <ol>
      {steps.map((step, index) => <li key={`${index}:${step.label}`} className={`interview-status-item ${step.done ? "completed" : index === current ? "current" : "upcoming"} ${step.status.toLowerCase().replaceAll(" ", "-")}`}>
        {step.href ? <a href={step.href} aria-label={`Go to ${step.label}, ${step.status}`} onClick={() => { const target = document.querySelector(step.href); if (target instanceof HTMLDetailsElement) target.open = true; }}><span className="interview-status-number" aria-hidden="true">{step.done ? "✓" : index + 1}</span><span className="interview-status-copy"><strong>{step.label}</strong><small>{step.status}</small></span></a>
          : <div className="interview-status-static"><span className="interview-status-number" aria-hidden="true">{step.done ? "✓" : index + 1}</span><span className="interview-status-copy"><strong>{step.label}</strong><small>{step.status}</small></span></div>}
      </li>)}
    </ol>
  </section>;
}
