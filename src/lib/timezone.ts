// Shared timezone utilities for consistent date handling across the app
// All dates can be displayed in UTC+8 (Asia/Manila) or user's local timezone

export const APP_TIME_ZONE = 'Asia/Manila'; // UTC+8
export const APP_TIMEZONE_LABEL = 'UTC+8';

export type TimezonePreference = 'utc8' | 'local';

/**
 * Get the timezone to use based on preference
 */
const getTimezone = (preference: TimezonePreference): string | undefined => {
  return preference === 'utc8' ? APP_TIME_ZONE : undefined; // undefined = local
};

/**
 * Get timezone label based on preference
 */
export const getTimezoneLabel = (preference: TimezonePreference): string => {
  if (preference === 'local') {
    const offset = new Date().getTimezoneOffset();
    const hours = Math.abs(Math.floor(offset / 60));
    const sign = offset <= 0 ? '+' : '-';
    return `UTC${sign}${hours}`;
  }
  return APP_TIMEZONE_LABEL;
};

/**
 * Format a date as YYYY-MM-DD in the specified timezone (for date comparisons/filtering)
 */
export const formatYMDInAppTz = (date: Date, preference: TimezonePreference = 'utc8'): string => {
  const tz = getTimezone(preference);
  return new Intl.DateTimeFormat('en-CA', {
    ...(tz && { timeZone: tz }),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};

/**
 * Format a date for display with time (user-friendly format)
 * Output: "Dec 28, 2025 at 3:45 PM"
 */
export const formatDateTimeInAppTz = (date: Date, preference: TimezonePreference = 'utc8'): string => {
  const tz = getTimezone(preference);
  const parts = new Intl.DateTimeFormat('en-US', {
    ...(tz && { timeZone: tz }),
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const month = get('month');
  const day = get('day');
  const year = get('year');
  const hour = get('hour');
  const minute = get('minute');
  const dayPeriod = get('dayPeriod');

  return `${month} ${day}, ${year} at ${hour}:${minute} ${dayPeriod}`;
};

/**
 * Format a date for admin display with 24-hour time
 * Output: "Dec 28, 2025 15:45"
 */
export const formatDateTimeInAdminTz = (date: Date, preference: TimezonePreference = 'utc8'): string => {
  const tz = getTimezone(preference);
  const parts = new Intl.DateTimeFormat('en-US', {
    ...(tz && { timeZone: tz }),
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const month = get('month');
  const day = get('day');
  const year = get('year');
  const hour = get('hour');
  const minute = get('minute');

  return `${month} ${day}, ${year} ${hour}:${minute}`;
};
