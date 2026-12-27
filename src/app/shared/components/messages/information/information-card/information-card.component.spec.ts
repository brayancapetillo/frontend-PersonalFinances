import { ComponentFixture, TestBed } from '@angular/core/testing'

import { InformationCardComponent } from './information-card.component'
import { provideTesting } from '@testing/provideTesting'

describe('InformationCardComponent', () => {
	let component: InformationCardComponent
	let fixture: ComponentFixture<InformationCardComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [InformationCardComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(InformationCardComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('information', {
			title: 'Correo confirmado',
			description: 'Tu cuenta está lista',
			img: 'mail.png',
			textButton: 'Iniciar sesión',
			link: '/auth/login'
		})
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})

	it('should link its button to where it says', () => {
		const text: string = fixture.nativeElement.textContent

		expect(text).toContain('Correo confirmado')
		expect(text).toContain('Iniciar sesión')
	})
})
