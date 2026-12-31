import { ComponentFixture, TestBed } from '@angular/core/testing'

// - Constant's Imports
import { DEFAULT_APPEARANCE, THEMES } from '@shared/constants/global/appearance/appearance'

// - Interface's Imports
import { themeName } from '@shared/interfaces/appearance/appearance'

// - Service's Imports
import { AppearanceService } from '@core/services/auth/theme/appearance.service'

// - Component's Imports
import { HomeComponent } from './home.component'

// - Testing's Imports
import { provideTesting } from '@testing/provideTesting'

describe('HomeComponent', () => {
	/** Opens the screen with a theme. */
	const openWith = (theme: themeName): ComponentFixture<HomeComponent> => {
		TestBed.inject(AppearanceService).update({ theme })

		const fixture: ComponentFixture<HomeComponent> = TestBed.createComponent(HomeComponent)
		fixture.detectChanges()

		return fixture
	}

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [HomeComponent],
			providers: provideTesting()
		}).compileComponents()
	})

	afterEach(() => TestBed.inject(AppearanceService).update(DEFAULT_APPEARANCE))

	for (const { name, homeLayout, hasBanner } of THEMES) {
		it(`should open with the layout of ${name}`, () => {
			const page: HTMLElement = openWith(name).nativeElement

			expect(!!page.querySelector('.mp-banner')).toBe(hasBanner)
			expect(!!page.querySelector('.mp-tiles')).toBe(homeLayout !== 'mosaic')
		})
	}
})
