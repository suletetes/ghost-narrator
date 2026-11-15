import type { Metadata } from "next";
import { AuditList } from "../../../../components/audit/AuditList";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return (
    <div className="gn-main">
      <AuditList projectId={projectId} />
    </div>
  );
}
