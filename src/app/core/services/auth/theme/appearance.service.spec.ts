import { TestBed } from '@angular/core/testing'
import { CookieService } from 'ngx-cookie-service'

// - Constant's Imports
import { DEFAULT_APPEARANCE, THEMES } from '@shared/constants/global/appearance/appearance'
import { cookies } from '@shared/constants/cookies/cookies'

// - Service's Imports
import { AppearanceService } from './appearance.service'

// - Testing's Imports
import { provideTesting } from '@testing/provideTesting'

describe('AppearanceService', () => {
	const root: HTMLElement = document.documentElement

	/** Creates the service as if the browser had this saved. */
	const createWith = (saved: string): AppearanceService => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		spyOn(TestBed.inject(CookieService), 'get').and.returnValue(saved)
		spyOn(TestBed.inject(CookieService), 'set')

		return TestBed.inject(AppearanceService)
	}

	afterEach(() => {
		root.dataset['theme'] = DEFAULT_APPEARANCE.theme
		root.removeAttribute('style')
	})

	it('should start with the original theme', () => {
		const service: AppearanceService = createWith('')

		expect(service.theme.name).toBe('classic')
		expect(root.dataset['theme']).toBe('classic')
	})

	it('should open with the theme that was saved', () => {
		expect(createWith(JSON.stringify({ theme: 'iris' })).theme.homeLayout).toBe('mosaic')
		expect(root.dataset['theme']).toBe('iris')
	})

	it('should ignore a theme that does not exist', () => {
		expect(createWith(JSON.stringify({ theme: 'neon', accent: 'violet' })).current.theme).toBe(DEFAULT_APPEARANCE.theme)
		expect(root.style.getPropertyValue('--color-primary-400')).toBe('')
	})

	it('should write each theme on the document and remember it', () => {
		const service: AppearanceService = createWith('')

		for (const { name } of THEMES) {
			service.update({ theme: name })

			expect(root.dataset['theme']).toBe(name)
			expect(service.theme.name).toBe(name)
		}
		expect(TestBed.inject(CookieService).set).toHaveBeenCalledWith(cookies.appearance, jasmine.stringContaining('"theme":"iris"'), jasmine.anything())
	})

	it('should only override the palette of the theme when another accent is chosen', () => {
		const service: AppearanceService = createWith('')

		service.update({ accent: 'blue' })
		expect(root.style.getPropertyValue('--color-primary-400')).not.toBe('')

		service.update({ accent: 'own' })
		expect(root.style.getPropertyValue('--color-primary-400')).toBe('')
	})
})
