/** Points between one figure and the next one. */
export const CURVE_STEPS: number = 12

/**
 * The figures with more points between them, so a line through them is a soft
 * wave. It never goes over nor under the figures it joins.
 *
 * @param {readonly number[]} figures - What to draw, in order.
 * @returns {number[]} One point for each step, the figures included.
 */
export const waveThrough = (figures: readonly number[]): number[] =>
	figures.flatMap((from: number, index: number) => {
		const to: number | undefined = figures[index + 1]
		if (to === undefined) return [from]

		return Array.from(
			{ length: CURVE_STEPS },
			(_: unknown, step: number) => from + ((to - from) * (1 - Math.cos((Math.PI * step) / CURVE_STEPS))) / 2
		)
	})
