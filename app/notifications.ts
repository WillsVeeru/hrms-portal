// Email notifications.
// This demo has no mail server: messages are written to a browser outbox (localStorage) and shown on the candidate record.
// `queueEmail` is the single place to swap for a real provider / API route later.
import type { CandidateApplication } from "./CandidateWorkspace";
import type { InterviewStage } from "./InterviewProcess";
import { feedbackComplete } from "./recruitmentConfig";
import { notifyParticipants } from "./activityInvites";

export type OutboxEmail = { id: string; to: string[]; subject: string; body: string; event: string; candidateEmail: string; req: string; at: string };
const KEY = "tekreant-email-outbox-v1";
export const OUTBOX_EVENT = "tekreant-email-outbox-changed";
export const HR_TEAM = "Recruitment team (HR)";

export function loadOutbox(): OutboxEmail[] {
  try { const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(saved) ? saved : []; } catch { return []; }
}
export function queueEmail(email: Omit<OutboxEmail, "id" | "at">) {
  const recipients = [...new Set(email.to.filter(Boolean))];
  if (!recipients.length) return;
  try {
    const entry: OutboxEmail = { ...email, to: recipients, id: `MAIL-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: new Date().toISOString() };
    localStorage.setItem(KEY, JSON.stringify([...loadOutbox(), entry].slice(-500)));
    window.dispatchEvent(new Event(OUTBOX_EVENT));
  } catch { /* storage unavailable or full: notifications are best-effort */ }
}
export function emailsFor(candidateEmail: string, req: string) {
  return loadOutbox().filter(mail => mail.req === req && mail.candidateEmail.toLowerCase() === candidateEmail.toLowerCase()).sort((a, b) => b.at.localeCompare(a.at));
}

const signoff = "\n\nRegards,\nTekreant Recruitment Team";
const when = (value: string) => new Date(value).toLocaleString();
const panelOf = (round: { interviewer: string }) => round.interviewer.split(",").map(name => name.trim()).filter(Boolean);

type Context = { jobTitle: string; plan?: InterviewStage[]; actor: string };

// Sends the emails implied by a candidate change. Called once for every recruiter-side update.
// Returns how many emails were queued so the UI can confirm it to the user.
export function notifyForChange(prev: CandidateApplication, changes: Partial<CandidateApplication>, ctx: Context): number {
  const base = { candidateEmail: prev.email, req: prev.req };
  const role = ctx.jobTitle;
  let sent = 0;
  let candidateToldOutcome = false; // a decision email already tells the candidate about a status change
  const toCandidate = (event: string, subject: string, body: string) => { sent++; queueEmail({ ...base, to: [prev.email], event, subject, body: `Hi ${prev.name},\n\n${body}${signoff}` }); };
  const toTeam = (event: string, subject: string, body: string, extra: string[] = []) => { sent++; queueEmail({ ...base, to: [HR_TEAM, ...extra], event, subject, body: `${body}${signoff}` }); };
  const toPeople = (event: string, subject: string, body: string, people: string[]) => { if (people.length) { sent++; queueEmail({ ...base, to: people, event, subject, body: `${body}${signoff}` }); } };

  if (changes.interviewRounds) {
    for (const round of changes.interviewRounds) {
      const before = prev.interviewRounds?.find(item => item.roundIndex === round.roundIndex);
      const stage = ctx.plan?.[round.roundIndex];
      const label = `Round ${round.roundIndex + 1}${stage ? ` (${stage.name})` : ""}`;
      if (!before || before.scheduledAt !== round.scheduledAt || before.interviewer !== round.interviewer || before.mode !== round.mode) {
        const details = `${when(round.scheduledAt)} · ${round.mode === "in-person" ? "In person" : round.mode === "audio" ? "Audio call" : "Video call"}${round.meetingDetails ? ` · ${round.meetingDetails}` : ""}`;
        const verb = before ? "rescheduled" : "scheduled";
        const day = round.scheduledAt.slice(0, 10), start = round.scheduledAt.slice(11, 16) || "09:00", endHour = String((Number(start.slice(0, 2)) + 1) % 24).padStart(2, "0");
        notifyParticipants({ id: `interview-${prev.req}-${prev.email}-${round.roundIndex}`, owner: ctx.actor, title: `Interview: ${prev.name} · ${role} (${label})`, date: day, start, end: `${endHour}${start.slice(2)}` }, panelOf(round), before ? "update" : "invite");
        toCandidate("Interview scheduling", `Interview ${verb}: ${role}`, `Your ${label} interview for ${role} has been ${verb}.\n\nWhen: ${details}\nPanel: ${round.interviewer}`);
        toTeam("Interview scheduling", `Interview ${verb}: ${prev.name} · ${role}`, `${label} for ${prev.name} is ${verb}.\n\nWhen: ${details}`, panelOf(round));
      }
      if ((round.feedbacks?.length ?? 0) > (before?.feedbacks?.length ?? 0)) {
        const latest = round.feedbacks![round.feedbacks!.length - 1];
        toTeam("Feedback", `Feedback submitted: ${prev.name} · ${label}`, `${latest.submittedBy} submitted feedback for ${prev.name} (${label}): ${latest.rating}/5 · ${latest.recommendation}.`);
        if (feedbackComplete(round, stage) && !feedbackComplete(before, stage)) toTeam("Feedback completion", `All feedback received: ${prev.name} · ${label}`, `All required panel feedback for ${label} is in. HR can now record the round decision.`);
      }
      if (round.decision && round.decision !== before?.decision) {
        const text = round.decision === "Proceed" ? "We are pleased to share that you are moving forward in the process." : round.decision === "Hold" ? "Your application is on hold for now. We will get back to you with an update." : "After careful consideration we will not be moving forward with your application.";
        candidateToldOutcome = true;
        toCandidate("Interview status update", `Update on your application: ${role}`, `${label} outcome: ${round.decision}.\n\n${text}`);
        toTeam("Interview status update", `${label} decision: ${round.decision} · ${prev.name}`, `${round.decidedBy ?? ctx.actor} recorded "${round.decision}" for ${prev.name} after ${label}.`, panelOf(round));
      }
    }
  }
  if (changes.finalApproval && changes.finalApproval.at !== prev.finalApproval?.at) {
    candidateToldOutcome = true;
    const approved = changes.finalApproval.decision === "Approved";
    toTeam("Final approval", `Final ${approved ? "approval" : "rejection"}: ${prev.name} · ${role}`, `${changes.finalApproval.by} ${approved ? "approved" : "rejected"} ${prev.name} for ${role}.${changes.finalApproval.comment ? `\n\nComment: ${changes.finalApproval.comment}` : ""}`);
    toCandidate("Final approval", approved ? `You have been selected: ${role}` : `Update on your application: ${role}`, approved ? `Congratulations! You have been selected for ${role}. We will share a link shortly to collect your documents.` : `Thank you for your time. We will not be moving forward with your application for ${role}.`);
  }
  const before = prev.postInterview, after = changes.postInterview;
  if (after && (after.status !== before?.status || after.offerLetter?.hrSignature?.signedAt !== before?.offerLetter?.hrSignature?.signedAt)) {
    const link = typeof window !== "undefined" ? `${window.location.origin}/candidate/${after.token}` : "";
    if (!before) toCandidate("Document request", `Please submit your documents: ${role}`, `Please complete your details and upload the requested documents:\n${after.requestedDocuments.map(name => `• ${name}`).join("\n")}\n\nSecure link: ${link}`);
    else if (after.status === "Correction requested" || after.status === "Signed correction requested") toCandidate("Correction requested", `Update needed on your submission: ${role}`, `HR asked for a correction: ${after.correctionNote ?? ""}\n\nSecure link: ${link}`);
    else if (after.status === "Verified") toCandidate("Documents verified", `Your documents are verified: ${role}`, "HR has verified your documents. Your offer letter is being prepared.");
    else if (after.status === "Offer sent") {
      const revised = !!before?.offerLetter;
      toCandidate("Offer letter release", revised ? `Your offer letter has been revised: ${role}` : `Your offer letter is ready: ${role}`, `${revised ? "A revised offer letter" : "Your offer letter"} for ${role} has been ${revised ? "re-issued" : "released"} and signed by ${after.offerLetter?.hrSignature?.name ?? "HR"}. Review and sign it here:\n${link}`);
      toTeam("Offer letter release", `Offer ${revised ? "resent" : "released"}: ${prev.name} · ${role}`, `The signed ${revised ? "revised " : ""}offer letter was ${revised ? "resent" : "released"} to ${prev.name}.`);
    } else if (after.status === "Completed") toCandidate("Offer confirmed", `Offer confirmed: ${role}`, "HR has verified your signed offer. The team will contact you with onboarding details.");
  }
  if (after && before && after.token !== before.token && after.status === before.status && ["Requested", "Correction requested", "Offer sent", "Signed correction requested"].includes(after.status)) {
    const link = typeof window !== "undefined" ? `${window.location.origin}/candidate/${after.token}` : "";
    toCandidate("Link renewed", `Your new secure link: ${role}`, `Your earlier link was replaced. Please use this new secure link (valid until ${new Date(after.expiresAt).toLocaleDateString()}):\n${link}`);
  }
  for (const item of changes.assignments ?? []) {
    const old = prev.assignments?.find(entry => entry.afterRound === item.afterRound);
    const label = `assignment "${item.title}"`;
    if (!old) {
      toCandidate("Assignment", `New assignment: ${item.title}`, `You have a new ${item.mode.toLowerCase()} ${label} for ${role}.\n\nDue: ${when(item.dueAt)}\n\n${item.instructions}`);
      toPeople("Assignment", `Assignment assigned: ${prev.name} · ${item.title}`, `${prev.name} was given ${label}. You are the reviewer; it is due ${when(item.dueAt)}.`, [item.reviewer]);
    } else {
      if (item.submittedAt && !old.submittedAt) toPeople("Assignment submission", `Assignment submitted: ${prev.name} · ${item.title}`, `${prev.name}'s submission for ${label} is recorded and ready for your review.`, [item.reviewer]);
      if (item.reviewedAt && !old.reviewedAt) toTeam("Assignment review", `Assignment reviewed: ${prev.name} · ${item.title}`, `${item.reviewedBy} reviewed ${label}: ${item.rating}/5 · ${item.recommendation}. HR can now record a decision.`);
      if (item.decision && item.decision !== old.decision) {
        candidateToldOutcome = true;
        toCandidate("Assignment outcome", `Update on your application: ${role}`, `Outcome after your ${label}: ${item.decision}.${item.decision === "Proceed" ? " You are moving forward in the process." : item.decision === "Hold" ? " Your application is on hold for now." : " We will not be moving forward with your application."}`);
      }
    }
  }
  if (changes.status && changes.status !== prev.status && !candidateToldOutcome) {
    const text = changes.status === "Hired" ? "Congratulations and welcome to the team! HR will share your onboarding details." : changes.status === "Position Filled" ? "The positions for this role have now been filled, so we will not continue with this opening. Any scheduled interview has been cancelled." : changes.status === "Withdrawn" ? "Your application has been marked as withdrawn." : `Your application for ${role} is now marked ${changes.status}.`;
    toCandidate("Application status update", `Your application status: ${changes.status}`, text);
  }
  if (changes.status === "Hired" && prev.status !== "Hired" && changes.postInterview?.onboardingToken) {
    const link = `${window.location.origin}/onboarding/${changes.postInterview.onboardingToken}`;
    toCandidate("Employee onboarding", `Complete your Tekreant onboarding: ${role}`, `Welcome to Tekreant! Your employee profile is ready. Please complete your personal, family, emergency, bank, statutory, and job details here:\n${link}`);
    toTeam("Employee onboarding", `Onboarding link prepared: ${prev.name}`, `An onboarding link was prepared for ${prev.name}. Their employee profile was created when their documents were submitted.`);
  }
  if (prev.status === "Hired" && after?.onboardingToken && !before?.onboardingToken) {
    const link = `${window.location.origin}/onboarding/${after.onboardingToken}`;
    toCandidate("Employee onboarding", `Complete your Tekreant onboarding: ${role}`, `Welcome to Tekreant! Your employee profile is ready. Please complete your onboarding details here:\n${link}`);
    toTeam("Employee onboarding", `Onboarding link prepared: ${prev.name}`, `An onboarding link was prepared for ${prev.name}.`);
  }
  return sent;
}

// Position filled: the candidate is told and any open interview is cancelled.
export function notifyPositionFilled(candidate: CandidateApplication, jobTitle: string) {
  const open = candidate.interviewRounds?.some(round => !round.decision && !round.cancelledAt);
  queueEmail({ candidateEmail: candidate.email, req: candidate.req, to: [candidate.email], event: open ? "Interview cancellation" : "Application status update", subject: `Update on your application: ${jobTitle}`, body: `Hi ${candidate.name},\n\nThe available positions for ${jobTitle} have now been filled${open ? ", so your scheduled interview has been cancelled" : ""}. We will contact you about future roles only if you agree.${signoff}` });
}
