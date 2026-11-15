// Stops with a clear message when Node is older than 22. Needed by the scripts that run TypeScript
// directly (`--experimental-strip-types`), which Node 20 rejects with "bad option".
const major = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);
if (major < 22) {
  process.stderr.write(
    `Node 22 or newer is required (found ${process.versions.node}). See the Node on Windows section in CONTRIBUTING.md.\n`,
  );
  process.exit(1);
}
