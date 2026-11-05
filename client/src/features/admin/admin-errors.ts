import { MenuRejectedError } from '../../api/admin-menu';
import { getErrorMessage } from '../../api/errors';
import { MealNotFoundError } from '../../api/menu';

/** Friendly text for the errors we expect; anything else gets the safe generic message */
export function adminErrorText(error: unknown): string {
  if (error instanceof MenuRejectedError) return error.message;
  if (error instanceof MealNotFoundError) return 'That meal no longer exists.';
  return getErrorMessage(error);
}
