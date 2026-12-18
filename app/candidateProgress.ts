import type { CandidateApplication } from "./CandidateWorkspace";
import type { InterviewStage } from "./InterviewProcess";

export function candidateStepComplete(candidate: CandidateApplication, index: number): boolean {
  return candidate.interviewRounds?.find(round => round.roundIndex === index)?.decision === "Proceed" &&
    (candidate.assignments?.find(assignment => assignment.afterRound === index)?.decision ?? "Proceed") === "Proceed";
}

export function candidateStage(candidate: CandidateApplication, plan?: InterviewStage[]): string {
  if (candidate.status === "Hired") return "Hired";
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
  if (round?.decision === "Proceed" && assignment) return `After round ${index + 1}: ${assignment.title} · ${assignment.decision ?? (assignment.reviewedAt ? "HR decision pending" : assignment.submittedAt ? "Review pending" : "Awaiting submission")}`;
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
