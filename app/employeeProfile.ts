import type { CandidateApplication, PostInterviewProcess } from "./CandidateWorkspace";

export function employeeProfileId(candidate: Pick<CandidateApplication, "req" | "email">): string {
  return `employee-${encodeURIComponent(candidate.req)}-${encodeURIComponent(candidate.email.toLowerCase())}`;
}

export function createEmployeeProfile(candidate: CandidateApplication, process: PostInterviewProcess): void {
  if (!process.submittedAt || !process.basicDetails) return;
  const id = employeeProfileId(candidate);
  const detailsKey = `tekreant-profile-details-${id}`;
  const employmentKey = `tekreant-profile-employment-${id}`;
  const basic = process.basicDetails;
  const parts = basic.fullName.trim().split(/\s+/);
  try {
    if (!localStorage.getItem(detailsKey)) localStorage.setItem(detailsKey, JSON.stringify({
      fullName: basic.fullName, preferredName: parts[0] ?? "", mobile: basic.phone,
      personalEmail: basic.email, currentAddress: basic.address,
      aadhaar: process.documentDetails?.["Aadhaar Card"] ?? "", pan: process.documentDetails?.["PAN Card"] ?? "",
    }));
    if (!localStorage.getItem(employmentKey)) localStorage.setItem(employmentKey, JSON.stringify({ current: {
      company: candidate.profile?.["Current company"] ?? "", designation: candidate.profile?.["Current designation"] ?? "",
      department: "", employeeId: "", from: "", to: "", present: false, manager: "", ctc: candidate.profile?.["Current CTC"] ?? "", reason: "",
    }, history: [] }));
    window.dispatchEvent(new Event("tekreant-profile-update"));
  } catch { /* The candidate submission remains saved even if profile storage is unavailable. */ }
}
