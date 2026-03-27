import { unstable_cache } from "next/cache";

import { apiError, apiSuccess } from "@/lib/http";
import { getRecentStartStats } from "@/lib/quiz-service";

export const runtime = "nodejs";

const getCachedRecentStats = unstable_cache(
  async () => getRecentStartStats(),
  ["api-recent-stats"],
  { revalidate: 10 },
);

export async function GET() {
  try {
    const stats = await getCachedRecentStats();
    return apiSuccess(stats, "获取近期统计成功");
  } catch {
    return apiError(500, "获取近期统计失败");
  }
}
