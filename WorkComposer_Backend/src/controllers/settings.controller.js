import bcrypt from "bcryptjs";
import User from "../models/user.model.js";
import path from "path";
import fs from "fs";
import cloudinary from "../config/cloudinary.js";
import { getPrismaClient } from "../db/prisma.js";
import { isPostgres } from "../db/index.js";
import { isValidTimezone, BROWSER_TIMEZONE_SETTING } from "../utils/timezone.js";
import { getIO, emitUserProfileUpdated } from "../socket/socket.js";
import { normalizeId } from "../security/effectiveAuthContext.js";
import { auditPasswordChanged } from "../utils/auditService.js";

export const updateProfile = async (req, res) => {
  try {
    const { firstName, lastName } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        firstName,
        lastName,
      },
      {
        new: true,
        runValidators: true,
      },
    ).select("-password -refreshToken");

    res.status(200).json(user);

    emitUserProfileUpdated({
      userId: normalizeId(user?._id || req.user?._id || req.user?.id),
      organizationId: normalizeId(
        user?.organization?._id ||
          user?.organizationId ||
          user?.organization ||
          req.user?.organization?._id ||
          req.user?.organizationId ||
          req.user?.organization,
      ),
      reason: "profile-updated",
      user,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to update profile",
    });
  }
};

export const changePassword = async (req, res) => {
  try {
    const callerUserId = (req.user?._id || req.user?.id)?.toString();
    if (!callerUserId) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const currentPassword = req.body.currentPassword || req.body.oldPassword;
    const { newPassword, confirmPassword, signOutAllDevices } = req.body;

    if (!currentPassword) {
      return res.status(400).json({
        message: "Current password is required",
      });
    }

    if (!newPassword) {
      return res.status(400).json({
        message: "New password is required",
      });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match",
      });
    }

    if (typeof newPassword !== "string" || newPassword.trim() === "") {
      return res.status(400).json({
        message: "New password cannot be empty",
      });
    }

    // Authoritative direct user lookup
    const user = await User.findById(callerUserId);
    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Verify current password against authoritative hash
    if (user.password) {
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return res.status(400).json({
          message: "Current password is incorrect",
        });
      }
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    const updateData = {
      password: hashedPassword,
    };

    if (signOutAllDevices) {
      updateData.refreshTokens = [];
      updateData.devices = [];
      if (isPostgres()) {
        try {
          const prisma = getPrismaClient();
          await prisma.userRefreshToken.deleteMany({
            where: { userId: callerUserId },
          });
          await prisma.userDevice.deleteMany({
            where: { userId: callerUserId },
          });
        } catch (cleanupErr) {
          console.error("Device/session cleanup error:", cleanupErr.message);
        }
      }
    }

    await User.findByIdAndUpdate(callerUserId, updateData);

    return res.status(200).json({
      message: "Password updated successfully",
    });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      message: "Failed to update password",
    });
  }
};

export const updatePreferences = async (req, res) => {
  try {
    const { weeklyReport, dailyReport, reportTeam, reportTimezone } = req.body;

    if (
      reportTimezone !== undefined &&
      reportTimezone !== null &&
      reportTimezone !== BROWSER_TIMEZONE_SETTING &&
      !isValidTimezone(reportTimezone)
    ) {
      return res.status(400).json({
        message:
          "Invalid timezone specified. Must be 'Browser timezone' or a valid IANA timezone identifier.",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        weeklyReport,
        dailyReport,
        reportTeam,
        reportTimezone,
      },
      {
        new: true,
        runValidators: true,
      },
    )
      .populate("organization", "name timezone")
      .populate("reportTeam")
      .select("-password -refreshToken");

    res.status(200).json(user);

    emitUserProfileUpdated({
      userId: normalizeId(user?._id || req.user?._id || req.user?.id),
      organizationId: normalizeId(
        user?.organization?._id ||
          user?.organizationId ||
          user?.organization ||
          req.user?.organization?._id ||
          req.user?.organizationId ||
          req.user?.organization,
      ),
      reason: "profile-updated",
      user,
    });
  } catch (err) {
    console.error(err);

    res.status(500).json({
      message: "Failed to update preferences",
    });
  }
};

async function cleanupPreviousAvatarAsset(avatarValue) {
  if (!avatarValue || typeof avatarValue !== "string") return;
  const trimmed = avatarValue.trim();
  if (!trimmed) return;

  try {
    if (trimmed.includes("cloudinary.com") && trimmed.includes("workcomposer/avatars/")) {
      const markerIdx = trimmed.indexOf("workcomposer/avatars/");
      if (markerIdx !== -1) {
        const afterMarker = trimmed.slice(markerIdx).split("?")[0];
        const publicId = afterMarker.replace(/\.[^/.]+$/, "");
        if (publicId) {
          await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
        }
      }
      return;
    }

    if (trimmed.includes("uploads/avatars/")) {
      const relPart = trimmed.slice(trimmed.indexOf("uploads/avatars/")).split("?")[0];
      const avatarsDir = path.resolve(process.cwd(), "uploads", "avatars");
      const filePath = path.resolve(process.cwd(), relPart);
      if (filePath.startsWith(avatarsDir) && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  } catch (cleanupErr) {
    console.warn("AVATAR CLEANUP WARNING:", cleanupErr?.message || cleanupErr);
  }
}

export const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "No image uploaded",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      // Remove temporary uploaded file
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }

      return res.status(404).json({
        message: "User not found",
      });
    }

    const previousAvatar = user.avatar || "";

    // Upload avatar to Cloudinary
    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: "workcomposer/avatars",
      resource_type: "image",
    });

    // Remove temporary local file
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    // Save permanent Cloudinary URL
    user.avatar = result.secure_url;

    await user.save();

    if (previousAvatar && previousAvatar !== result.secure_url) {
      await cleanupPreviousAvatarAsset(previousAvatar);
    }

    res.status(200).json({
      message: "Avatar updated successfully",
      avatar: result.secure_url,
    });

    emitUserProfileUpdated({
      userId: normalizeId(user._id || user.id),
      organizationId: normalizeId(
        user.organization?._id ||
          user.organizationId ||
          user.organization ||
          req.user?.organization?._id ||
          req.user?.organizationId ||
          req.user?.organization,
      ),
      reason: "avatar-updated",
      user: {
        _id: normalizeId(user._id || user.id),
        avatar: result.secure_url,
      },
    });
  } catch (err) {
    console.error("AVATAR UPLOAD ERROR:", err);

    // Clean up temporary file if upload/save fails
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.status(500).json({
      message: "Failed to upload avatar",
    });
  }
};

export const deleteAvatar = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const previousAvatar = user.avatar || "";
    user.avatar = "";
    await user.save();

    await cleanupPreviousAvatarAsset(previousAvatar);

    emitUserProfileUpdated({
      userId: normalizeId(user._id || user.id),
      organizationId: normalizeId(
        user.organization?._id ||
          user.organizationId ||
          user.organization ||
          req.user?.organization?._id ||
          req.user?.organizationId ||
          req.user?.organization,
      ),
      reason: "avatar-removed",
      user: {
        _id: normalizeId(user._id || user.id),
        avatar: "",
      },
    });

    return res.status(200).json({
      message: "Avatar removed successfully",
      avatar: "",
    });
  } catch (err) {
    console.error("AVATAR DELETE ERROR:", err);

    return res.status(500).json({
      message: "Failed to remove avatar",
    });
  }
};

const THEME_PREFERENCES_PATH = path.join(
  process.cwd(),
  "src",
  "config",
  "userThemePreferences.json"
);

function loadThemePreferences() {
  try {
    if (fs.existsSync(THEME_PREFERENCES_PATH)) {
      const raw = fs.readFileSync(THEME_PREFERENCES_PATH, "utf-8");
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error("Error reading theme preferences:", err.message);
  }
  return {};
}

function saveThemePreferences(prefs) {
  try {
    const dir = path.dirname(THEME_PREFERENCES_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(
      THEME_PREFERENCES_PATH,
      JSON.stringify(prefs, null, 2),
      "utf-8"
    );
  } catch (err) {
    console.error("Error saving theme preferences:", err.message);
  }
}

const VALID_THEME_MODES = new Set(["system", "light", "dark"]);
const VALID_TIMER_BAR_THEMES = new Set(["default", "fire", "air", "water"]);

function normalizeUserThemeEntry(raw) {
  if (typeof raw === "string") {
    return {
      themeMode: VALID_THEME_MODES.has(raw) ? raw : "system",
      timerBarTheme: "default",
    };
  }
  if (raw && typeof raw === "object") {
    return {
      themeMode: VALID_THEME_MODES.has(raw.themeMode) ? raw.themeMode : "system",
      timerBarTheme: VALID_TIMER_BAR_THEMES.has(raw.timerBarTheme)
        ? raw.timerBarTheme
        : "default",
    };
  }
  return { themeMode: "system", timerBarTheme: "default" };
}

export const getThemePreference = async (req, res) => {
  try {
    const userId = (req.user?._id || req.user?.id)?.toString();
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const prefs = loadThemePreferences();
    const { themeMode, timerBarTheme } = normalizeUserThemeEntry(prefs[userId]);
    return res.status(200).json({ themeMode, timerBarTheme });
  } catch (error) {
    console.error("Failed to get theme preference:", error);
    return res.status(500).json({ message: "Failed to get theme preference" });
  }
};

export const updateThemePreference = async (req, res) => {
  try {
    const userId = (req.user?._id || req.user?.id)?.toString();
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { themeMode, timerBarTheme } = req.body || {};

    if (themeMode === undefined && timerBarTheme === undefined) {
      return res.status(400).json({
        message: "Must provide themeMode or timerBarTheme",
      });
    }

    if (themeMode !== undefined && !VALID_THEME_MODES.has(themeMode)) {
      return res.status(400).json({
        message: "Invalid theme mode. Must be system, light, or dark",
      });
    }

    if (timerBarTheme !== undefined && !VALID_TIMER_BAR_THEMES.has(timerBarTheme)) {
      return res.status(400).json({
        message: "Invalid timer bar theme. Must be default, fire, air, or water",
      });
    }

    const prefs = loadThemePreferences();
    const current = normalizeUserThemeEntry(prefs[userId]);
    const nextEntry = {
      themeMode: themeMode !== undefined ? themeMode : current.themeMode,
      timerBarTheme: timerBarTheme !== undefined ? timerBarTheme : current.timerBarTheme,
    };

    // Preserve string format when timerBarTheme remains default unless already object
    prefs[userId] =
      nextEntry.timerBarTheme === "default" && typeof prefs[userId] !== "object"
        ? nextEntry.themeMode
        : nextEntry;
    saveThemePreferences(prefs);

    // Broadcast across socket for active clients in user room
    try {
      const io = getIO();
      if (io) {
        io.to(`user:${userId}`).emit("themePreferenceUpdated", nextEntry);
      }
    } catch (socketErr) {
      console.error(
        "Failed to broadcast theme update over socket:",
        socketErr.message
      );
    }

    return res.status(200).json(nextEntry);
  } catch (error) {
    console.error("Failed to update theme preference:", error);
    return res
      .status(500)
      .json({ message: "Failed to update theme preference" });
  }
};

