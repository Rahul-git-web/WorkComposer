import { attendanceRepository } from "../db/repositories/attendance.repository.js";
import { sessionRepository } from "../db/repositories/session.repository.js";
import { userRepository } from "../db/repositories/user.repository.js";
import { timerRepository } from "../db/repositories/timer.repository.js";
import { screenshotRepository } from "../db/repositories/screenshot.repository.js";
import { activityRepository } from "../db/repositories/activity.repository.js";
import { projectTrackingRepository } from "../db/repositories/projectTracking.repository.js";
import {
  getIO,
  emitTrackingBroadcast,
  emitSessionUpdated,
} from "../socket/socket.js";
import Report from "../models/report.model.js";
import { getReportUserIds } from "../utils/reportAccess.js";
import { getAvatarUrl } from "../utils/avatar.js";
import {
  getUserTimezone,
  getDateRangeUTC,
  getDateInTimezone,
  getTodayInTimezone,
  resolveUserTimezone,
  getZonedDayRange,
  calculateIntervalOverlap,
  isValidTimezone,
  normalizeTimezone,
  FALLBACK_TIMEZONE,
} from "../utils/timezone.js";
import { generateDailyWorkReport } from "../services/dailyReport.service.js";
import { sendDailyWorkReportEmail } from "../services/dailyWorkReportEmail.service.js";
import { generateTeamDayObservations } from "../services/teamDayIntelligence.service.js";
import { normalizeId } from "../security/effectiveAuthContext.js";
import { computeCanonicalDailyActivity } from "./activity.controller.js";

const formatTime = (seconds) => {
  if (!seconds || isNaN(seconds)) return "0h 0m";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  return `${hours}h ${minutes}m`;
};

export const formatClockTime = (date, timezone) => {
  if (!date) return null;
  const d = new Date(date);
  if (isNaN(d.getTime())) return null;

  const tz = isValidTimezone(timezone) ? normalizeTimezone(timezone) : FALLBACK_TIMEZONE;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
};

export const getAttendanceData = async (req, res) => {
  try {
    const { startDate, endDate, sortBy = "name", order = "asc" } = req.query;

    const allowedUserIds = await getReportUserIds(req.user);

    if (allowedUserIds && allowedUserIds.length === 0) {
      return res.json([]);
    }

    const callerOrgId = normalizeId(req.user.organizationId || req.user.organization);
    const userQuery = {
      organization: callerOrgId,
    };

    if (allowedUserIds) {
      userQuery._id = {
        $in: allowedUserIds,
        in: allowedUserIds,
      };
    }

    if (req.query.users?.trim()) {
      const requestedIds = req.query.users.split(",").map((id) => normalizeId(id)).filter(Boolean);
      if (allowedUserIds) {
        const allowedSet = new Set(allowedUserIds.map((id) => id.toString()));
        const permitted = requestedIds.filter((id) => allowedSet.has(id));
        if (permitted.length === 0) {
          return res.json([]);
        }
        userQuery._id = {
          $in: permitted,
          in: permitted,
        };
      } else {
        userQuery._id = {
          $in: requestedIds,
          in: requestedIds,
        };
      }
    }

    if (req.query.teams?.trim()) {
      userQuery.team = {
        in: req.query.teams.split(",").filter(Boolean),
      };
    }

    const users = await userRepository.find(userQuery, {
      populate: [
        { path: "manager", select: "firstName lastName email role" },
        { path: "managers", select: "firstName lastName email role" },
        { path: "team", select: "name" },
      ],
    });

    const userIds = users.map((u) => normalizeId(u._id || u.id)).filter(Boolean);

    // Compute timezone bounds per user and overall bounding range for bulk fetching
    let globalMinStart = null;
    let globalMaxEnd = null;
    const userRanges = new Map();

    if (startDate && endDate) {
      for (const user of users) {
        const uid = normalizeId(user._id || user.id);
        const tz = resolveUserTimezone(user, req);
        const startRange = getZonedDayRange(startDate, tz);
        const endRange = getZonedDayRange(endDate, tz);
        userRanges.set(uid, {
          timezone: tz,
          periodStart: startRange.start,
          periodEnd: endRange.end,
        });
        if (!globalMinStart || startRange.start < globalMinStart) globalMinStart = startRange.start;
        if (!globalMaxEnd || endRange.end > globalMaxEnd) globalMaxEnd = endRange.end;
      }
    }

    // 1. Bulk Sessions Query (replaces N per-user queries with 1 bulk query)
    let bulkSessions = [];
    if (userIds.length > 0) {
      if (globalMinStart && globalMaxEnd) {
        bulkSessions = await sessionRepository.findOverlappingSessions({
          userIds,
          periodStart: globalMinStart,
          periodEnd: globalMaxEnd,
        });
      } else {
        bulkSessions = await sessionRepository.find({
          userId: { in: userIds },
        });
      }
    }

    const sessionsByUser = new Map();
    for (const s of bulkSessions) {
      const uid = normalizeId(s.userId || s.user);
      if (!sessionsByUser.has(uid)) sessionsByUser.set(uid, []);
      sessionsByUser.get(uid).push(s);
    }

    // 2. Bulk Active Timers Query (replaces N per-user queries with 1 bulk query)
    let bulkTimers = [];
    if (userIds.length > 0) {
      bulkTimers = await timerRepository.find({
        user: { in: userIds },
        status: "running",
      });
    }

    const activeTimerByUser = new Map();
    for (const t of bulkTimers) {
      const uid = normalizeId(t.userId || t.user);
      if (!activeTimerByUser.has(uid)) activeTimerByUser.set(uid, t);
    }

    // 3. Bulk Screenshots Query for single-day activity buckets (replaces N queries with 1 bulk query)
    let bulkScreenshots = [];
    if (userIds.length > 0 && startDate && endDate && startDate === endDate && globalMinStart && globalMaxEnd) {
      try {
        bulkScreenshots = await screenshotRepository.find({
          userId: { in: userIds },
          capturedAt: {
            gte: globalMinStart,
            lt: globalMaxEnd,
          },
        });
      } catch (bucketErr) {
        // Gracefully ignore screenshot lookup errors to avoid blocking attendance
      }
    }

    const screenshotsByUser = new Map();
    for (const shot of bulkScreenshots) {
      const uid = normalizeId(shot.userId || shot.user);
      if (!screenshotsByUser.has(uid)) screenshotsByUser.set(uid, []);
      screenshotsByUser.get(uid).push(shot);
    }

    // 3b. Bulk Activity Records Query for single-day activity buckets & input telemetry (single bulk query)
    let bulkActivities = [];
    if (userIds.length > 0 && startDate && endDate && startDate === endDate && globalMinStart && globalMaxEnd) {
      try {
        bulkActivities = await activityRepository.find({
          userId: { $in: userIds },
          OR: [
            {
              eventTimestamp: {
                gte: globalMinStart,
                lt: globalMaxEnd,
              },
            },
            {
              eventTimestamp: null,
              createdAt: {
                gte: globalMinStart,
                lt: globalMaxEnd,
              },
            },
          ],
        });
      } catch (actErr) {
        // Gracefully ignore activity lookup errors to avoid blocking attendance
      }
    }

    const activitiesByUser = new Map();
    for (const act of bulkActivities) {
      const uid = normalizeId(act.userId || act.user);
      if (!activitiesByUser.has(uid)) activitiesByUser.set(uid, []);
      activitiesByUser.get(uid).push(act);
    }

    const isSingleDayQuery = Boolean(
      userIds.length > 0 &&
        startDate &&
        endDate &&
        startDate === endDate &&
        globalMinStart &&
        globalMaxEnd
    );

    const userTimezones = {};
    for (const [uid, r] of userRanges.entries()) {
      userTimezones[uid] = r.timezone;
    }

    // 4. Bulk Team Day Intelligence Observations (for single-day queries)
    let intelligenceByUser = new Map();
    if (isSingleDayQuery) {
      try {
        const intelResult = await generateTeamDayObservations({
          organizationId: callerOrgId,
          userIds,
          date: startDate,
          timezone: resolveUserTimezone(req.user, req),
          userTimezones,
        });
        if (intelResult?.employeeObservations) {
          for (const [uid, obs] of Object.entries(intelResult.employeeObservations)) {
            intelligenceByUser.set(uid, obs);
          }
        }
      } catch (intelErr) {
        // Gracefully ignore intelligence lookup errors to prevent blocking attendance
      }
    }

    // 5. Bulk Previous-Day & 7-Day Historical Baseline Queries (for single-day queries, zero N+1)
    let prevDateStr = null;
    const baselineDateStrs = [];
    const histSessionsByUser = new Map();
    const histScreenshotsByUser = new Map();
    const histActivitiesByUser = new Map();

    if (isSingleDayQuery) {
      try {
        const [sYear, sMonth, sDay] = startDate.split("-").map(Number);
        for (let offset = 7; offset >= 1; offset--) {
          const d = new Date(Date.UTC(sYear, sMonth - 1, sDay - offset));
          baselineDateStrs.push(d.toISOString().split("T")[0]);
        }
        prevDateStr = baselineDateStrs[baselineDateStrs.length - 1] || null;
        const baselineStartDateStr = baselineDateStrs[0];

        let histMinStart = null;
        let histMaxEnd = null;
        for (const r of userRanges.values()) {
          const bStart = getZonedDayRange(baselineStartDateStr, r.timezone).start;
          if (!histMinStart || bStart < histMinStart) histMinStart = bStart;
          if (!histMaxEnd || r.periodStart > histMaxEnd) histMaxEnd = r.periodStart;
        }

        if (histMinStart && histMaxEnd && histMinStart < histMaxEnd) {
          const [histSessRes, histShotRes, histActRes] = await Promise.allSettled([
            sessionRepository.findOverlappingSessions({
              userIds,
              periodStart: histMinStart,
              periodEnd: histMaxEnd,
            }),
            screenshotRepository.find({
              userId: { in: userIds },
              capturedAt: { gte: histMinStart, lt: histMaxEnd },
            }),
            activityRepository.find({
              userId: { $in: userIds },
              OR: [
                { eventTimestamp: { gte: histMinStart, lt: histMaxEnd } },
                { eventTimestamp: null, createdAt: { gte: histMinStart, lt: histMaxEnd } },
              ],
            }),
          ]);

          const histSessions = histSessRes.status === "fulfilled" && Array.isArray(histSessRes.value) ? histSessRes.value : [];
          for (const s of histSessions) {
            const uid = normalizeId(s.userId || s.user);
            if (!histSessionsByUser.has(uid)) histSessionsByUser.set(uid, []);
            histSessionsByUser.get(uid).push(s);
          }

          const histShots = histShotRes.status === "fulfilled" && Array.isArray(histShotRes.value) ? histShotRes.value : [];
          for (const shot of histShots) {
            const uid = normalizeId(shot.userId || shot.user);
            if (!histScreenshotsByUser.has(uid)) histScreenshotsByUser.set(uid, []);
            histScreenshotsByUser.get(uid).push(shot);
          }

          const histActs = histActRes.status === "fulfilled" && Array.isArray(histActRes.value) ? histActRes.value : [];
          for (const act of histActs) {
            const uid = normalizeId(act.userId || act.user);
            if (!histActivitiesByUser.has(uid)) histActivitiesByUser.set(uid, []);
            histActivitiesByUser.get(uid).push(act);
          }
        }
      } catch (histErr) {
        // Gracefully ignore historical lookup errors to avoid blocking attendance
      }
    }

    const attendance = users.map((user) => {
      const userTargetId = normalizeId(user._id || user.id);
      const range = userRanges.get(userTargetId);
      const timezone = range?.timezone || resolveUserTimezone(user, req);
      const periodStart = range?.periodStart || null;
      const periodEnd = range?.periodEnd || null;

      const userAllSessions = sessionsByUser.get(userTargetId) || [];
      let sessions;
      if (periodStart && periodEnd) {
        sessions = userAllSessions.filter((s) => {
          const sStart = new Date(s.startTime);
          const sEnd = s.endTime ? new Date(s.endTime) : null;
          return sStart < periodEnd && (!sEnd || sEnd > periodStart);
        });
      } else {
        sessions = [...userAllSessions];
      }

      const activeTimer = activeTimerByUser.get(userTargetId);
      if (activeTimer?.startTime && !sessions.some((s) => !s.endTime)) {
        const timerStart = new Date(activeTimer.startTime);
        if (!periodStart || !periodEnd || timerStart < periodEnd) {
          sessions.push({
            userId: userTargetId,
            startTime: timerStart,
            endTime: null,
            type: "work",
          });
        }
      }

        const sortedSessions = [...sessions].sort(
          (a, b) => new Date(a.startTime) - new Date(b.startTime),
        );

        const evalNow = new Date();

        let workSeconds = 0;
        let breakSeconds = 0;

        if (periodStart && periodEnd) {
          for (const s of sessions) {
            const { overlapSeconds } = calculateIntervalOverlap(
              s,
              periodStart,
              periodEnd,
              evalNow,
            );
            if (s.type === "work") {
              workSeconds += overlapSeconds;
            } else if (s.type === "break") {
              breakSeconds += overlapSeconds;
            }
          }
        } else {
          workSeconds = sessions
            .filter((s) => s.type === "work")
            .reduce((sum, s) => sum + (s.duration || 0), 0);

          breakSeconds = sessions
            .filter((s) => s.type === "break")
            .reduce((sum, s) => sum + (s.duration || 0), 0);
        }

        const dailyData = {};

        if (startDate && endDate) {
          const startParts = startDate.split("-").map(Number);
          const endParts = endDate.split("-").map(Number);

          let currentDate = new Date(
            Date.UTC(startParts[0], startParts[1] - 1, startParts[2]),
          );

          const finalDate = new Date(
            Date.UTC(endParts[0], endParts[1] - 1, endParts[2]),
          );

          while (currentDate <= finalDate) {
            const dateKey = currentDate.toISOString().split("T")[0];

            dailyData[dateKey] = {
              date: dateKey,
              workSeconds: 0,
              breakSeconds: 0,
              sessions: [],
            };

            currentDate.setUTCDate(currentDate.getUTCDate() + 1);
          }

          for (const [dateKey, dayObj] of Object.entries(dailyData)) {
            const dayRange = getZonedDayRange(dateKey, timezone);
            const dayStart = dayRange.start;
            const dayEnd = dayRange.end;

            for (const session of sessions) {
              const { overlapSeconds, isContained } = calculateIntervalOverlap(
                session,
                dayStart,
                dayEnd,
                evalNow,
              );

              if (isContained || overlapSeconds > 0) {
                if (session.type === "work") {
                  dayObj.workSeconds += overlapSeconds;
                } else if (session.type === "break") {
                  dayObj.breakSeconds += overlapSeconds;
                }
                dayObj.sessions.push(session);
              }
            }
          }
        } else {
          sessions.forEach((session) => {
            const date =
              session.date ||
              (session.startTime
                ? getDateInTimezone(session.startTime, timezone)
                : "");

            if (!dailyData[date]) {
              dailyData[date] = {
                date,
                workSeconds: 0,
                breakSeconds: 0,
                sessions: [],
              };
            }

            const dur = session.duration || 0;
            if (session.type === "work") {
              dailyData[date].workSeconds += dur;
            }

            if (session.type === "break") {
              dailyData[date].breakSeconds += dur;
            }

            dailyData[date].sessions.push(session);
          });
        }

        const dailyDataArray = Object.values(dailyData).map((day) => ({
          date: day.date,
          workTime: formatTime(day.workSeconds),
          breakTime: formatTime(day.breakSeconds),
          sessions: day.sessions,
        }));

        const firstSession = sortedSessions[0];
        const lastSession = sortedSessions[sortedSessions.length - 1];

        const firstPunchTime = firstSession
          ? formatClockTime(
              periodStart && new Date(firstSession.startTime) < periodStart
                ? periodStart
                : firstSession.startTime,
              timezone,
            )
          : null;

        const lastPunchTime = lastSession
          ? lastSession.endTime
            ? formatClockTime(
                periodEnd && new Date(lastSession.endTime) > periodEnd
                  ? periodEnd
                  : lastSession.endTime,
                timezone,
              )
            : null
          : null;

        let activityBuckets = undefined;
        let userActivityScore = null;
        let prevDayWorkSeconds = undefined;
        let prevDayActivityScore = undefined;
        let workSecondsDelta = undefined;
        let prevDayActivityDelta = undefined;
        let historicalAvgActivity = undefined;
        let activityDelta = undefined;

        if (isSingleDayQuery && periodStart && periodEnd) {
          try {
            const dayTelemetry = computeDayActivityBucketsAndScore({
              screenshots: screenshotsByUser.get(userTargetId) || [],
              activities: activitiesByUser.get(userTargetId) || [],
              sessions: userAllSessions,
              dayStart: periodStart,
              dayEnd: periodEnd,
              dateString: startDate,
              timezone,
              evalNow,
            });
            activityBuckets = dayTelemetry.activityBuckets;
            userActivityScore = dayTelemetry.activityScore;
          } catch (bucketErr) {
            // Gracefully ignore telemetry lookup errors to avoid blocking attendance
          }

          try {
            const combinedHistSessions = dedupeById([
              ...(histSessionsByUser.get(userTargetId) || []),
              ...userAllSessions,
            ]);
            const combinedHistShots = dedupeById([
              ...(histScreenshotsByUser.get(userTargetId) || []),
              ...(screenshotsByUser.get(userTargetId) || []),
            ]);
            const combinedHistActs = dedupeById([
              ...(histActivitiesByUser.get(userTargetId) || []),
              ...(activitiesByUser.get(userTargetId) || []),
            ]);

            if (prevDateStr) {
              const prevRange = getZonedDayRange(prevDateStr, timezone);
              prevDayWorkSeconds = sumMergedSessionSeconds(
                combinedHistSessions,
                "work",
                prevRange.start,
                prevRange.end,
                evalNow,
              );
              const prevTelemetry = computeDayActivityBucketsAndScore({
                screenshots: combinedHistShots,
                activities: combinedHistActs,
                sessions: combinedHistSessions,
                dayStart: prevRange.start,
                dayEnd: prevRange.end,
                dateString: prevDateStr,
                timezone,
                evalNow,
              });
              prevDayActivityScore = prevTelemetry.activityScore;
              workSecondsDelta = prevDayWorkSeconds > 0 ? workSeconds - prevDayWorkSeconds : null;
              prevDayActivityDelta =
                typeof userActivityScore === "number" && typeof prevDayActivityScore === "number"
                  ? userActivityScore - prevDayActivityScore
                  : null;
            }

            let histScoreSum = 0;
            let histScoreCount = 0;
            for (const bDate of baselineDateStrs) {
              const bRange = getZonedDayRange(bDate, timezone);
              const bTelemetry = computeDayActivityBucketsAndScore({
                screenshots: combinedHistShots,
                activities: combinedHistActs,
                sessions: combinedHistSessions,
                dayStart: bRange.start,
                dayEnd: bRange.end,
                dateString: bDate,
                timezone,
                evalNow,
              });
              if (typeof bTelemetry.activityScore === "number") {
                histScoreSum += bTelemetry.activityScore;
                histScoreCount += 1;
              }
            }
            historicalAvgActivity =
              histScoreCount > 0 ? Math.round(histScoreSum / histScoreCount) : null;

            if (typeof prevDayActivityDelta === "number") {
              activityDelta = prevDayActivityDelta;
            } else if (
              typeof userActivityScore === "number" &&
              typeof historicalAvgActivity === "number"
            ) {
              activityDelta = userActivityScore - historicalAvgActivity;
            } else {
              activityDelta = null;
            }
          } catch (histCalcErr) {
            // Gracefully ignore historical calculation errors
          }
        }

        const userIntel = intelligenceByUser.get(userTargetId);
        const unusualActivityMinutes = userIntel?.unusualActivityMinutes ?? null;
        const unusualActivityMeasured = userIntel?.unusualActivityMeasured ?? false;
        const unusualActivityCount = userIntel?.unusualActivityCount;
        const bucketPatterns = userIntel?.bucketPatterns || {};

        if (Array.isArray(activityBuckets)) {
          activityBuckets.forEach((b) => {
            if (bucketPatterns[b.time]?.unusualInput) {
              b.unusualInput = true;
            }
          });
        }

        const hasRunningTimer = Boolean(
          activeTimer && activeTimer.status !== "stopped",
        );
        const hasOpenWorkSession = userAllSessions.some(
          (s) => s.type === "work" && !s.endTime,
        );
        const hasDeviceTracking = Boolean(
          user.devices?.some(
            (device) => device.isOnline === true && device.isTracking === true,
          ),
        );
        const isTracking =
          hasRunningTimer || hasOpenWorkSession || hasDeviceTracking;
        const isOnBreak = Boolean(user.breakStartTime && !isTracking);
        const trackingStatus = isTracking
          ? "Working"
          : isOnBreak
            ? "On Break"
            : "Not tracking";

        return {
          id: userTargetId,
          _id: user._id || userTargetId,
          activityBuckets,
          activityScore: userActivityScore,
          prevDayWorkSeconds,
          prevDayActivityScore,
          workSecondsDelta,
          prevDayActivityDelta,
          historicalAvgActivity,
          activityDelta,
          unusualActivityMinutes,
          unusualActivityMeasured,
          unusualActivityCount,

          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          avatar: getAvatarUrl(user.avatar),

          managers: Array.isArray(user.managers)
            ? user.managers
                .filter(
                  (m) =>
                    m &&
                    typeof m === "object" &&
                    String(m.role || "").toLowerCase() !== "owner",
                )
                .map((m) => ({
                  _id: normalizeId(m._id || m.id),
                  id: normalizeId(m._id || m.id),
                  firstName: m.firstName,
                  lastName: m.lastName,
                  email: m.email,
                  ...(m.role ? { role: m.role } : {}),
                }))
            : [],

          manager:
            Array.isArray(user.managers) &&
            user.managers.some(
              (m) =>
                m &&
                typeof m === "object" &&
                String(m.role || "").toLowerCase() !== "owner",
            )
              ? (() => {
                  const firstValid = user.managers.find(
                    (m) =>
                      m &&
                      typeof m === "object" &&
                      String(m.role || "").toLowerCase() !== "owner",
                  );
                  return firstValid
                    ? {
                        _id: normalizeId(firstValid._id || firstValid.id),
                        id: normalizeId(firstValid._id || firstValid.id),
                        firstName: firstValid.firstName,
                        lastName: firstValid.lastName,
                        email: firstValid.email,
                        ...(firstValid.role ? { role: firstValid.role } : {}),
                      }
                    : null;
                })()
              : user.manager &&
                  typeof user.manager === "object" &&
                  String(user.manager.role || "").toLowerCase() !== "owner"
                ? {
                    _id: normalizeId(user.manager._id || user.manager.id),
                    id: normalizeId(user.manager._id || user.manager.id),
                    firstName: user.manager.firstName,
                    lastName: user.manager.lastName,
                    email: user.manager.email,
                    ...(user.manager.role ? { role: user.manager.role } : {}),
                  }
                : null,

          isTracking,
          isOnBreak,
          trackingStatus,

          team: user.team || "Default team",

          name: `${user.firstName} ${user.lastName}`,

          workSeconds,

          breakSeconds,

          workTime: formatTime(workSeconds),

          breakTime: formatTime(breakSeconds),

          startTime: firstPunchTime,

          finishTime: lastPunchTime,

          sessionsCount: sessions.length,

          sessions,

          dailyData: dailyDataArray,

          timezone,
        };
      });

    attendance.sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case "team": {
          const teamA = typeof a.team === "object" ? (a.team?.name || "") : (a.team || "");
          const teamB = typeof b.team === "object" ? (b.team?.name || "") : (b.team || "");
          comparison = teamA.localeCompare(teamB);
          break;
        }

        case "workTime":
          comparison = a.workSeconds - b.workSeconds;
          break;

        case "breakTime":
          comparison = a.breakSeconds - b.breakSeconds;
          break;

        default:
          comparison = (a.name || "").localeCompare(b.name || "");
          break;
      }

      return order === "asc" ? comparison : -comparison;
    });

    return res.json(attendance);
  } catch (error) {
    console.error("GET ATTENDANCE DATA ERROR:", error);
    res.status(500).json({
      message: "Failed to get attendance data",
      error: "Failed to get attendance data",
    });
  }
};

/**
 * Deduplicates database records by normalized _id/id (preserving order).
 */
function dedupeById(items) {
  const seen = new Set();
  const result = [];
  for (const item of items || []) {
    if (!item) continue;
    const id = normalizeId(item._id || item.id);
    if (id) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    result.push(item);
  }
  return result;
}

/**
 * Computes 30-minute bucketed activity scores and overall day score inside [dayStart, dayEnd).
 */
function computeDayActivityBucketsAndScore({
  screenshots = [],
  activities = [],
  sessions = [],
  dayStart,
  dayEnd,
  dateString = null,
  timezone,
  evalNow = new Date(),
}) {
  const { activityBuckets, activityScore } = computeCanonicalDailyActivity({
    screenshots,
    activities,
    sessions,
    dayStart,
    dayEnd,
    dateString,
    timezone,
    evalNow,
  });

  if (!Array.isArray(activityBuckets) || activityBuckets.length === 0) {
    return { activityBuckets: undefined, activityScore: null };
  }

  return {
    activityBuckets: activityBuckets.map(({ time, value }) => ({ time, value })),
    activityScore,
  };
}

/**
 * Merges overlapping session intervals of a given type inside [start, end)
 * so concurrent or duplicated sessions never double-count daily totals.
 */
function sumMergedSessionSeconds(sessions, type, start, end, evalNow) {
  const intervals = [];
  for (const s of sessions || []) {
    if (!s || s.type !== type) continue;
    const { overlapSeconds, overlapStart, overlapEnd } = calculateIntervalOverlap(
      s,
      start,
      end,
      evalNow,
    );
    if (overlapSeconds > 0 && overlapStart && overlapEnd) {
      intervals.push({
        start: overlapStart.getTime(),
        end: overlapEnd.getTime(),
      });
    }
  }

  if (intervals.length === 0) return 0;

  intervals.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const curr = intervals[i];
    const prev = merged[merged.length - 1];
    if (curr.start <= prev.end) {
      if (curr.end > prev.end) {
        prev.end = curr.end;
      }
    } else {
      merged.push(curr);
    }
  }

  let totalSeconds = 0;
  for (const interval of merged) {
    totalSeconds += Math.floor((interval.end - interval.start) / 1000);
  }
  return totalSeconds;
}

/**
 * Closes any live running timer, open break marker, or unclosed session on the server
 * when Finish Day is invoked so final day metrics include work right up to finishTime.
 */
async function closeActiveTrackingForFinish({ user, userId, organizationId, timezone, now }) {
  let closedTracking = false;
  let io = null;
  try {
    io = getIO();
  } catch {
    io = null;
  }

  const resolvedOrgId = normalizeId(
    organizationId || user?.organization?._id || user?.organizationId || user?.organization,
  );
  const finishDate = getDateInTimezone(now, timezone);

  const activeTimer = await timerRepository.findActiveTimerByUser(userId).catch(() => null);
  if (activeTimer && activeTimer.status !== "stopped") {
    const tId = normalizeId(activeTimer._id || activeTimer.id);
    const tStart = activeTimer.startTime ? new Date(activeTimer.startTime) : now;
    const duration = Math.max(0, Math.floor((now.getTime() - tStart.getTime()) / 1000));

    const claim = await timerRepository.stopTimerIfRunning(
      tId,
      { endTime: now, duration, status: "stopped" },
      { userId, populateProject: true, populateTask: true },
    );

    if (claim?.claimed && claim.count !== 0) {
      const claimedTimer = claim.timer || activeTimer;
      const claimedStart = claimedTimer.startTime ? new Date(claimedTimer.startTime) : tStart;
      const sessionDate = getDateInTimezone(claimedStart, timezone);

      await sessionRepository.create({
        userId,
        startTime: claimedStart,
        endTime: now,
        duration,
        type: "work",
        date: sessionDate,
      });

      const projId = normalizeId(claimedTimer.project?._id || claimedTimer.project?.id || claimedTimer.project || claimedTimer.projectId);
      const taskId = normalizeId(claimedTimer.task?._id || claimedTimer.task?.id || claimedTimer.task || claimedTimer.taskId);
      if (projId && taskId) {
        await projectTrackingRepository.create({
          user: userId,
          project: projId,
          task: taskId,
          startTime: claimedStart,
          endTime: now,
          duration,
          date: getDateInTimezone(claimedStart, timezone),
        });
      }

      await userRepository.findByIdAndUpdate(userId, { breakStartTime: null });
      closedTracking = true;

      if (io) {
        const stoppedPayload = { ...claimedTimer, isBreak: false, status: "stopped" };
        io.to(`user:${String(userId)}`).emit("timerStopped", stoppedPayload);
        emitTrackingBroadcast("tracking:stopped", {
          userId,
          organizationId: resolvedOrgId,
          status: "stopped",
          isTracking: false,
          isBreak: false,
          timer: claimedTimer,
          date: sessionDate,
        });
      }
    }
  } else if (user?.breakStartTime) {
    const breakStart = new Date(user.breakStartTime);
    if (!Number.isNaN(breakStart.getTime()) && breakStart < now) {
      const breakDuration = Math.max(0, Math.floor((now.getTime() - breakStart.getTime()) / 1000));
      if (breakDuration > 0 && getDateInTimezone(breakStart, timezone) === getDateInTimezone(now, timezone)) {
        await sessionRepository.create({
          userId,
          startTime: breakStart,
          endTime: now,
          duration: breakDuration,
          type: "break",
          date: getDateInTimezone(breakStart, timezone),
        });
      }
    }
    await userRepository.findByIdAndUpdate(userId, { breakStartTime: null });
    closedTracking = true;

    if (io) {
      const clearedPayload = { isBreak: false, status: "stopped" };
      io.to(`user:${String(userId)}`).emit("timerStopped", clearedPayload);
      emitTrackingBroadcast("tracking:stopped", {
        userId,
        organizationId: resolvedOrgId,
        status: "stopped",
        isTracking: false,
        isBreak: false,
        timer: null,
        date: finishDate,
      });
    }
  }

  // Defensive check for any dangling open Session record left without endTime
  const openSession = await sessionRepository.findActiveSession(userId).catch(() => null);
  if (openSession && !openSession.endTime) {
    const openStart = openSession.startTime ? new Date(openSession.startTime) : now;
    const openDuration = Math.max(0, Math.floor((now.getTime() - openStart.getTime()) / 1000));
    await sessionRepository.findByIdAndUpdate(openSession._id || openSession.id, {
      endTime: now,
      duration: openDuration,
    });
    closedTracking = true;
    emitSessionUpdated({
      userId,
      organizationId: resolvedOrgId,
      date: getDateInTimezone(openStart, timezone),
      type: "session-finished",
    });
  }

  return { closedTracking, io };
}

export const getUserAttendanceSummary = async (req, res) => {
  try {
    const { userId } = req.params;
    const callerOrgId = normalizeId(req.user.organizationId || req.user.organization);
    const callerUserId = normalizeId(req.user._id || req.user.id);
    const targetUserId = normalizeId(userId);

    // Subordinate access gating: enforce reportAccess boundaries when inspecting other users
    if (targetUserId.toString() !== callerUserId.toString()) {
      const allowedUserIds = await getReportUserIds(req.user);

      if (
        allowedUserIds &&
        !allowedUserIds.some((id) => id.toString() === targetUserId.toString())
      ) {
        return res.status(403).json({
          message: "Permission denied",
        });
      }
    }

    const user = await userRepository.findUserByIdAndOrganization(targetUserId, callerOrgId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const timezone = resolveUserTimezone(user, req);
    const today = getTodayInTimezone(timezone);
    const rawStartDate =
      typeof req.query?.startDate === "string" ? req.query.startDate.trim() : "";
    const rawEndDate =
      typeof req.query?.endDate === "string" ? req.query.endDate.trim() : "";

    const startRange = rawStartDate
      ? getZonedDayRange(rawStartDate, timezone)
      : getZonedDayRange(today, timezone);
    const endRange = rawEndDate
      ? getZonedDayRange(rawEndDate, timezone)
      : startRange;

    const start = startRange.start;
    const end = endRange.end >= start ? endRange.end : startRange.end;

    const rawSessions = await sessionRepository.findOverlappingSessions({
      userId: targetUserId,
      periodStart: start,
      periodEnd: end,
    });
    const sessions = Array.isArray(rawSessions) ? [...rawSessions] : [];

    const evalNow = new Date();
    if (!sessions.some((s) => !s.endTime) && evalNow > start) {
      try {
        const activeTimer = await timerRepository.findActiveTimerByUser(targetUserId);
        if (activeTimer?.startTime) {
          const timerStart = new Date(activeTimer.startTime);
          if (!Number.isNaN(timerStart.getTime()) && timerStart < end) {
            sessions.push({
              userId: targetUserId,
              startTime: timerStart,
              endTime: null,
              type: "work",
            });
          }
        }
      } catch {
        // Ignore timer lookup errors in isolated unit tests without DB connectivity
      }
    }

    const workSeconds = sumMergedSessionSeconds(sessions, "work", start, end, evalNow);
    const breakSeconds = sumMergedSessionSeconds(sessions, "break", start, end, evalNow);

    const isSingleDay = !rawEndDate || rawEndDate === (rawStartDate || today);
    let attendanceRecord = null;
    if (isSingleDay) {
      try {
        attendanceRecord = await attendanceRepository.findOne({
          user: targetUserId,
          date: {
            gte: start,
            lt: end,
          },
        });
      } catch {
        attendanceRecord = null;
      }
    }

    const finishTime = attendanceRecord?.finishTime || null;

    res.json({
      workSeconds,
      breakSeconds,
      workTime: formatTime(workSeconds),
      breakTime: formatTime(breakSeconds),
      startTime: attendanceRecord?.startTime || null,
      finishTime,
      isFinished: Boolean(finishTime),
    });
  } catch (err) {
    console.error("GET USER ATTENDANCE SUMMARY ERROR:", err);

    res.status(500).json({
      message: "Failed to get attendance summary",
      error: "Failed to get attendance summary",
    });
  }
};

export const finishAttendance = async (req, res) => {
  try {
    const userId = normalizeId(req.user._id || req.user.id);

    const user = await userRepository.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const timezone = resolveUserTimezone(user, req);

    const now = new Date();
    const today = getTodayInTimezone(timezone, now);

    const { start, end } = getZonedDayRange(today, timezone);

    const callerOrgId = normalizeId(
      user.organization?._id || user.organizationId || user.organization || req.user.organization,
    );

    const { io } = await closeActiveTrackingForFinish({
      user,
      userId,
      organizationId: callerOrgId,
      timezone,
      now,
    });

    const sessions = await sessionRepository.findOverlappingSessions({
      userId,
      periodStart: start,
      periodEnd: end,
    });

    const workSeconds = sumMergedSessionSeconds(sessions, "work", start, end, now);
    const breakSeconds = sumMergedSessionSeconds(sessions, "break", start, end, now);

    const firstSession = [...(sessions || [])].sort(
      (a, b) => new Date(a.startTime) - new Date(b.startTime),
    )[0];

    const attendance = await attendanceRepository.findOneAndUpdate(
      {
        user: userId,
        date: {
          gte: start,
          lt: end,
        },
      },
      {
        $set: {
          user: userId,
          organization: req.user.organization,
          date: firstSession?.startTime || now,
          workTime: workSeconds,
          breakTime: breakSeconds,
          startTime: firstSession?.startTime || now,
          finishTime: now,
        },
      },
      {
        new: true,
        upsert: true,
      },
    );

    const reportRecord = await Report.create({
      user: userId,
      type: "daily-work",
      status: "done",
      generatedAt: now,
      startDate: today,
      endDate: today,
    });

    const report = await generateDailyWorkReport(userId, today, {
      startTime: attendance?.startTime || firstSession?.startTime || now,
      finishTime: attendance?.finishTime || now,
      workSeconds,
      breakSeconds,
      timezone,
    });

    // Send the report by email.
    // Email failure must not fail Finish Day.
    const emailSent = Boolean(
      await sendDailyWorkReportEmail({
        user,
        report,
      }),
    );

    if (io) {
      emitSessionUpdated({
        userId,
        organizationId: callerOrgId,
        date: today,
        type: "day-finished",
        extra: {
          isFinished: true,
          finishTime: attendance?.finishTime || now,
        },
      });
    }

    return res.json({
      success: true,
      message: "Workday finished successfully",
      emailSent,
      isFinished: true,
      attendance,
      report,
      reportRecord,
    });
  } catch (err) {
    console.error("FINISH ATTENDANCE ERROR:", err);

    return res.status(500).json({
      message: "Failed to finish workday",
      error: "Failed to finish workday",
    });
  }
};

export const getDailyWorkReport = async (req, res) => {
  try {
    const userId = normalizeId(req.user._id || req.user.id);
    const { date } = req.query;

    const user = await userRepository.findById(userId);
    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const timezone = resolveUserTimezone(user, req);
    const targetDate =
      typeof date === "string" && date.trim()
        ? date.trim()
        : getTodayInTimezone(timezone);
    const { start, end } = getZonedDayRange(targetDate, timezone);

    const attendance = await attendanceRepository
      .findOne({
        user: userId,
        date: {
          gte: start,
          lt: end,
        },
      })
      .catch(() => null);

    const report = await generateDailyWorkReport(userId, targetDate, {
      startTime: attendance?.startTime || null,
      finishTime: attendance?.finishTime || null,
      timezone,
    });

    return res.json({
      success: true,
      isFinished: Boolean(attendance?.finishTime),
      report,
    });
  } catch (err) {
    console.error("GET DAILY WORK REPORT ERROR:", err);

    return res.status(500).json({
      message: "Failed to get daily work report",
      error: "Failed to get daily work report",
    });
  }
};
