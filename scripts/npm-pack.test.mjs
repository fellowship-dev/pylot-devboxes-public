import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parsePack } from "./npm-pack.mjs";

const name = "@example/lib";
const info = { name, version: "1.0.0", filename: "example-lib-1.0.0.tgz", size: 123, integrity: "sha512-example",
  entryCount: 1, files: [{ path: "package.json" }] };

test("one package in npm 11 and npm 12 pack output", () => {
  for (const value of [[info], { [name]: info }]) {
    assert.deepEqual(parsePack(JSON.stringify(value)), info);
  }
});

test("reject unknown, ambiguous or incomplete pack output before using any paths", () => {
  assert.throws(() => parsePack("invalid"), /npm pack/);
  for (const value of [null, [], {}, info, [info, info], { [name]: info, extra: info },
    { other: info }, [null], { [name]: null }, [{ ...info, files: [] }], [{ ...info, files: {} }],
    ...["../out.tgz", "dir/out.tgz", "dir\\out.tgz", "file.zip"].map(filename => [{ ...info, filename }]),
    [{ ...info, version: undefined }], [{ ...info, size: "123" }],
    [{ ...info, integrity: "" }], [{ ...info, entryCount: 2 }],
    [{ ...info, entryCount: 2, files: [...info.files, ...info.files] }],
    ...[null, {}, { path: "" }, { path: "/file" }, { path: "dist/../file" }, { path: "a\\b" }]
      .map(entry => [{ ...info, entryCount: 2, files: [...info.files, entry] }])]) {
    assert.throws(() => parsePack(JSON.stringify(value)), /npm pack/);
  }
});

test("read the installed npm's dry run and actual tarball", t => {
  const cwd = mkdtempSync(join(tmpdir(), "pack-test-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ name, version: info.version }));
  for (const dry of [true, false]) {
    const args = dry ? ["--dry-run", "--ignore-scripts"] : ["--pack-destination", cwd];
    const result = parsePack(execFileSync("npm", ["pack", "--json", ...args], { cwd, encoding: "utf8" }));
    assert.equal(result.name, name);
    assert.deepEqual(result.files.map(file => file.path), ["package.json"]);
    assert.equal(existsSync(join(cwd, result.filename)), !dry);
  }
});
