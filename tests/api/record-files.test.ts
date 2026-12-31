import { expect, test } from "vitest";
import { sampleChecks, samplePdf } from "@/product/sample";
import { db } from "@/server/db";
import { join, signUp, upload } from "./helpers";

test("a member can't delete the file or a page picture of a saved statement", async () => {
  const o = await signUp(), m = await join(o), c = sampleChecks("2026-09")[0]!;
  const { statement } = await o.ok("POST", "/api/statements", upload("check.pdf", Buffer.from(await samplePdf(c)), "application/pdf")), url = `/api/statements/${statement.id}`;
  await o.ok("PUT", url, (await o.ok("GET", url)).draft);
  expect((await o.ok("GET", url)).state).not.toBe("draft");
  const row = db().prepare("select file_id, pages from statement where id = ?").get(statement.id) as { file_id: string; pages: string };
  const files = [row.file_id, ...(JSON.parse(row.pages) as { file: string | null }[]).map((p) => p.file)].filter((x) => x !== null);
  expect(files.length).toBeGreaterThan(1);
  for (const id of files) {
    expect((await m.call("DELETE", `/api/files/${id}`)).status).toBe(409);
    expect((await o.get(`/api/files/${id}`)).status).toBe(200);
  }
  await o.ok("DELETE", url);
  expect((await o.get(`/api/files/${row.file_id}`)).status).toBe(404);
});
