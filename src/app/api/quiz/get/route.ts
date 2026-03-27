import { z } from "zod";

import { apiError, apiSuccess } from "@/lib/http";
import { getQuiz, QuizHttpError } from "@/lib/quiz-service";
import { getUidFromCookie } from "@/lib/request";

export const runtime = "nodejs";

const getQuizSchema = z.object({
  rid: z.uuid(),
});

export async function POST(request: Request) {
  try {
    const uid = await getUidFromCookie();
    if (!uid) {
      return apiError(401, "未授权，缺少用户身份");
    }

    const payload = getQuizSchema.safeParse(await request.json());
    if (!payload.success) {
      return apiError(400, "请求参数不合法");
    }

    const data = getQuiz({
      uid,
      rid: payload.data.rid,
    });

    return apiSuccess(data, "获取测验成功");
  } catch (error) {
    if (error instanceof QuizHttpError) {
      return apiError(error.status, error.message);
    }

    return apiError(500, "获取测验失败");
  }
}
