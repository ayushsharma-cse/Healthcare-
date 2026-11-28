"use client";

import React, { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global Root Error Boundary caught:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 text-center font-sans">
        <div className="max-w-md bg-white p-8 rounded-3xl border border-slate-200 shadow-xl">
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">System Notice</h2>
          <p className="mt-2 text-sm text-slate-600">
            {error?.message || "An application error occurred. Refreshing will restore the page."}
          </p>
          <button
            onClick={() => reset()}
            className="mt-6 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm shadow-md transition-colors"
          >
            Reload Page
          </button>
        </div>
      </body>
    </html>
  );
}
