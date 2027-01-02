import { assertMatch, assertEquals } from "https://esm.sh/jsr/@std/assert@1.0.19";
import { pack } from "./pack.ts";

const withTemp = async (fn: (dir: string) => Promise<void>) => {
  const dir = await Deno.makeTempDir();
  try {
    await fn(dir);
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
};

Deno.test("pack: emits file blocks with fence and lang", async () => {
  await withTemp(async (dir) => {
    await Deno.writeTextFile(`${dir}/a.ts`, "const x = 1;\n");
    const doc = await pack(dir, {});
    assertMatch(doc, /^`wek start`/);
    assertMatch(doc, /\*\*a\.ts\*\*/);
    assertMatch(doc, /```ts\nconst x = 1;\n```/);
    assertMatch(doc, /`wek end`\n$/);
  });
});

Deno.test("pack: respects .gitignore", async () => {
  await withTemp(async (dir) => {
    await Deno.writeTextFile(`${dir}/.gitignore`, "*.log\n");
    await Deno.writeTextFile(`${dir}/a.ts`, "x\n");
    await Deno.writeTextFile(`${dir}/debug.log`, "y\n");
    const doc = await pack(dir, {});
    assertMatch(doc, /\*\*a\.ts\*\*/);
    assertEquals(doc.includes("debug.log"), false);
  });
});

Deno.test("pack: include glob filters entries", async () => {
  await withTemp(async (dir) => {
    await Deno.writeTextFile(`${dir}/a.ts`, "x\n");
    await Deno.writeTextFile(`${dir}/b.md`, "y\n");
    const doc = await pack(dir, { include: ["*.ts"] });
    assertMatch(doc, /\*\*a\.ts\*\*/);
    assertEquals(doc.includes("b.md"), false);
  });
});

Deno.test("pack: exclude glob filters entries", async () => {
  await withTemp(async (dir) => {
    await Deno.writeTextFile(`${dir}/a.ts`, "x\n");
    await Deno.writeTextFile(`${dir}/b.md`, "y\n");
    const doc = await pack(dir, { exclude: ["*.md"] });
    assertMatch(doc, /\*\*a\.ts\*\*/);
    assertEquals(doc.includes("b.md"), false);
  });
});
