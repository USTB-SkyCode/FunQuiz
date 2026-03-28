import { z } from "zod";

import { apiError, apiSuccess } from "../../../../lib/http";
import { QuizHttpError, submitQuizAnswer } from "../../../../lib/quiz-service";
import { getUidFromCookie } from "../../../../lib/request";

export const runtime = "nodejs";

const submitSchema = z.object({
  rid: z.uuid(),
  qid: z.number().int().positive(),
  answer: z.number().int().min(-1),
});

export async function POST(request: Request) {
  try {
    const uid = await getUidFromCookie();
    if (!uid) {
      return apiError(401, "未授权，缺少用户身份");
    }

    const payload = submitSchema.safeParse(await request.json());
    if (!payload.success) {
      return apiError(400, "请求参数不合法");
    }

    const data = submitQuizAnswer({
      uid,
      rid: payload.data.rid,
      qid: payload.data.qid,
      answer: payload.data.answer,
    });

    return apiSuccess(data, "提交成功");
  } catch (error) {
    if (error instanceof QuizHttpError) {
      return apiError(error.status, error.message);
    }

    return apiError(500, "提交答案失败");
  }
}
