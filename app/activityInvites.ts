// Meeting invitations / notifications.
// Stored in localStorage for now. Every function here is the single place to swap for an API later.
export type InviteKind = "invite" | "update" | "cancel";
export type Invite = {
  id: string; activityId: string; recipient: string; from: string; kind: InviteKind;
  title: string; date: string; start: string; end: string;
  conflict: boolean; response?: "Accepted" | "Declined"; read: boolean; createdAt: string;
};
const INVITES_KEY = "tekreant-activity-invites-v1";
export const INVITES_EVENT = "tekreant-invites-changed";

export function loadInvites(): Invite[] {
  try { const saved = JSON.parse(localStorage.getItem(INVITES_KEY) ?? "[]"); return Array.isArray(saved) ? saved : []; } catch { return []; }
}
function saveInvites(next: Invite[]) {
  localStorage.setItem(INVITES_KEY, JSON.stringify(next.slice(-300)));
  window.dispatchEvent(new Event(INVITES_EVENT));
}
export function invitesFor(person: string) {
  return loadInvites().filter(invite => invite.recipient.toLowerCase() === person.toLowerCase()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
type Meeting = { id: string; owner: string; title: string; date: string; start: string; end: string };
// Notify participants (never the organiser). A new invite replaces an older unanswered one for the same meeting.
export function notifyParticipants(meeting: Meeting, participants: string[], kind: InviteKind, busy: string[] = []) {
  const recipients = [...new Set(participants.map(person => person.trim()).filter(Boolean))].filter(person => person.toLowerCase() !== meeting.owner.toLowerCase());
  if (!recipients.length) return;
  const now = new Date().toISOString();
  const kept = loadInvites().filter(invite => !(invite.activityId === meeting.id && recipients.some(person => person.toLowerCase() === invite.recipient.toLowerCase()) && !invite.response));
  const created: Invite[] = recipients.map((recipient, index) => ({
    id: `INV-${Date.now()}-${index}`, activityId: meeting.id, recipient, from: meeting.owner, kind,
    title: meeting.title, date: meeting.date, start: meeting.start, end: meeting.end,
    conflict: busy.some(person => person.toLowerCase() === recipient.toLowerCase()), read: false, createdAt: now
  }));
  saveInvites([...kept, ...created]);
}
export function respondToInvite(id: string, response: "Accepted" | "Declined") {
  saveInvites(loadInvites().map(invite => invite.id === id ? { ...invite, response, read: true } : invite));
}
export function markInvitesRead(person: string) {
  saveInvites(loadInvites().map(invite => invite.recipient.toLowerCase() === person.toLowerCase() ? { ...invite, read: true } : invite));
}
export function describeInvite(invite: Invite) {
  const when = `${new Date(`${invite.date}T12:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })} ${invite.start}–${invite.end}`;
  const verb = invite.kind === "invite" ? "invited you to" : invite.kind === "update" ? "updated" : "cancelled";
  return { title: `${invite.from} ${verb} ${invite.title}`, detail: when + (invite.conflict && invite.kind !== "cancel" ? " · clashes with your schedule" : "") };
}
