import { get } from "@vercel/blob";
import { PATH_RE } from "@/lib/upload";

// Streams a private blob. Paths contain a random UUID, so knowing the path is the access check.
// ponytail: unguessable-URL access; tie files to accounts/orders when those exist.
export async function GET(_req: Request, ctx: RouteContext<"/api/file/[...path]">) {
  const pathname = (await ctx.params).path.join("/");
  if (!PATH_RE.test(pathname)) return new Response("Not found", { status: 404 });

  const file = await get(pathname, { access: "private" });
  if (file?.statusCode !== 200) return new Response("Not found", { status: 404 });

  return new Response(file.stream, {
    headers: {
      "Content-Type": "image/jpeg",
      // each path is written once, never overwritten
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
