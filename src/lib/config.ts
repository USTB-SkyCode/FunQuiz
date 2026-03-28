import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { parse as parseYaml } from "yaml";

type RawYamlConfig = {
  db_file?: unknown;
  question_file?: unknown;
  question_count?: unknown;
  result_effective_minutes?: unknown;
  stats_effective_count?: unknown;
  external?: unknown;
  rules?: {
    total_questions?: unknown;
    streak_for_success?: unknown;
    max_skips?: unknown;
    result_effective_minutes?: unknown;
  };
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

type AppExternalResource = {
  name: string;
  qrCodeUrl: string | null;
  url: string | null;
};

const defaultConfig = {
  db_file: "./data/funquiz.sqlite",
  question_file: "./data/questions.csv",
  question_count: 10,
  streak_for_success: 3,
  max_skips: 2,
  result_effective_minutes: 3,
  stats: {
    question_effective_count: 10,
    recent_minutes: 1440,
  },
  rate_limit: {
    ip_start_concurrency: 10,
    ip_start_cooldown: 60,
    user_start_concurrency: 2,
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
  external: [] as AppExternalResource[],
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

const toStringOrNull = (value: unknown) => {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const parseExternalResources = (value: unknown): AppExternalResource[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  const resources: AppExternalResource[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      continue;
    }

    const raw = item as {
      name?: unknown;
      qr_code_url?: unknown;
      url?: unknown;
    };

    const name = toStringOrNull(raw.name);
    if (!name) {
      continue;
    }

    const qrCodeUrl = toStringOrNull(raw.qr_code_url);
    const url = toStringOrNull(raw.url);

    if (!qrCodeUrl && !url) {
      continue;
    }

    resources.push({
      name,
      qrCodeUrl,
      url,
    });
  }

  return resources;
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
const yamlRules = yamlConfig.rules ?? {};
const yamlStats = yamlConfig.stats ?? {};
const yamlRateLimit = yamlConfig.rate_limit ?? {};
const yamlCustom = yamlConfig.custom ?? {};

export const appConfig = {
  dbFile: toStringOrFallback(yamlConfig.db_file, defaultConfig.db_file),
  questionFile: toStringOrFallback(yamlConfig.question_file, defaultConfig.question_file),
  totalQuestions: toPositiveInt(
    yamlRules.total_questions ?? yamlConfig.question_count,
    defaultConfig.question_count,
  ),
  streakForSuccess: toPositiveInt(
    yamlRules.streak_for_success,
    defaultConfig.streak_for_success,
  ),
  maxSkips: toPositiveInt(yamlRules.max_skips, defaultConfig.max_skips),
  resultEffectiveMinutes: toPositiveInt(
    yamlRules.result_effective_minutes ?? yamlConfig.result_effective_minutes,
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
  externalResources: parseExternalResources(yamlConfig.external),
} as const;
