import { InstallDocs } from "@/components/showcase/install-docs";

export const metadata = { title: "Install — stateform" };

export default function InstallPage() {
  return (
    <main className="wrap studio docs">
      <div className="page-heading">
        <h1>Install stateform</h1>
        <p className="description">
          Run the command in your React TypeScript project after shadcn init. Keep this site
          running and accessible from your terminal until installation finishes.
        </p>
      </div>
      <InstallDocs />
    </main>
  );
}
