const pad2 = (n) => String(n).padStart(2, "0");

export function formatDateTime(dateString) {
  if (!dateString) return "";
  const d = new Date(dateString);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

export function formatNumberDate(dateString) {
  if (!dateString) return "";
  return new Date(dateString).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
}

export function formatTextDate(dateString) {
  if (!dateString) return "";
  return new Date(dateString).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatCompactTime(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "";

  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    hour12: false,
  });
}

export function getCountdownParts(targetDateString, nowMs = Date.now()) {
  if (!targetDateString) {
    return { isStarted: true, formatted: "00:00:00:00" };
  }

  const targetMs = new Date(targetDateString).getTime();
  if (Number.isNaN(targetMs)) {
    return { isStarted: true, formatted: "00:00:00:00" };
  }

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { isStarted: true, formatted: "00:00:00:00" };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    isStarted: false,
    days,
    hours,
    minutes,
    seconds,
    formatted: `${pad2(days)}D:${pad2(hours)}H:${pad2(minutes)}M:${pad2(seconds)}S`,
  };
}

export function HHMMSS(hours, minutes, seconds) {
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatMMSS(totalSeconds) {
  return `${pad2(Math.floor(totalSeconds / 60))}:${pad2(totalSeconds % 60)}`;
}

export function formatCountdownHHMMSS(targetDateString, nowMs = Date.now()) {
  if (!targetDateString) return HHMMSS(0, 0, 0);

  const targetMs = new Date(targetDateString).getTime();
  if (Number.isNaN(targetMs)) return HHMMSS(0, 0, 0);

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return HHMMSS(0, 0, 0);

  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return HHMMSS(hours, minutes, seconds);
}

export function formatTimeHHMMSS(dateString) {
  if (!dateString) return HHMMSS(0, 0, 0);

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return HHMMSS(0, 0, 0);

  return HHMMSS(date.getHours(), date.getMinutes(), date.getSeconds());
}