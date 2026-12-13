import { ComingSoonPage } from "@/components/layout/ComingSoonPage";

export const metadata = { title: "Project" };

export default function ProjectPage() {
  return (
    <ComingSoonPage
      title="Project"
      description="Projects, work breakdown, BOQ, progress and project documents will live here."
      planned={[
        "Project setup with location, budget and timeline",
        "BOQ and work-order tracking",
        "Progress updates with attached documents",
        "Project-level cost and commitment reports",
      ]}
    />
  );
}
