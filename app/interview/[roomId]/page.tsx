import { InterviewDemo } from "../../InterviewDemo";
import { Suspense } from "react";

type InterviewRoomProps = { params: Promise<{ roomId: string }>; searchParams: Promise<{ mode?: string }> };

async function InterviewRoomContent({ params, searchParams }: InterviewRoomProps) {
  const [{ roomId }, query] = await Promise.all([params, searchParams]);
  return <InterviewDemo roomId={roomId} mode={query.mode === "audio" ? "audio" : "video"} />;
}

export default function InterviewRoomPage(props: InterviewRoomProps) {
  return <Suspense fallback={<main className="interview-demo">Loading interview room...</main>}><InterviewRoomContent {...props} /></Suspense>;
}
