import { deleteInterviewSessionForUser, getInterviewSessionForUser } from "@lamarin/db";
import { requireVerifiedUser } from "@/lib/auth";
import { apiError, apiSuccess, generateRequestId, ServerTiming } from "@/lib/http/response";
import { assertSameOrigin, buildOriginErrorResponse } from "@/lib/security";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, context: RouteContext) {
  const requestId = generateRequestId();
  const timing = new ServerTiming();
  const auth = await requireVerifiedUser(requestId);
  if (!auth.ok) {
    return auth.response;
  }
  const { id } = await context.params;
  const session = await timing.measure("db.interview.detail", () =>
    getInterviewSessionForUser(id, auth.user.userId),
  );
  if (!session) {
    return apiError({
      code: "NOT_FOUND",
      status: 404,
      message: "Sesi wawancara tidak ditemukan.",
      requestId,
      timing,
    });
  }
  return apiSuccess({ session }, { timing });
}

export async function DELETE(req: Request, context: RouteContext) {
  const requestId = generateRequestId();
  const originCheck = assertSameOrigin(req);
  if (!originCheck.ok) {
    return buildOriginErrorResponse(originCheck.reason, requestId);
  }
  const auth = await requireVerifiedUser(requestId);
  if (!auth.ok) {
    return auth.response;
  }
  const { id } = await context.params;
  const deleted = await deleteInterviewSessionForUser(id, auth.user.userId);
  if (!deleted) {
    return apiError({
      code: "NOT_FOUND",
      status: 404,
      message: "Sesi wawancara tidak ditemukan atau sudah dihapus.",
      requestId,
    });
  }
  return apiSuccess({ deleted: true });
}
