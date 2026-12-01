"use client";

import { useEffect } from "react";

/**
 * Last-resort boundary: catches failures in the root layout itself.
 *
 * This replaces the entire document, so it must render its own <html> and
 * <body> — and it cannot rely on the app's fonts or theme tokens, since the
 * layout that provides them is what failed. Hence the inline stylesheet.
 */
/**
 * The design's tokens, written out: the stylesheet that defines them is part
 * of the layout that just failed. Follows the system theme, since the saved
 * theme lives in that layout too.
 */
const GLOBAL_ERROR_CSS = `
.ge{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:2rem 1rem;background:#f2f2f7;color:#000;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
.ge-box{width:100%;max-width:360px;display:flex;flex-direction:column;align-items:center;gap:20px;text-align:center}
.ge-icon{width:96px;height:96px;border-radius:50%;background:#e9e9eb;color:#6c6c70;display:flex;align-items:center;justify-content:center}
.ge-title{margin:0;font-size:22px;line-height:28px;font-weight:700}
.ge-body{margin:-14px 0 0;font-size:17px;line-height:22px;color:#6c6c70}
.ge-button{align-self:stretch;min-height:44px;border:0;border-radius:10px;background:#0066cc;color:#fff;font:inherit;font-size:17px;font-weight:600;cursor:pointer}
.ge-button:focus-visible{outline:2px solid #0066cc;outline-offset:2px}
.ge-ref{margin:0;font-size:13px;line-height:18px;color:#6c6c70}
@media (prefers-color-scheme:dark){
.ge{background:#000;color:#fff}
.ge-icon{background:#2c2c2e;color:#aeaeb2}
.ge-body,.ge-ref{color:#aeaeb2}
.ge-button{background:#0a84ff;color:#000}
.ge-button:focus-visible{outline-color:#0a84ff}
}
`;

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <head>
        <style>{GLOBAL_ERROR_CSS}</style>
      </head>
      <body className="ge">
        <main className="ge-box">
          <div className="ge-icon" aria-hidden="true">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          </div>
          <h1 className="ge-title">Source Tracker hit an error</h1>
          <p className="ge-body">
            Something failed while loading the app. Your data is safe.
          </p>
          <button type="button" onClick={reset} className="ge-button">
            Try again
          </button>
          {error.digest ? (
            <p className="ge-ref">Reference: {error.digest}</p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
