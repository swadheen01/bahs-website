"use client";
import { useEffect, useRef, useState } from "react";
import { FaExternalLinkAlt, FaFilePdf } from "react-icons/fa";
import { useLanguage } from "@/lib/LanguageContext";

// Self-hosted static files (no Worker CPU), downloaded only when someone opens a PDF.
const PDFJS_BASE = "/vendor/pdfjs-4.10.38";
const MAX_PAGES = 30;

/**
 * Draws the PDF pages with PDF.js on every device. The browser's own viewer is not used because
 * phones cannot reliably show a PDF inside a page, and browsers set to "download PDFs" would
 * download the file instead of showing it.
 */
export default function PdfViewer({ url, className = "" }: { url: string; className?: string }) {
  return <PdfPages key={url} url={url} className={className} />;
}

function PdfPages({ url, className }: { url: string; className: string }) {
  const { t } = useLanguage();
  const pagesRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "done" | "error">("loading");
  const [hiddenPages, setHiddenPages] = useState(0);

  useEffect(() => {
    const container = pagesRef.current;
    if (!container) return;
    let cancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let task: any = null;

    (async () => {
      try {
        const pdfjs = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${PDFJS_BASE}/pdf.min.mjs`);
        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}/pdf.worker.min.mjs`;
        task = pdfjs.getDocument({ url, isEvalSupported: false });
        const pdf = await task.promise;
        const count = Math.min(pdf.numPages, MAX_PAGES);

        for (let n = 1; n <= count && !cancelled; n++) {
          const page = await pdf.getPage(n);
          if (cancelled) return;
          const scale = container.clientWidth / page.getViewport({ scale: 1 }).width;
          const viewport = page.getViewport({ scale: scale * Math.min(window.devicePixelRatio || 1, 2) });
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.className = "block w-full h-auto mb-2 bg-white shadow";
          container.appendChild(canvas);
          await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
          page.cleanup();
          if (n === 1 && !cancelled) setStatus("done"); // show page 1 while the rest are drawn
        }
        if (!cancelled) setHiddenPages(pdf.numPages - count);
      } catch (e) {
        if (cancelled) return;
        console.error("PDF preview failed:", e);
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      task?.destroy();
      container.replaceChildren();
    };
  }, [url]);

  return (
    <div className={`overflow-y-auto bg-gray-200 p-2 ${className}`}>
      {status === "loading" && (
        <p className="py-16 text-center text-sm text-gray-600">{t("পিডিএফ লোড হচ্ছে...", "Loading PDF...")}</p>
      )}
      {status === "error" && (
        <div className="py-12 px-6 text-center">
          <FaFilePdf size={48} className="text-red-400 mx-auto mb-4" />
          <p className="font-bold text-gray-700 mb-4">{t("পিডিএফ লোড করা যায়নি", "PDF could not be loaded")}</p>
          <OpenLink url={url} label={t("নতুন ট্যাবে খুলুন", "Open in a new tab")} />
        </div>
      )}
      <div ref={pagesRef} className={status === "error" ? "hidden" : "max-w-4xl mx-auto"} />
      {hiddenPages > 0 && (
        <div className="py-4 text-center text-sm text-gray-700">
          <p className="mb-2">{t(`আরও ${hiddenPages}টি পৃষ্ঠা আছে`, `${hiddenPages} more pages`)}</p>
          <OpenLink url={url} label={t("সম্পূর্ণ পিডিএফ খুলুন", "Open the full PDF")} />
        </div>
      )}
    </div>
  );
}

function OpenLink({ url, label }: { url: string; label: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 bg-[#051939] text-white font-bold py-2 px-4 rounded-xl text-xs"
    >
      <FaExternalLinkAlt size={11} /> {label}
    </a>
  );
}
