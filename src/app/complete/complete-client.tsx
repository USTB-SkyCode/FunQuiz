"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Home, LoaderCircle, Rocket } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { postJson } from "@/lib/client-api";

type CompleteData = {
  score: number;
  totalQuestions: number;
  targetCorrect: number;
};

export default function CompleteClient({
  successMessage,
  failureMessage,
}: {
  successMessage: string;
  failureMessage: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const rid = searchParams.get("id") ?? "";

  const [result, setResult] = useState<CompleteData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!rid) {
      setErrorMessage("缺少测验标识，无法结算。");
      return;
    }

    let cancelled = false;

    const complete = async () => {
      setErrorMessage(null);
      setIsSubmitting(true);

      try {
        const data = await postJson<CompleteData, { rid: string }>(
          "/api/quiz/complete",
          { rid },
        );

        if (cancelled) {
          return;
        }

        setResult(data);
      } catch (error) {
        if (cancelled) {
          return;
        }

        const message =
          error instanceof Error ? error.message : "结算失败，请稍后重试。";
        setErrorMessage(message);
      } finally {
        if (!cancelled) {
          setIsSubmitting(false);
        }
      }
    };

    void complete();

    return () => {
      cancelled = true;
    };
  }, [rid]);

  const isPerfect = Boolean(
    result && result.totalQuestions > 0 && result.score === result.totalQuestions,
  );

  const mainText = isPerfect ? "全部通关" : "继续努力";
  const scoreText = result ? `${result.score}/${result.totalQuestions}` : "--/--";

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 items-center px-6 py-10 md:px-10 md:py-14">
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="glass w-full rounded-3xl px-7 py-10 md:px-10 md:py-14"
      >
        <div className="flex flex-col items-center text-center">
          <div className="rounded-full border border-cyan-200/30 bg-cyan-300/18 p-4">
            {isSubmitting ? (
              <LoaderCircle size={36} className="animate-spin text-cyan-100" />
            ) : isPerfect ? (
              <CheckCircle2 size={36} className="text-emerald-200" />
            ) : (
              <Rocket size={36} className="text-amber-200" />
            )}
          </div>

          <h1 className="title-font mt-6 text-4xl md:text-5xl">{isSubmitting ? "结算中" : mainText}</h1>
          <p className="title-font mt-4 text-6xl md:text-7xl">{scoreText}</p>
          {!isSubmitting && result ? (
            <p className="text-muted mt-4 text-sm md:text-base">
              {isPerfect ? successMessage : failureMessage}
            </p>
          ) : null}

          {errorMessage ? <p className="mt-4 text-sm text-rose-200">{errorMessage}</p> : null}

          <button
            type="button"
            onClick={() => router.push("/start")}
            className="title-font mt-8 inline-flex items-center gap-2 rounded-full border border-cyan-200/30 bg-cyan-300/16 px-7 py-3 text-xs tracking-[0.18em] text-cyan-100 transition hover:bg-cyan-300/28"
          >
            <Home size={14} />
            返回主页
          </button>
        </div>
      </motion.section>
    </main>
  );
}
