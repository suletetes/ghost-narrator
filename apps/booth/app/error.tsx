"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="gn-page" aria-labelledby="err-title" role="alert">
      <h1 id="err-title" className="gn-title">
        Something went wrong
      </h1>
      <p className="gn-lede">The page failed to load. Nothing was approved or exported.</p>
      <button type="button" className="gn-button gn-button--primary" onClick={() => reset()}>
        Try again
      </button>
    </section>
  );
}
