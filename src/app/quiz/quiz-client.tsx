"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  CircleAlert,
  CircleX,
  CornerDownRight,
  Flame,
  Forward,
  ListChecks,
  MousePointerClick,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { postJson } from "@/lib/client-api";
import type { QuizQuestion } from "@/lib/types";

type QuizData = {
  rid: string;
  questions: QuizQuestion[];
  totalQuestions: number;
  requiredStreak: number;
};

type GetQuizData = {
  rid: string;
  questions: Array<QuizQuestion & { answer: number | null }>;
  questionIndex: number;
  remainingSkips: number;
  currentStreak: number;
  requiredStreak: number;
  remainingQuestions: number;
  successAchieved: boolean;
};

const quizGetInflight = new Map<string, Promise<GetQuizData>>();
const quizGetCache = new Map<string, GetQuizData>();

const invalidateQuizGetCache = (rid: string) => {
  quizGetCache.delete(rid);
  quizGetInflight.delete(rid);
};

const getQuizOnce = (rid: string) => {
  const cached = quizGetCache.get(rid);
  if (cached) {
    return Promise.resolve(cached);
  }

  const inflight = quizGetInflight.get(rid);
  if (inflight) {
    return inflight;
  }

  const task = postJson<GetQuizData, { rid: string }>("/api/quiz/get", { rid })
    .then((data) => {
      quizGetCache.set(rid, data);
      return data;
    })
    .finally(() => {
      quizGetInflight.delete(rid);
    });

  quizGetInflight.set(rid, task);
  return task;
};

type SubmitResult = {
  correct: boolean;
  skipped: boolean;
  correctOptionIndex: number | null;
  appendix: string;
  stats: {
    totalAttempts: number;
    correctRatePercent: number;
    beatPercent: number;
  } | null;
  remainingSkips: number;
  currentStreak: number;
  requiredStreak: number;
  remainingQuestions: number;
  successAchieved: boolean;
};

export default function QuizClient({ asciiBrand }: { asciiBrand: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<SubmitResult | null>(null);
  const [answeredQids, setAnsweredQids] = useState<Set<number>>(new Set());
  const [remainingSkips, setRemainingSkips] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [remainingQuestions, setRemainingQuestions] = useState(0);
  const [flashState, setFlashState] = useState({
    feedback: false,
    appendix: false,
    next: false,
  });

  const rid = searchParams.get("id") ?? "";

  useEffect(() => {
    if (!rid) {
      setLoadError("缺少测验标识，请从开始页重新进入。");
      return;
    }

    let cancelled = false;

    const loadQuiz = async () => {
      try {
        const data = await getQuizOnce(rid);

        if (cancelled) {
          return;
        }

        if (data.questionIndex >= data.questions.length) {
          router.push(`/complete?id=${rid}`);
          return;
        }

        const answeredSet = new Set(
          data.questions.filter((item) => item.answer !== null).map((item) => item.qid),
        );

        setAnsweredQids(answeredSet);
        setCurrentIndex(
          Math.min(Math.max(data.questionIndex, 0), data.questions.length - 1),
        );
        setQuiz({
          rid: data.rid,
          totalQuestions: data.questions.length,
          requiredStreak: data.requiredStreak,
          questions: data.questions.map((item) => ({
            qid: item.qid,
            text: item.text,
            attachment: item.attachment,
            options: item.options,
          })),
        });
        setRemainingSkips(data.remainingSkips);
        setCurrentStreak(data.currentStreak);
        setRemainingQuestions(data.remainingQuestions);
      } catch (error) {
        if (cancelled) {
          return;
        }

        const message =
          error instanceof Error ? error.message : "测验加载失败，请稍后重试。";
        setLoadError(message);
      }
    };

    void loadQuiz();

    return () => {
      cancelled = true;
    };
  }, [rid, router]);

  useEffect(() => {
    if (!quiz) {
      return;
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [quiz, currentIndex]);

  useEffect(() => {
    if (!feedback) {
      return;
    }

    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "smooth",
    });
  }, [feedback]);

  useEffect(() => {
    if (!feedback) {
      setFlashState({ feedback: false, appendix: false, next: false });
      return;
    }

    setFlashState({ feedback: true, appendix: true, next: true });
  }, [feedback]);

  const question = useMemo(() => {
    if (!quiz) {
      return null;
    }

    return quiz.questions[currentIndex] ?? null;
  }, [quiz, currentIndex]);

  const streakProgress = quiz
    ? Math.min(currentStreak / Math.max(quiz.requiredStreak, 1), 1)
    : 0;
  const remainingProgress = quiz
    ? Math.min(
        (quiz.totalQuestions - remainingQuestions) / Math.max(quiz.totalQuestions, 1),
        1,
      )
    : 0;

  const handleSubmit = async () => {
    if (!quiz || !question || selectedIndex === null) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await postJson<
        SubmitResult,
        { rid: string; qid: number; answer: number }
      >("/api/quiz/submit", {
        rid: quiz.rid,
        qid: question.qid,
        answer: selectedIndex,
      });

      invalidateQuizGetCache(quiz.rid);

      setFeedback(result);
      setRemainingSkips(result.remainingSkips);
      setCurrentStreak(result.currentStreak);
      setRemainingQuestions(result.remainingQuestions);
      setAnsweredQids((prev) => new Set(prev).add(question.qid));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "提交失败，请稍后重试。";
      setLoadError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSkip = async () => {
    if (!quiz || !question || isSubmitting || feedback || remainingSkips <= 0) {
      return;
    }

    setIsSubmitting(true);
    setSelectedIndex(null);
    try {
      const result = await postJson<
        SubmitResult,
        { rid: string; qid: number; answer: number }
      >("/api/quiz/submit", {
        rid: quiz.rid,
        qid: question.qid,
        answer: -1,
      });

      invalidateQuizGetCache(quiz.rid);

      setFeedback(result);
      setRemainingSkips(result.remainingSkips);
      setCurrentStreak(result.currentStreak);
      setRemainingQuestions(result.remainingQuestions);
      setAnsweredQids((prev) => new Set(prev).add(question.qid));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "跳过失败，请稍后重试。";
      setLoadError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = () => {
    if (!quiz) {
      return;
    }

    if (feedback?.successAchieved) {
      router.push(`/complete?id=${quiz.rid}`);
      return;
    }

    const isLast = currentIndex >= quiz.questions.length - 1;
    if (isLast) {
      router.push(`/complete?id=${quiz.rid}`);
      return;
    }

    setCurrentIndex((prev) => prev + 1);
    setSelectedIndex(null);
    setFeedback(null);
    setLoadError(null);
  };

  if (!quiz || !question) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-6 py-14">
        <div className="glass w-full max-w-xl rounded-3xl px-7 py-8">
          <p className="title-font text-xl">测验加载中</p>
          <p className="text-muted mt-3 text-sm">{loadError ?? "正在准备你的题目..."}</p>
          <button
            type="button"
            onClick={() => router.push("/start")}
            className="mt-6 rounded-full border border-cyan-200/25 px-5 py-2 text-sm text-cyan-100 hover:bg-cyan-300/15"
          >
            返回开始页
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-8 md:px-10 md:py-12">
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="glass mb-6 rounded-2xl px-5 py-4 md:px-7"
      >
        <div>
          <p className="title-font text-xs tracking-[0.28em] text-cyan-300">{asciiBrand}</p>
          <h1 className="title-font mt-1 text-2xl">实时问答挑战</h1>
        </div>

        <p className="text-muted mt-3 text-xs md:text-sm">
          问答一共 {quiz.totalQuestions} 道单选题，连续答对 {quiz.requiredStreak} 道即为成功。
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="relative overflow-hidden rounded-full border border-cyan-200/25 bg-cyan-300/10 px-3 py-1">
            <div
              className="progress-fill-emerald pointer-events-none absolute inset-y-0 left-0 rounded-l-full transition-[width] duration-500 ease-out"
              style={{ width: `${streakProgress * 100}%` }}
            />
            <div className="relative z-10 inline-flex items-center gap-2 text-xs text-cyan-100 md:text-sm">
              <Flame size={14} />
              <span>连对</span>
              <span className="title-font text-sm tracking-[0.12em] text-cyan-50 md:text-base">
                {currentStreak} / {quiz.requiredStreak}
              </span>
            </div>
          </div>
          <div className="relative overflow-hidden rounded-full border border-cyan-200/25 bg-cyan-300/10 px-3 py-1">
            <div
              className="progress-fill-cyan pointer-events-none absolute inset-y-0 left-0 rounded-l-full transition-[width] duration-500 ease-out"
              style={{ width: `${remainingProgress * 100}%` }}
            />
            <div className="relative z-10 inline-flex items-center gap-2 text-xs text-cyan-100 md:text-sm">
              <ListChecks size={14} />
              <span>剩余题目</span>
              <span className="title-font text-sm tracking-[0.12em] text-cyan-50 md:text-base">
                {remainingQuestions}
              </span>
            </div>
          </div>
        </div>

      </motion.header>

      <AnimatePresence mode="wait">
        <motion.section
          key={question.qid}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.35 }}
          className="glass rounded-3xl px-6 py-7 md:px-10 md:py-9"
        >
          <h2 className="text-xl leading-relaxed md:text-3xl">{question.text}</h2>

          {question.attachment ? (
            <div className="mt-6 overflow-hidden rounded-2xl border border-cyan-200/25">
              {/* External attachment URLs are user-provided and may vary, so we keep raw img rendering. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={question.attachment}
                alt="question attachment"
                className="max-h-80 w-full object-cover"
              />
            </div>
          ) : null}

          <div className="mt-6 grid gap-3">
            {question.options.map((option) => {
              const isSelected = selectedIndex === option.index;
              const isLocked =
                isSubmitting || feedback !== null || answeredQids.has(question.qid);
              const isCorrectOption =
                feedback !== null && feedback.correctOptionIndex === option.index;
              const isWrongSelectedOption =
                feedback !== null && !feedback.skipped && isSelected && feedback.correctOptionIndex !== option.index;
              const isSubmittedOption = isCorrectOption || isWrongSelectedOption;
              const shouldShowPanel = isSelected || isCorrectOption;

              const optionToneClass = isCorrectOption
                ? "border-emerald-200/60 bg-emerald-300/16"
                : isWrongSelectedOption
                  ? "border-rose-200/55 bg-rose-300/14"
                  : isSelected
                    ? "border-cyan-200/60 bg-cyan-300/20"
                    : "border-white/15 bg-white/5 hover:border-cyan-200/45 hover:bg-cyan-300/12";

              return (
                <button
                  key={option.index}
                  type="button"
                  disabled={isLocked}
                  onClick={() => setSelectedIndex(option.index)}
                  className={`group relative overflow-hidden rounded-2xl border px-4 py-3 text-left transition md:px-5 md:py-4 ${optionToneClass} ${
                    isLocked ? "cursor-not-allowed opacity-85" : "cursor-pointer"
                  }`}
                >
                  <span
                    className={`relative z-10 block pr-24 text-sm leading-relaxed transition md:text-base ${
                      isSelected || isCorrectOption
                        ? "font-medium text-cyan-50"
                        : "text-slate-100"
                    }`}
                  >
                    {option.text}
                  </span>

                  {shouldShowPanel ? (
                    <span
                      key={
                        isSubmittedOption
                          ? isCorrectOption
                            ? `correct-${option.index}`
                            : `wrong-${option.index}`
                          : `confirm-${option.index}`
                      }
                      onClick={(event) => {
                        if (feedback) {
                          return;
                        }

                        event.stopPropagation();
                        void handleSubmit();
                      }}
                      role={feedback ? undefined : "button"}
                      className={`${isSubmittedOption ? "" : "double-flash"} absolute inset-y-0 right-0 z-20 flex w-22 items-center justify-center gap-1.5 border-l text-sm font-semibold md:w-28 md:text-base ${
                        isSubmittedOption
                          ? isCorrectOption
                            ? "border-emerald-100/35 bg-emerald-300/33 text-emerald-50"
                            : "border-rose-100/35 bg-rose-300/30 text-rose-50"
                          : "border-cyan-100/35 bg-cyan-300/30 text-cyan-50"
                      }`}
                    >
                      {isSubmittedOption ? (
                        isCorrectOption ? (
                          <CheckCircle2 size={16} />
                        ) : (
                          <CircleX size={16} />
                        )
                      ) : (
                        <MousePointerClick size={16} />
                      )}
                      {isSubmittedOption ? (isCorrectOption ? "正确" : "错误") : "确认"}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {!feedback && remainingSkips > 0 ? (
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleSkip}
                disabled={isSubmitting}
                className="title-font inline-flex items-center gap-1.5 rounded-full border border-cyan-200/30 px-4 py-2 text-xs tracking-[0.12em] text-cyan-100 transition hover:bg-cyan-300/15 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Forward size={14} />
                跳过（剩余 {remainingSkips}）
              </button>
            </div>
          ) : null}

          {loadError ? (
            <p className="mt-4 inline-flex items-center gap-2 text-sm text-rose-200">
              <CircleAlert size={14} />
              {loadError}
            </p>
          ) : null}

          {feedback?.skipped ? (
            <div
              className={`${flashState.feedback ? "double-flash" : ""} mt-6 rounded-2xl border border-amber-200/25 bg-amber-300/10 px-4 py-4`}
            >
              <p className="title-font inline-flex items-center gap-2 text-sm text-amber-100 md:text-base">
                <Forward size={16} />
                已跳过本题
              </p>
              <p className="mt-2 text-sm text-amber-100/90 md:text-base">正确答案已标注在上方选项中</p>
            </div>
          ) : null}

          {feedback?.correct ? (
            <div
              className={`${flashState.feedback ? "double-flash" : ""} mt-6 rounded-2xl border border-cyan-200/25 bg-cyan-300/10 px-4 py-4`}
            >
              <p className="title-font inline-flex items-center gap-2 text-sm text-cyan-100 md:text-base">
                <CheckCircle2 size={16} />
                回答正确
              </p>
              {feedback.stats ? (
                <p className="mt-2 text-sm text-cyan-100/90 md:text-base">
                  你击败了 {feedback.stats.beatPercent.toFixed(1)}% 的选手~
                </p>
              ) : null}
            </div>
          ) : null}

          {feedback?.appendix ? (
            <p
              className={`${flashState.appendix ? "double-flash" : ""} mt-4 text-center text-sm leading-relaxed text-slate-100 md:text-base`}
            >
              {feedback.appendix}
            </p>
          ) : null}

          {feedback ? (
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={handleNext}
                className={`${flashState.next ? "double-flash" : ""} title-font inline-flex items-center gap-2 rounded-full border border-cyan-200/30 px-6 py-2.5 text-xs tracking-[0.18em] text-cyan-100 transition hover:bg-cyan-300/15`}
              >
                <CornerDownRight size={14} />
                {feedback.successAchieved || currentIndex >= quiz.totalQuestions - 1
                  ? "完成"
                  : "下一题"}
              </button>
            </div>
          ) : null}
        </motion.section>
      </AnimatePresence>
    </main>
  );
}
