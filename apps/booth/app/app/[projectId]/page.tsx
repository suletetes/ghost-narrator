import type { Metadata } from "next";
import { StudioView } from "../../../components/studio/StudioView";

export const metadata: Metadata = { title: "Studio" };

export default async function StudioPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <StudioView projectId={projectId} />;
}
