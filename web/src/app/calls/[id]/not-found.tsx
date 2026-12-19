import { NotFoundView } from "../../NotFoundView";

export default function CallNotFound() {
  return (
    <NotFoundView title="No call with this id" href="/try" action="Try a paid call">
      Check that the link is complete. A call id has 12 letters and digits.
    </NotFoundView>
  );
}
