import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageProvider } from "./provider";

const storageRoot = path.resolve(process.cwd(), "uploads");

function resolveStorageKey(key: string) {
  if (
    !key ||
    path.isAbsolute(key) ||
    key.split(/[\\/]/).some((part) => part === ".." || part === "")
  ) {
    throw new Error("Invalid storage key.");
  }

  const resolved = path.resolve(storageRoot, key);
  if (!resolved.startsWith(`${storageRoot}${path.sep}`)) {
    throw new Error("Storage key is outside the configured storage directory.");
  }
  return resolved;
}

export const localStorageProvider: StorageProvider = {
  async save(key, content) {
    const resolved = resolveStorageKey(key);
    await mkdir(path.dirname(resolved), { recursive: true });
    await writeFile(resolved, content, { flag: "wx" });
  },

  async read(key) {
    const resolved = resolveStorageKey(key);
    try {
      return await readFile(resolved);
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return null;
      }
      throw error;
    }
  },

  async remove(key) {
    const resolved = resolveStorageKey(key);
    try {
      await rm(resolved);
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return;
      }
      throw error;
    }
  },
};

export function getStorageProvider(): StorageProvider {
  const driver = process.env.STORAGE_DRIVER ?? "local";
  if (driver !== "local") {
    throw new Error(`Storage driver "${driver}" is not configured.`);
  }
  return localStorageProvider;
}

export function getMimeTypeFromStorageKey(key: string) {
  const extension = path.extname(key).toLowerCase();
  if (extension === ".pdf") return "application/pdf";
  if (extension === ".png") return "image/png";
  if (extension === ".jpg" || extension === ".jpeg") return "image/jpeg";
  if (extension === ".webp") return "image/webp";
  return "application/octet-stream";
}
