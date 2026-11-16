// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TryScheduler } from "../components/landing/TryScheduler";

afterEach(cleanup);

describe("TryScheduler on the landing page", () => {
  it("starts with the cue placed clear of speech", () => {
    render(<TryScheduler />);
    expect(screen.getByRole("status").textContent).toMatch(/Placed from/);
  });

  it("leaves the cue unplaced when speech covers the window and no pause is allowed", () => {
    render(<TryScheduler />);
    fireEvent.change(screen.getByLabelText(/Speech starts at/), { target: { value: "7500" } });
    fireEvent.change(screen.getByLabelText(/Speech length/), { target: { value: "6500" } });
    expect(screen.getByRole("status").textContent).toMatch(/Unplaced/);
  });

  it("turns the same case into a labeled pause when an extended pause is allowed", () => {
    render(<TryScheduler />);
    fireEvent.change(screen.getByLabelText(/Speech starts at/), { target: { value: "7500" } });
    fireEvent.change(screen.getByLabelText(/Speech length/), { target: { value: "6500" } });
    fireEvent.click(screen.getByLabelText(/Allow an extended pause/));
    expect(screen.getByRole("status").textContent).toMatch(/video pauses/);
  });
});
