import type { Metadata } from "next";
import { ProjectLibrary } from "../../components/projects/ProjectLibrary";

export const metadata: Metadata = { title: "Projects" };

export default function AppProjectsPage() {
  return (
    <div className="gn-main">
      <h1 className="gn-headline" style={{ margin: 0 }}>
        Projects
      </h1>
      <p className="gn-hint">
        Upload a clip to start. Your projects and the published demo clips are listed here.
      </p>
      <ProjectLibrary />
    </div>
  );
}
