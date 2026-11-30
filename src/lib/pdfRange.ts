import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
export type PdfDoc = Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>;
export { pdfjs };

/**
 * Open a PDF of `length` bytes through a range reader: pdf.js asks only for the byte ranges it needs
 * (cross-reference table, then the pages being shown), so a 300 MB book opens without downloading it.
 */
export function openRange(length: number, read: (begin: number, end: number) => Promise<Uint8Array>) {
  const first = Math.min(length, 256 * 1024);
  return read(0, first).then((initial) => {
    const transport = new pdfjs.PDFDataRangeTransport(length, initial);
    transport.requestDataRange = (begin: number, end: number) => {
      read(begin, end).then((chunk) => transport.onDataRange(begin, chunk)).catch(() => transport.onDataRange(begin, null));
    };
    return pdfjs.getDocument({ range: transport, rangeChunkSize: 512 * 1024, disableAutoFetch: true, disableStream: true, isEvalSupported: false }).promise;
  });
}

/** Page count of a local file (read by ranges as well), or null if it is not a readable PDF. */
export async function countPages(file: File): Promise<number | null> {
  try {
    const doc = await openRange(file.size, async (b, e) => new Uint8Array(await file.slice(b, e).arrayBuffer()));
    const n = doc.numPages; void doc.destroy();
    return n;
  } catch { return null; }
}
