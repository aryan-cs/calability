// ==============================
// TEMPLATE SETTINGS (EDIT THESE)
// ==============================

// Display name used in the UI.
// Exported globally so other scripts can read window.YOUR_NAME.
const YOUR_NAME = "Your Name";
const DISPLAY_NAME = typeof YOUR_NAME === "string" && YOUR_NAME.trim() ? YOUR_NAME.trim() : "Your Name";
globalThis.YOUR_NAME = DISPLAY_NAME;

// Paste calendar IDs or full Google embed URLs here.
// Example ID: abc123def456@group.calendar.google.com
// Example URL: https://calendar.google.com/calendar/embed?src=...&ctz=...
const CALENDAR_INPUTS = [
  "replace-me-1@group.calendar.google.com",
  "replace-me-2@group.calendar.google.com",
];

// Public API key used for Google Calendar FreeBusy requests.
// Required for "Get Availability" output.
const GOOGLE_API_KEY = "";

// Optional Calendly link for the floating Calendly button.
// Example: "https://calendly.com/your-handle/"
const CALENDLY_URL = "";

// MONTH, WEEK, or AGENDA
const VIEW_MODE = "WEEK";

// Global theme for the page: "light" or "dark".
const THEME = "light";

// Global event colors for each theme in the embed.
// Set either value to "" to keep Google Calendar default colors for that theme.
const EVENT_COLOR_LIGHT = "#404040";
const EVENT_COLOR_DARK = "#cbcbcb";

// Default window used in the availability form.
const DEFAULT_START_OFFSET_DAYS = 1; // tomorrow
const DEFAULT_RANGE_DAYS = 14; // two weeks
const DEFAULT_START_TIME = "09:00";
const DEFAULT_END_TIME = "17:00";
const DEFAULT_BUFFER_MINUTES = 30;

// Fallback timezone if visitor timezone cannot be detected.
const FALLBACK_TIME_ZONE = "America/Chicago";

// Timezones shown in the dropdown.
const TIME_ZONE_OPTIONS = [
  { value: "America/Los_Angeles", label: "Pacific Time (West Coast)" },
  { value: "America/Denver", label: "Mountain Time" },
  { value: "America/Phoenix", label: "Arizona (No DST)" },
  { value: "America/Chicago", label: "Central Time (Midwest)" },
  { value: "America/New_York", label: "Eastern Time (East Coast)" },
  { value: "America/Anchorage", label: "Alaska Time" },
  { value: "Pacific/Honolulu", label: "Hawaii Time" }
];

const UI_TEXT = {
  pageTitle: `${DISPLAY_NAME}'s Calendar`,
  sheetTitle: "Get Availability",
  startDateLabel: `Get ${DISPLAY_NAME}'s availability starting...`,
  endDateLabel: "Until...",
  startTimeLabel: "Between my...",
  endTimeLabel: "And...",
  timeZoneLabel: "I am currently in...",
  bufferLabel: "With a buffer of...",
  cancelButton: "Cancel",
  submitButton: "Get Availability",
  resultsTitle: "Copy-Pastable Availability",
  copyButton: "Copy",
  openAvailabilityAria: "Get availability",
  openCalendlyAria: "Open Calendly",
  calendarFrameTitle: "Combined busy calendar"
};

// =================================================
// CODE (EDIT THESE AT YOUR OWN RISK, OR NOT AT ALL)
// =================================================

function safelyDecodeURIComponent(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function extractUrlFromInput(input) {
  const iframeSrcMatch = input.match(/src\s*=\s*"([^"]+)"/i) || input.match(/src\s*=\s*'([^']+)'/i);
  if (iframeSrcMatch) {
    return iframeSrcMatch[1];
  }

  if (/^https?:\/\//i.test(input)) {
    return input;
  }

  return null;
}

function pushUniqueCalendarId(value, ids, seen) {
  const id = safelyDecodeURIComponent(value).trim();
  if (!id || id.startsWith("replace-me-") || seen.has(id)) {
    return;
  }

  seen.add(id);
  ids.push(id);
}

function normalizeCalendarIds(inputs) {
  const ids = [];
  const seen = new Set();

  for (const input of inputs) {
    if (typeof input !== "string") {
      continue;
    }

    const raw = input.trim();
    if (!raw || raw.startsWith("replace-me-")) {
      continue;
    }

    const maybeUrl = extractUrlFromInput(raw);
    if (maybeUrl) {
      try {
        const parsed = new URL(maybeUrl);
        const srcValues = parsed.searchParams.getAll("src");

        if (srcValues.length > 0) {
          for (const src of srcValues) {
            pushUniqueCalendarId(src, ids, seen);
          }
          continue;
        }
      } catch {
        // If the URL fails to parse, fall through and treat input as an ID.
      }
    }

    pushUniqueCalendarId(raw, ids, seen);
  }

  return ids;
}

function normalizeEventColor(color) {
  if (typeof color !== "string") {
    return null;
  }

  const trimmed = color.trim();
  if (!trimmed) {
    return null;
  }

  const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  if (!/^#[0-9a-fA-F]{6}$/.test(withHash)) {
    return null;
  }

  return withHash.toUpperCase();
}

function normalizeTheme(theme) {
  if (typeof theme !== "string") {
    return "light";
  }

  const value = theme.trim().toLowerCase();
  return value === "dark" ? "dark" : "light";
}

function setElementText(id, value) {
  if (typeof value !== "string") {
    return;
  }

  const element = document.getElementById(id);
  if (element) {
    element.textContent = value;
  }
}

function applyTemplateText() {
  document.title = UI_TEXT.pageTitle;
  setElementText("sheet-title", UI_TEXT.sheetTitle);
  setElementText("label-start-date", UI_TEXT.startDateLabel);
  setElementText("label-end-date", UI_TEXT.endDateLabel);
  setElementText("label-start-time", UI_TEXT.startTimeLabel);
  setElementText("label-end-time", UI_TEXT.endTimeLabel);
  setElementText("label-time-zone", UI_TEXT.timeZoneLabel);
  setElementText("label-buffer", UI_TEXT.bufferLabel);
  setElementText("cancel-event-sheet", UI_TEXT.cancelButton);
  setElementText("submit-event-sheet", UI_TEXT.submitButton);
  setElementText("availability-results-title", UI_TEXT.resultsTitle);
  setElementText("copy-availability", UI_TEXT.copyButton);

  const openButton = document.getElementById("open-event-sheet");
  if (openButton) {
    openButton.setAttribute("aria-label", UI_TEXT.openAvailabilityAria);
  }

  const calendlyLink = document.getElementById("calendly-link");
  if (calendlyLink) {
    calendlyLink.setAttribute("aria-label", UI_TEXT.openCalendlyAria);
  }
}

function setupActionButtons(hasConfiguredCalendars) {
  const openButton = document.getElementById("open-event-sheet");
  if (openButton) {
    openButton.hidden = !hasConfiguredCalendars;
  }

  const calendlyLink = document.getElementById("calendly-link");
  if (!calendlyLink) {
    return;
  }

  if (!hasConfiguredCalendars) {
    calendlyLink.hidden = true;
    return;
  }

  const url = typeof CALENDLY_URL === "string" ? CALENDLY_URL.trim() : "";
  if (!url) {
    calendlyLink.hidden = true;
    return;
  }

  calendlyLink.hidden = false;
  calendlyLink.href = url;
  calendlyLink.target = "_blank";
  calendlyLink.rel = "noopener noreferrer";
}

function detectVisitorTimeZone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof tz === "string" && tz.trim()) {
      return tz.trim();
    }
  } catch {
    // Fallback below.
  }

  return FALLBACK_TIME_ZONE;
}

function formatDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(baseDate, days) {
  const result = new Date(baseDate);
  result.setDate(result.getDate() + days);
  return result;
}

function parseDateInput(dateString) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
  if (!match) {
    throw new Error("Invalid date format.");
  }

  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3])
  };
}

function parseTimeInput(timeString) {
  const match = /^(\d{2}):(\d{2})$/.exec(timeString);
  if (!match) {
    throw new Error("Invalid time format.");
  }

  return {
    hour: Number(match[1]),
    minute: Number(match[2])
  };
}

function addDaysToIsoDate(dateString, days) {
  const { year, month, day } = parseDateInput(dateString);
  const utcMidnight = Date.UTC(year, month - 1, day);
  const shifted = new Date(utcMidnight + days * 24 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function getTimeZoneParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });

  const parts = formatter.formatToParts(date);
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return {
    year: Number(lookup.year),
    month: Number(lookup.month),
    day: Number(lookup.day),
    hour: Number(lookup.hour),
    minute: Number(lookup.minute),
    second: Number(lookup.second)
  };
}

function getTimeZoneOffsetMs(date, timeZone) {
  const parts = getTimeZoneParts(date, timeZone);
  const zonedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return zonedAsUtc - date.getTime();
}

function zonedDateTimeToUtc(dateString, timeString, timeZone) {
  const { year, month, day } = parseDateInput(dateString);
  const { hour, minute } = parseTimeInput(timeString);

  const targetUtcFromParts = Date.UTC(year, month - 1, day, hour, minute, 0);
  let guess = targetUtcFromParts;

  for (let i = 0; i < 3; i += 1) {
    const offset = getTimeZoneOffsetMs(new Date(guess), timeZone);
    const next = targetUtcFromParts - offset;
    if (Math.abs(next - guess) < 1) {
      guess = next;
      break;
    }
    guess = next;
  }

  return new Date(guess);
}

function formatDayHeader(dateString, timeZone) {
  const reference = zonedDateTimeToUtc(dateString, "12:00", timeZone);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone
  }).format(reference);
}

function formatTimeLabel(date, timeZone) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });

  const parts = formatter.formatToParts(date);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  const dayPeriod = (parts.find((part) => part.type === "dayPeriod")?.value || "").toLowerCase();

  let suffix = dayPeriod;
  if (dayPeriod === "am") {
    suffix = "a.m.";
  } else if (dayPeriod === "pm") {
    suffix = "p.m.";
  }

  return `${hour}:${minute} ${suffix}`;
}

function getTimeZoneShortLabel(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "short"
  }).formatToParts(date);

  return parts.find((part) => part.type === "timeZoneName")?.value ?? timeZone;
}

function mergeIntervals(intervals) {
  if (intervals.length === 0) {
    return [];
  }

  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged = [sorted[0]];

  for (let i = 1; i < sorted.length; i += 1) {
    const current = sorted[i];
    const previous = merged[merged.length - 1];

    if (current.start <= previous.end) {
      previous.end = Math.max(previous.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }

  return merged;
}

function invertBusyIntervals(dayStartMs, dayEndMs, busyIntervals) {
  const freeIntervals = [];
  let cursor = dayStartMs;

  for (const interval of busyIntervals) {
    if (interval.start > cursor) {
      freeIntervals.push({ start: cursor, end: interval.start });
    }
    cursor = Math.max(cursor, interval.end);
  }

  if (cursor < dayEndMs) {
    freeIntervals.push({ start: cursor, end: dayEndMs });
  }

  return freeIntervals;
}

async function fetchBusyWindows(calendarIds, queryStartUtc, queryEndUtc, timeZone) {
  if (!GOOGLE_API_KEY.trim()) {
    throw new Error("Set GOOGLE_API_KEY in app.js to enable availability generation.");
  }

  const endpoint = new URL("https://www.googleapis.com/calendar/v3/freeBusy");
  endpoint.searchParams.set("key", GOOGLE_API_KEY.trim());

  const payload = {
    timeMin: queryStartUtc.toISOString(),
    timeMax: queryEndUtc.toISOString(),
    timeZone,
    items: calendarIds.map((id) => ({ id }))
  };

  const response = await fetch(endpoint.toString(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || "Unable to fetch busy windows from Google Calendar.";
    throw new Error(message);
  }

  if (data?.error?.message) {
    throw new Error(data.error.message);
  }

  return data;
}

function analyzeFreeBusyResponse(freeBusyResponse, requestedCalendarIds) {
  const calendarsMap = freeBusyResponse?.calendars || {};
  const inaccessibleCalendars = [];
  let totalBusyIntervals = 0;

  for (const calendarId of requestedCalendarIds) {
    const calendarData = calendarsMap[calendarId];
    if (!calendarData) {
      inaccessibleCalendars.push(`${calendarId} (missing in response)`);
      continue;
    }

    if (Array.isArray(calendarData.errors) && calendarData.errors.length > 0) {
      const reasons = calendarData.errors
        .map((error) => error?.reason || error?.message || "unknown_error")
        .join(", ");
      inaccessibleCalendars.push(`${calendarId} (${reasons})`);
      continue;
    }

    totalBusyIntervals += Array.isArray(calendarData.busy) ? calendarData.busy.length : 0;
  }

  return {
    totalBusyIntervals,
    inaccessibleCalendars
  };
}

function buildAvailabilityOutputLines(freeBusyResponse, settings) {
  const {
    startDate,
    endDate,
    startTime,
    endTime,
    timeZone,
    bufferMinutes
  } = settings;

  const startTimeParts = parseTimeInput(startTime);
  const endTimeParts = parseTimeInput(endTime);
  const startMinutes = startTimeParts.hour * 60 + startTimeParts.minute;
  const endMinutes = endTimeParts.hour * 60 + endTimeParts.minute;
  if (endMinutes <= startMinutes) {
    throw new Error("End time must be after start time.");
  }

  const bufferMs = Math.max(0, Number(bufferMinutes) || 0) * 60 * 1000;
  const calendars = Object.values(freeBusyResponse?.calendars || {});
  const lines = [];

  for (let dateCursor = startDate; dateCursor <= endDate; dateCursor = addDaysToIsoDate(dateCursor, 1)) {
    const dayStart = zonedDateTimeToUtc(dateCursor, startTime, timeZone).getTime();
    const dayEnd = zonedDateTimeToUtc(dateCursor, endTime, timeZone).getTime();
    const busyIntervals = [];

    for (const calendar of calendars) {
      for (const busy of calendar?.busy || []) {
        const busyStart = new Date(busy.start).getTime() - bufferMs;
        const busyEnd = new Date(busy.end).getTime() + bufferMs;

        if (busyEnd <= dayStart || busyStart >= dayEnd) {
          continue;
        }

        busyIntervals.push({
          start: Math.max(dayStart, busyStart),
          end: Math.min(dayEnd, busyEnd)
        });
      }
    }

    const mergedBusy = mergeIntervals(busyIntervals);
    const freeIntervals = invertBusyIntervals(dayStart, dayEnd, mergedBusy);
    const dayHeader = formatDayHeader(dateCursor, timeZone);

    if (freeIntervals.length === 0) {
      lines.push(`${dayHeader}: No availability`);
      continue;
    }

    const slots = freeIntervals.map((interval) => {
      const start = new Date(interval.start);
      const end = new Date(interval.end);
      const tz = getTimeZoneShortLabel(start, timeZone);
      return `${formatTimeLabel(start, timeZone)} to ${formatTimeLabel(end, timeZone)} ${tz}`;
    });

    lines.push(`${dayHeader}: ${slots.join(", ")}`);
  }

  return lines;
}

async function generateAvailabilityText(calendarIds, settings) {
  if (calendarIds.length === 0) {
    throw new Error("No calendars are configured.");
  }

  const queryStartUtc = zonedDateTimeToUtc(settings.startDate, "00:00", settings.timeZone);
  const queryEndDate = addDaysToIsoDate(settings.endDate, 1);
  const queryEndUtc = zonedDateTimeToUtc(queryEndDate, "00:00", settings.timeZone);
  const freeBusy = await fetchBusyWindows(calendarIds, queryStartUtc, queryEndUtc, settings.timeZone);
  const analysis = analyzeFreeBusyResponse(freeBusy, calendarIds);
  if (analysis.inaccessibleCalendars.length > 0) {
    throw new Error(
      `These calendars could not be queried: ${analysis.inaccessibleCalendars.join("; ")}. ` +
        "Make sure each calendar is public (free/busy) and the calendar ID is correct."
    );
  }

  const lines = buildAvailabilityOutputLines(freeBusy, settings);
  return {
    text: lines.join("\n"),
    totalBusyIntervals: analysis.totalBusyIntervals
  };
}

function getTimeZoneOptions(preferredTimeZone) {
  const mainZones = TIME_ZONE_OPTIONS.map((zone) => ({ ...zone }));

  const preferredIndex = mainZones.findIndex((zone) => zone.value === preferredTimeZone);
  if (preferredIndex > 0) {
    const [preferred] = mainZones.splice(preferredIndex, 1);
    mainZones.unshift(preferred);
  }

  return mainZones;
}

function populateTimeZoneSelect(selectElement, preferredTimeZone) {
  const timeZones = getTimeZoneOptions(preferredTimeZone);

  selectElement.replaceChildren();
  for (const zone of timeZones) {
    const option = document.createElement("option");
    option.value = zone.value;
    option.textContent = zone.label;
    selectElement.appendChild(option);
  }

  const values = timeZones.map((zone) => zone.value);
  const defaultTimeZone = values.includes(preferredTimeZone) ? preferredTimeZone : FALLBACK_TIME_ZONE;
  selectElement.value = values.includes(defaultTimeZone) ? defaultTimeZone : values[0];
}

function setupEventSheet(visitorTimeZone, calendarIds) {
  const openButton = document.getElementById("open-event-sheet");
  const cancelButton = document.getElementById("cancel-event-sheet");
  const overlay = document.getElementById("sheet-overlay");
  const sheet = document.getElementById("event-sheet");
  const form = document.getElementById("event-sheet-form");
  const startDateInput = document.getElementById("block-start-date");
  const endDateInput = document.getElementById("block-end-date");
  const startTimeInput = document.getElementById("block-start-time");
  const destinationEndTimeInput = document.getElementById("block-destination-end-time");
  const timeZoneSelect = document.getElementById("block-timezone");
  const bufferInput = document.getElementById("block-buffer");
  const submitButton = document.getElementById("submit-event-sheet");
  const resultsSection = document.getElementById("availability-results");
  const outputTextArea = document.getElementById("availability-output");
  const outputStatus = document.getElementById("availability-results-status");
  const copyButton = document.getElementById("copy-availability");

  if (
    !openButton ||
    !cancelButton ||
    !overlay ||
    !sheet ||
    !form ||
    !startDateInput ||
    !endDateInput ||
    !startTimeInput ||
    !destinationEndTimeInput ||
    !timeZoneSelect ||
    !bufferInput ||
    !submitButton ||
    !resultsSection ||
    !outputTextArea ||
    !outputStatus ||
    !copyButton
  ) {
    return;
  }

  const today = new Date();
  const defaultStartDate = addDays(today, DEFAULT_START_OFFSET_DAYS);
  const defaultEndDate = addDays(defaultStartDate, DEFAULT_RANGE_DAYS);
  const startDateValue = formatDateInputValue(defaultStartDate);
  const endDateValue = formatDateInputValue(defaultEndDate);

  startDateInput.value = startDateValue;
  endDateInput.value = endDateValue;
  endDateInput.min = startDateValue;
  populateTimeZoneSelect(timeZoneSelect, visitorTimeZone);
  startTimeInput.value = DEFAULT_START_TIME;
  destinationEndTimeInput.value = DEFAULT_END_TIME;
  bufferInput.value = String(DEFAULT_BUFFER_MINUTES);
  copyButton.disabled = true;
  outputTextArea.value = "";
  outputStatus.textContent = "";
  resultsSection.classList.remove("is-open");
  resultsSection.setAttribute("aria-hidden", "true");

  const showResultsSection = () => {
    resultsSection.setAttribute("aria-hidden", "false");
    window.requestAnimationFrame(() => {
      resultsSection.classList.add("is-open");
    });
  };

  const hideResultsSection = () => {
    resultsSection.classList.remove("is-open");
    resultsSection.setAttribute("aria-hidden", "true");
  };

  const closeSheet = () => {
    sheet.classList.remove("open");
    sheet.setAttribute("aria-hidden", "true");
    overlay.classList.remove("visible");
    document.body.classList.remove("sheet-open");

    window.setTimeout(() => {
      if (!sheet.classList.contains("open")) {
        overlay.hidden = true;
        hideResultsSection();
      }
    }, 320);
  };

  const openSheet = () => {
    overlay.hidden = false;
    window.requestAnimationFrame(() => {
      sheet.classList.add("open");
      sheet.setAttribute("aria-hidden", "false");
      overlay.classList.add("visible");
      document.body.classList.add("sheet-open");
    });
  };

  openButton.addEventListener("click", openSheet);
  cancelButton.addEventListener("click", closeSheet);
  overlay.addEventListener("click", closeSheet);
  sheet.addEventListener("click", (event) => {
    if (event.target === sheet) {
      closeSheet();
    }
  });

  startDateInput.addEventListener("change", () => {
    endDateInput.min = startDateInput.value || startDateValue;
    if (endDateInput.value < endDateInput.min) {
      endDateInput.value = endDateInput.min;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && sheet.classList.contains("open")) {
      closeSheet();
    }
  });

  copyButton.addEventListener("click", async () => {
    if (!outputTextArea.value.trim()) {
      outputStatus.textContent = "No availability text to copy yet.";
      return;
    }

    try {
      await navigator.clipboard.writeText(outputTextArea.value);
      outputStatus.textContent = "Copied availability text to clipboard.";
    } catch {
      outputStatus.textContent = "Unable to access clipboard. Select and copy the text manually.";
      outputTextArea.focus();
      outputTextArea.select();
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const raw = Object.fromEntries(new FormData(form).entries());
    if (!raw.startDate || !raw.endDate || !raw.startTime || !raw.destinationEndTime || !raw.timeZone) {
      showResultsSection();
      copyButton.disabled = true;
      outputStatus.textContent = "Please complete all fields.";
      return;
    }

    if (raw.endDate < raw.startDate) {
      showResultsSection();
      copyButton.disabled = true;
      outputStatus.textContent = "End date must be on or after start date.";
      return;
    }

    const settings = {
      startDate: raw.startDate,
      endDate: raw.endDate,
      startTime: raw.startTime,
      endTime: raw.destinationEndTime,
      timeZone: raw.timeZone,
      bufferMinutes: Number(raw.bufferMinutes) || 0
    };

    const originalSubmitLabel = submitButton.textContent;
    showResultsSection();
    outputTextArea.value = "";
    outputStatus.textContent = "Calculating availability...";
    submitButton.disabled = true;
    submitButton.textContent = "Working...";
    copyButton.disabled = true;

    try {
      const result = await generateAvailabilityText(calendarIds, settings);
      outputTextArea.value = result.text;
      outputStatus.textContent =
        result.totalBusyIntervals > 0
          ? `Availability ready. Processed ${result.totalBusyIntervals} events across configured calendars.`
          : "Availability ready. Google returned zero events for this range.";
      copyButton.disabled = false;
      outputTextArea.focus();
      outputTextArea.select();
    } catch (error) {
      outputTextArea.value = "";
      outputStatus.textContent = error instanceof Error ? error.message : "Unable to generate availability.";
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = originalSubmitLabel;
    }
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.style.colorScheme = theme;
}

function buildGoogleCalendarUrl(calendarIds, theme, timeZone) {
  const url = new URL("https://calendar.google.com/calendar/embed");
  const colorForTheme = theme === "dark" ? EVENT_COLOR_DARK : EVENT_COLOR_LIGHT;
  const globalColor = normalizeEventColor(colorForTheme);

  url.searchParams.set("mode", VIEW_MODE);
  url.searchParams.set("ctz", timeZone);
  url.searchParams.set("showTitle", "0");
  url.searchParams.set("showPrint", "0");
  url.searchParams.set("showTz", "0");
  url.searchParams.set("showTabs", "1");
  url.searchParams.set("showCalendars", "0");
  url.searchParams.set("bgcolor", theme === "dark" ? "#000000" : "#FFFFFF");

  for (const id of calendarIds) {
    const clean = id.trim();
    if (clean) {
      url.searchParams.append("src", clean);
      if (globalColor) {
        url.searchParams.append("color", globalColor);
      }
    }
  }

  return url.toString();
}

function renderEmptyState(root) {
  root.innerHTML = `
    <section class="empty-state">
      <div class="card">
        <h1>Calendars are not configured!</h1>
        <p>
          Open <code>app.js</code> and populate <code>CALENDAR_INPUTS</code> with your
          real Google Calendar IDs (or full embed URLs), then refresh the page.
        </p>
        <p>
          You can find each ID in Google Calendar under
          <code>Settings -> Integrate calendar -> Calendar ID</code>.
        </p>
      </div>
    </section>
  `;
}

function renderCalendar(root, calendarUrl) {
  const iframe = document.createElement("iframe");
  iframe.id = "calendar-frame";
  iframe.title = UI_TEXT.calendarFrameTitle;
  iframe.src = calendarUrl;
  iframe.loading = "lazy";
  root.replaceChildren(iframe);
}

(function init() {
  const theme = normalizeTheme(THEME);
  const visitorTimeZone = detectVisitorTimeZone();
  const calendarIds = normalizeCalendarIds(CALENDAR_INPUTS);
  const hasConfiguredCalendars = calendarIds.length > 0;
  applyTheme(theme);
  applyTemplateText();
  setupActionButtons(hasConfiguredCalendars);
  if (hasConfiguredCalendars) {
    setupEventSheet(visitorTimeZone, calendarIds);
  }

  const root = document.getElementById("app");
  if (!hasConfiguredCalendars) {
    renderEmptyState(root);
    return;
  }

  const url = buildGoogleCalendarUrl(calendarIds, theme, visitorTimeZone);
  renderCalendar(root, url);
})();
