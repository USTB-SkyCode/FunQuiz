import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { parse as parseYaml } from "yaml";

type RawYamlConfig = {
  db_file?: unknown;
  question_file?: unknown;
  question_count?: unknown;
  result_effective_minutes?: unknown;
  stats_effective_count?: unknown;
  stats?: {
    question_effective_count?: unknown;
    recent_minutes?: unknown;
  };
  rate_limit?: {
    ip_start_concurrency?: unknown;
    ip_start_cooldown?: unknown;
    user_start_concurrency?: unknown;
    user_start_cooldown?: unknown;
  };
  custom?: {
    icon_url?: unknown;
    title?: unknown;
    ascii_brand?: unknown;
    copyright?: unknown;
    quiz_success_message?: unknown;
    quiz_failure_message?: unknown;
  };
};

const defaultConfig = {
  db_file: "./data/funquiz.sqlite",
  question_file: "./data/questions.csv",
  question_count: 3,
  result_effective_minutes: 3,
  stats: {
    question_effective_count: 10,
    recent_minutes: 1440,
  },
  rate_limit: {
    ip_start_concurrency: 10,
    ip_start_cooldown: 60,
    user_start_concurrency: 5,
    user_start_cooldown: 60,
  },
  custom: {
    icon_url: "/icon.png",
    title: "趣味问答",
    ascii_brand: "FUN QUIZ",
    copyright: "© Your Company",
    quiz_success_message: " ",
    quiz_failure_message: " ",
  },
} as const;

const toPositiveInt = (value: unknown, fallback: number) => {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
};

const toStringOrFallback = (value: unknown, fallback: string) => {
  if (typeof value !== "string") {
    return fallback;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
};

const readYamlConfig = (): RawYamlConfig => {
  const filePath = resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    "./config/app.yaml",
  );

  if (!existsSync(filePath)) {
    return {};
  }

  const raw = readFileSync(filePath, "utf8");
  const parsed = parseYaml(raw);

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }

  return parsed as RawYamlConfig;
};

const yamlConfig = readYamlConfig();
const yamlStats = yamlConfig.stats ?? {};
const yamlRateLimit = yamlConfig.rate_limit ?? {};
const yamlCustom = yamlConfig.custom ?? {};

export const appConfig = {
  dbFile: toStringOrFallback(yamlConfig.db_file, defaultConfig.db_file),
  questionFile: toStringOrFallback(yamlConfig.question_file, defaultConfig.question_file),
  questionCount: toPositiveInt(yamlConfig.question_count, defaultConfig.question_count),
  resultEffectiveMinutes: toPositiveInt(
    yamlConfig.result_effective_minutes,
    defaultConfig.result_effective_minutes,
  ),
  statsQuestionEffectiveCount: toPositiveInt(
    yamlStats.question_effective_count ?? yamlConfig.stats_effective_count,
    defaultConfig.stats.question_effective_count,
  ),
  statsRecentMinutes: toPositiveInt(
    yamlStats.recent_minutes,
    defaultConfig.stats.recent_minutes,
  ),
  ipStartConcurrency: toPositiveInt(
    yamlRateLimit.ip_start_concurrency,
    defaultConfig.rate_limit.ip_start_concurrency,
  ),
  ipStartCooldown: toPositiveInt(
    yamlRateLimit.ip_start_cooldown,
    defaultConfig.rate_limit.ip_start_cooldown,
  ),
  userStartConcurrency: toPositiveInt(
    yamlRateLimit.user_start_concurrency,
    defaultConfig.rate_limit.user_start_concurrency,
  ),
  userStartCooldown: toPositiveInt(
    yamlRateLimit.user_start_cooldown,
    defaultConfig.rate_limit.user_start_cooldown,
  ),
  custom: {
    iconUrl: toStringOrFallback(yamlCustom.icon_url, defaultConfig.custom.icon_url),
    title: toStringOrFallback(yamlCustom.title, defaultConfig.custom.title),
    asciiBrand: toStringOrFallback(yamlCustom.ascii_brand, defaultConfig.custom.ascii_brand),
    copyright: toStringOrFallback(yamlCustom.copyright, defaultConfig.custom.copyright),
    quizSuccessMessage: toStringOrFallback(
      yamlCustom.quiz_success_message,
      defaultConfig.custom.quiz_success_message,
    ),
    quizFailureMessage: toStringOrFallback(
      yamlCustom.quiz_failure_message,
      defaultConfig.custom.quiz_failure_message,
    ),
  },
} as const;
