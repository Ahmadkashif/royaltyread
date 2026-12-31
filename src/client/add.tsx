"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, Form } from "./form";
import { send } from "./send";

type Made = { statement: { id: string } };
export function AddStatement({ sample = true }: { sample?: boolean }) {
  const router = useRouter(), [say, setSay] = useState("");
  const add = async (file: File) => { const d = new FormData(); d.set("file", file); const s = (await send<Made>("/api/statements", d)).statement; router.push(`/app/statements/${s.id}`); return "Read. Opening it now."; };
  return (
    <>
      <Form button="Read this statement" action={async (_, f) => add(new FormData(f).get("file") as File)}>
        <Field label="Your statement" name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,.csv,.txt,.xlsx" hint="A PDF, a photo or scan, or a spreadsheet file, up to 20 MB. For a photo, lay the page flat and fill the frame. Photos can take up to half a minute." />
      </Form>
      <div className="row under">
        <button type="button" className="quiet" onClick={async () => { try { setSay(""); router.push(`/app/statements/${(await send<Made>("/api/statements", { typed: true })).statement.id}`); } catch (e) { setSay((e as Error).message); } }}>Type one in</button>
        {sample && <button type="button" className="quiet" onClick={async () => { try { setSay("Reading our made-up statement."); setSay(await add(new File([await (await fetch("/api/sample-statement")).blob()], "Made-up statement.pdf", { type: "application/pdf" }))); } catch (e) { setSay((e as Error).message); } }}>Read our made-up one</button>}
      </div>
      <p role="status">{say}</p>
    </>
  );
}
export function AddState() {
  const router = useRouter();
  return (
    <Form button="Add this file" action={async (_, f) => { const r = await send<{ leases: { name: string }[]; figures: number; skipped: { old: number } }>("/api/state", new FormData(f)); f.reset(); router.refresh(); return `Added ${r.leases.length === 1 ? r.leases[0]!.name : `${r.leases.length} leases`} with ${r.figures.toLocaleString("en-US")} monthly figures.${r.skipped.old ? " Figures before 1987 were left out, because another company owns the rights to them." : ""}`; }}>
      <Field label="Production file from the survey" name="file" type="file" accept=".txt,.csv,text/plain,text/csv" hint="The text file you saved from your lease's page." />
    </Form>
  );
}
