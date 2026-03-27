import { z } from "zod";

import { apiError, apiSuccess } from "@/lib/http";
import { completeQuiz, QuizHttpError } from "@/lib/quiz-service";
import { getUidFromCookie } from "@/lib/request";

export const runtime = "nodejs";

const completeSchema = z.object({
  rid: z.uuid(),
});

export async function POST(request: Request) {
  try {
    const uid = await getUidFromCookie();
    if (!uid) {
      return apiError(401, "未授权，缺少用户身份");
    }

    const payload = completeSchema.safeParse(await request.json());
    if (!payload.success) {
      return apiError(400, "请求参数不合法");
    }

    const data = completeQuiz({
      uid,
      rid: payload.data.rid,
    });

    return apiSuccess(data, "测验已结束");
  } catch (error) {
    if (error instanceof QuizHttpError) {
      return apiError(error.status, error.message);
    }

    return apiError(500, "结束测验失败");
  }
}
