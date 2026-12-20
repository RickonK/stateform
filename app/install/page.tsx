import { InstallDocs } from "@/components/showcase/install-docs";

export const metadata = { title: "Install — stateform" };

export default function InstallPage() {
  return (
    <main className="wrap studio docs">
      <div className="page-heading">
        <h1>Install stateform</h1>
        <p className="description">
          Pick a style and run the command in your React TypeScript project after shadcn init.
        </p>
      </div>
      <InstallDocs />
    </main>
  );
}
