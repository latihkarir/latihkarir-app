import { and, asc, desc, eq, lt } from "drizzle-orm";
import { db } from "../client";
import {
  type InterviewAction,
  type InterviewCameraMetrics,
  type InterviewClipKey,
  type InterviewCvSnapshot,
  type InterviewDebriefReport,
  type InterviewLanguage,
  type InterviewPersonaKey,
  type InterviewPhase,
  type InterviewSession,
  type InterviewSessionStatus,
  type InterviewSpeaker,
  type InterviewTtsProvider,
  type InterviewTurn,
  type InterviewVerdict,
  interviewSessions,
  interviewTurns,
} from "../schema/index";
import { isValidUuid } from "./jobs";

export const INTERVIEW_SESSION_TTL_HOURS = 24 as const;
export const DEFAULT_INTERVIEW_MAX_TURNS = 14 as const;
export const DEFAULT_INTERVIEW_MAX_DURATION_SECONDS = 720 as const;

export interface InterviewSessionSummaryDto {
  id: string;
  targetRole: string;
  personaKey: InterviewPersonaKey;
  language: InterviewLanguage;
  status: InterviewSessionStatus;
  currentTurnIndex: number;
  maxTurns: number;
  elapsedSeconds: number;
  creditsCharged: number;
  overallScore: number | null;
  verdict: InterviewVerdict | null;
  roastQuote: string | null;
  expiresAt: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InterviewTurnDto {
  id: string;
  sessionId: string;
  turnIndex: number;
  phase: InterviewPhase;
  speaker: InterviewSpeaker;
  transcriptText: string;
  emotionClip: InterviewClipKey | null;
  reactionClip: InterviewClipKey | null;
  action: InterviewAction | null;
  ttsDirection: string | null;
  ttsProvider: InterviewTtsProvider | null;
  audioDurationMs: number | null;
  fillerWordsJson: Record<string, number> | null;
  wpm: number | null;
  latencyMs: number | null;
  createdAt: string;
}

export interface InterviewSessionDetailDto extends InterviewSessionSummaryDto {
  cvProfileId: string | null;
  cvSnapshot: InterviewCvSnapshot | null;
  targetJdText: string | null;
  maxDurationSeconds: number;
  cameraMetrics: InterviewCameraMetrics | null;
  report: InterviewDebriefReport | null;
  turns: InterviewTurnDto[];
}

export interface CreateInterviewSessionInput {
  userId: string;
  cvProfileId?: string | null;
  cvSnapshot?: InterviewCvSnapshot | null;
  targetRole: string;
  targetJdText?: string | null;
  personaKey: InterviewPersonaKey;
  language: InterviewLanguage;
  brutalConsentAt?: Date | null;
  maxTurns?: number;
  maxDurationSeconds?: number;
  creditsCharged: number;
  creditRefId: string;
}

export interface AppendInterviewTurnInput {
  sessionId: string;
  turnIndex: number;
  phase: InterviewPhase;
  speaker: InterviewSpeaker;
  transcriptText: string;
  emotionClip?: InterviewClipKey | null;
  reactionClip?: InterviewClipKey | null;
  action?: InterviewAction | null;
  ttsDirection?: string | null;
  ttsProvider?: InterviewTtsProvider | null;
  audioDurationMs?: number | null;
  fillerWordsJson?: Record<string, number> | null;
  wpm?: number | null;
  latencyMs?: number | null;
}

function toSummaryDto(row: InterviewSession): InterviewSessionSummaryDto {
  return {
    id: row.id,
    targetRole: row.targetRole,
    personaKey: row.personaKey,
    language: row.language,
    status: row.status,
    currentTurnIndex: row.currentTurnIndex,
    maxTurns: row.maxTurns,
    elapsedSeconds: row.elapsedSeconds,
    creditsCharged: row.creditsCharged,
    overallScore: row.overallScore ?? null,
    verdict: row.verdict ?? null,
    roastQuote: row.roastQuote ?? null,
    expiresAt: row.expiresAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toTurnDto(row: InterviewTurn): InterviewTurnDto {
  return {
    id: row.id,
    sessionId: row.sessionId,
    turnIndex: row.turnIndex,
    phase: row.phase,
    speaker: row.speaker,
    transcriptText: row.transcriptText,
    emotionClip: row.emotionClip ?? null,
    reactionClip: row.reactionClip ?? null,
    action: row.action ?? null,
    ttsDirection: row.ttsDirection ?? null,
    ttsProvider: row.ttsProvider ?? null,
    audioDurationMs: row.audioDurationMs ?? null,
    fillerWordsJson: row.fillerWordsJson ?? null,
    wpm: row.wpm ?? null,
    latencyMs: row.latencyMs ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function toDetailDto(
  session: InterviewSession,
  turns: readonly InterviewTurn[],
): InterviewSessionDetailDto {
  return {
    ...toSummaryDto(session),
    cvProfileId: session.cvProfileId ?? null,
    cvSnapshot: session.cvSnapshotJson ?? null,
    targetJdText: session.targetJdText ?? null,
    maxDurationSeconds: session.maxDurationSeconds,
    cameraMetrics: session.cameraMetricsJson ?? null,
    report: session.reportJson ?? null,
    turns: turns.map(toTurnDto),
  };
}

export async function createInterviewSession(
  input: CreateInterviewSessionInput,
): Promise<InterviewSessionSummaryDto> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + INTERVIEW_SESSION_TTL_HOURS * 60 * 60 * 1000);
  const rows = await db
    .insert(interviewSessions)
    .values({
      userId: input.userId,
      cvProfileId: input.cvProfileId ?? null,
      cvSnapshotJson: input.cvSnapshot ?? null,
      targetRole: input.targetRole.trim().slice(0, 160),
      targetJdText: input.targetJdText?.trim().slice(0, 4000) || null,
      personaKey: input.personaKey,
      language: input.language,
      brutalConsentAt: input.personaKey === "raka" ? (input.brutalConsentAt ?? now) : null,
      status: "active",
      currentTurnIndex: 0,
      maxTurns: Math.max(
        4,
        Math.min(30, Math.trunc(input.maxTurns ?? DEFAULT_INTERVIEW_MAX_TURNS)),
      ),
      maxDurationSeconds: Math.max(
        120,
        Math.min(
          1800,
          Math.trunc(input.maxDurationSeconds ?? DEFAULT_INTERVIEW_MAX_DURATION_SECONDS),
        ),
      ),
      elapsedSeconds: 0,
      creditsCharged: Math.max(0, Math.trunc(input.creditsCharged)),
      creditRefId: input.creditRefId,
      expiresAt,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const row = rows[0];
  if (!row) {
    throw new Error("Failed to insert interview session.");
  }
  return toSummaryDto(row);
}

export async function appendInterviewTurn(
  input: AppendInterviewTurnInput,
): Promise<InterviewTurnDto> {
  const rows = await db
    .insert(interviewTurns)
    .values({
      sessionId: input.sessionId,
      turnIndex: Math.max(0, Math.trunc(input.turnIndex)),
      phase: input.phase,
      speaker: input.speaker,
      transcriptText: input.transcriptText.trim().slice(0, 8000),
      emotionClip: input.emotionClip ?? null,
      reactionClip: input.reactionClip ?? null,
      action: input.action ?? null,
      ttsDirection: input.ttsDirection?.trim().slice(0, 300) || null,
      ttsProvider: input.ttsProvider ?? null,
      audioDurationMs:
        typeof input.audioDurationMs === "number" && Number.isFinite(input.audioDurationMs)
          ? Math.max(0, Math.trunc(input.audioDurationMs))
          : null,
      fillerWordsJson: input.fillerWordsJson ?? null,
      wpm:
        typeof input.wpm === "number" && Number.isFinite(input.wpm)
          ? Math.max(0, Math.min(400, Math.round(input.wpm)))
          : null,
      latencyMs:
        typeof input.latencyMs === "number" && Number.isFinite(input.latencyMs)
          ? Math.max(0, Math.trunc(input.latencyMs))
          : null,
    })
    .returning();

  const row = rows[0];
  if (!row) {
    throw new Error("Failed to insert interview turn.");
  }
  return toTurnDto(row);
}

export async function updateInterviewSessionProgress(input: {
  sessionId: string;
  userId: string;
  currentTurnIndex: number;
  elapsedSeconds: number;
  cameraMetrics?: InterviewCameraMetrics | null;
  status?: InterviewSessionStatus;
}): Promise<void> {
  const now = new Date();
  await db
    .update(interviewSessions)
    .set({
      currentTurnIndex: Math.max(0, Math.trunc(input.currentTurnIndex)),
      elapsedSeconds: Math.max(0, Math.trunc(input.elapsedSeconds)),
      ...(input.cameraMetrics !== undefined ? { cameraMetricsJson: input.cameraMetrics } : {}),
      ...(input.status ? { status: input.status } : {}),
      updatedAt: now,
    })
    .where(
      and(eq(interviewSessions.id, input.sessionId), eq(interviewSessions.userId, input.userId)),
    );
}

export async function saveInterviewSessionDebrief(input: {
  sessionId: string;
  userId: string;
  report: InterviewDebriefReport;
  cameraMetrics?: InterviewCameraMetrics | null;
  elapsedSeconds?: number;
}): Promise<InterviewSessionDetailDto | null> {
  const now = new Date();
  const updatedRows = await db
    .update(interviewSessions)
    .set({
      status: "completed",
      reportJson: input.report,
      overallScore: Math.max(0, Math.min(100, Math.round(input.report.executive.overallScore))),
      verdict: input.report.executive.verdict,
      roastQuote: input.report.executive.roastQuote.trim().slice(0, 500),
      ...(input.cameraMetrics !== undefined ? { cameraMetricsJson: input.cameraMetrics } : {}),
      ...(typeof input.elapsedSeconds === "number" && Number.isFinite(input.elapsedSeconds)
        ? { elapsedSeconds: Math.max(0, Math.trunc(input.elapsedSeconds)) }
        : {}),
      completedAt: now,
      updatedAt: now,
    })
    .where(
      and(eq(interviewSessions.id, input.sessionId), eq(interviewSessions.userId, input.userId)),
    )
    .returning();

  const updated = updatedRows[0];
  if (!updated) {
    return null;
  }

  const turns = await db
    .select()
    .from(interviewTurns)
    .where(eq(interviewTurns.sessionId, updated.id))
    .orderBy(asc(interviewTurns.turnIndex), asc(interviewTurns.createdAt));

  return toDetailDto(updated, turns);
}

export async function markInterviewSessionRefunded(
  sessionId: string,
  userId: string,
): Promise<void> {
  await db
    .update(interviewSessions)
    .set({
      status: "refunded",
      updatedAt: new Date(),
    })
    .where(and(eq(interviewSessions.id, sessionId), eq(interviewSessions.userId, userId)));
}

export async function getInterviewSessionForUser(
  sessionId: string,
  userId: string,
): Promise<InterviewSessionDetailDto | null> {
  if (!isValidUuid(sessionId) || !isValidUuid(userId)) {
    return null;
  }
  const rows = await db
    .select()
    .from(interviewSessions)
    .where(and(eq(interviewSessions.id, sessionId), eq(interviewSessions.userId, userId)))
    .limit(1);

  const session = rows[0];
  if (!session) {
    return null;
  }

  const turns = await db
    .select()
    .from(interviewTurns)
    .where(eq(interviewTurns.sessionId, session.id))
    .orderBy(asc(interviewTurns.turnIndex), asc(interviewTurns.createdAt));

  return toDetailDto(session, turns);
}

export async function listInterviewSessionsForUser(
  userId: string,
  options: { limit?: number; beforeCreatedAt?: string } = {},
): Promise<InterviewSessionSummaryDto[]> {
  if (!isValidUuid(userId)) {
    return [];
  }
  const limit = Math.max(1, Math.min(50, Math.trunc(options.limit ?? 20)));
  const conditions = [eq(interviewSessions.userId, userId)];
  if (options.beforeCreatedAt) {
    const parsed = new Date(options.beforeCreatedAt);
    if (Number.isFinite(parsed.getTime())) {
      conditions.push(lt(interviewSessions.createdAt, parsed));
    }
  }

  const rows = await db
    .select()
    .from(interviewSessions)
    .where(and(...conditions))
    .orderBy(desc(interviewSessions.createdAt))
    .limit(limit);

  return rows.map(toSummaryDto);
}

export async function deleteInterviewSessionForUser(
  sessionId: string,
  userId: string,
): Promise<boolean> {
  if (!isValidUuid(sessionId) || !isValidUuid(userId)) {
    return false;
  }
  const deleted = await db
    .delete(interviewSessions)
    .where(and(eq(interviewSessions.id, sessionId), eq(interviewSessions.userId, userId)))
    .returning({ id: interviewSessions.id });
  return deleted.length > 0;
}
