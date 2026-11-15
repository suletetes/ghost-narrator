"use client";

import { Tabs } from "../ui/Tabs";

const STEPS = [
  {
    id: "draft",
    label: "1 Draft",
    title: "The model writes a candidate",
    body: "A vision model reads one frame per shot, the earlier cues and your cast list. It returns a short line and a confidence value. It has no tools and cannot touch your files.",
    note: "Output is parsed against a strict schema. Anything else is rejected.",
  },
  {
    id: "review",
    label: "2 Review",
    title: "You approve, edit or reject",
    body: "Every line waits for a person. Approve, edit or reject from the keyboard. Rejected and draft lines never reach the schedule or an export.",
    note: "Each decision is written to an audit log with who and when.",
  },
  {
    id: "place",
    label: "3 Place",
    title: "The scheduler finds a gap",
    body: "Plain code, not a model, measures each approved line against the speech map and the title cards. It shifts a line within tolerance, or reports why it does not fit.",
    note: "A line that does not fit is shortened, marked as a labeled pause, or left for you.",
  },
  {
    id: "export",
    label: "4 Export",
    title: "Take the track with you",
    body: "Export a WebVTT descriptions track, a JSON sidecar and an audit CSV. An optional audio mix uses rendered Amazon Polly speech.",
    note: "Exports hold exactly the approved cues.",
  },
];

/** The four steps as tabs. Keyboard: arrow keys, Home and End. */
export function ProcessSteps() {
  return (
    <Tabs
      label="How a line gets on the track"
      items={STEPS.map((s) => ({
        id: s.id,
        label: s.label,
        panel: (
          <div className="gn-step">
            <h3 className="gn-step__title">{s.title}</h3>
            <p className="gn-step__body">{s.body}</p>
            <p className="gn-step__note">{s.note}</p>
          </div>
        ),
      }))}
    />
  );
}
