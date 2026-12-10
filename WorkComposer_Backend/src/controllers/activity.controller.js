import Session from "../models/session.model.js";
import Screenshot from "../models/screenshot.model.js";
import Activity from "../models/activity.model.js";
import UsageLog from "../models/usageLog.model.js";
import AppClassification from "../models/appClassification.model.js";
import { getReportUserIds } from "../utils/reportAccess.js";
import { userRepository } from "../db/repositories/user.repository.js";
import { projectRepository } from "../db/repositories/project.repository.js";
import { taskRepository } from "../db/repositories/task.repository.js";
import { screenshotRepository } from "../db/repositories/screenshot.repository.js";
import { activityRepository } from "../db/repositories/activity.repository.js";
import { sessionRepository } from "../db/repositories/session.repository.js";
import { normalizeId } from "../security/effectiveAuthContext.js";
import { isDuplicateKeyError } from "../db/errors.js";
import {
  resolveUserTimezone,
  getZonedDayRange,
  getZonedDateTime,
  getTodayInTimezone,
  getDateInTimezone,
  calculateIntervalOverlap,
  isValidTimezone,
  normalizeTimezone,
  FALLBACK_TIMEZONE,
} from "../utils/timezone.js";

const clampActivityPercent = (val) => {
  const num = Number(val);
  return Number.isFinite(num) ? Math.min(100, Math.max(0, Math.round(num))) : 0;
};

const safeNonNegativeCount = (val) => {
  const num = Number(val);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
};

/**
 * Computes weighted effort for a single 10-second Activity interval:
 *   keyPresses (1x) + mouseClicks (2x) + mouseMoves (0.25x)
 */
export const computeWeightedIntervalEffort = (act) => {
  const keys = safeNonNegativeCount(act?.keyPresses);
  const clicks = safeNonNegativeCount(act?.mouseClicks);
  const moves = safeNonNegativeCount(act?.mouseMoves);
  return {
    keys,
    clicks,
    moves,
    rawActions: keys + clicks + moves,
    weightedEffort: keys + clicks * 2 + moves * 0.25,
  };
};

/**
 * An interval counts as active when weighted effort >= 2 or raw actions >= 3.
 */
export const isActivityIntervalActive = (act) => {
  const { rawActions, weightedEffort } = computeWeightedIntervalEffort(act);
  return weightedEffort >= 2 || rawActions >= 3;
};

/**
 * Computes canonical bucket score combining 10-second active-interval coverage
 * and screenshot scores without any artificial 10% floor.
 */
export const computeCanonicalBucketScore = ({
  shotSum = 0,
  shotCount = 0,
  activeIntervals = 0,
  eventCount = 0,
  totalWeightedEffort = 0,
} = {}) => {
  const hasShots = shotCount > 0;
  const hasEvents = eventCount > 0;

  let intervalScore = null;
  if (hasEvents) {
    if (activeIntervals > 0) {
      intervalScore = clampActivityPercent((activeIntervals / eventCount) * 100);
    } else if (totalWeightedEffort > 0) {
      const avgEffort = totalWeightedEffort / eventCount;
      intervalScore = Math.min(9, Math.max(0, Math.round((avgEffort / 2) * 10)));
    } else {
      intervalScore = 0;
    }
  }

  const shotScore = hasShots ? clampActivityPercent(shotSum / shotCount) : null;

  if (intervalScore !== null && shotScore !== null) {
    return clampActivityPercent(intervalScore * 0.7 + shotScore * 0.3);
  }
  if (intervalScore !== null) {
    return intervalScore;
  }
  if (shotScore !== null) {
    return shotScore;
  }
  return 0;
};

/**
 * Canonical single-day 30-minute bucketed activity rollup used across reports & endpoints.
 * Factors silent tracked 30-minute work buckets (workSeconds > 0 with no active telemetry) as 0%.
 */
export const computeCanonicalDailyActivity = ({
  screenshots = [],
  activities = [],
  sessions = [],
  dayStart = null,
  dayEnd = null,
  dateString = null,
  timezone = FALLBACK_TIMEZONE,
  evalNow = new Date(),
} = {}) => {
  const tz = isValidTimezone(timezone) ? normalizeTimezone(timezone) : FALLBACK_TIMEZONE;
  const tzFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  });

  const toBucketKey = (dateObj) => {
    const parts = tzFormatter.formatToParts(dateObj);
    const hour = parseInt(parts.find((p) => p.type === "hour")?.value ?? "0", 10) % 24;
    const minute = parseInt(parts.find((p) => p.type === "minute")?.value ?? "0", 10);
    return `${hour}:${minute < 30 ? "00" : "30"}`;
  };

  const buckets = new Map();
  const ensureBucket = (key) => {
    let entry = buckets.get(key);
    if (!entry) {
      entry = {
        time: key,
        shotSum: 0,
        shotCount: 0,
        activeIntervals: 0,
        eventCount: 0,
        totalWeightedEffort: 0,
        workSeconds: 0,
        workMinutes: 0,
      };
      buckets.set(key, entry);
    }
    return entry;
  };

  for (const shot of screenshots || []) {
    if (!shot?.capturedAt) continue;
    const dateObj = new Date(shot.capturedAt);
    if (isNaN(dateObj.getTime())) continue;
    if (dayStart && dateObj < dayStart) continue;
    if (dayEnd && dateObj >= dayEnd) continue;
    const entry = ensureBucket(toBucketKey(dateObj));
    const rawScore = Number(shot.activityScore);
    entry.shotSum += Number.isFinite(rawScore) ? clampActivityPercent(rawScore) : 0;
    entry.shotCount += 1;
  }

  for (const act of activities || []) {
    const actTime =
      act?.eventTimestamp ||
      act?.telemetry?.firstObservedAt ||
      act?.telemetry?.measuredStart ||
      act?.createdAt;
    if (!actTime) continue;
    const dateObj = new Date(actTime);
    if (isNaN(dateObj.getTime())) continue;
    if (dayStart && dateObj < dayStart) continue;
    if (dayEnd && dateObj >= dayEnd) continue;

    const entry = ensureBucket(toBucketKey(dateObj));
    const { weightedEffort } = computeWeightedIntervalEffort(act);
    entry.totalWeightedEffort += weightedEffort;
    entry.eventCount += 1;
    if (isActivityIntervalActive(act)) {
      entry.activeIntervals += 1;
    }
  }

  const workSessions = (sessions || []).filter((s) => s && s.type === "work");
  if (workSessions.length > 0 && dayStart && dayEnd) {
    const resolvedDate =
      typeof dateString === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateString.trim())
        ? dateString.trim()
        : getDateInTimezone(dayStart, tz);

    for (let hour = 0; hour < 24; hour++) {
      for (const minute of [0, 30]) {
        const hh = String(hour).padStart(2, "0");
        const mm = minute === 0 ? "00" : "30";
        const slotStart = getZonedDateTime(`${resolvedDate}T${hh}:${mm}:00.000`, tz);
        if (slotStart >= evalNow || slotStart >= dayEnd) continue;
        const slotEnd = new Date(Math.min(slotStart.getTime() + 30 * 60 * 1000, dayEnd.getTime()));

        let slotWorkSeconds = 0;
        for (const s of workSessions) {
          const { overlapSeconds } = calculateIntervalOverlap(s, slotStart, slotEnd, evalNow);
          slotWorkSeconds += overlapSeconds;
        }
        slotWorkSeconds = Math.min(1800, slotWorkSeconds);

        if (slotWorkSeconds > 0) {
          const entry = ensureBucket(`${hour}:${mm}`);
          entry.workSeconds = slotWorkSeconds;
          entry.workMinutes = Math.max(1, Math.round(slotWorkSeconds / 60));
        }
      }
    }
  }

  let hasTelemetry = false;
  let trackedWorkSecondsSum = 0;
  let trackedWeightedScoreSum = 0;
  let telemetryCount = 0;
  let telemetryScoreSum = 0;

  for (const entry of buckets.values()) {
    entry.value = computeCanonicalBucketScore(entry);
    entry.hasTelemetry = entry.shotCount > 0 || entry.eventCount > 0;
    if (entry.hasTelemetry) {
      hasTelemetry = true;
      telemetryCount += 1;
      telemetryScoreSum += entry.value;
    }
    if (entry.workSeconds > 0) {
      trackedWorkSecondsSum += entry.workSeconds;
      trackedWeightedScoreSum += entry.value * entry.workSeconds;
    }
  }

  let activityScore = null;
  if (trackedWorkSecondsSum > 0) {
    activityScore = clampActivityPercent(trackedWeightedScoreSum / trackedWorkSecondsSum);
  } else if (hasTelemetry && telemetryCount > 0) {
    activityScore = clampActivityPercent(telemetryScoreSum / telemetryCount);
  }

  const activityBuckets = Array.from(buckets.values())
    .filter((b) => b.hasTelemetry || b.workSeconds > 0)
    .map((b) => ({
      time: b.time,
      value: b.value,
      workSeconds: b.workSeconds,
    }))
    .sort((a, b) => {
      const [ah, am] = a.time.split(":").map(Number);
      const [bh, bm] = b.time.split(":").map(Number);
      return ah * 60 + am - (bh * 60 + bm);
    });

  return {
    bucketsMap: buckets,
    activityBuckets,
    activityScore,
    hasTelemetry,
    hasTrackedWork: trackedWorkSecondsSum > 0,
  };
};

export const getActivity = async (req, res) => {
  try {
    const { userId } = req.params;
    const callerOrgId = normalizeId(req.user.organizationId || req.user.organization);
    const targetUserId = normalizeId(userId);

    const allowedUserIds = await getReportUserIds(req.user);

    if (allowedUserIds && allowedUserIds.length === 0) {
      return res.status(403).json({
        message: "Permission denied",
      });
    }

    if (
      allowedUserIds &&
      !allowedUserIds.some((id) => id.toString() === targetUserId.toString())
    ) {
      return res.status(403).json({
        message: "Permission denied",
      });
    }

    const targetUser = await userRepository.findUserByIdAndOrganization(targetUserId, callerOrgId);
    if (!targetUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const timezone = resolveUserTimezone(targetUser, req);
    const { date } = req.query;

    let dateString;
    if (date) {
      if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
        dateString = date.trim();
      } else {
        const parsed = new Date(date);
        if (isNaN(parsed.getTime())) {
          return res.status(400).json({
            message: "Invalid date format",
          });
        }
        dateString = getDateInTimezone(parsed, timezone);
      }
    } else {
      dateString = getTodayInTimezone(timezone);
    }

    const evalNow = new Date();
    const { start, end } = getZonedDayRange(dateString, timezone);

    const [screenshots, rawActivities, sessions] = await Promise.all([
      screenshotRepository.find(
        {
          userId: targetUserId,
          capturedAt: {
            gte: start,
            lt: end,
          },
        },
        { sort: { capturedAt: "asc" } }
      ),
      activityRepository.find(
        {
          userId: targetUserId,
          OR: [
            {
              eventTimestamp: {
                gte: start,
                lt: end,
              },
            },
            {
              eventTimestamp: null,
              createdAt: {
                gte: start,
                lt: end,
              },
            },
          ],
        },
        { sort: [{ eventTimestamp: "asc" }, { createdAt: "asc" }] }
      ),
      sessionRepository
        .findOverlappingSessions({
          userId: targetUserId,
          periodStart: start,
          periodEnd: end,
        })
        .catch(() => []),
    ]);

    const { bucketsMap, activityScore: computedScore } = computeCanonicalDailyActivity({
      screenshots,
      activities: rawActivities,
      sessions,
      dayStart: start,
      dayEnd: end,
      dateString,
      timezone,
      evalNow,
    });

    const activity = [];

    for (let hour = 0; hour < 24; hour++) {
      for (const minute of [0, 30]) {
        const bucketKey = `${hour}:${minute === 0 ? "00" : "30"}`;
        const bucket = bucketsMap.get(bucketKey);
        const avgScore = bucket ? bucket.value : 0;
        const workMins = bucket
          ? bucket.workMinutes ||
            (bucket.shotCount > 0
              ? bucket.shotCount * 5
              : bucket.eventCount > 0
              ? Math.min(Math.max(Math.round((bucket.eventCount * 10) / 60), 1), 30)
              : 0)
          : 0;

        activity.push({
          time: bucketKey,
          value: avgScore,
          workTime: workMins,
          color: "#6366F1",
        });
      }
    }

    const activityScore = typeof computedScore === "number" ? computedScore : 0;
    const idleTime = Math.max(0, Math.min(100, 100 - activityScore));

    return res.json({
      activity,
      activityScore,
      idleTime,
    });
  } catch (err) {
    console.error("GET ACTIVITY ERROR:", err);

    res.status(500).json({
      message: "Failed to get activity",
      error: "Failed to get activity",
    });
  }
};

const shiftCalendarDate = (dateStr, deltaDays) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().split("T")[0];
};

const normalizeTimelineDate = (raw, timezone) => {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (isNaN(parsed.getTime())) return null;
  return getDateInTimezone(parsed, timezone);
};

const sumClippedDaySeconds = (sessions, type, dayStart, dayEnd, dayKey, evalNow) => {
  const intervals = [];
  let legacyFallbackSeconds = 0;

  for (const s of sessions) {
    if (!s || (type === "break" ? s.type !== "break" : s.type === "break")) continue;
    if (s.startTime) {
      const { overlapSeconds, overlapStart, overlapEnd } = calculateIntervalOverlap(
        s,
        dayStart,
        dayEnd,
        evalNow
      );
      if (overlapSeconds > 0 && overlapStart && overlapEnd) {
        intervals.push({
          start: overlapStart.getTime(),
          end: overlapEnd.getTime(),
        });
      }
    } else if (s.date === dayKey) {
      legacyFallbackSeconds += Number(s.duration || 0);
    }
  }

  if (intervals.length === 0) {
    return legacyFallbackSeconds;
  }

  intervals.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const current = intervals[i];
    const last = merged[merged.length - 1];
    if (current.start <= last.end) {
      if (current.end > last.end) last.end = current.end;
    } else {
      merged.push(current);
    }
  }

  const mergedSeconds = merged.reduce(
    (sum, interval) => sum + Math.floor((interval.end - interval.start) / 1000),
    0
  );
  return mergedSeconds + legacyFallbackSeconds;
};

export const getActivityTimeline = async (req, res) => {
  try {
    const { userId } = req.params;
    const callerOrgId = normalizeId(req.user.organizationId || req.user.organization);
    const targetUserId = normalizeId(userId);

    const allowedUserIds = await getReportUserIds(req.user);

    if (allowedUserIds && allowedUserIds.length === 0) {
      return res.status(403).json({
        message: "Permission denied",
      });
    }

    if (
      allowedUserIds &&
      !allowedUserIds.some((id) => id.toString() === targetUserId.toString())
    ) {
      return res.status(403).json({
        message: "Permission denied",
      });
    }

    const targetUser = await userRepository.findUserByIdAndOrganization(targetUserId, callerOrgId);
    if (!targetUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const timezone = resolveUserTimezone(targetUser, req);
    const { startDate, endDate } = req.query;
    const startStr = normalizeTimelineDate(startDate, timezone);
    const endStr = normalizeTimelineDate(endDate, timezone);

    if (!startStr || !endStr || startStr > endStr) {
      return res.status(400).json({
        message: "Valid startDate and endDate are required",
      });
    }

    const evalNow = new Date();
    const { start: periodStart } = getZonedDayRange(startStr, timezone);
    const { end: periodEnd } = getZonedDayRange(endStr, timezone);

    const sessions = await sessionRepository.findOverlappingSessions({
      userId: targetUserId,
      periodStart,
      periodEnd,
    });

    const formatTime = (seconds) => {
      const h = Math.floor(seconds / 3600);
      const m = Math.floor((seconds % 3600) / 60);

      return `${h}h ${m}m`;
    };

    const timeline = [];
    let currentStr = startStr;
    let dayCount = 0;

    while (currentStr <= endStr && dayCount < 366) {
      const dayRange = getZonedDayRange(currentStr, timezone);
      const workSeconds = sumClippedDaySeconds(
        sessions,
        "work",
        dayRange.start,
        dayRange.end,
        currentStr,
        evalNow
      );
      const breakSeconds = sumClippedDaySeconds(
        sessions,
        "break",
        dayRange.start,
        dayRange.end,
        currentStr,
        evalNow
      );

      const [y, m, d] = currentStr.split("-").map(Number);
      const utcNoon = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

      timeline.push({
        date: utcNoon.toLocaleDateString("en-US", {
          timeZone: "UTC",
          month: "short",
          day: "2-digit",
          year: "numeric",
        }),
        workTime: formatTime(workSeconds),
        breakTime: formatTime(breakSeconds),
      });

      currentStr = shiftCalendarDate(currentStr, 1);
      dayCount += 1;
    }

    return res.json(timeline);
  } catch (err) {
    console.error("GET ACTIVITY TIMELINE ERROR:", err);

    res.status(500).json({
      message: "Failed to get activity timeline",
      error: "Failed to get activity timeline",
    });
  }
};

export const trackActivity = async (req, res) => {
  try {
    const { keyPresses, mouseClicks, mouseMoves, project, task, telemetry, idempotencyKey, eventTimestamp } = req.body;
    const callerOrgId = normalizeId(req.user.organizationId || req.user.organization);
    const callerUserId = normalizeId(req.user._id || req.user.id);

    const rawIdempotencyKey = idempotencyKey || telemetry?.summaryId || telemetry?.idempotencyKey || null;
    let validatedIdempotencyKey = null;
    if (rawIdempotencyKey !== null && rawIdempotencyKey !== undefined) {
      if (typeof rawIdempotencyKey !== "string" || !/^[a-zA-Z0-9_\-:]{1,128}$/.test(rawIdempotencyKey.trim())) {
        return res.status(400).json({
          message: "Invalid idempotencyKey format",
        });
      }
      validatedIdempotencyKey = rawIdempotencyKey.trim();
    }

    const rawEventTime = eventTimestamp || telemetry?.firstObservedAt || telemetry?.measuredStart || null;
    let validatedEventTimestamp = null;
    if (rawEventTime !== null && rawEventTime !== undefined) {
      if (typeof rawEventTime !== "string" && typeof rawEventTime !== "number" && !(rawEventTime instanceof Date)) {
        return res.status(400).json({
          message: "Invalid eventTimestamp format",
        });
      }
      const parsed = new Date(rawEventTime);
      const timeMs = parsed.getTime();
      if (isNaN(timeMs)) {
        return res.status(400).json({
          message: "Invalid eventTimestamp format",
        });
      }
      const minPlausible = new Date("2020-01-01T00:00:00.000Z").getTime();
      if (timeMs < minPlausible) {
        return res.status(400).json({
          message: "eventTimestamp is out of plausible range",
        });
      }
      const maxFuture = Date.now() + 10 * 60 * 1000; // 10 minutes clock drift tolerance
      if (timeMs > maxFuture) {
        return res.status(400).json({
          message: "eventTimestamp cannot be in the future",
        });
      }
      validatedEventTimestamp = parsed;
    }

    let resolvedProjectId = null;
    if (project) {
      const proj = await projectRepository.findProjectByIdAndOrganization(project, callerOrgId);
      if (proj) {
        resolvedProjectId = normalizeId(proj._id || proj.id);
      }
    }

    let resolvedTaskId = null;
    if (task) {
      const t = await taskRepository.findOne({ _id: task, organization: callerOrgId });
      if (t) {
        resolvedTaskId = normalizeId(t._id || t.id);
      }
    }

    let validatedTelemetry = null;
    if (telemetry && typeof telemetry === "object") {
      validatedTelemetry = {
        summaryId: validatedIdempotencyKey || (typeof telemetry.summaryId === "string" ? telemetry.summaryId : null),
        measuredStart: typeof telemetry.measuredStart === "string" ? telemetry.measuredStart : null,
        measuredEnd: typeof telemetry.measuredEnd === "string" ? telemetry.measuredEnd : null,
        firstObservedAt: typeof telemetry.firstObservedAt === "string" ? telemetry.firstObservedAt : null,
        lastObservedAt: typeof telemetry.lastObservedAt === "string" ? telemetry.lastObservedAt : null,
        totalEvents: typeof telemetry.totalEvents === "number" ? Math.max(0, telemetry.totalEvents) : 0,
        naturalGapsCount: typeof telemetry.naturalGapsCount === "number" ? Math.max(0, telemetry.naturalGapsCount) : 0,
        longestGapMs: typeof telemetry.longestGapMs === "number" ? Math.max(0, telemetry.longestGapMs) : 0,
        continuousDurationMs: typeof telemetry.continuousDurationMs === "number" ? Math.max(0, telemetry.continuousDurationMs) : 0,
        completeness: typeof telemetry.completeness === "string" ? telemetry.completeness : "unknown",
        sessionId: telemetry.sessionId ? normalizeId(telemetry.sessionId) : null,
        deviceId: telemetry.deviceId ? String(telemetry.deviceId).slice(0, 100) : null,
      };
    }

    // 1. Idempotency Check: if key provided, check for existing record before insert
    if (validatedIdempotencyKey) {
      const existing = await activityRepository.findOne({ idempotencyKey: validatedIdempotencyKey });
      if (existing) {
        const existingOwnerId = normalizeId(existing.user || existing.userId);
        if (existingOwnerId !== callerUserId) {
          return res.status(403).json({
            message: "Permission denied: idempotencyKey belongs to another user",
          });
        }
        const responsePayload = {
          success: true,
          activity: existing,
          duplicate: true,
        };
        if (validatedTelemetry) {
          responsePayload.telemetry = validatedTelemetry;
        }
        return res.status(200).json(responsePayload);
      }
    }

    const callerUser = await userRepository
      .findById(callerUserId, { populateOrganization: true })
      .catch(() => null);
    const activityTimezone = resolveUserTimezone(callerUser || req.user, req);
    const date = getDateInTimezone(validatedEventTimestamp || new Date(), activityTimezone);

    const safeCount = (val) => {
      const num = Number(val);
      return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
    };

    let activity;
    try {
      activity = await Activity.create({
        user: callerUserId,
        project: resolvedProjectId || null,
        task: resolvedTaskId || null,
        date,
        keyPresses: safeCount(keyPresses),
        mouseClicks: safeCount(mouseClicks),
        mouseMoves: safeCount(mouseMoves),
        idempotencyKey: validatedIdempotencyKey || null,
        eventTimestamp: validatedEventTimestamp || undefined,
        telemetry: validatedTelemetry || undefined,
      });
    } catch (createErr) {
      // 2. Handle simultaneous race condition: catch unique constraint error
      if (validatedIdempotencyKey && isDuplicateKeyError(createErr)) {
        const existing = await activityRepository.findOne({ idempotencyKey: validatedIdempotencyKey });
        if (existing) {
          const existingOwnerId = normalizeId(existing.user || existing.userId);
          if (existingOwnerId !== callerUserId) {
            return res.status(403).json({
              message: "Permission denied: idempotencyKey belongs to another user",
            });
          }
          const responsePayload = {
            success: true,
            activity: existing,
            duplicate: true,
          };
          if (validatedTelemetry) {
            responsePayload.telemetry = validatedTelemetry;
          }
          return res.status(200).json(responsePayload);
        }
      }
      throw createErr;
    }

    const responsePayload = {
      success: true,
      activity,
    };
    if (validatedTelemetry) {
      responsePayload.telemetry = validatedTelemetry;
    }

    res.json(responsePayload);
  } catch (err) {
    console.error("TRACK ACTIVITY ERROR:", err);

    res.status(500).json({
      message: "Failed to track activity",
      error: "Failed to track activity",
    });
  }
};

export const getSessionDetails = async (req, res) => {
  try {
    const { userId, startTime, endTime } = req.query;

    if (!userId || !startTime || !endTime) {
      return res.status(400).json({
        message: "Missing required params",
      });
    }

    const start = new Date(startTime);
    const end = new Date(endTime);

    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
      return res.status(400).json({
        message: "Invalid time range",
      });
    }

    const callerOrgId = normalizeId(req.user.organizationId || req.user.organization);
    const targetUserId = normalizeId(userId);

    const allowedUserIds = await getReportUserIds(req.user);

    if (allowedUserIds && allowedUserIds.length === 0) {
      return res.status(403).json({
        message: "Permission denied",
      });
    }

    if (
      allowedUserIds &&
      !allowedUserIds.some((id) => id.toString() === targetUserId.toString())
    ) {
      return res.status(403).json({
        message: "Permission denied",
      });
    }

    const targetUser = await userRepository.findUserByIdAndOrganization(targetUserId, callerOrgId);
    if (!targetUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const timezone = resolveUserTimezone(targetUser, req);

    const durationSeconds = Math.max(0, Math.floor((end - start) / 1000));
    const hours = Math.floor(durationSeconds / 3600);
    const minutes = Math.floor((durationSeconds % 3600) / 60);
    const workTime = `${hours}h ${minutes}m`;

    const activitiesInRange = await activityRepository.find(
      {
        user: targetUserId,
        OR: [
          {
            eventTimestamp: {
              gte: start,
              lte: end,
            },
          },
          {
            eventTimestamp: null,
            createdAt: {
              gte: start,
              lte: end,
            },
          },
        ],
      },
      { sort: [{ eventTimestamp: "asc" }, { createdAt: "asc" }] }
    );

    const screenshots = await screenshotRepository.find(
      {
        userId: targetUserId,
        capturedAt: {
          gte: start,
          lte: end,
        },
      },
      { sort: { capturedAt: "desc" } }
    );

    const usageLogs = await UsageLog.find({
      user: targetUserId,
      startTime: {
        $lt: end,
      },
      endTime: {
        $gt: start,
      },
    });

    const classifications = callerOrgId
      ? await AppClassification.find({
          organization: callerOrgId,
        })
      : [];

    const classificationMap = {};

    classifications.forEach((item) => {
      const key = item.appName?.trim().toLowerCase();
      if (key) {
        classificationMap[key] = item;
      }
    });

    const targetUserTeamId = normalizeId(
      targetUser.team?._id || targetUser.team?.id || targetUser.team
    );

    let productiveMs = 0;
    let neutralMs = 0;
    let unproductiveMs = 0;

    for (const log of usageLogs) {
      const appKey = log.appName?.trim().toLowerCase();
      const classification = appKey ? classificationMap[appKey] : null;
      const productivity = classification?.productivity || "neutral";

      if (productivity === "blacklisted") {
        continue;
      }

      if (classification) {
        const excludedUsers = (classification.excludedUsers || [])
          .map((id) => normalizeId(id))
          .filter(Boolean);
        if (excludedUsers.includes(targetUserId)) {
          continue;
        }

        const excludedTeams = (classification.excludedTeams || [])
          .map((id) => normalizeId(id))
          .filter(Boolean);
        if (targetUserTeamId && excludedTeams.includes(targetUserTeamId)) {
          continue;
        }
      }

      const logStartMs = new Date(log.startTime).getTime();
      const logEndMs = new Date(log.endTime).getTime();
      if (isNaN(logStartMs) || isNaN(logEndMs)) {
        continue;
      }

      const overlapStartMs = Math.max(logStartMs, start.getTime());
      const overlapEndMs = Math.min(logEndMs, end.getTime());
      const overlapMs = Math.max(0, overlapEndMs - overlapStartMs);

      if (overlapMs <= 0) {
        continue;
      }

      if (productivity === "productive") {
        productiveMs += overlapMs;
      } else if (productivity === "unproductive") {
        unproductiveMs += overlapMs;
      } else {
        neutralMs += overlapMs;
      }
    }

    const totalTrackedMs = productiveMs + neutralMs + unproductiveMs;

    let productivePercent = 0;
    let neutralPercent = 0;
    let unproductivePercent = 0;

    if (totalTrackedMs > 0) {
      const percentEntries = [
        { key: "productive", raw: (productiveMs / totalTrackedMs) * 100 },
        { key: "neutral", raw: (neutralMs / totalTrackedMs) * 100 },
        { key: "unproductive", raw: (unproductiveMs / totalTrackedMs) * 100 },
      ].map((entry) => ({
        ...entry,
        floor: Math.floor(entry.raw),
        remainder: entry.raw - Math.floor(entry.raw),
      }));

      let remainingPercent =
        100 - percentEntries.reduce((sum, entry) => sum + entry.floor, 0);
      const sortedByRemainder = [...percentEntries].sort(
        (a, b) => b.remainder - a.remainder
      );

      for (const entry of sortedByRemainder) {
        if (remainingPercent <= 0) break;
        entry.floor += 1;
        remainingPercent -= 1;
      }

      productivePercent = percentEntries[0].floor;
      neutralPercent = percentEntries[1].floor;
      unproductivePercent = percentEntries[2].floor;
    }

    const startMs = start.getTime();
    const endMs = end.getTime();

    const bucketMs = 60 * 1000;
    const anchorMs = Math.floor(startMs / bucketMs) * bucketMs;
    const maxBuckets = 1440;
    const rawLastIdx = Math.max(0, Math.floor((endMs - anchorMs) / bucketMs));
    const numBuckets = Math.max(1, Math.min(rawLastIdx + 1, maxBuckets));

    const buckets = Array.from({ length: numBuckets }, () => ({
      shotSum: 0,
      shotCount: 0,
      attributedShotSum: 0,
      attributedShotCount: 0,
      totalActions: 0,
      totalWeightedEffort: 0,
      activeIntervals: 0,
      eventCount: 0,
    }));

    const shotsAsc = [...screenshots]
      .filter((shot) => shot?.capturedAt && !isNaN(new Date(shot.capturedAt).getTime()))
      .sort(
        (a, b) =>
          new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime()
      );

    const MAX_SHOT_INTERVAL_MS = 15 * 60 * 1000;

    shotsAsc.forEach((shot, i) => {
      const shotMs = new Date(shot.capturedAt).getTime();
      const idx = Math.floor((shotMs - anchorMs) / bucketMs);
      const score = Math.min(100, Math.max(0, Number(shot.activityScore) || 0));

      if (idx >= 0 && idx < numBuckets) {
        buckets[idx].shotSum += score;
        buckets[idx].shotCount += 1;
      }

      const prevShotMs =
        i === 0 ? startMs : new Date(shotsAsc[i - 1].capturedAt).getTime();
      const intervalStartMs = Math.max(
        startMs,
        prevShotMs,
        shotMs - MAX_SHOT_INTERVAL_MS
      );
      const intervalEndMs = Math.min(endMs, shotMs);

      if (intervalEndMs >= intervalStartMs) {
        const startIdx = Math.max(
          0,
          Math.floor((intervalStartMs - anchorMs) / bucketMs)
        );
        const endIdx = Math.min(
          numBuckets - 1,
          Math.floor((intervalEndMs - anchorMs) / bucketMs)
        );
        for (let bIdx = startIdx; bIdx <= endIdx; bIdx++) {
          buckets[bIdx].attributedShotSum += score;
          buckets[bIdx].attributedShotCount += 1;
        }
      }
    });

    activitiesInRange.forEach((activity) => {
      const actTime =
        activity.eventTimestamp ||
        activity.telemetry?.firstObservedAt ||
        activity.telemetry?.measuredStart ||
        activity.createdAt;
      if (!actTime) return;
      const actMs = new Date(actTime).getTime();
      if (isNaN(actMs)) return;
      const idx = Math.floor((actMs - anchorMs) / bucketMs);
      if (idx < 0 || idx >= numBuckets) return;
      const { rawActions, weightedEffort } = computeWeightedIntervalEffort(activity);
      buckets[idx].totalActions += rawActions;
      buckets[idx].totalWeightedEffort += weightedEffort;
      buckets[idx].eventCount += 1;
      if (isActivityIntervalActive(activity)) {
        buckets[idx].activeIntervals += 1;
      }
    });

    const formatBucketLabel = (bucketStartMs) => {
      const dateObj = new Date(bucketStartMs);
      return new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(dateObj);
    };

    const evaluatedBuckets = buckets.map((bucket, idx) => {
      const bucketStartMs = anchorMs + idx * bucketMs;
      let value = 0;

      if (bucket.shotCount > 0 || bucket.eventCount > 0) {
        value = computeCanonicalBucketScore(bucket);
      } else if (bucket.attributedShotCount > 0) {
        value = clampActivityPercent(
          bucket.attributedShotSum / bucket.attributedShotCount
        );
      }

      return {
        time: formatBucketLabel(bucketStartMs),
        timestamp: new Date(bucketStartMs).toISOString(),
        value,
        totalActions: bucket.totalActions,
      };
    });

    // Factor silent 1-minute buckets across the tracked session duration
    const activityScore =
      evaluatedBuckets.length > 0
        ? clampActivityPercent(
            evaluatedBuckets.reduce((sum, b) => sum + b.value, 0) /
              evaluatedBuckets.length
          )
        : 0;

    const idleTime = Math.max(0, Math.min(100, 100 - activityScore));

    const chartData = evaluatedBuckets.map(({ time, timestamp, value }) => ({
      time,
      timestamp,
      value,
    }));

    return res.json({
      success: true,

      activityScore,

      idleTime,

      productivePercent,
      neutralPercent,
      unproductivePercent,

      chartData,

      screenshots,

      startTime,
      endTime,
      workTime,
      timezone,
    });
  } catch (err) {
    console.error("GET SESSION DETAILS ERROR:", err);

    res.status(500).json({
      message: "Failed to get session details",
      error: "Failed to get session details",
    });
  }
};
