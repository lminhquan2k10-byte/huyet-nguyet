import { mkdir, open, readFile, rename, unlink } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const dummy = `${"0".repeat(32)}:${"0".repeat(64)}`;

export async function passwordHash(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derive(password, salt, 32)).toString("hex")}`;
}

export async function passwordMatches(password, encoded = null) {
  const [salt, hash] = (encoded ?? dummy).split(":");
  const actual = await derive(password, salt, 32);
  const expected = Buffer.from(hash, "hex");
  return Boolean(encoded) && expected.length === actual.length && timingSafeEqual(actual, expected);
}

export async function openStore(path = "data/database.json") {
  const file = resolve(path);
  const dir = dirname(file);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  let state;
  let tail = Promise.resolve();

  async function persist(next) {
    const tmp = `${file}.${randomUUID()}.tmp`;
    let fd;
    try {
      fd = await open(tmp, "wx", 0o600);
      await fd.writeFile(JSON.stringify(next, null, 2) + "\n", "utf8");
      await fd.sync();
      await fd.close();
      fd = null;
      await rename(tmp, file);
    } catch (error) {
      if (fd) await fd.close().catch(() => {});
      await unlink(tmp).catch(() => {});
      throw error;
    }
    // POSIX cho phép đồng bộ entry sau rename; một số filesystem không hỗ trợ.
    const directory = await open(dir, "r").catch(() => null);
    if (directory) {
      await directory.sync().catch(() => {});
      await directory.close().catch(() => {});
    }
  }

  try {
    state = JSON.parse(await readFile(file, "utf8"));
    if (state?.version !== 1 || !state.users || !state.handles || !Array.isArray(state.audit) ||
        Array.isArray(state.users) || Array.isArray(state.handles) ||
        typeof state.users !== "object" || typeof state.handles !== "object") {
      throw new Error("INVALID_DATABASE_SCHEMA");
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    state = { version: 1, users: {}, handles: {}, audit: [] };
    await persist(state);
  }

  return {
    read: (fn) => fn(state),
    edit(fn) {
      const work = tail.then(async () => {
        const next = structuredClone(state);
        const value = fn(next);
        if (value && typeof value.then === "function") throw new Error("ASYNC_STORE_MUTATION");
        await persist(next);
        state = next;
        return value;
      });
      tail = work.catch(() => {});
      return work;
    },
    idle: () => tail,
  };
}