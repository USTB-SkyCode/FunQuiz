import "server-only";

import { randomUUID } from "node:crypto";

import { getDb, nowMs } from "@/lib/db";

type ImageMetaRow = {
  iid: string;
  src_url: string;
  cached_time: number;
  data: unknown;
};

const normalizeUrl = (url: string) => url.trim();

const detectContentType = (data: Buffer, srcUrl: string) => {
  if (data.length >= 8) {
    const isPng =
      data[0] === 0x89 &&
      data[1] === 0x50 &&
      data[2] === 0x4e &&
      data[3] === 0x47 &&
      data[4] === 0x0d &&
      data[5] === 0x0a &&
      data[6] === 0x1a &&
      data[7] === 0x0a;

    if (isPng) {
      return "image/png";
    }
  }

  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    data.length >= 6 &&
    data[0] === 0x47 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x38
  ) {
    return "image/gif";
  }

  if (
    data.length >= 12 &&
    data[0] === 0x52 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x46 &&
    data[8] === 0x57 &&
    data[9] === 0x45 &&
    data[10] === 0x42 &&
    data[11] === 0x50
  ) {
    return "image/webp";
  }

  const lower = srcUrl.toLowerCase();
  if (lower.endsWith(".svg") || lower.includes(".svg?")) {
    return "image/svg+xml";
  }

  return "application/octet-stream";
};

const toBuffer = (value: unknown) => {
  if (Buffer.isBuffer(value)) {
    return value;
  }

  if (value instanceof Uint8Array) {
    return Buffer.from(value);
  }

  return Buffer.alloc(0);
};

export const getOrCreateImageIid = (srcUrlRaw: string) => {
  const srcUrl = normalizeUrl(srcUrlRaw);
  if (!srcUrl) {
    return "";
  }

  const db = getDb();

  const existing = db
    .prepare("SELECT iid FROM images WHERE src_url = ?")
    .get(srcUrl) as { iid: string } | undefined;

  if (existing) {
    return existing.iid;
  }

  const iid = randomUUID();

  db.prepare(
    "INSERT OR IGNORE INTO images (iid, src_url, cached_time, data) VALUES (?, ?, 0, NULL)",
  ).run(iid, srcUrl);

  const created = db
    .prepare("SELECT iid FROM images WHERE src_url = ?")
    .get(srcUrl) as { iid: string } | undefined;

  if (!created) {
    throw new Error("创建图片缓存记录失败");
  }

  return created.iid;
};

export const toImageApiUrl = (iid: string) => {
  return `/api/image/${iid}`;
};

export const toImageProxyUrl = (srcUrlRaw: string) => {
  const srcUrl = normalizeUrl(srcUrlRaw);
  if (!srcUrl) {
    return "";
  }

  const iid = getOrCreateImageIid(srcUrl);
  return toImageApiUrl(iid);
};

export const getImageBinaryByIid = async (iid: string) => {
  const db = getDb();

  const row = db
    .prepare("SELECT iid, src_url, cached_time, data FROM images WHERE iid = ?")
    .get(iid) as ImageMetaRow | undefined;

  if (!row) {
    return null;
  }

  const cached = toBuffer(row.data);
  if (cached.length > 0) {
    return {
      data: cached,
      contentType: detectContentType(cached, row.src_url),
    };
  }

  const response = await fetch(row.src_url, {
    method: "GET",
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(`下载图片失败: ${response.status}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const downloaded = Buffer.from(arrayBuffer);
  const contentTypeHeader = response.headers.get("content-type");
  const contentType =
    contentTypeHeader && contentTypeHeader.trim().length > 0
      ? contentTypeHeader.split(";")[0]?.trim() || "application/octet-stream"
      : detectContentType(downloaded, row.src_url);

  db.prepare("UPDATE images SET data = ?, cached_time = ? WHERE iid = ?").run(
    downloaded,
    nowMs(),
    iid,
  );

  return {
    data: downloaded,
    contentType,
  };
};
