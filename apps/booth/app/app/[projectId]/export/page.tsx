import type { Metadata } from "next";
import { ExportPanel } from "../../../../components/export/ExportPanel";

export const metadata: Metadata = { title: "Export" };

export default async function ExportPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return (
    <div className="gn-main">
      <ExportPanel projectId={projectId} />
    </div>
  );
}
