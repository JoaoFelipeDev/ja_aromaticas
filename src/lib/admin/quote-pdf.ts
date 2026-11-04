import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;

async function waitForCapture(node: HTMLElement) {
  if (document.fonts?.ready) await document.fonts.ready;
  await Promise.all(
    Array.from(node.querySelectorAll("img")).map((image) => {
      if (image.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        image.addEventListener("load", () => resolve(), { once: true });
        image.addEventListener("error", () => resolve(), { once: true });
      });
    }),
  );
}

export async function renderQuotePdf(node: HTMLElement) {
  await waitForCapture(node);
  const dataUrl = await toPng(node, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: "#FAF7F2",
  }).catch(() => {
    throw new Error("Não gerou o PDF. Tente de novo.");
  });
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const image = pdf.getImageProperties(dataUrl);
  const width = A4_WIDTH_MM;
  const height = (image.height * width) / image.width;
  let remaining = height;
  let offset = 0;
  pdf.addImage(dataUrl, "PNG", 0, offset, width, height);
  remaining -= A4_HEIGHT_MM;
  while (remaining > 0) {
    offset -= A4_HEIGHT_MM;
    pdf.addPage();
    pdf.addImage(dataUrl, "PNG", 0, offset, width, height);
    remaining -= A4_HEIGHT_MM;
  }
  return pdf.output("blob");
}

function downloadBlob(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 1500);
}

export function canShareQuotePdf() {
  try {
    const file = new File(["orcamento"], "orcamento.pdf", { type: "application/pdf" });
    return Boolean(navigator.share && navigator.canShare?.({ files: [file] }));
  } catch {
    return false;
  }
}

export async function sendQuotePdfOnWhatsApp({
  blob,
  filename,
  message,
}: {
  blob: Blob;
  filename: string;
  message: string;
}) {
  const file = new File([blob], filename, { type: "application/pdf" });
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: message, title: filename });
      return "shared" as const;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") throw error;
    }
  }
  downloadBlob(blob, filename);
  return "downloaded" as const;
}

export async function downloadQuotePdf(node: HTMLElement, filename: string) {
  downloadBlob(await renderQuotePdf(node), filename);
}
