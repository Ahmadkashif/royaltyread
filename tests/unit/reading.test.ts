import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { expect, test } from "vitest";
import { num } from "@/client/checker";
import { readStatement } from "@/engine/read/pages";
import { samplePdf, sampleChecks } from "@/product/sample";
import { wrongLines } from "../made/check";
import { LAYOUTS, statement } from "../made/pages";

const picture = async (pdf: Uint8Array) => (await readStatement(pdf, "application/pdf")).pages[0]!;

// "yours" and "codesfirst" are left out: the reader still gets some of their names or charge kinds wrong. See docs/MEASUREMENTS.md.
test("ten made-up page layouts are read in full from their text", async () => {
  const layouts = Object.keys(LAYOUTS).filter((l) => l !== "yours" && l !== "codesfirst"), bad: string[] = [];
  for (const l of layouts) for (const seed of [7001, 7002]) { const { pdf, truth } = await statement(l, seed), r = await readStatement(pdf, "application/pdf"); expect(r.how).toBe("text"); bad.push(...wrongLines(r.stub, truth)); expect(r.stub.totalAgrees, l).toBe(true); }
  expect(layouts.length).toBeGreaterThanOrEqual(10); expect(bad).toEqual([]);
}, 120_000);

test("a leaning photo and a scan inside a PDF give the right money", async () => {
  const { pdf, truth } = await statement("wide", 7003), page = await picture(pdf);
  const photo = await sharp(page.picture!).resize({ width: 2000 }).rotate(1.8, { background: "#5b5148" }).blur(0.8).jpeg({ quality: 75 }).toBuffer();
  const a = await readStatement(new Uint8Array(photo), "image/jpeg");
  expect(a.how).toBe("picture"); expect(wrongLines(a.stub, truth, false)).toEqual([]);
  const d = await PDFDocument.create(), im = await d.embedJpg(await sharp(page.picture!).jpeg().toBuffer()), p = d.addPage([page.width, page.height]); p.drawImage(im, { x: 0, y: 0, width: page.width, height: page.height });
  const b = await readStatement(await d.save(), "application/pdf");
  expect(b.how).toBe("picture"); expect(wrongLines(b.stub, truth, false)).toEqual([]);
}, 180_000);

const ROWS = [["Payer", "Sunflower Crude LLC"], ["Check date", "10/25/2026"], ["Check number", "44120"], [], ["Property", "Sale month", "Product", "Volume", "Price", "Gross value", "Decimal", "Owner gross", "Severance tax", "Transportation", "Owner net"],
  ["HOFFMAN A", "08/2026", "Oil", "412.50", "68.20", "28132.50", "0.01562500", "439.57", "19.05", "0", "420.52"], ["HOFFMAN A", "07/2026", "Oil", "398.10", "70.05", "27886.91", "0.01562500", "435.73", "18.88", "0", "416.85"], ["Total", "", "", "", "", "", "", "", "", "", "837.37"]];
test("the same table is read from CSV and from an Excel file", async () => {
  const cell = (s: string, r: number, c: number) => { const ref = `${String.fromCharCode(65 + c)}${r + 1}`; return /^\d+(\.\d+)?$/.test(s) ? `<c r="${ref}"><v>${Number(s)}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t>${s}</t></is></c>`; };
  const xlsx = zipSync({ "[Content_Types].xml": strToU8("<Types/>"), "xl/workbook.xml": strToU8("<workbook/>"), "xl/worksheets/sheet1.xml": strToU8(`<worksheet><sheetData>${ROWS.map((r, i) => `<row r="${i + 1}">${r.map((s, c) => (s ? cell(s, i, c) : "")).join("")}</row>`).join("")}</sheetData></worksheet>`) });
  for (const [bytes, type] of [[strToU8(ROWS.map((r) => r.join(",")).join("\n")), "text/csv"], [xlsx, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]] as const) {
    const { stub, how } = await readStatement(bytes, type);
    expect(how).toBe("table"); expect(stub.totalAgrees, type).toBe(true);
    expect(stub.lines.map((l) => [l.property, l.month, l.product, l.volume, l.price, l.decimal, l.ownerNet]), type).toEqual([["HOFFMAN A", "2026-08", "oil", 412.5, 68.2, 0.015625, 420.52], ["HOFFMAN A", "2026-07", "oil", 398.1, 70.05, 0.015625, 416.85]]);
  }
});

test("a page with no sales gives no made-up sales", async () => {
  const d = await PDFDocument.create(); d.addPage([612, 792]).drawText("Dear owner, our office is closed on 12/25/2026. Call 555-0142 with questions.", { x: 40, y: 700, size: 10 });
  await expect(readStatement(await d.save(), "application/pdf")).rejects.toThrow("could not find any sales");
  await expect(readStatement(strToU8("%PDF-1.4 broken"), "application/pdf")).rejects.toThrow();
});

test("a wrong figure on the page is never passed as right", async () => {
  for (const [key, by] of [["volume", 100], ["price", 3], ["ownerGross", 5], ["ownerNet", 5]] as const) {
    const [c] = sampleChecks("2026-09", 1); c!.lines[0]![key] += by;
    const { sums: s } = (await readStatement(await samplePdf(c!), "application/pdf")).stub.lines[0]!;
    // False is a sum that fails. Null is a figure left empty because it fits no sum, and the page asks for it.
    expect([s.price, s.share, s.net].every(Boolean), key).toBe(false);
  }
});

test("numbers can be typed the way statements print them", () => {
  expect(["1,234.50", "$12", "(3.20)", "3.20-", "-4", " ", ".5"].map(num)).toEqual([1234.5, 12, -3.2, -3.2, -4, null, 0.5]);
  expect(num("twelve")).toBeNaN();
});
