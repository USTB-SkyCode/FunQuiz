import "server-only";

import { randomUUID } from "node:crypto";

import { appConfig } from "@/lib/config";
import { getDb, nowMs } from "@/lib/db";
import { toImageProxyUrl } from "@/lib/image-service";
import type { QuizQuestion, RecordDetails, RecordQuestionDetail } from "@/lib/types";

type QuestionRow = {
  qid: number;
  text: string;
  attachment: string;
  appendix: string;
  options: string;
};

type OptionRow = {
  oid: number;
  text: string;
};

type RecordRow = {
  rid: string;
  uid: string;
  submit_time: number | null;
  details: string;
  score: number | null;
};

type QuizSummary = {
  score: number;
  currentStreak: number;
  maxStreak: number;
  skipsUsed: number;
  success: boolean;
};

export class QuizHttpError extends Error {
  status: 400 | 401 | 409 | 429 | 500;

  constructor(status: 400 | 401 | 409 | 429 | 500, message: string) {
    super(message);
    this.status = status;
  }
}

const shuffle = <T>(items: T[]) => {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

const clampQuestionCount = (availableCount: number) => {
  return Math.min(appConfig.totalQuestions, availableCount);
};

const summarizeRecordDetails = (details: RecordDetails): QuizSummary => {
  let score = 0;
  let skipsUsed = 0;
  let streak = 0;
  let maxStreak = 0;

  for (const question of details.questions) {
    if (question.answer === null) {
      continue;
    }

    if (question.answer === -1) {
      skipsUsed += 1;
      continue;
    }

    if (question.answer < 0 || question.answer >= question.options.length) {
      streak = 0;
      continue;
    }

    const isCorrect = question.options[question.answer] === 0;
    if (isCorrect) {
      score += 1;
      streak += 1;
      if (streak > maxStreak) {
        maxStreak = streak;
      }
    } else {
      streak = 0;
    }
  }

  return {
    score,
    currentStreak: streak,
    maxStreak,
    skipsUsed,
    success: maxStreak >= appConfig.streakForSuccess,
  };
};

export const getRecentStartStats = () => {
  const db = getDb();
  const cutoff = nowMs() - appConfig.statsRecentMinutes * 60 * 1000;

  const recentRows = db
    .prepare("SELECT details FROM records WHERE submit_time IS NOT NULL AND submit_time >= ?")
    .all(cutoff) as Array<{ details: string }>;

  let successCount = 0;
  for (const row of recentRows) {
    try {
      const details = JSON.parse(row.details) as RecordDetails;
      const summary = summarizeRecordDetails(details);
      if (summary.success) {
        successCount += 1;
      }
    } catch {
      continue;
    }
  }

  return {
    recentParticipants: recentRows.length,
    recentSuccesses: successCount,
  };
};

export const ensureUserExists = (uid: string) => {
  const db = getDb();
  const stmt = db.prepare(
    "INSERT OR IGNORE INTO users (uid, created_at) VALUES (?, ?)",
  );
  stmt.run(uid, nowMs());
};

const parseRecordDetails = (raw: string) => {
  try {
    return JSON.parse(raw) as RecordDetails;
  } catch {
    throw new QuizHttpError(500, "测验记录损坏，无法继续处理");
  }
};

const computeRecentQuestionStats = (qid: number) => {
  const db = getDb();
  const cutoff = nowMs() - appConfig.statsRecentMinutes * 60 * 1000;
  const rows = db
    .prepare("SELECT details FROM records WHERE submit_time IS NOT NULL")
    .all() as Array<{ details: string }>;

  let totalAttempts = 0;
  let correctAttempts = 0;

  for (const row of rows) {
    let details: RecordDetails;

    try {
      details = JSON.parse(row.details) as RecordDetails;
    } catch {
      continue;
    }

    for (const question of details.questions) {
      if (question.qid !== qid || question.answer === null || question.answer_time === null) {
        continue;
      }

      if (question.answer_time < cutoff || question.answer === -1) {
        continue;
      }

      totalAttempts += 1;
      if (question.options[question.answer] === 0) {
        correctAttempts += 1;
      }
    }
  }

  return {
    totalAttempts,
    correctAttempts,
  };
};

const buildQuestionForQuiz = (question: QuestionRow): {
  detail: RecordQuestionDetail;
  clientQuestion: QuizQuestion;
} => {
  const allOptionOids = JSON.parse(question.options) as number[];

  if (!Array.isArray(allOptionOids) || allOptionOids.length < 4) {
    throw new QuizHttpError(500, `题目 ${question.qid} 的选项配置无效`);
  }

  const correctOid = allOptionOids[0];
  const wrongOids = allOptionOids.slice(1);
  const selectedWrongOids =
    wrongOids.length > 3 ? shuffle(wrongOids).slice(0, 3) : wrongOids;

  const optionRows = getDb()
    .prepare("SELECT oid, text FROM options WHERE qid = ?")
    .all(question.qid) as OptionRow[];

  const textByOid = new Map(optionRows.map((item) => [item.oid, item.text]));

  const packed = [
    {
      oid: correctOid,
      marker: 0,
      text: textByOid.get(correctOid) ?? "",
    },
    ...selectedWrongOids.map((oid) => ({
      oid,
      marker: allOptionOids.indexOf(oid),
      text: textByOid.get(oid) ?? "",
    })),
  ];

  const shuffled = shuffle(packed);

  const detail: RecordQuestionDetail = {
    qid: question.qid,
    options: shuffled.map((item) => item.marker),
    optionOids: shuffled.map((item) => item.oid),
    answer: null,
    answer_time: null,
  };

  const clientQuestion: QuizQuestion = {
    qid: question.qid,
    text: question.text,
    attachment: toImageProxyUrl(question.attachment),
    options: shuffled.map((item, index) => ({
      index,
      text: item.text,
    })),
  };

  return {
    detail,
    clientQuestion,
  };
};

const getRecordByRidAndUid = (rid: string, uid: string) => {
  const db = getDb();
  const row = db
    .prepare("SELECT rid, uid, submit_time, details, score FROM records WHERE rid = ? AND uid = ?")
    .get(rid, uid) as RecordRow | undefined;

  if (!row) {
    throw new QuizHttpError(401, "未授权访问该测验");
  }

  return row;
};

export const createQuiz = (params: { uid: string; ip: string }) => {
  const { uid, ip } = params;
  const db = getDb();

  ensureUserExists(uid);

  const currentTime = nowMs();
  const ipCutoff = currentTime - appConfig.ipStartCooldown * 1000;
  const userCutoff = currentTime - appConfig.userStartCooldown * 1000;

  const ipCountRow = db
    .prepare("SELECT COUNT(*) AS count FROM records WHERE ip = ? AND start_time >= ?")
    .get(ip, ipCutoff) as { count: number };

  if (ipCountRow.count >= appConfig.ipStartConcurrency) {
    throw new QuizHttpError(429, "当前 IP 的请求过于频繁，请稍后再试");
  }

  const userCountRow = db
    .prepare("SELECT COUNT(*) AS count FROM records WHERE uid = ? AND start_time >= ?")
    .get(uid, userCutoff) as { count: number };

  if (userCountRow.count >= appConfig.userStartConcurrency) {
    throw new QuizHttpError(429, "你的请求过于频繁，请稍后再试");
  }

  const availableCount = (
    db.prepare("SELECT COUNT(*) AS count FROM questions").get() as { count: number }
  ).count;

  if (availableCount < appConfig.totalQuestions) {
    throw new QuizHttpError(
      500,
      `题库不足，至少需要 ${appConfig.totalQuestions} 道题，当前仅有 ${availableCount} 道`,
    );
  }

  const targetCount = clampQuestionCount(availableCount);
  const questionRows = db
    .prepare(
      "SELECT qid, text, attachment, appendix, options FROM questions ORDER BY RANDOM() LIMIT ?",
    )
    .all(targetCount) as QuestionRow[];

  const details: RecordDetails = {
    questions: [],
  };

  for (const question of questionRows) {
    const packed = buildQuestionForQuiz(question);
    details.questions.push(packed.detail);
  }

  const rid = randomUUID();
  db.prepare(
    "INSERT INTO records (rid, uid, ip, start_time, submit_time, details, score) VALUES (?, ?, ?, ?, NULL, ?, NULL)",
  ).run(rid, uid, ip, currentTime, JSON.stringify(details));

  return {
    rid,
    totalQuestions: targetCount,
    streakForSuccess: appConfig.streakForSuccess,
  };
};

export const getQuiz = (params: { uid: string; rid: string }) => {
  const { uid, rid } = params;
  const db = getDb();

  const record = getRecordByRidAndUid(rid, uid);
  const details = parseRecordDetails(record.details);
  const summary = summarizeRecordDetails(details);

  const questions = details.questions.map((item) => {
    const questionRow = db
      .prepare("SELECT text, attachment FROM questions WHERE qid = ?")
      .get(item.qid) as { text: string; attachment: string } | undefined;

    if (!questionRow) {
      throw new QuizHttpError(500, `题目 ${item.qid} 不存在，无法恢复测验`);
    }

    const optionRows = db
      .prepare("SELECT oid, text FROM options WHERE qid = ?")
      .all(item.qid) as OptionRow[];
    const optionTextMap = new Map(optionRows.map((option) => [option.oid, option.text]));

    return {
      qid: item.qid,
      text: questionRow.text,
      attachment: toImageProxyUrl(questionRow.attachment),
      options: item.optionOids.map((oid, index) => ({
        index,
        text: optionTextMap.get(oid) ?? "",
      })),
      answer: item.answer,
    };
  });

  const firstUnansweredIndex = details.questions.findIndex(
    (item) => item.answer === null,
  );
  const total = details.questions.length;
  const shouldFinish =
    record.submit_time !== null || summary.success || firstUnansweredIndex === -1;
  const remainingQuestions = details.questions.filter((item) => item.answer === null).length;

  return {
    rid,
    questions,
    questionIndex: shouldFinish ? total : firstUnansweredIndex,
    remainingSkips: Math.max(appConfig.maxSkips - summary.skipsUsed, 0),
    currentStreak: summary.currentStreak,
    requiredStreak: appConfig.streakForSuccess,
    remainingQuestions,
    successAchieved: summary.success,
  };
};

export const submitQuizAnswer = (params: {
  uid: string;
  rid: string;
  qid: number;
  answer: number;
}) => {
  const { uid, rid, qid, answer } = params;
  const db = getDb();

  const record = getRecordByRidAndUid(rid, uid);
  if (record.submit_time !== null) {
    throw new QuizHttpError(409, "测验已结束，不能继续提交");
  }

  const details = parseRecordDetails(record.details);
  const targetQuestion = details.questions.find((item) => item.qid === qid);

  if (!targetQuestion) {
    throw new QuizHttpError(400, "提交的问题不属于本次测验");
  }

  if (targetQuestion.answer !== null) {
    throw new QuizHttpError(409, "该问题已经提交过答案");
  }

  if (answer < -1 || answer >= targetQuestion.options.length) {
    throw new QuizHttpError(400, "答案选项不合法");
  }

  const correctOptionIndex = targetQuestion.options.findIndex((item) => item === 0);
  if (correctOptionIndex === -1) {
    throw new QuizHttpError(500, "题目选项配置异常，缺少正确项");
  }

  const isSkip = answer === -1;
  const currentTime = nowMs();

  if (isSkip) {
    const summaryBefore = summarizeRecordDetails(details);
    if (summaryBefore.skipsUsed >= appConfig.maxSkips) {
      throw new QuizHttpError(409, "本次测验的跳过次数已用尽");
    }

    targetQuestion.answer = -1;
    targetQuestion.answer_time = currentTime;

    db.prepare("UPDATE records SET details = ? WHERE rid = ?").run(
      JSON.stringify(details),
      rid,
    );

    const summary = summarizeRecordDetails(details);
    return {
      correct: false,
      skipped: true,
      correctOptionIndex,
      appendix: "",
      stats: null,
      remainingSkips: Math.max(appConfig.maxSkips - summary.skipsUsed, 0),
      currentStreak: summary.currentStreak,
      requiredStreak: appConfig.streakForSuccess,
      remainingQuestions: details.questions.filter((item) => item.answer === null).length,
      successAchieved: summary.success,
    };
  }

  const selectedOid = targetQuestion.optionOids[answer];
  if (typeof selectedOid !== "number") {
    throw new QuizHttpError(500, "选项配置损坏，无法提交");
  }

  const isCorrect = targetQuestion.options[answer] === 0;
  targetQuestion.answer = answer;
  targetQuestion.answer_time = currentTime;

  const appendixRow = db
    .prepare("SELECT appendix FROM questions WHERE qid = ?")
    .get(qid) as { appendix: string } | undefined;

  if (!appendixRow) {
    throw new QuizHttpError(400, "提交的问题不存在");
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    if (isCorrect) {
      db.prepare(
        "UPDATE questions SET correct_count = correct_count + 1 WHERE qid = ?",
      ).run(qid);
    } else {
      db.prepare(
        "UPDATE questions SET wrong_count = wrong_count + 1 WHERE qid = ?",
      ).run(qid);
    }

    db.prepare("UPDATE options SET select_count = select_count + 1 WHERE oid = ?").run(
      selectedOid,
    );

    db.prepare("UPDATE records SET details = ? WHERE rid = ?").run(
      JSON.stringify(details),
      rid,
    );

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  const recentStats = computeRecentQuestionStats(qid);
  const totalAttempts = recentStats.totalAttempts;
  const shouldShowStats = totalAttempts >= appConfig.statsQuestionEffectiveCount;
  const correctRate =
    totalAttempts === 0 ? 0 : recentStats.correctAttempts / totalAttempts;
  const beatPercent = isCorrect ? (1 - correctRate) * 100 : 0;

  const summary = summarizeRecordDetails(details);

  return {
    correct: isCorrect,
    skipped: false,
    correctOptionIndex,
    appendix: appendixRow.appendix,
    stats: shouldShowStats
      ? {
          totalAttempts,
          correctRatePercent: Math.round(correctRate * 1000) / 10,
          beatPercent: Math.round(beatPercent * 10) / 10,
        }
      : null,
    remainingSkips: Math.max(appConfig.maxSkips - summary.skipsUsed, 0),
    currentStreak: summary.currentStreak,
    requiredStreak: appConfig.streakForSuccess,
    remainingQuestions: details.questions.filter((item) => item.answer === null).length,
    successAchieved: summary.success,
  };
};

export const completeQuiz = (params: { uid: string; rid: string }) => {
  const { uid, rid } = params;
  const db = getDb();
  const currentTime = nowMs();

  const record = getRecordByRidAndUid(rid, uid);
  const details = parseRecordDetails(record.details);
  const summary = summarizeRecordDetails(details);

  if (record.submit_time !== null) {
    const expireAt =
      record.submit_time + appConfig.resultEffectiveMinutes * 60 * 1000;

    if (currentTime > expireAt) {
      throw new QuizHttpError(409, "结果已过期，请重新开始测验");
    }

    return {
      score: record.score ?? summary.score,
      totalQuestions: details.questions.length,
      maxStreak: summary.maxStreak,
      success: summary.success,
      requiredStreak: appConfig.streakForSuccess,
    };
  }

  db.prepare("UPDATE records SET submit_time = ?, score = ? WHERE rid = ?")
    .run(currentTime, summary.score, rid);

  return {
    score: summary.score,
    totalQuestions: details.questions.length,
    maxStreak: summary.maxStreak,
    success: summary.success,
    requiredStreak: appConfig.streakForSuccess,
  };
};
