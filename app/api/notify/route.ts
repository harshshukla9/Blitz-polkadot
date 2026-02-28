import { NextRequest } from "next/server";
import { z } from "zod";
import { sendFrameNotification } from "@/lib/notifs";

const bodySchema = z.object({
  fid: z.number(),
  title: z.string().max(80),
  body: z.string().max(200),
});

export async function POST(request: NextRequest) {
  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json(
      { success: false, error: "Invalid body" },
      { status: 400 }
    );
  }

  const result = await sendFrameNotification({
    fid: parsed.data.fid,
    title: parsed.data.title,
    body: parsed.data.body,
  });

  if (result.state === "error") {
    return Response.json(
      { success: false, error: result.error },
      { status: 500 }
    );
  }
  if (result.state === "rate_limit") {
    return Response.json(
      { success: false, error: "Rate limited" },
      { status: 429 }
    );
  }
  if (result.state === "no_token") {
    return Response.json(
      { success: false, error: "No notification token" },
      { status: 200 }
    );
  }

  return Response.json({ success: true });
}
