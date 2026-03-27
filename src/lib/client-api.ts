import type { ApiFailure, ApiSuccess } from "@/lib/types";

const parseJson = async <T>(response: Response) => {
  const payload = (await response.json()) as ApiSuccess<T> | ApiFailure;

  if (payload.code !== 200) {
    throw new Error(payload.message);
  }

  return payload.data;
};

export const postJson = async <TData, TBody>(url: string, body: TBody) => {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  return parseJson<TData>(response);
};

export const postWithoutBody = async <TData>(url: string) => {
  const response = await fetch(url, {
    method: "POST",
  });

  return parseJson<TData>(response);
};

export const getJson = async <TData>(url: string) => {
  const response = await fetch(url, {
    method: "GET",
    cache: "no-store",
  });

  return parseJson<TData>(response);
};
