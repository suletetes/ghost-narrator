import type { Metadata } from "next";
import { FIXTURE_BUNDLE } from "../../src/fixture-bundle";
import { Studio } from "./studio";

export const metadata: Metadata = { title: "Nosferatu, opening reel (Sample), Studio" };

export default function StudioPage() {
  return <Studio bundle={FIXTURE_BUNDLE} />;
}
