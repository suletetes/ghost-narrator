import type { Metadata } from "next";
import { ProjectLibrary } from "../../components/projects/ProjectLibrary";
import { AccessControl } from "../../components/session/AccessControl";

export const metadata: Metadata = { title: "Projects" };

export default function AppProjectsPage() {
  return (
    <div className="gn-main">
      <h1 className="gn-headline" style={{ margin: 0 }}>
        Projects
      </h1>
      <div className="gn-row" style={{ justifyContent: "space-between" }}>
        <p className="gn-hint" style={{ margin: 0 }}>
          Upload a clip to start. Your projects and the published demo clips are listed here.
          Creating and reviewing need an invite code.
        </p>
        <AccessControl />
      </div>
      <ProjectLibrary />
    </div>
  );
}
