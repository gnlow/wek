import { assertEquals, assertRejects } from "https://esm.sh/jsr/@std/assert@1.0.19";
import { applyChanges } from "./apply.ts";
import { WekError } from "./errors.ts";

const withTemp = async (fn: (dir: string) => Promise<void>) => {
  const dir = await Deno.makeTempDir();
  try {
    await fn(dir);
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
};

const patchContent = (search: string, replace: string) =>
  `<<<<<<< SEARCH\n${search}\n=======\n${replace}\n>>>>>>> REPLACE\n`;

const exists = async (p: string) => {
  try {
    await Deno.lstat(p);
    return true;
  } catch {
    return false;
  }
};

Deno.test("applyChanges: writes whole file", async () => {
  await withTemp(async (dir) => {
    await applyChanges(dir, [{ path: "a.txt", content: "hi\n" }], false);
    assertEquals(await Deno.readTextFile(`${dir}/a.txt`), "hi\n");
  });
});

Deno.test("applyChanges: refuses existing file without force", async () => {
  await withTemp(async (dir) => {
    await Deno.writeTextFile(`${dir}/a.txt`, "old\n");
    await assertRejects(
      () => applyChanges(dir, [{ path: "a.txt", content: "new\n" }], false),
      WekError,
    );
    assertEquals(await Deno.readTextFile(`${dir}/a.txt`), "old\n");
  });
});

Deno.test("applyChanges: overwrites with force", async () => {
  await withTemp(async (dir) => {
    await Deno.writeTextFile(`${dir}/a.txt`, "old\n");
    await applyChanges(dir, [{ path: "a.txt", content: "new\n" }], true);
    assertEquals(await Deno.readTextFile(`${dir}/a.txt`), "new\n");
  });
});

Deno.test("applyChanges: applies patch to existing file", async () => {
  await withTemp(async (dir) => {
    await Deno.writeTextFile(`${dir}/a.txt`, "line1\nline2\nline3\n");
    await applyChanges(
      dir,
      [{ path: "a.txt", content: patchContent("line2", "LINE2") }],
      false,
    );
    assertEquals(await Deno.readTextFile(`${dir}/a.txt`), "line1\nLINE2\nline3\n");
  });
});

Deno.test("applyChanges: refuses patch for missing file", async () => {
  await withTemp(async (dir) => {
    await assertRejects(
      () =>
        applyChanges(
          dir,
          [{ path: "missing.txt", content: patchContent("a", "b") }],
          false,
        ),
      WekError,
    );
  });
});

Deno.test("applyChanges: refuses ambiguous patch and keeps file", async () => {
  await withTemp(async (dir) => {
    await Deno.writeTextFile(`${dir}/a.txt`, "x x\n");
    await assertRejects(
      () => applyChanges(dir, [{ path: "a.txt", content: patchContent("x", "y") }], true),
      WekError,
    );
    assertEquals(await Deno.readTextFile(`${dir}/a.txt`), "x x\n");
  });
});

Deno.test("applyChanges: atomic — no file written when one fails", async () => {
  await withTemp(async (dir) => {
    await Deno.writeTextFile(`${dir}/keep.txt`, "original\n");
    await assertRejects(
      () =>
        applyChanges(
          dir,
          [
            { path: "keep.txt", content: "changed\n" },
            { path: "missing.txt", content: patchContent("nope", "yes") },
          ],
          true,
        ),
      WekError,
    );
    assertEquals(await Deno.readTextFile(`${dir}/keep.txt`), "original\n");
    assertEquals(await exists(`${dir}/missing.txt`), false);
  });
});

Deno.test("applyChanges: refuses duplicate paths", async () => {
  await withTemp(async (dir) => {
    await assertRejects(
      () =>
        applyChanges(
          dir,
          [
            { path: "a.txt", content: "x\n" },
            { path: "a.txt", content: "y\n" },
          ],
          true,
        ),
      WekError,
    );
  });
});
