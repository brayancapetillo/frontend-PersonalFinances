import { reliefShadow } from './relief'
import { themeColors } from '@shared/interfaces/appearance/themeColors'

describe('reliefShadow', () => {
	const colors = (hasRelief: boolean): themeColors => ({ hasRelief, shadow: '#ffffff', shadowInset: '#000000' }) as themeColors

	it('should put the light on one side and the shade on the other', () => {
		expect(reliefShadow(colors(true), -10).shadowColor).toBe('#ffffff')
		expect(reliefShadow(colors(true), 10).shadowColor).toBe('#000000')
	})

	it('should leave the chart flat in the designs without relief', () => {
		expect(reliefShadow(colors(false), 10)).toEqual({})
	})
})
