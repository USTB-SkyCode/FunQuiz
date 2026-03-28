import { Suspense } from "react";

import CompleteClient from "@/app/complete/complete-client";
import { appConfig } from "@/lib/config";

export default function CompletePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-6 py-14">
          <div className="glass w-full max-w-xl rounded-3xl px-7 py-8">
            <p className="title-font text-xl">页面加载中</p>
            <p className="text-muted mt-3 text-sm">正在准备测验结算页...</p>
          </div>
        </main>
      }
    >
      <CompleteClient
        successMessage={appConfig.custom.quizSuccessMessage}
        failureMessage={appConfig.custom.quizFailureMessage}
        externalResources={appConfig.externalResources}
      />
    </Suspense>
  );
}
