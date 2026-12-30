import { config } from "dotenv";
import { resolve } from "node:path";
import { isProduction } from "../config/env.js";

const envFile = isProduction() ? ".env.production" : ".env.local";

config({ path: resolve(process.cwd(), envFile), quiet: true });
config({ quiet: true });
