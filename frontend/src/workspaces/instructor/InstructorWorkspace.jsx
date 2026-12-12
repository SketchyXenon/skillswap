import WorkspacePlaceholder from "../../components/WorkspacePlaceholder.jsx";

// Uses the shared workspace UI; instructor authorization is enforced by the API.
export default function InstructorWorkspace() {
  return (
    <WorkspacePlaceholder
      endpoint="/instructor/"
      title="Instructor workspace"
      description="A dedicated space for instructor resources and student support."
    />
  );
}
