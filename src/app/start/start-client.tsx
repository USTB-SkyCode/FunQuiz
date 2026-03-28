"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, Play } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { getJson, postWithoutBody } from "@/lib/client-api";

type StartQuizData = {
  rid: string;
};

type RecentStatsData = {
  recentParticipants: number;
  recentSuccesses: number;
};

type ExternalResource = {
  name: string;
  qrCodeUrl: string | null;
  url: string | null;
};

export default function StartClient({
  title,
  asciiBrand,
  externalResources,
}: {
  title: string;
  asciiBrand: string;
  externalResources: ExternalResource[];
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recentStats, setRecentStats] = useState<RecentStatsData | null>(null);
  const [qrModalResource, setQrModalResource] = useState<ExternalResource | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;

    const loadRecentStats = async () => {
      try {
        const data = await getJson<RecentStatsData>("/api/stats/recent");
        if (!cancelled) {
          setRecentStats(data);
        }
      } catch {
        if (!cancelled) {
          setRecentStats(null);
        }
      }
    };

    void loadRecentStats();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const qrUrls = externalResources
      .map((item) => item.qrCodeUrl)
      .filter((url): url is string => Boolean(url));

    const preloadedImages: HTMLImageElement[] = [];
    for (const url of qrUrls) {
      const image = new window.Image();
      image.decoding = "async";
      image.src = url;
      preloadedImages.push(image);
    }

    return () => {
      for (const image of preloadedImages) {
        image.src = "";
      }
    };
  }, [externalResources]);

  const handleStart = async () => {
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const data = await postWithoutBody<StartQuizData>("/api/quiz/start");
      router.push(`/quiz?id=${data.rid}`);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "启动测验失败，请稍后重试";
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-10 md:px-10 md:py-16">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="glass glow-ring animated-float relative overflow-hidden rounded-3xl px-8 py-10 md:px-12 md:py-14"
      >
        <div className="pointer-events-none absolute -top-16 right-8 h-40 w-40 rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-12 h-52 w-52 rounded-full bg-emerald-300/20 blur-3xl" />

        <p className="title-font text-xs tracking-[0.28em] text-cyan-300">
          {asciiBrand}
        </p>
        <h1 className="mt-3 text-4xl leading-tight md:text-6xl">{title}</h1>

        <div className="mt-6 grid grid-cols-2 gap-6 md:max-w-md">
          <div className="text-center">
            <p className="text-xs text-cyan-100/70">近期参与人次</p>
            <p className="title-font mt-1 text-3xl text-cyan-100 md:text-4xl">
              {recentStats ? recentStats.recentParticipants : "--"}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-cyan-100/70">近期挑战成功人次</p>
            <p className="title-font mt-1 text-3xl text-cyan-100 md:text-4xl">
              {recentStats ? recentStats.recentSuccesses : "--"}
            </p>
          </div>
        </div>

        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={handleStart}
            disabled={isLoading}
            className="title-font inline-flex items-center gap-3 rounded-full border border-cyan-100/45 bg-cyan-300/34 px-12 py-5 text-lg font-semibold tracking-[0.2em] text-cyan-50 transition hover:-translate-y-px hover:bg-cyan-300/42 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? "启动中" : "开始挑战"}
            <Play size={20} className="text-cyan-50" />
          </button>
        </div>

        {errorMessage ? (
          <p className="mt-4 text-center text-sm text-rose-200">{errorMessage}</p>
        ) : null}
      </motion.div>

      {externalResources.length > 0 ? (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08 }}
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
