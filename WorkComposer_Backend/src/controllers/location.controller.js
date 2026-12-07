import Location from "../models/location.model.js";
import User from "../models/user.model.js";
import { hasPermission } from "../middleware/permission.middleware.js";
import geocoder from "../utils/geocoder.js";
import { getAvatarUrl } from "../utils/avatar.js";
import { timeTrackingSettingsRepository, userRepository } from "../db/repositories/index.js";
import resolveTrackingSettings from "../utils/resolveTrackingSettings.js";
import { normalizeId } from "../security/effectiveAuthContext.js";
import {
  getZonedDayRange,
  isValidTimezone,
  normalizeTimezone,
  resolveUserTimezone,
} from "../utils/timezone.js";

// SAVE LOCATION
export const saveLocation = async (req, res) => {
  try {
    const callerOrgId = normalizeId(req.user?.organizationId || req.user?.organization);
    const callerUserId = normalizeId(req.user?._id || req.user?.id);
    if (callerOrgId && callerUserId) {
      const [orgSettings, callerUser] = await Promise.all([
        timeTrackingSettingsRepository.findOne({ organization: callerOrgId }),
        userRepository.findById(callerUserId),
      ]);
      const effective = resolveTrackingSettings(orgSettings, callerUser || req.user);
      if (effective?.tracking?.ipTracking === false) {
        return res.status(200).json({
          success: true,
          skipped: true,
          reason: "ip_tracking_disabled",
        });
      }
    }

    const { latitude, longitude, accuracy } = req.body;

    let address = {};

    try {
      const [result] = await geocoder.reverse({
        lat: latitude,
        lon: longitude,
      });

      if (result) {
        address = {
          country: result.country || "",
          state: result.state || "",
          city:
            result.city ||
            result.administrativeLevels?.level2long ||
            result.county ||
            "",
          postalCode: result.zipcode || "",
          address: result.formattedAddress || "",
        };
      }
    } catch (err) {
      console.error("Reverse geocoding failed:", err.message);
    }

    let ipAddress = "";
    let serviceProvider = "";

    try {
      ipAddress =
        req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
        req.socket.remoteAddress ||
        "";

      if (ipAddress === "::1") {
        ipAddress = "127.0.0.1";
      }

      // Skip localhost during development
      if (ipAddress !== "127.0.0.1") {
        const response = await fetch(
          `https://api.ipinfo.io/lite/${ipAddress}?token=${process.env.IPINFO_TOKEN}`,
        );

        if (response.ok) {
          const info = await response.json();

          serviceProvider = info.org || "";
        }
      }
    } catch (err) {
      console.error("IP lookup failed:", err.message);
    }

    const location = await Location.findOneAndUpdate(
      {
        organization: req.user.organization,
        user: req.user._id,
      },
      {
        organization: req.user.organization,

        latitude,
        longitude,
        accuracy,

        country: address.country,
        state: address.state,
        city: address.city,
        postalCode: address.postalCode,
        address: address.address,

        ipAddress,
        serviceProvider,

        trackedAt: new Date(),
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      },
    );

    res.json(location);
  } catch (err) {
    console.error("SAVE LOCATION ERROR:", err);

    res.status(500).json({
      message: "Failed to save location",
      error: "Failed to save location",
    });
  }
};

// GET LIVE LOCATIONS
export const getLocations = async (req, res) => {
  try {
    const { startDate, endDate, teams, users } = req.query;

    const canManageUsers = await hasPermission(req.user, "manage_users");

    const query = {
      organization: req.user.organization,
    };

    const rawTeamIds =
      typeof teams === "string"
        ? teams
            .split(",")
            .map((id) => id.trim())
            .filter((id) => id && id !== "[object Object]")
        : [];
    const rawUserIds =
      typeof users === "string"
        ? users
            .split(",")
            .map((id) => id.trim())
            .filter((id) => id && id !== "[object Object]")
        : [];

    // Employees can only see themselves
    if (!canManageUsers) {
      query.user = req.user._id;
    } else if (rawTeamIds.length > 0) {
      const teamUsers = await User.find({
        organization: req.user.organization,
        team: {
          $in: rawTeamIds,
        },
      }).select("_id");

      const teamUserIds = teamUsers.map((u) => u._id.toString());

      if (rawUserIds.length > 0) {
        const userSet = new Set(rawUserIds);
        query.user = {
          $in: teamUserIds.filter((id) => userSet.has(id)),
        };
      } else {
        query.user = {
          $in: teamUsers.map((u) => u._id),
        };
      }
    } else if (rawUserIds.length > 0) {
      query.user = {
        $in: rawUserIds,
      };
    }

    // Zoned date filter
    if (startDate && endDate) {
      const requestedTz = req.query?.timezone;
      const effectiveTz =
        requestedTz && isValidTimezone(requestedTz)
          ? normalizeTimezone(requestedTz)
          : resolveUserTimezone(req.user, req);
      const { start } = getZonedDayRange(String(startDate).trim(), effectiveTz);
      const { end } = getZonedDayRange(String(endDate).trim(), effectiveTz);

      query.trackedAt = {
        $gte: start,
        $lt: end,
      };
    }

    const records = await Location.find(query)
      .populate({
        path: "user",
        select: "firstName lastName email avatar team",
      })
      .sort({
        trackedAt: -1,
      });

    for (const record of records) {
      if (record?.user) {
        record.user.avatar = getAvatarUrl(record.user.avatar);
      }
    }

    const latestLocations = [];
    const seenUsers = new Set();

    for (const record of records) {
      if (!record?.user?._id) continue;
      const userId = record.user._id.toString();

      if (seenUsers.has(userId)) continue;

      seenUsers.add(userId);
      latestLocations.push(record);
    }

    res.json(latestLocations);
  } catch (err) {
    console.error("GET LOCATIONS ERROR:", err);

    res.status(500).json({
      message: "Failed to get locations",
      error: "Failed to get locations",
    });
  }
};
