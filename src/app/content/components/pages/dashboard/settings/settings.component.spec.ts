import { ComponentFixture, TestBed } from '@angular/core/testing'

import { SettingsComponent } from './settings.component'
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

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
