import { afterEach, expect, test, vi } from "vitest";
import { addDays } from "@/engine/money/month";
import { standingOf } from "@/product/letters";
import type { LetterRow } from "@/product/records";
import { db } from "@/server/db";
import { today } from "@/server/zone";
import { signUp } from "./helpers";
import { letter } from "./isolation-cases";

afterEach(() => { vi.useRealTimers(); });
const read = (id: string) => db().prepare("select * from letter where id = ?").get(id) as LetterRow;
const ready = { ownerName: "Pat Sample", ownerAddress: "12 Example Road\nGreat Bend, KS 67530", payerAddress: "100 Example Street\nWichita, KS 67202" };

// In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-14"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15"]])("%s: a letter is dated, mailed and late by the day there", async (zone, moment, day) => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(moment) });
  const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone });
  const id = await letter(p, ["2026-12"]), mail = async (mailedOn: string) => (await p.call("PUT", `/api/letters/${id}`, { mailedOn })).status; await p.ok("PATCH", `/api/letters/${id}`, ready);
  expect(read(id).dated).toBe(day);
  expect([await mail(addDays(day, 1)), await mail(addDays(day, -1)), await mail(day)]).toEqual([400, 400, 200]);

  const due = standingOf(read(id), day).due!, say = () => standingOf(read(id), today({ id: p.ws })).say, after = (n: number) => vi.setSystemTime(new Date(Date.parse(moment) + n * 86400_000)), days = (Date.parse(due) - Date.parse(day)) / 86400_000;
  after(days); expect(say()).toBe("waiting");
  after(days + 1); expect(say()).toBe("late");

  // A new zone moves no day that is saved.
  after(0);
  await p.ok("PUT", "/api/workspace/zone", { zone: day === "2027-01-15" ? "Pacific/Honolulu" : "Pacific/Auckland" });
  expect([read(id).dated, read(id).mailed_on, standingOf(read(id), day).due]).toEqual([day, day, due]);
});

test("on the last evening of a month a letter reaches back from that month", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-02-01T02:00:00Z") });
  const p = await signUp(), months = async (id: string) => JSON.parse(read(id).months) as string[];
  expect(await months(await letter(p, ["2026-01", "2027-02"]))).toEqual(["2026-01"]);
});
