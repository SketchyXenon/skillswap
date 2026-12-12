import WorkspacePlaceholder from "../../components/WorkspacePlaceholder.jsx";

// Uses the shared workspace UI; admin authorization is enforced by the API.
export default function AdminWorkspace() {
  return (
    <WorkspacePlaceholder
      endpoint="/admin/"
      title="Admin workspace"
      description="A dedicated space for managing SkillSwap operations."
    />
  );
}
