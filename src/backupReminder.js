import { backupText, backupFilename, canDownload, copyToClipboard, downloadJson } from "@shared/backup.js";
import { isDateKey } from "./storage.js";

// Backups are files the user keeps somewhere off the phone. The time of the
// last one lives in localStorage under the same key the Settings backup panel
// uses, so either route counts.
export const BACKUP_PREFIX = "calories";
const LAST_KEY = `${BACKUP_PREFIX}:lastBackup`;
const SNOOZE_KEY = `${BACKUP_PREFIX}:backupSnooze`;
const DAY = 86400000;
const SNOOZE_DAYS = 3;
const MIN_LOGGED_DAYS = 3;

export const REMINDER_CHOICES = [
  [7, "Every week"],
  [14, "Every 2 weeks"],
  [0, "Off"],
];

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* the reminder may show again; nothing is lost */
  }
}

// { days, never } when a reminder is due, else null. "never" counts from the
// first logged day, so nobody is asked on their first day.
export function backupDue(store, every, now = Date.now()) {
  if (!(every > 0)) return null;
  const days = Object.keys(store.logs || {}).filter(isDateKey).sort();
  if (days.length < MIN_LOGGED_DAYS) return null;
  const snooze = Date.parse(read(SNOOZE_KEY) || "");
  if (snooze && now < snooze) return null;
  const last = Date.parse(read(LAST_KEY) || "");
  const since = last || Date.parse(`${days[0]}T12:00:00`);
  const age = Math.floor((now - since) / DAY);
  return age >= every ? { days: age, never: !last } : null;
}

export function snoozeBackup(now = Date.now()) {
  write(SNOOZE_KEY, new Date(now + SNOOZE_DAYS * DAY).toISOString());
}

// One tap: share the file on phones (pick Files, a synced folder, email...),
// download it on computers, else copy the text. Resolves to "shared",
// "downloaded", "copied", "cancelled" or "failed".
export async function backupNow(store) {
  const { _recovered, ...data } = store;
  const text = backupText(data);
  const filename = backupFilename(BACKUP_PREFIX);
  const done = (how) => {
    write(LAST_KEY, new Date().toISOString());
    return how;
  };
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      const file = new File([text], filename, { type: "application/json" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return done("shared");
      }
    } catch (e) {
      if (e?.name === "AbortError") return "cancelled";
    }
  }
  if (canDownload()) {
    downloadJson(text, filename);
    return done("downloaded");
  }
  return (await copyToClipboard(text)) ? done("copied") : "failed";
}
