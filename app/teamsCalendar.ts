import { createStandardPublicClientApplication, type AccountInfo, type IPublicClientApplication } from "@azure/msal-browser";

const clientId = process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID;
const scopes = ["User.Read", "Calendars.ReadWrite"];
const graphRoot = "https://graph.microsoft.com/v1.0";
let application: Promise<IPublicClientApplication> | undefined;

export type TeamsEvent = {
  id: string;
  subject: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  location?: { displayName?: string };
  onlineMeeting?: { joinUrl?: string };
  isOnlineMeeting?: boolean;
  isCancelled?: boolean;
  sensitivity?: string;
  showAs?: string;
  bodyPreview?: string;
  organizer?: { emailAddress?: { address?: string; name?: string } };
};

function getApplication() {
  if (!clientId) throw new Error("Microsoft Calendar is not configured. Set NEXT_PUBLIC_MICROSOFT_CLIENT_ID.");
  application ??= createStandardPublicClientApplication({
    auth: { clientId, authority: "https://login.microsoftonline.com/organizations", redirectUri: typeof window === "undefined" ? undefined : window.location.origin },
    cache: { cacheLocation: "sessionStorage" },
  });
  return application;
}

export async function connectedAccount(): Promise<AccountInfo | null> {
  if (!clientId) return null;
  const app = await getApplication();
  await app.handleRedirectPromise();
  return app.getAllAccounts()[0] ?? null;
}

export async function connectTeams(): Promise<AccountInfo> {
  const app = await getApplication();
  const result = await app.loginPopup({ scopes, prompt: "select_account" });
  return result.account;
}

export async function disconnectTeams() {
  const app = await getApplication();
  const account = app.getAllAccounts()[0];
  if (account) await app.logoutPopup({ account, mainWindowRedirectUri: window.location.href });
}

async function graph<T>(account: AccountInfo, path: string, method = "GET", body?: unknown): Promise<T> {
  const app = await getApplication();
  let token;
  try { token = await app.acquireTokenSilent({ account, scopes }); }
  catch { token = await app.acquireTokenPopup({ account, scopes }); }
  const response = await fetch(path.startsWith("https://") ? path : graphRoot + path, {
    method,
    headers: { Authorization: `Bearer ${token.accessToken}`, Prefer: 'IdType="ImmutableId", outlook.body-content-type="text"', ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new Error(problem?.error?.message ?? `Microsoft Calendar request failed (${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function listTeamsEvents(account: AccountInfo, from: Date, to: Date): Promise<TeamsEvent[]> {
  const params = new URLSearchParams({ startDateTime: from.toISOString(), endDateTime: to.toISOString(), "$top": "100" });
  let next: string | undefined = `${graphRoot}/me/calendarView?${params}`;
  const events: TeamsEvent[] = [];
  while (next) {
    const page: { value: TeamsEvent[]; "@odata.nextLink"?: string } = await graph(account, next);
    events.push(...page.value);
    next = page["@odata.nextLink"];
  }
  return events;
}

export type TeamsEventInput = {
  subject: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  location?: { displayName: string };
  isOnlineMeeting?: boolean;
  onlineMeetingProvider?: "teamsForBusiness";
};

export async function createTeamsEvent(account: AccountInfo, input: TeamsEventInput): Promise<TeamsEvent> {
  return graph(account, "/me/events", "POST", input);
}

export async function updateTeamsEvent(account: AccountInfo, id: string, input: TeamsEventInput): Promise<TeamsEvent> {
  return graph(account, `/me/events/${encodeURIComponent(id)}`, "PATCH", input);
}

export async function deleteTeamsEvent(account: AccountInfo, id: string): Promise<void> {
  await graph(account, `/me/events/${encodeURIComponent(id)}`, "DELETE");
}

export function teamsConfigured() { return Boolean(clientId); }
