import type { Metadata } from "next";
import { NotFoundView } from "./NotFoundView";

export const metadata: Metadata = { title: "Page not found, Zatoll" };

export default function NotFound() {
  return (
    <NotFoundView title="Page not found" href="/" action="Go to the home page">
      There is no page at this address. Check the link, or start from the home page.
    </NotFoundView>
  );
}
