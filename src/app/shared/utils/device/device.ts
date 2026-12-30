/**
 * Whether it is an iPhone or an iPad, whatever the browser: all of them are
 * Safari inside, with its same limits.
 *
 * @returns {boolean}
 */
export const isAppleMobile = (): boolean =>
	// The iPad says it is a Mac, but no Mac has a touch screen
	/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/**
 * Whether it was opened from its own icon, without the bar of the browser.
 *
 * @returns {boolean}
 */
export const isOpenAsApp = (): boolean =>
	window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
