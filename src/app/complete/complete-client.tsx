"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, CheckCircle2, Home, LoaderCircle, Rocket } from "lucide-react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { postJson } from "@/lib/client-api";

type CompleteData = {
  score: number;
  totalQuestions: number;
  maxStreak: number;
  requiredStreak: number;
  success: boolean;
};

type ExternalResource = {
  name: string;
  qrCodeUrl: string | null;
  url: string | null;
};

export default function CompleteClient({
  successMessage,
  failureMessage,
  externalResources,
}: {
  successMessage: string;
  failureMessage: string;
  externalResources: ExternalResource[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const rid = searchParams.get("id") ?? "";

  const [result, setResult] = useState<CompleteData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [qrModalResource, setQrModalResource] = useState<ExternalResource | null>(
    null,
  );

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

  const isPerfect = Boolean(result?.success);

  const mainText = isPerfect ? "挑战成功" : "继续努力";
  const streakText = result
    ? `最高连对 ${result.maxStreak} / 目标 ${result.requiredStreak}`
    : null;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 items-center px-6 py-10 md:px-10 md:py-14">
      <div className="w-full">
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
            {!isSubmitting && streakText ? (
              <p className="text-muted mt-4 text-sm md:text-base">{streakText}</p>
            ) : null}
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

        {externalResources.length > 0 ? (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="mt-6 rounded-3xl border border-cyan-200/20 bg-slate-900/35 p-5 backdrop-blur-xl md:p-6"
          >
            <div className="grid gap-3 md:grid-cols-2">
              {externalResources.map((item) =>
                item.qrCodeUrl ? (
                  <button
                    key={`${item.name}-${item.url ?? item.qrCodeUrl ?? "resource"}`}
                    type="button"
                    onClick={() => setQrModalResource(item)}
                    className="group relative overflow-hidden rounded-2xl border border-cyan-200/20 bg-cyan-300/8 p-3 text-center transition hover:bg-cyan-300/14"
                  >
                    <div className="relative z-10 flex min-h-16 flex-col items-center justify-center gap-2">
                      <p className="text-lg font-medium text-cyan-50 md:text-xl">{item.name}</p>
                    </div>
                    <ArrowUpRight
                      size={68}
                      className="pointer-events-none absolute right-1 top-1 text-[#4f6872] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#6d8b96]"
                    />
                  </button>
                ) : item.url ? (
                  <a
                    key={`${item.name}-${item.url ?? item.qrCodeUrl ?? "resource"}`}
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group relative overflow-hidden rounded-2xl border border-cyan-200/20 bg-cyan-300/8 p-3 text-center transition hover:bg-cyan-300/14"
                  >
                    <div className="relative z-10 flex min-h-16 flex-col items-center justify-center gap-2">
                      <p className="text-lg font-medium text-cyan-50 md:text-xl">{item.name}</p>
                    </div>
                    <ArrowUpRight
                      size={68}
                      className="pointer-events-none absolute right-1 top-1 text-[#4f6872] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#6d8b96]"
                    />
                  </a>
                ) : (
                  <div
                    key={`${item.name}-${item.url ?? item.qrCodeUrl ?? "resource"}`}
                    className="rounded-2xl border border-cyan-200/20 bg-cyan-300/8 p-3 text-center"
                  >
                    <div className="flex min-h-16 flex-col items-center justify-center gap-2">
                      <p className="text-lg font-medium text-cyan-50 md:text-xl">{item.name}</p>
                    </div>
                  </div>
                ),
              )}
            </div>
          </motion.section>
        ) : null}
      </div>

      {qrModalResource?.qrCodeUrl ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/72 px-6 backdrop-blur-sm"
          onClick={() => setQrModalResource(null)}
        >
          <div
            className="double-flash w-full max-w-sm rounded-3xl border border-cyan-200/25 bg-slate-900/95 p-6 text-center"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="title-font text-lg text-cyan-50 md:text-xl">{qrModalResource.name}</p>

            <div className="mt-4 flex justify-center">
              <Image
                src={qrModalResource.qrCodeUrl}
                alt={`${qrModalResource.name} qr code`}
                width={220}
                height={220}
                className="rounded-2xl border border-cyan-100/20 bg-white p-2"
              />
            </div>

            <p className="mt-4 text-sm text-cyan-100/85">长按图片扫码</p>

            <button
              type="button"
              onClick={() => setQrModalResource(null)}
              className="title-font mt-6 inline-flex rounded-full border border-cyan-200/30 px-6 py-2 text-xs tracking-[0.16em] text-cyan-100 transition hover:bg-cyan-300/16"
            >
              关闭
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
