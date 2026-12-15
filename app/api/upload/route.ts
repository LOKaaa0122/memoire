import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { PATH_RE } from "@/lib/upload";
import { getUser, isAdmin } from "@/lib/auth";

// Issues short-lived tokens so the browser uploads straight to the private Blob store.
// ponytail: no auth or rate limit yet; anyone can upload ≤15 MB JPEGs. Add BotID/accounts in step 3.
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!PATH_RE.test(pathname)) throw new Error("Invalid upload path");
        if (pathname.startsWith("previews/") && !isAdmin(await getUser())) throw new Error("Admins only");
        return { allowedContentTypes: ["image/jpeg"], maximumSizeInBytes: 15 * 1024 * 1024 };
      },
    });
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
