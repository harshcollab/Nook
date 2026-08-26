import { jsPDF } from "jspdf";
import { tagQrDataUrl } from "@/lib/nayuki-qr";

export async function downloadQrPdf(ids: string[], heading = "Nook tags") {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const cols = 4;
  const rows = 5;
  const perPage = cols * rows;
  const cellW = 48;
  const cellH = 52;
  const originX = 12;
  const originY = 18;

  ids.forEach((id, index) => {
    if (index > 0 && index % perPage === 0) doc.addPage();
    const slot = index % perPage;
    const col = slot % cols;
    const row = Math.floor(slot / cols);
    const x = originX + col * cellW;
    const y = originY + row * cellH;
    if (slot === 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text(heading, originX, 12);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text("Stick one per pack. Each code is unique.", originX, 16);
    }
    const png = tagQrDataUrl(id, 280);
    doc.addImage(png, "PNG", x, y, 32, 32);
    doc.setFontSize(8);
    doc.text(id, x + 16, y + 38, { align: "center" });
  });

  doc.save(`nook-tags-${ids.length}.pdf`);
}
