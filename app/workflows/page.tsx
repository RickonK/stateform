import { WorkflowTheater } from "@/components/showcase/workflow-theater";

export const metadata = { title: "Workflows — stateform" };

export default function WorkflowsPage() {
  return (
    <main className="wrap studio">
      <div className="page-heading">
        <h1>Workflows</h1>
        <p className="description">
          Play a sample agent session or choose a step to inspect its animation.
        </p>
      </div>
      <WorkflowTheater />
    </main>
  );
}
