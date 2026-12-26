/** Logs the useful parts of a Supabase database error. */
export function logDbError(message, error) {
    console.error(`❌ ${message}:`, {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
    });
}

// Log a failed query and stop, so it can't pass for an empty result or a successful save
export function throwOnError(error, message) {
  if (!error) return;
  console.error(`${message}:`, error);
  throw new Error(message);
}
