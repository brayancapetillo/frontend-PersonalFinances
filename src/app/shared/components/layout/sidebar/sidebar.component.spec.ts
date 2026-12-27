import { ComponentFixture, TestBed } from '@angular/core/testing'

import { SidebarComponent } from './sidebar.component'
import { provideTesting } from '@testing/provideTesting'

describe('SidebarComponent', () => {
	let component: SidebarComponent
	let fixture: ComponentFixture<SidebarComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [SidebarComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(SidebarComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
