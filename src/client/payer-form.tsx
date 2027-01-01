"use client";
import { useRouter } from "next/navigation";
import { Do } from "./account-forms";
import { Field, Form } from "./form";
import { send } from "./send";
export function PayerForm({ id, name, address, number, keep }: { id: string; name: string; address: string; number: string; /** Why this person can't delete it. */ keep?: string }) {
  const router = useRouter();
  return <><Form button="Save this payer" action={async (v) => { await send(`/api/payers/${id}`, v, "PATCH"); router.refresh(); return "Saved."; }}>
    <Field label="Name" name="name" defaultValue={name} maxLength={120} />
    <p data-part="field"><label htmlFor={`ad-${id}`}>Mailing address</label><textarea id={`ad-${id}`} name="address" rows={3} maxLength={400} defaultValue={address} /></p>
    <Field label="Your owner number with them" name="owner_no" defaultValue={number} maxLength={60} required={false} />
  </Form><div className="under">{keep ? <p><small>{keep}</small></p> : <Do path={`/api/payers/${id}`} method="DELETE" confirm={`Delete ${name}?`}>Delete payer</Do>}</div></>;
}
