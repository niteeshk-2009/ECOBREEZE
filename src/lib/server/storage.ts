import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const DEFAULT_LOCAL_DIR = path.join(
  /*turbopackIgnore: true*/ process.cwd(),
  ".ecobreeze-data"
);

export function getStateDir(): string {
  if (process.env.ECOBREEZE_STATE_DIR) {
    return process.env.ECOBREEZE_STATE_DIR;
  }
  if (process.env.VERCEL) {
    return "/tmp/ecobreeze-state";
  }
  return DEFAULT_LOCAL_DIR;
}

async function ensureStateDir(): Promise<string> {
  const dir = getStateDir();
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function readJsonFile<T>(
  fileName: string,
  fallback: T
): Promise<T> {
  try {
    const dir = await ensureStateDir();
    const raw = await fs.readFile(
      path.join(/*turbopackIgnore: true*/ dir, fileName),
      "utf8"
    );
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function writeJsonFileAtomic(
  fileName: string,
  data: unknown
): Promise<void> {
  const dir = await ensureStateDir();
  const target = path.join(/*turbopackIgnore: true*/ dir, fileName);
  const tmp = path.join(
    /*turbopackIgnore: true*/ dir,
    `.${fileName}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`
  );
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, target);
}

const mutexQueues = new Map<string, Promise<unknown>>();

function runInProcessMutex<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = mutexQueues.get(key) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  const cleanup = next.finally(() => {
    if (mutexQueues.get(key) === cleanup) {
      mutexQueues.delete(key);
    }
  });
  mutexQueues.set(key, cleanup);
  return next;
}

async function acquireFileMutex(lockFile: string, timeoutMs = 4000): Promise<void> {
  const start = Date.now();
  while (true) {
    try {
      const handle = await fs.open(lockFile, "wx");
      await handle.writeFile(
        JSON.stringify({ pid: process.pid, createdAt: Date.now() }),
        "utf8"
      );
      await handle.close();
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== "EEXIST") throw err;

      // Reclaim abandoned mutex file older than 8s
      try {
        const stat = await fs.stat(lockFile);
        if (Date.now() - stat.mtimeMs > 8000) {
          await fs.unlink(lockFile).catch(() => undefined);
          continue;
        }
      } catch {
        continue;
      }

      if (Date.now() - start > timeoutMs) {
        throw new Error("Timed out waiting for hardware state mutex.");
      }

      await new Promise((r) => setTimeout(r, 15));
    }
  }
}

/**
 * Serializes critical read-modify-write state transitions (such as acquiring or releasing
 * the single-device hardware lock) across both concurrent async handlers in this Node process
 * and parallel worker processes sharing the filesystem.
 */
export async function withExclusiveLock<T>(
  name: string,
  fn: () => Promise<T>
): Promise<T> {
  return runInProcessMutex(name, async () => {
    const dir = await ensureStateDir();
    const lockFile = path.join(/*turbopackIgnore: true*/ dir, `.${name}.mutex`);
    await acquireFileMutex(lockFile);
    try {
      return await fn();
    } finally {
      await fs.unlink(lockFile).catch(() => undefined);
    }
  });
}
