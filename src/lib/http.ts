import { NextResponse } from "next/server";

export const apiSuccess = <T>(data: T, message = "ok") => {
  return NextResponse.json(
    {
      code: 200,
      message,
      data,
    },
    { status: 200 },
  );
};

export const apiError = (
  code: 400 | 401 | 409 | 429 | 500,
  message: string,
) => {
  return NextResponse.json(
    {
      code,
      message,
    },
    { status: code },
  );
};
