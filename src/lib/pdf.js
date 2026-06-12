import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

function dataUrlToBytes(dataUrl) {
  const base64Value = dataUrl.split(",")[1];
  const binaryValue = window.atob(base64Value);
  const bytes = new Uint8Array(binaryValue.length);

  for (let index = 0; index < binaryValue.length; index += 1) {
    bytes[index] = binaryValue.charCodeAt(index);
  }

  return bytes;
}

function downloadBlob(blob, fileName) {
  const downloadUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = downloadUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(downloadUrl);
}

export async function downloadSignedPdf(documentRecord) {
  const pdfDocument = await PDFDocument.create();
  const page = pdfDocument.addPage([595, 842]);
  const titleFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const bodyFont = await pdfDocument.embedFont(StandardFonts.Helvetica);
  const signature = documentRecord.signature;
  const generatedAt = new Date().toLocaleString();

  page.drawRectangle({
    x: 32,
    y: 32,
    width: 531,
    height: 778,
    borderColor: rgb(0.86, 0.83, 0.73),
    borderWidth: 1.5,
    color: rgb(1, 0.99, 0.97)
  });

  page.drawText("Document Signature Certificate", {
    x: 48,
    y: 770,
    size: 22,
    font: titleFont,
    color: rgb(0.13, 0.16, 0.22)
  });

  page.drawText(`Title: ${documentRecord.title}`, {
    x: 48,
    y: 734,
    size: 12,
    font: bodyFont,
    color: rgb(0.2, 0.2, 0.24)
  });

  page.drawText(`Recipient: ${documentRecord.recipientEmail || "Not specified"}`, {
    x: 48,
    y: 714,
    size: 12,
    font: bodyFont,
    color: rgb(0.2, 0.2, 0.24)
  });

  page.drawText(`Status: ${documentRecord.status}`, {
    x: 48,
    y: 694,
    size: 12,
    font: bodyFont,
    color: rgb(0.2, 0.2, 0.24)
  });

  page.drawText(`Completed: ${generatedAt}`, {
    x: 48,
    y: 674,
    size: 12,
    font: bodyFont,
    color: rgb(0.2, 0.2, 0.24)
  });

  page.drawText("Signer evidence", {
    x: 48,
    y: 640,
    size: 16,
    font: titleFont,
    color: rgb(0.13, 0.16, 0.22)
  });

  page.drawText(`Signed by: ${signature?.displayValue || signature?.signerName || "Unknown signer"}`, {
    x: 48,
    y: 614,
    size: 12,
    font: bodyFont,
    color: rgb(0.2, 0.2, 0.24)
  });

  page.drawText(`Email: ${signature?.signerEmail || documentRecord.recipientEmail || "Not specified"}`, {
    x: 48,
    y: 594,
    size: 12,
    font: bodyFont,
    color: rgb(0.2, 0.2, 0.24)
  });

  page.drawText(`Signature method: ${signature?.method || "not recorded"}`, {
    x: 48,
    y: 574,
    size: 12,
    font: bodyFont,
    color: rgb(0.2, 0.2, 0.24)
  });

  page.drawText("Audit trail", {
    x: 48,
    y: 538,
    size: 16,
    font: titleFont,
    color: rgb(0.13, 0.16, 0.22)
  });

  const auditTrail = (documentRecord.auditTrail || []).slice(0, 5);
  let currentY = 512;

  auditTrail.forEach((entry) => {
    page.drawText(`• ${entry.action}: ${entry.note}`, {
      x: 52,
      y: currentY,
      size: 10.5,
      font: bodyFont,
      color: rgb(0.26, 0.26, 0.3)
    });
    currentY -= 18;
  });

  if (signature?.method === "draw" && signature?.dataUrl) {
    const imageBytes = dataUrlToBytes(signature.dataUrl);
    const image = await pdfDocument.embedPng(imageBytes);
    const dimensions = image.scaleToFit(180, 80);

    page.drawText("Captured signature", {
      x: 48,
      y: 370,
      size: 16,
      font: titleFont,
      color: rgb(0.13, 0.16, 0.22)
    });

    page.drawImage(image, {
      x: 48,
      y: 270,
      width: dimensions.width,
      height: dimensions.height
    });
  } else if (signature?.method === "upload" && signature?.dataUrl) {
    const imageBytes = dataUrlToBytes(signature.dataUrl);
    const image = signature.dataUrl.startsWith("data:image/png")
      ? await pdfDocument.embedPng(imageBytes)
      : await pdfDocument.embedJpg(imageBytes);
    const dimensions = image.scaleToFit(180, 80);

    page.drawText("Uploaded signature", {
      x: 48,
      y: 370,
      size: 16,
      font: titleFont,
      color: rgb(0.13, 0.16, 0.22)
    });

    page.drawImage(image, {
      x: 48,
      y: 270,
      width: dimensions.width,
      height: dimensions.height
    });
  } else {
    page.drawText("Typed signature", {
      x: 48,
      y: 370,
      size: 16,
      font: titleFont,
      color: rgb(0.13, 0.16, 0.22)
    });

    page.drawText(signature?.displayValue || signature?.signerName || "Electronically signed", {
      x: 48,
      y: 326,
      size: 22,
      font: titleFont,
      color: rgb(0.1, 0.12, 0.16)
    });
  }

  const pdfBytes = await pdfDocument.save();
  const fileName = `${documentRecord.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-signed.pdf`;

  downloadBlob(new Blob([pdfBytes], { type: "application/pdf" }), fileName);
}