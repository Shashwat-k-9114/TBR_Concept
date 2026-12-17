import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { assertStaff } from "@/lib/auth";

export const runtime = "nodejs";

/** Issues short-lived tokens so the browser uploads large files (reels, up to 300 MB) straight to Vercel Blob. */
export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  try {
    const res = await handleUpload({
      body, request: req,
      onBeforeGenerateToken: async () => {
        await assertStaff("editor");
        return { allowedContentTypes: ["video/mp4", "video/quicktime"], maximumSizeInBytes: 300 * 1024 * 1024, addRandomSuffix: true };
      },
      onUploadCompleted: async () => {},
    });
    return Response.json(res);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
