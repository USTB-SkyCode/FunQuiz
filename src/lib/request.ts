import { randomUUID } from "node:crypto";

import { cookies, headers } from "next/headers";

export const getRequestIp = async () => {
  const headerMap = await headers();
  const fromForwarded = headerMap.get("x-forwarded-for");
  if (fromForwarded) {
    const first = fromForwarded.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }

  return (
    headerMap.get("x-real-ip") ??
    headerMap.get("cf-connecting-ip") ??
    "unknown"
  );
};

export const getOrCreateUid = async () => {
  const cookieStore = await cookies();
  let uid = cookieStore.get("uid")?.value;

  if (!uid) {
    uid = randomUUID();
    cookieStore.set("uid", uid, {
      path: "/",
      sameSite: "lax",
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return uid;
};

export const getUidFromCookie = async () => {
  const cookieStore = await cookies();
  return cookieStore.get("uid")?.value ?? null;
};
