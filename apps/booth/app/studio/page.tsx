import type { Metadata } from "next";
import { FIXTURE_BUNDLE } from "../../src/fixture-bundle";
import { Studio } from "./studio";

export const metadata: Metadata = { title: "Studio review" };

export default function StudioPage() {
  return <Studio bundle={FIXTURE_BUNDLE} />;
}
