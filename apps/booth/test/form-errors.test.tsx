// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReviewPanel } from "../components/cues/ReviewPanel";
import type { CueView } from "../components/cues/CueList";
import { SettingsForm } from "../components/settings/SettingsForm";

// REQ-A11Y-015: a form error is linked to the input it concerns with aria-describedby.

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("form errors are linked to their inputs (REQ-A11Y-015)", () => {
  it("the speaking rate field names the error that the server returns", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { error: { code: "E_VALIDATION", message: "The speaking rate is not valid." } },
          { status: 400 },
        ),
      ),
    );
    render(
      <SettingsForm
        projectId="p1"
        voices={["Joanna"]}
        voiceId="Joanna"
        speakingRate={1}
        onSaved={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save voice and rate" }));
    const alert = await screen.findByRole("alert");
    expect(alert.id).not.toBe("");
    expect(
      screen.getByLabelText("Speaking rate (0.5 to 2.0)").getAttribute("aria-describedby"),
    ).toBe(alert.id);
  });

  it("the description text names the error when the text is empty", () => {
    const cue: CueView = {
      id: "c1",
      shotId: "s1",
      text: "A door opens.",
      status: "draft",
      duration: 900,
      version: 1,
    };
    render(<ReviewPanel projectId="p1" cue={cue} onChanged={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit text" }));
    fireEvent.change(screen.getByLabelText("Description text"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Save text" }));
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("Enter the description text.");
    expect(screen.getByLabelText("Description text").getAttribute("aria-describedby")).toBe(
      alert.id,
    );
  });

  it("the input has no error link while there is no error", async () => {
    render(
      <SettingsForm
        projectId="p1"
        voices={["Joanna"]}
        voiceId="Joanna"
        speakingRate={1}
        onSaved={() => {}}
      />,
    );
    await waitFor(() =>
      expect(
        screen.getByLabelText("Speaking rate (0.5 to 2.0)").getAttribute("aria-describedby"),
      ).toBeNull(),
    );
  });
});
