// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

/**
 * Page to open after signing in. It comes in the address, where anybody can
 * write, so only the pages of the dashboard are accepted.
 *
 * @param {string | null} url - Page asked for, if any.
 * @returns {string} That page, or the dashboard.
 */
export const safeReturnUrl = (url: string | null): string => (url !== null && /^\/dashboard(?=[/?]|$)/.test(url) ? url : APP_ROUTES.dashboard)
