"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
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

export default function StartClient({
  title,
  asciiBrand,
}: {
  title: string;
  asciiBrand: string;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recentStats, setRecentStats] = useState<RecentStatsData | null>(null);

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
          <div>
            <p className="text-xs text-cyan-100/70">近期参与人次</p>
            <p className="title-font mt-1 text-3xl text-cyan-100 md:text-4xl">
              {recentStats ? recentStats.recentParticipants : "--"}
            </p>
          </div>
          <div>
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
            className="title-font inline-flex items-center gap-3 rounded-full border border-cyan-200/35 bg-cyan-300/24 px-12 py-5 text-lg tracking-[0.2em] text-cyan-100 transition hover:-translate-y-px hover:bg-cyan-300/34 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? "启动中" : "开始挑战"}
            <ArrowRight size={20} />
          </button>
        </div>

        {errorMessage ? (
          <p className="mt-4 text-sm text-rose-200">{errorMessage}</p>
        ) : null}
      </motion.div>

    </main>
  );
}
