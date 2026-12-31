import { ComponentFixture, TestBed } from '@angular/core/testing'

// - Constant's Imports
import { DEFAULT_APPEARANCE } from '@shared/constants/global/appearance/appearance'

// - Service's Imports
import { AppearanceService } from '@core/services/auth/theme/appearance.service'

// - Component's Imports
import { SettingsComponent } from './settings.component'

// - Testing's Imports
import { provideTesting } from '@testing/provideTesting'

describe('SettingsComponent', () => {
	let component: SettingsComponent
	let fixture: ComponentFixture<SettingsComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [SettingsComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(SettingsComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	})

	afterEach(() => TestBed.inject(AppearanceService).update(DEFAULT_APPEARANCE))

	it('should create', () => {
		expect(component).toBeTruthy()
	})

	it('should bring the accent of the theme that is chosen', () => {
		const appearance: AppearanceService = TestBed.inject(AppearanceService)

		appearance.update({ accent: 'pink' })
		component.setTheme('arctic')

		expect(appearance.current.theme).toBe('arctic')
		expect(appearance.current.accent).toBe(DEFAULT_APPEARANCE.accent)
	})
})
