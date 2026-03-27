import { Suspense } from "react";

import QuizClient from "@/app/quiz/quiz-client";
import { appConfig } from "@/lib/config";

export default function QuizPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-6 py-14">
          <div className="glass w-full max-w-xl rounded-3xl px-7 py-8">
            <p className="title-font text-xl">页面加载中</p>
            <p className="text-muted mt-3 text-sm">正在初始化测验环境...</p>
          </div>
        </main>
      }
    >
      <QuizClient asciiBrand={appConfig.custom.asciiBrand} />
    </Suspense>
  );
}
