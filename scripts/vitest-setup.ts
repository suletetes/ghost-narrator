import { realpathSync } from "node:fs";
import { tmpdir } from "node:os";

// On Windows the temp directory can be an 8.3 short path such as C:\Users\SULEIM~1. Code that
// resolves real paths then disagrees with the fixture path. Point the temp variables at the
// real path once, before any test creates a directory.
const real = realpathSync.native(tmpdir());
process.env.TMPDIR = real;
process.env.TEMP = real;
process.env.TMP = real;
