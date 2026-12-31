import { CURVE_STEPS, waveThrough } from './curve'

describe('waveThrough', () => {
	it('should pass by every figure', () => {
		const wave: number[] = waveThrough([10, 30, 20])

		expect(wave.length).toBe(CURVE_STEPS * 2 + 1)
		expect([wave[0], wave[CURVE_STEPS], wave[CURVE_STEPS * 2]]).toEqual([10, 30, 20])
	})

	it('should stay between the figures it joins', () => {
		const wave: number[] = waveThrough([10, 30])

		expect(Math.min(...wave)).toBe(10)
		expect(Math.max(...wave)).toBe(30)
	})

	it('should have nothing to draw without figures', () => {
		expect(waveThrough([])).toEqual([])
	})
})
