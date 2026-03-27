import { apiError, apiSuccess } from "@/lib/http";
import { createQuiz, QuizHttpError } from "@/lib/quiz-service";
import { getOrCreateUid, getRequestIp } from "@/lib/request";

export const runtime = "nodejs";

export async function POST() {
  try {
    const uid = await getOrCreateUid();
    const ip = await getRequestIp();
    const data = createQuiz({ uid, ip });

    return apiSuccess(data, "测验创建成功");
  } catch (error) {
    if (error instanceof QuizHttpError) {
      return apiError(error.status, error.message);
    }

    return apiError(500, "创建测验失败");
  }
}
