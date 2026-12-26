// - Angular Imports
import { Component, inject } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'

// - Service's Imports
import { formScope, UnsavedChangesService } from './unsaved-changes.service'

@Component({ standalone: true, template: '' })
class FormComponent {
	public static scope: formScope = 'page'
	public isDirty: boolean = false

	constructor() {
		inject(UnsavedChangesService).watch(() => this.isDirty, FormComponent.scope)
	}
}

describe('UnsavedChangesService', () => {
	let service: UnsavedChangesService
	let isAsking: boolean

	/** Builds a component with a form of a scope that has been typed in. */
	const typeIn = (scope: formScope): ComponentFixture<FormComponent> => {
		FormComponent.scope = scope
		const fixture: ComponentFixture<FormComponent> = TestBed.createComponent(FormComponent)
		fixture.componentInstance.isDirty = true

		return fixture
	}

	beforeEach(() => {
		service = TestBed.inject(UnsavedChangesService)
		service.isAsking.subscribe((value: boolean) => (isAsking = value))
	})

	it('should let the user leave without asking when nothing changed', async () => {
		typeIn('page').componentInstance.isDirty = false

		expect(await service.canLeave()).toBeTrue()
		expect(isAsking).toBeFalse()
	})

	it('should ask and do what the user answers', async () => {
		typeIn('page')

		for (const answer of [false, true]) {
			const result: Promise<boolean> = service.canLeave()
			expect(isAsking).toBeTrue()

			service.answer(answer)
			expect(await result).toBe(answer)
			expect(isAsking).toBeFalse()
		}
	})

	it('should ask only for what is about to be lost', async () => {
		typeIn('page')

		expect(await service.canLeave('section')).toBeTrue()
		expect(await service.canLeave('dialog')).toBeTrue()
	})

	it('should ask for the sections and the dialogs when the page is left', async () => {
		for (const scope of ['section', 'dialog'] as const) {
			const fixture: ComponentFixture<FormComponent> = typeIn(scope)
			const result: Promise<boolean> = service.canLeave('page')

			expect(isAsking).withContext(scope).toBeTrue()
			service.answer(false)
			await result
			fixture.destroy()
		}
	})

	it('should forget a form once its component is destroyed', async () => {
		typeIn('page').destroy()

		expect(await service.canLeave()).toBeTrue()
	})
})
