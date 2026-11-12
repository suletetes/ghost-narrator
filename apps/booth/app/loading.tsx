export default function Loading() {
  return (
    <div className="gn-main" role="status" aria-busy="true">
      <span className="gn-visually-hidden">Loading</span>
      <div className="gn-stack">
        <div className="gn-skeleton" style={{ width: "40%", height: "28px" }} />
        <div className="gn-skeleton" style={{ width: "80%" }} />
        <div className="gn-skeleton" style={{ width: "65%" }} />
      </div>
    </div>
  );
}
