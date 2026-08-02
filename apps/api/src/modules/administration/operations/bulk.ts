/**
 * How every operations module runs a bulk action.
 *
 * Shared because "bulk" must mean the same thing on every screen an operator
 * touches: partial success, per-record reasons, nothing silently skipped.
 */

export interface BulkFailure {
  id: string;
  /** Something an operator can act on — never a stack trace. */
  reason: string;
}

export interface BulkOutcome {
  succeeded: string[];
  failed: BulkFailure[];
}

/**
 * Runs one action per id, sequentially and independently.
 *
 * Each call is its own transaction inside the owning domain service, so one
 * record failing its state guard leaves every other one committed. The batch is
 * deliberately *not* wrapped in a single transaction: an operator pausing 40
 * hosts expects the 39 valid ones to go through, not to lose all of them because
 * the fortieth was already paused by a colleague a minute earlier.
 *
 * Sequential rather than parallel because these writes touch shared rows
 * (`users`, `host_profiles`, `bookings`) and a burst of concurrent transactions
 * would trade a clear per-record failure for an opaque deadlock.
 */
export async function runBulk(
  ids: string[],
  action: (id: string) => Promise<unknown>,
): Promise<BulkOutcome> {
  const outcome: BulkOutcome = { succeeded: [], failed: [] };

  for (const id of ids) {
    try {
      await action(id);
      outcome.succeeded.push(id);
    } catch (error) {
      outcome.failed.push({ id, reason: describeFailure(error) });
    }
  }

  return outcome;
}

/**
 * The message an operator sees for a failed record.
 *
 * Domain exceptions carry a `response.message` written for a human — a state
 * guard says "a draft profile cannot become paused", which is exactly what the
 * operator needs. Anything unrecognised degrades to a neutral sentence rather
 * than leaking internals into a table cell.
 */
export function describeFailure(error: unknown): string {
  const response = (error as { response?: { message?: string; code?: string } })?.response;
  if (response?.message) return response.message;
  if (error instanceof Error && error.message) return error.message;
  return 'The action could not be completed.';
}
