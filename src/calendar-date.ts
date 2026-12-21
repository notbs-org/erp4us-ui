/** A valid ISO calendar date (YYYY-MM-DD), independent of the browser's zone. */
export const calendarDate = (value: unknown): value is string => {
  if (
    typeof value !== 'string' ||
    !/^(?!0000)\d{4}-\d{2}-\d{2}(?![\s\S])/.test(value)
  )
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
};

/** A valid RFC 3339 timestamp with zone. */
export const timestamp = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})(?![\s\S])/.test(
    value,
  ) &&
  Number.isFinite(Date.parse(value));
