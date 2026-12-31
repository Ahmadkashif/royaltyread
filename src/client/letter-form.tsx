"use client";
import { useRouter } from "next/navigation";
import { Field, Form } from "./form";
import { send } from "./send";

type Option = { value: string; label: string };
export function LetterForm({ id, owner, payerAddress, dated, note, asks, chosen, months, options }: { id: string; owner: { name: string; address: string }; payerAddress: string; dated: string; note: string; asks: string[]; chosen: string[]; months: Option[]; options: Option[] }) {
  const router = useRouter();
  return (
    <Form button="Save and update the letter" action={async (v, f) => { const d = new FormData(f); await send(`/api/letters/${id}`, { ...v, asks: d.getAll("asks"), months: d.getAll("months") }, "PATCH"); router.refresh(); return "Saved. The letter is up to date."; }}>
      <Field label="Your name" name="ownerName" defaultValue={owner.name} maxLength={120} autoComplete="name" />
      <Area label="Your mailing address" name="ownerAddress" value={owner.address} />
      <Area label="The payer's mailing address" name="payerAddress" value={payerAddress} hint="It is usually on the check or at the top of the statement." />
      <Field label="Date on the letter" name="dated" type="date" defaultValue={dated} />
      <fieldset><legend>Ask for</legend>{options.map((o) => <label className="tick" key={o.value}><input type="checkbox" name="asks" value={o.value} defaultChecked={asks.includes(o.value)} />{o.label}</label>)}</fieldset>
      <fieldset><legend>For these months of sale</legend><div className="fields">{months.map((m) => <label className="tick" key={m.value}><input type="checkbox" name="months" value={m.value} defaultChecked={chosen.includes(m.value)} />{m.label}</label>)}</div></fieldset>
      <Area label="Anything to add" name="note" value={note} max={1500} required={false} hint="Optional. Keep it to facts and questions." />
    </Form>
  );
}
function Area({ label, name, value, hint, max = 400, required = true }: { label: string; name: string; value: string; hint?: string; max?: number; required?: boolean }) {
  return <p data-part="field"><label htmlFor={`a-${name}`}>{label}</label><textarea id={`a-${name}`} name={name} rows={3} maxLength={max} defaultValue={value} required={required} aria-describedby={hint && `a-${name}-hint`} />{hint && <small id={`a-${name}-hint`}>{hint}</small>}</p>;
}
export function DatesForm({ id, mailed, received, answered, tracking, note }: { id: string; mailed: string | null; received: string | null; answered: string | null; tracking: string; note: string }) {
  const router = useRouter();
  return (
    <Form button={mailed ? "Save dates" : "Record the mailing"} action={async (v) => { if (!mailed && !v.mailedOn) throw new Error("Choose the day you mailed it."); await send(`/api/letters/${id}`, { mailedOn: v.mailedOn || null, tracking: v.tracking, ...(mailed ? { receivedOn: v.receivedOn || null, answeredOn: v.answeredOn || null, answerNote: v.answerNote } : {}) }, "PUT"); router.refresh(); return "Saved."; }}>
      <Field label="Mailed on" name="mailedOn" type="date" defaultValue={mailed ?? ""} required={!mailed} hint={mailed ? "Empty this to take it back." : undefined} />
      <Field label="Certified mail number" name="tracking" defaultValue={tracking} maxLength={60} required={false} />
      {mailed && <><Field label="Arrived on" name="receivedOn" type="date" defaultValue={received ?? ""} required={false} hint="From the return receipt. The 60 days count from here." /><Field label="Answered on" name="answeredOn" type="date" defaultValue={answered ?? ""} required={false} /><Area label="What they said" name="answerNote" value={note} max={2000} required={false} /></>}
    </Form>
  );
}
