// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SettingsForm } from "../components/settings/SettingsForm";

afterEach(cleanup);

describe("SettingsForm voices (audit finding 17)", () => {
  it("disables saving and says why when the server offers no voice", () => {
    render(
      <SettingsForm
        projectId="p1"
        voices={[]}
        voiceId={undefined}
        speakingRate={1}
        onSaved={() => {}}
      />,
    );
    const save = screen.getByRole("button", { name: "Save voice and rate" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(screen.getByText(/No voices are configured/)).toBeTruthy();
  });

  it("starts on an offered voice when the stored voice is no longer offered", () => {
    render(
      <SettingsForm
        projectId="p1"
        voices={["Joanna", "Matthew"]}
        voiceId="mock-voice"
        speakingRate={1}
        onSaved={() => {}}
      />,
    );
    expect((screen.getByLabelText("Voice") as HTMLSelectElement).value).toBe("Joanna");
  });
});
