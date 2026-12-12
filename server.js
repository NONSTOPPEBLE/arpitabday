import { randomBytes, createHmac, createHash, timingSafeEqual } from "node:crypto";
import { createServer as createHttpServer } from "node:http";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import express from "express";
import { birthdayContent } from "./server/birthdayContent.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const mediaDirectory = path.join(root, "private-media");
const distributionDirectory = path.join(root, "dist");
const protectedFiles = new Set(
  birthdayContent.memories.map((memory) => path.basename(memory.src)),
);
const sessionCookie = "birthday_access";
const sessionLifetimeSeconds = 12 * 60 * 60;
const failedAttempts = new Map();

function hash(value) {
  return createHash("sha256").update(value).digest();
}

function matchesSecret(value, expected) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    timingSafeEqual(hash(value), hash(expected))
  );
}

function sign(payload, secret) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function readCookie(request, name) {
  const cookies = request.headers.cookie?.split(";") ?? [];
  const item = cookies.find((cookie) => cookie.trim().startsWith(`${name}=`));
  if (!item) return "";

  try {
    return decodeURIComponent(item.trim().slice(name.length + 1));
  } catch {
    return "";
  }
}

function isAuthenticated(request, secret) {
  const token = readCookie(request, sessionCookie);
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return false;

  const payload = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  if (!matchesSecret(signature, sign(payload, secret))) return false;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Number.isFinite(session.expiresAt) && session.expiresAt > Date.now();
  } catch {
    return false;
  }
}

function createSessionToken(secret) {
  const payload = Buffer.from(
    JSON.stringify({
      expiresAt: Date.now() + sessionLifetimeSeconds * 1000,
      nonce: randomBytes(18).toString("base64url"),
    }),
  ).toString("base64url");

  return `${payload}.${sign(payload, secret)}`;
}

function takeLoginAttempt(ipAddress) {
  const now = Date.now();
  const windowLength = 15 * 60 * 1000;
  const limit = 8;
  let bucket = failedAttempts.get(ipAddress);

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowLength };
    failedAttempts.set(ipAddress, bucket);
  }

  if (bucket.count >= limit) {
    return Math.ceil((bucket.resetAt - now) / 1000);
  }

  bucket.count += 1;
  return 0;
}

async function start() {
  const production = process.argv.includes("--production");

  const localEnvironmentPath = path.join(root, ".env.local");
  if (!process.env.PREVIEW_PASSCODE && existsSync(localEnvironmentPath)) {
    const localEnvironment = parseEnv(readFileSync(localEnvironmentPath, "utf8"));
    if (localEnvironment.PREVIEW_PASSCODE) {
      process.env.PREVIEW_PASSCODE = localEnvironment.PREVIEW_PASSCODE;
    }
  }

  const passcode = process.env.PREVIEW_PASSCODE;
  if (!passcode) {
    throw new Error("Set PREVIEW_PASSCODE in the ignored .env.local file before starting the preview.");
  }

  const signingSecret =
    process.env.BIRTHDAY_SESSION_SECRET || randomBytes(32).toString("hex");
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "1kb" }));
  app.use("/api", (_request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });

  app.post("/api/unlock", (request, response) => {
    const retryAfter = takeLoginAttempt(request.socket.remoteAddress || "local");
    if (retryAfter > 0) {
      response.set("Retry-After", String(retryAfter));
      response.status(429).json({
        message: "Too many attempts. Wait a little, then try again.",
      });
      return;
    }

    const submittedPasscode = request.body?.passcode;
    if (
      typeof submittedPasscode !== "string" ||
      submittedPasscode.length > 256 ||
      !matchesSecret(submittedPasscode, passcode)
    ) {
      response.status(401).json({ message: "That passcode is not quite right." });
      return;
    }

    failedAttempts.delete(request.socket.remoteAddress || "local");
    const token = createSessionToken(signingSecret);
    response.set(
      "Set-Cookie",
      `${sessionCookie}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${sessionLifetimeSeconds}`,
    );
    response.status(204).end();
  });

  app.get("/api/session", (request, response) => {
    if (!isAuthenticated(request, signingSecret)) {
      response.status(200).json({ authenticated: false });
      return;
    }

    response.status(200).json({
      authenticated: true,
      content: birthdayContent,
    });
  });

  app.get("/private-media/:filename", (request, response, next) => {
    if (!isAuthenticated(request, signingSecret)) {
      response.status(401).end();
      return;
    }

    const { filename } = request.params;
    if (!protectedFiles.has(filename)) {
      response.status(404).end();
      return;
    }

    const filePath = path.join(mediaDirectory, filename);
    response.set({
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    response.type("image/jpeg");
    createReadStream(filePath)
      .on("error", next)
      .pipe(response);
  });

  app.use("/private-media", (_request, response) => {
    response.status(401).end();
  });

  const httpServer = createHttpServer(app);
  let vite;

  if (production) {
    if (!existsSync(path.join(distributionDirectory, "index.html"))) {
      throw new Error("Production files are missing. Run npm run build first.");
    }

    app.use(express.static(distributionDirectory, { dotfiles: "deny", index: false }));
    app.use((request, response, next) => {
      if (request.method !== "GET" && request.method !== "HEAD") {
        next();
        return;
      }

      response.set("Cache-Control", "no-store");
      response.sendFile(path.join(distributionDirectory, "index.html"));
    });
  } else {
    const { createServer } = await import("vite");
    vite = await createServer({
      configFile: path.join(root, "vite.config.js"),
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const host = production ? process.env.HOST || "127.0.0.1" : "127.0.0.1";
  const port = Number(process.env.PORT) || 5173;

  httpServer.listen(port, host, () => {
    console.log(`Birthday preview running at http://127.0.0.1:${port}`);
  });

  async function stop() {
    httpServer.close();
    if (vite) await vite.close();
  }

  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

start().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
