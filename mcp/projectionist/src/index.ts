/** Names of the tools the Projectionist MCP server will expose. Implementation is Planned. */
export const PROJECTIONIST_TOOLS = [
  "detect_shots",
  "detect_speech",
  "extract_frames",
  "read_title_cards",
] as const;

export type ProjectionistTool = (typeof PROJECTIONIST_TOOLS)[number];
