export default function Home() {
  return (
    <section className="gn-page" aria-labelledby="home-title">
      <h1 id="home-title" className="gn-title">
        Ghost Narrator
      </h1>
      <p className="gn-lede">
        Pre-alpha. The Studio opens a built-in sample bundle and lets you review each line by
        keyboard. It does not draft lines yet.
      </p>
      <p>
        <a className="gn-link" href="/studio">
          Open the Studio review
        </a>
      </p>
    </section>
  );
}
