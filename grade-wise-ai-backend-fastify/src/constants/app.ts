import { createRequire } from "node:module";

// package.json sits two levels up from both src/constants and dist/constants.
const pkg = createRequire(import.meta.url)("../../package.json") as { version: string };

export const APP_NAME = "GradeWise AI Backend";
export const APP_VERSION = pkg.version;
