This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

## Microsoft Teams Calendar preview

The Activity calendar can connect to the signed-in user's Microsoft 365 calendar (the same calendar shown in Teams). Register a **Single-page application** in Microsoft Entra ID, add the app origin as a redirect URI (for local development, `http://localhost:3000`), and grant delegated Microsoft Graph `User.Read` and `Calendars.ReadWrite` permissions. Set its Application (client) ID in `.env.local`:

```text
NEXT_PUBLIC_MICROSOFT_CLIENT_ID=your-application-client-id
```

Restart the development server, open **Activity → Calendar**, and choose **Connect Teams Calendar**. The connected user's events appear in HRMS; new HRMS activities are created in Microsoft Calendar, and edits or deletions of linked events are sent to Microsoft. A new HRMS activity with meeting type **Video** creates a Teams meeting link. The page refreshes Microsoft events every minute while open, or with **Sync now**. A Microsoft account and tenant consent are needed to test the live connection.

This repository is a browser-only preview with demo profiles. Activities and profile choices are stored in the current browser, and calendar polling runs only while the page is open. It does not yet provide a shared HRMS user directory, Microsoft email mapping for coworkers, live coworker free/busy, background sync, or synchronization of the separate candidate interview workflow. Those require real HRMS authentication and a shared backend. Recurring HRMS activities currently create only their first occurrence in Microsoft Calendar.

After a completed interview round, a reviewer sends an assignment task in HRMS, including instructions, expected deliverables, evaluation criteria, deadline, and optionally an estimated time, shareable brief link, or uploaded brief (PDF, Office document, or TXT, up to 5 MB). HR marks the task received, uses **Send details to candidate** to open an email draft with the instructions and brief link, sends it from their mail app, then marks it sent to the candidate in HRMS. If the task has an uploaded brief, HR downloads it from the assignment card and attaches it to the email manually. HR records the completed-work URL from the candidate's email reply and selects a non-HR reviewer with **Send task link to reviewer**. The assigned reviewer can see each handoff status, then sees the link and submits feedback in the portal. HR can change the reviewer before feedback is submitted. Email drafts to HR and the reviewer are optional. The preview cannot confirm email delivery or receive the candidate's reply automatically. Uploaded briefs are stored in this browser's IndexedDB, so they are available only to demo profiles using the same browser; cross-device sharing requires a backend file store.

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
