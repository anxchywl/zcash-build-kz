import { NotFoundView } from "../../NotFoundView";

export default function CallNotFound() {
  return (
    <NotFoundView title="No call with this id" href="/dashboard" action="Open the dashboard">
      Check that the link is complete. A call id has 12 letters and digits.
    </NotFoundView>
  );
}
