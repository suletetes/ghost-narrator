import { ProjectBar } from "../../../../components/studio/ProjectBar";
import type { Metadata } from "next";
import { AuditList } from "../../../../components/audit/AuditList";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return (
    <div className="gn-st">
      <ProjectBar projectId={projectId} title={null} active="audit" />
      <div className="gn-main">
        <AuditList projectId={projectId} />
      </div>
    </div>
  );
}
