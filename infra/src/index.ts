import { buildApp } from "./app.ts";
import { readConfig } from "./config.ts";

buildApp(readConfig(process.env)).synth();
