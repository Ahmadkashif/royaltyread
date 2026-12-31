import { PDFDocument, StandardFonts } from "pdf-lib";

/** Letters the printed face does not have become their plain form. */
const plain = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^\n\x20-\x7e\xa1-\xff]/g, (c) => c.normalize("NFD").replace(/[^\x20-\x7e]/g, "") || "?");
export async function letterPdf(body: string, title: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.TimesRoman), size = 11.5, line = 15.5, edge = 72, width = 612 - 2 * edge;
  doc.setTitle(title); doc.setCreator("RoyaltyRead"); doc.setProducer("RoyaltyRead");
  let page = doc.addPage([612, 792]), y = 792 - edge;
  for (const para of plain(body).split("\n")) {
    const lead = /^(\d+\. )/.exec(para)?.[1] ?? "", indent = lead ? font.widthOfTextAtSize(lead, size) : 0, rows: string[] = [];
    let row = "";
    for (const w of para.split(" ")) { const next = row ? `${row} ${w}` : w; if (row && font.widthOfTextAtSize(next, size) > width - (rows.length ? indent : 0)) { rows.push(row); row = w; } else row = next; }
    rows.push(row);
    for (const [i, r] of rows.entries()) { if (y < edge) { page = doc.addPage([612, 792]); y = 792 - edge; } if (r) page.drawText(r, { x: edge + (i ? indent : 0), y, size, font }); y -= line; }
  }
  return doc.save();
}
