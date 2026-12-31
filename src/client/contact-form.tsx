"use client";
import { Field, Form } from "./form";
import { send } from "./send";

export const ContactForm = () => (
  <Form button="Send message" action={async (v, f) => { await send("/api/contact", v); f.reset(); return "Thank you. We have your message."; }}>
    <Field label="Your name" name="name" autoComplete="name" maxLength={100} />
    <Field label="Your email" name="email" type="email" autoComplete="email" />
    <p data-part="field"><label htmlFor="c-msg">Message</label><textarea id="c-msg" name="message" rows={6} required maxLength={4000} /></p>
  </Form>
);
