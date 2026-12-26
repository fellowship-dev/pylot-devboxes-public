const text = value => typeof value === "string" && value.trim().length > 0;
const safePath = path => text(path) && !/[\\:\0]/.test(path) &&
  path.split("/").every(part => part && part !== "." && part !== "..");

// npm 11 prints an array, npm 12 an object keyed by package name.
// Validate every path before the caller copies even the first file.
export function parsePack(stdout) {
  let result;
  try {
    result = JSON.parse(stdout);
  } catch {
    throw new Error("Invalid JSON from npm pack --json");
  }
  const entries = Object.entries(result ?? {});
  const [key, info] = entries[0] ?? [];
  if (entries.length !== 1 || !text(info?.name) || (!Array.isArray(result) && key !== info.name) ||
      !text(info.version) || !text(info.integrity) || !Number.isSafeInteger(info.size) || info.size <= 0 ||
      !safePath(info.filename) || info.filename.includes("/") || !info.filename.endsWith(".tgz")) {
    throw new Error("Expected npm pack --json to describe one package with a tarball");
  }
  const paths = Array.isArray(info.files) ? info.files.map(file => file?.path) : [];
  if (!paths.length || paths.length !== info.entryCount || !paths.every(safePath) || new Set(paths).size !== paths.length) {
    throw new Error("Expected a complete list of distinct relative file paths from npm pack --json");
  }
  return info;
}
