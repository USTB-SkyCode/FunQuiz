import { z } from "zod";

import { getImageBinaryByIid } from "@/lib/image-service";

export const runtime = "nodejs";

const iidSchema = z.uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ iid: string }> },
) {
  const { iid } = await context.params;

  const parsed = iidSchema.safeParse(iid);
  if (!parsed.success) {
    return new Response("invalid image id", { status: 400 });
  }

  try {
    const image = await getImageBinaryByIid(parsed.data);

    if (!image) {
      return new Response("image not found", { status: 404 });
    }

    return new Response(new Uint8Array(image.data), {
      status: 200,
      headers: {
        "Content-Type": image.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("image fetch failed", { status: 502 });
  }
}
