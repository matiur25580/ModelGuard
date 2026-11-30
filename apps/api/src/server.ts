import mongoose from "mongoose";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
const start = async () => { if (env.NODE_ENV !== "test") await mongoose.connect(env.MONGODB_URI); createApp().listen(env.API_PORT, () => process.stdout.write("ModelGuard API listening on port " + env.API_PORT + "\\n")); };
start().catch((error:unknown) => { process.stderr.write(String(error) + "\\n"); process.exit(1); });
