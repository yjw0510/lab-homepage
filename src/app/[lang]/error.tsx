"use client";

import { useParams } from "next/navigation";

/** Without this file a script that fails to load replaces the whole page with an English stock
 *  screen. Reloading also repairs a page left open across a deployment, whose old scripts are gone;
 *  `retry()` would ask for the same missing files again. */
export default function PageError() {
  const ko = useParams<{ lang: string }>().lang === "ko";
  return (
    <div className="mx-auto max-w-6xl px-6 py-20 sm:px-8">
      <h1 className="text-page text-foreground">
        {ko ? "페이지를 불러오지 못했습니다" : "This page could not load"}
      </h1>
      <p className="mt-4 text-body text-foreground">
        {ko ? "인터넷 연결을 확인하고 다시 시도해 주세요." : "Please check your internet connection and try again."}
      </p>
      <button type="button" onClick={() => window.location.reload()} className="link mt-2 min-h-12 text-body text-foreground">
        {ko ? "다시 시도" : "Try again"}
      </button>
    </div>
  );
}
