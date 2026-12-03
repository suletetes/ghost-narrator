import type { Metadata } from "next";
import "./landing.css";
import { HeroTimeline } from "../components/landing/HeroTimeline";
import { ProcessSteps } from "../components/landing/ProcessSteps";
import { Reveal } from "../components/landing/Reveal";
import { TryScheduler } from "../components/landing/TryScheduler";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { LinkButton } from "../components/ui/Button";

export const metadata: Metadata = {
  title: "Ghost Narrator",
  description: "A person approves every line of audio description.",
};

export default function HomePage() {
  return (
    <div className="gn-main gn-land">
      <section className="gn-land__hero" aria-labelledby="hero-title">
        <div>
          <p className="gn-land__eyebrow gn-mono">Audio description studio</p>
          <h1 id="hero-title" className="gn-display" style={{ textWrap: "balance" }}>
            A person approves every line of audio description.
          </h1>
          <p className="gn-lede">
            Ghost Narrator drafts descriptions from video frames. You review each one. A scheduler
            places the approved lines so none lands on speech, on another description, or on a title
            card being read aloud.
          </p>
          <div className="gn-land__actions">
            <LinkButton
              href="/demo"
              variant="primary"
              size="lg"
              sublabel="Sample clip, no sign-in, nothing saved"
              arrow
            >
              Open the demo
            </LinkButton>
            <LinkButton href="#how" size="lg" sublabel="Four steps, then try the scheduler" arrow>
              How it works
            </LinkButton>
          </div>
          <p className="gn-land__fine gn-mono">
            The scheduler and studio review are live in demo mode. Nothing is saved in the demo.
          </p>
        </div>
        <HeroTimeline />
      </section>

      <section id="how" className="gn-land__section" aria-labelledby="how-title">
        <Reveal>
          <h2 id="how-title" className="gn-headline">
            How a line gets on the track
          </h2>
          <p className="gn-land__intro">
            Four steps, in this order. A model only drafts. A person decides. Plain code places.
          </p>
          <ProcessSteps />
        </Reveal>
      </section>

      <section id="try" className="gn-land__section" aria-labelledby="try-title">
        <Reveal>
          <h2 id="try-title" className="gn-headline">
            Try the scheduler
          </h2>
          <p className="gn-land__intro">
            This runs the same scheduler code the studio uses. Move the speech or lengthen the
            description and watch what happens. When nothing fits, the line is never laid over
            speech. It is left for a person, or becomes a labeled pause.
          </p>
          <TryScheduler />
        </Reveal>
      </section>

      <section className="gn-land__section" aria-labelledby="why-title">
        <Reveal>
          <h2 id="why-title" className="gn-headline">
            Built so you can trust the result
          </h2>
          <div className="gn-land__grid">
            <Card title="The human decides" interactive>
              <p>
                Model output is a draft until a person approves it. Rejected and draft lines never
                reach the schedule or any export.
              </p>
            </Card>
            <Card title="Timing is code, not a guess" interactive>
              <p>
                The scheduler is deterministic and tested with property tests. Line length comes
                from rendered speech, not from a word count.
              </p>
            </Card>
            <Card title="Labeled, not hidden" interactive>
              <p>
                Each cue shows its confidence. Anything not built is marked Planned. Nothing is
                presented as verified unless it was checked.
              </p>
            </Card>
            <Card title="Made for the keyboard" interactive>
              <p>
                The cue list is fully keyboard operable, and the timeline has a text equivalent.
                Motion respects your reduced motion setting.
              </p>
            </Card>
          </div>
        </Reveal>
      </section>

      <section className="gn-land__section" aria-labelledby="who-title">
        <Reveal>
          <h2 id="who-title" className="gn-headline">
            Who it is for
          </h2>
          <div className="gn-land__grid">
            <Card title="Describers">
              <p>Start from a first draft instead of a blank page, and keep the final say.</p>
            </Card>
            <Card title="Publishing teams">
              <p>
                Work toward a WCAG 1.2.5 audio description track, with extended pauses for 1.2.7.
              </p>
            </Card>
            <Card title="Reviewers">
              <p>See why each line sits where it does, with an audit log of every decision.</p>
            </Card>
          </div>
        </Reveal>
      </section>

      <section
        className="gn-panel"
        style={{ border: "var(--gn-hairline) solid var(--gn-border-strong)" }}
        aria-labelledby="guarantee-title"
      >
        <h2
          id="guarantee-title"
          className="gn-mono"
          style={{
            fontSize: "var(--gn-text-xs)",
            color: "var(--gn-accent-text)",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            margin: "0 0 var(--gn-space-2)",
          }}
        >
          Core guarantee
        </h2>
        <p
          className="gn-headline"
          style={{ fontSize: "18px", lineHeight: "1.5", margin: "0 0 var(--gn-space-2)" }}
        >
          No description is ever scheduled on top of speech, on top of another description, or on
          top of a title card being read aloud, and every approved line fits its window or becomes a
          labeled pause.
        </p>
        <p style={{ margin: 0, color: "var(--gn-text-secondary)", fontSize: "14px" }}>
          Ghost Narrator supports a WCAG 1.2.5 workflow. It does not certify that a video conforms
          to WCAG.
        </p>
      </section>

      <section className="gn-land__section" aria-labelledby="facts-title">
        <Reveal>
          <h2 id="facts-title" className="gn-headline">
            What we checked
          </h2>
          <div className="gn-land__grid">
            <Card title="Pure scheduler engine">
              <Badge tone="approved">Verified</Badge>
              <p style={{ marginTop: "var(--gn-space-2)" }}>
                Property-based tests check the scheduler against randomized speech, title card, and
                cue collision scenarios.
              </p>
            </Card>
            <Card title="WCAG color contrast">
              <Badge tone="approved">Verified</Badge>
              <p style={{ marginTop: "var(--gn-space-2)" }}>
                Every declared token pair mathematically meets 4.5:1 text or 3:1 boundary and
                graphic minimums in both dark and light themes.
              </p>
            </Card>
            <Card title="Voice synthesis cost">
              <span className="gn-tag">Assumption</span>
              <p style={{ marginTop: "var(--gn-space-2)" }}>
                Polly Neural rendering cost is estimated from character volume. See docs/COST.md for
                calculations.
              </p>
            </Card>
          </div>
        </Reveal>
      </section>

      <section className="gn-land__section" aria-labelledby="status-title">
        <Reveal>
          <h2 id="status-title" className="gn-headline">
            Status
          </h2>
          <div className="gn-land__grid">
            <div className="gn-panel">
              <p style={{ marginBottom: "var(--gn-space-3)" }}>
                <Badge tone="approved">Done</Badge> Completed foundations
              </p>
              <ul style={{ margin: 0, paddingLeft: "var(--gn-space-4)", lineHeight: 1.8 }}>
                <li>Home and About screens (BS-T15, Engine team)</li>
                <li>Projects library and upload panel (BS-T05, Studio team)</li>
              </ul>
            </div>
            <div className="gn-panel">
              <p style={{ marginBottom: "var(--gn-space-3)" }}>
                <Badge tone="approved">Live</Badge> Deployed pipeline
              </p>
              <ul style={{ margin: 0, paddingLeft: "var(--gn-space-4)", lineHeight: 1.8 }}>
                <li>
                  Vision worker: keyframe analysis and Bedrock drafter (T-021, Repository owner)
                </li>
                <li>Audio mix worker: Polly measurer and audio mix (T-021, Repository owner)</li>
                <li>Demo mode and review runner (BS-T13, Engine team)</li>
                <li>Export deliverables and sidecar (BS-T11, Studio team)</li>
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="gn-land__cta" aria-labelledby="cta-title">
        <h2 id="cta-title" className="gn-headline">
          See a cue get approved and placed
        </h2>
        <p className="gn-land__intro" style={{ margin: 0 }}>
          The demo uses a labeled sample clip. Your edits stay in the page and are not saved.
        </p>
        <div className="gn-land__actions">
          <LinkButton href="/demo" variant="primary" size="lg" arrow>
            Open the demo
          </LinkButton>
          <LinkButton href="/about" size="lg">
            Read the full guide
          </LinkButton>
        </div>
      </section>
    </div>
  );
}
