/**
 * Whether a recorded demo bundle exists. A bundle comes from a real pipeline run on a published clip
 * (decision D-011, task T-026). T-026 is a manual owner step. Until the owner creates
 * `apps/booth/demo-data/` and this flag is set to true with that bundle imported, the demo shows the
 * labelled sample only and says so (REQ-DEM-002, REQ-DEM-007).
 */
export const RECORDED_DEMO_BUNDLE_AVAILABLE = false;
