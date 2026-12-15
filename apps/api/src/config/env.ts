import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/modelguard"),
  JWT_SECRET: z.string().min(32).optional(),
  JWT_ISSUER: z.string().url().default("https://modelguard.local"),
  JWT_AUDIENCE: z.string().min(1).default("modelguard-api"),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(300).max(3600).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error("Invalid environment configuration: " + parsed.error.issues.map((i) => i.path.join(".")).join(", "));
}
if (parsed.data.NODE_ENV === "production" && (!parsed.data.JWT_SECRET || parsed.data.JWT_SECRET.length < 48)) {
  throw new Error("JWT_SECRET must contain at least 48 characters in production");
}

export const env = {
  ...parsed.data,
  JWT_SECRET: parsed.data.JWT_SECRET ?? "development-only-modelguard-secret-change-before-production",
};
