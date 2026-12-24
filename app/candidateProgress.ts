import type { CandidateApplication, CandidateAssignment } from "./CandidateWorkspace";
import type { InterviewStage } from "./InterviewProcess";
import { HR_USERS } from "./recruitmentConfig";

export function assignmentOutcome(assignment?: CandidateAssignment): CandidateAssignment["decision"] {
  return assignment?.decision ?? (assignment?.reviewedAt ? assignment.recommendation : undefined);
}

export function assignmentReceived(assignment: CandidateAssignment): boolean {
  return !assignment.proposedBy || Boolean(assignment.receivedAt || assignment.hrApprovedAt);
}

export function assignmentShared(assignment: CandidateAssignment): boolean {
  return Boolean(assignment.sharedAt) || (!assignment.proposedBy && Boolean(assignment.submittedAt));
}

export function assignmentStatus(assignment: CandidateAssignment): string {
  if (assignment.cancelledAt) return "Cancelled";
  const outcome = assignmentOutcome(assignment);
  if (outcome) return outcome;
  if (!assignmentReceived(assignment)) return "With HR · awaiting receipt";
  if (assignment.submittedAt && !assignmentShared(assignment)) return "With HR · candidate link received";
  if (assignmentShared(assignment)) return HR_USERS.some(name => name.toLowerCase() === assignment.reviewer.toLowerCase()) ? "With HR · choose reviewer" : "With reviewer · awaiting feedback";
  if (!assignment.sentToCandidateAt) return "With HR · ready to send";
  return "With candidate · awaiting submission";
}

export function candidateStepComplete(candidate: CandidateApplication, index: number): boolean {
  const assignment = candidate.assignments?.find(item => item.afterRound === index);
  return candidate.interviewRounds?.find(round => round.roundIndex === index)?.decision === "Proceed" &&
    (!assignment || assignmentOutcome(assignment) === "Proceed");
}

export function candidateStage(candidate: CandidateApplication, plan?: InterviewStage[]): string {
  if (candidate.status === "Hired") return "Hired";
  if (candidate.postInterview?.status === "Completed") return "Awaiting joining";
  if (!plan?.length) return candidate.stage;
  if (plan.every((_, index) => candidateStepComplete(candidate, index))) return candidate.postInterview?.compensation || candidate.offer ? "Offer" : "Documents";
  if (candidate.interviewRounds?.length || candidate.interviewAt) return "Interview";
  return candidate.stage === "Applied" ? "Applied" : "Screening";
}

export function candidateRoundSummary(candidate: CandidateApplication, plan?: InterviewStage[]): string {
  if (candidate.status === "Position Filled") return "Position filled · interview closed";
  if (!plan?.length) return "Not configured";
  if (candidate.status === "Hired" && !candidate.interviewRounds?.length) return "Legacy hire · rounds not recorded";
  const index = plan.findIndex((_, roundIndex) => !candidateStepComplete(candidate, roundIndex));
  if (index < 0) return "All rounds complete";
  const round = candidate.interviewRounds?.find(item => item.roundIndex === index);
  const assignment = candidate.assignments?.find(item => item.afterRound === index);
  if (round?.decision === "Proceed" && assignment) return `After round ${index + 1}: ${assignment.title} · ${assignmentStatus(assignment)}`;
  if (!round && candidate.interviewAt) return "Legacy interview · round not assigned";
  const suffix = round?.decision ? ` · ${round.decision}` : round ? " · Scheduled" : " · Not scheduled";
  return `Round ${index + 1}: ${plan[index].name}${suffix}`;
}

export function candidateRoundRecommendation(candidate: CandidateApplication): CandidateApplication["recommendation"] {
  const recommendation = candidate.interviewRounds?.flatMap(round => round.feedbacks ?? []).at(-1)?.recommendation;
  return recommendation === "Reject" ? "Do not proceed" : recommendation;
}

export function candidateInterviewAssignment(candidate: CandidateApplication, plan?: InterviewStage[]): string {
  if (candidate.status === "Position Filled") return "Interview cancelled";
  if (!plan?.length) return "Not configured";
  const index = plan.findIndex((_, roundIndex) => !candidateStepComplete(candidate, roundIndex));
  if (index < 0) return "Rounds complete";
  const round = candidate.interviewRounds?.find(item => item.roundIndex === index);
  const assignment = candidate.assignments?.find(item => item.afterRound === index);
  if (round?.decision === "Proceed" && assignment) return `${assignment.mode} assignment · ${assignment.reviewer}`;
  if (round) return `${round.interviewer} · ${round.mode === "in-person" ? "In person" : round.mode === "audio" ? "Audio" : "Video"}`;
  return candidate.interviewAt ? "Legacy schedule · assign round" : "Not scheduled";
}
