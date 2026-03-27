"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";

const easeCurve = [0.22, 1, 0.36, 1] as const;

export default function AppSplash({
  children,
  iconUrl,
  asciiBrand,
}: {
  children: React.ReactNode;
  iconUrl: string;
  asciiBrand: string;
}) {
  const [progress, setProgress] = useState(4);
  const [phase, setPhase] = useState<"loading" | "expand" | "done">("loading");
  const barWidth = 12;

  useEffect(() => {
    let frameId = 0;
    let delayTimer: ReturnType<typeof setTimeout> | null = null;

    const minDuration = 1000;
    const loadingDuration = 1000;
    const stretchDelay = 120;
    const start = performance.now();

    const tick = (timestamp: number) => {
      const elapsed = timestamp - start;
      const ratio = Math.min(elapsed / loadingDuration, 1);
      setProgress(Math.round(ratio * 100));

      if (ratio >= 1) {
        const remain = Math.max(minDuration - elapsed, 0);
        delayTimer = setTimeout(() => {
          setPhase("expand");
        }, remain + stretchDelay);
        return;
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
      if (delayTimer) {
        clearTimeout(delayTimer);
      }
    };
  }, []);

  useEffect(() => {
    if (phase !== "expand") {
      return;
    }

    const timer = setTimeout(() => {
      setPhase("done");
    }, 520);

    return () => clearTimeout(timer);
  }, [phase]);

  const barStyle = useMemo(() => {
    if (phase === "expand") {
      return {
        width: "100vw",
        height: "100vh",
      };
    }

    return {
      width: `${barWidth}px`,
      height: `${Math.max(progress, 4)}%`,
    };
  }, [barWidth, phase, progress]);

  const progressTop = useMemo(() => {
    const clamped = Math.min(Math.max(progress, 4), 96);
    return `${clamped}%`;
  }, [progress]);

  return (
    <>
      <div
        className="min-h-full flex flex-col"
        style={{
          opacity: phase === "done" ? 1 : 0,
          transition: "opacity 360ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {children}
      </div>

      <AnimatePresence>
        {phase !== "done" ? (
          <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.28, ease: easeCurve } }}
            className="pointer-events-none z-1000"
            style={{ position: "fixed", inset: 0 }}
          >
            {phase === "loading" ? (
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                <div className="rounded-3xl border border-cyan-100/20 bg-cyan-200/8 p-4 backdrop-blur-sm">
                  <Image
                    src={iconUrl}
                    alt="FunQuiz icon"
                    width={152}
                    height={152}
                    priority
                    className="h-32 w-32 object-contain md:h-36 md:w-36"
                  />
                </div>
              </div>
            ) : null}

            {phase === "loading" ? (
              <div className="absolute right-6 top-6 flex flex-col items-center gap-2 text-cyan-100/85">
                {asciiBrand.split("").map((char, index) => (
                  <span
                    key={`${char}-${index}`}
                    className="title-font flex h-12 w-12 items-center justify-center rotate-90 text-5xl leading-none tracking-[0.08em]"
                  >
                    {char}
                  </span>
                ))}
              </div>
            ) : null}

            <div
              className="absolute left-0 top-0 bg-cyan-300"
              style={{
                ...barStyle,
                transition:
                  "height 160ms cubic-bezier(0.22, 1, 0.36, 1), width 520ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            />

            {phase === "loading" ? (
              <div
                className="absolute"
                style={{
                  left: `${barWidth + 8}px`,
                  top: progressTop,
                  transform: "translateY(-50%)",
                }}
              >
                <p className="title-font text-lg tracking-[0.16em] text-cyan-100">
                  {progress.toString().padStart(3, "0")}%
                </p>
              </div>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
