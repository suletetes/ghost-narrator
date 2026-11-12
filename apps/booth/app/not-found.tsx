export default function NotFound() {
  return (
    <section className="gn-page" aria-labelledby="nf-title">
      <h1 id="nf-title" className="gn-title">
        Page not found
      </h1>
      <p className="gn-lede">No page exists at this address.</p>
      <p>
        <a className="gn-link" href="/">
          Go to the home page
        </a>
      </p>
    </section>
  );
}
