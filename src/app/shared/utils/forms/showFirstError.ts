/**
 * Brings the first error of a form into view: in a long one it can be far from
 * the button that was pressed. It waits for the messages to be drawn.
 *
 * @param {HTMLElement} host - Element that holds the form.
 * @returns {void}
 */
export const showFirstError = (host: HTMLElement): void => {
	setTimeout(() => host.querySelector('[data-field-error]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
}
