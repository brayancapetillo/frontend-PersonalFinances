/**
 * What every chart is born with: a canvas does not inherit the font of the page,
 * and each design has its own.
 *
 * @returns {{ textStyle: { fontFamily: string } }}
 */
export const chartTheme = (): { textStyle: { fontFamily: string } } => ({
	textStyle: { fontFamily: getComputedStyle(document.body).getPropertyValue('--chart-font').trim() || getComputedStyle(document.body).fontFamily }
})
