import { expect, Locator, Page } from '@playwright/test'

/** Password of the users of the tests. */
export const PASSWORD: string = 'Password123#'

/**
 * An email nobody has used, so the tests can run again on the same database.
 *
 * @returns {string}
 */
export const newEmail = (): string => `e2e-${Date.now()}@example.com`

/** What a user does in the application, by what they read on the screen. */
export class App {
	constructor(private readonly page: Page) {}

	/** Fills in the sign up form and sends it. */
	public async signUp(email: string): Promise<void> {
		await this.page.goto('/auth/login')
		await this.page.locator('.signin__form-container').getByRole('button', { name: 'Regístrate' }).click()

		const inputs: Locator = this.page.locator('.signin__form-signup input')
		for (const [index, value] of ['Brayan', email, PASSWORD, PASSWORD].entries()) await inputs.nth(index).fill(value)
		await this.page.locator('.signin__form-signup').getByRole('button', { name: 'Crear cuenta' }).click()
	}

	/** Fills in the sign in form and sends it. */
	public async signIn(email: string, password: string = PASSWORD): Promise<void> {
		await this.page.goto('/auth/login')

		const form: Locator = this.page.locator('.signin__form-container')
		await form.locator('input[type=email]').fill(email)
		await form.locator('p-password input').fill(password)
		await form.getByRole('button', { name: 'Entrar', exact: true }).click()
	}

	/** Opens one of the forms of the add menu. */
	public async add(option: string): Promise<Locator> {
		await this.page.getByRole('button', { name: 'Agregar' }).first().click()
		await this.page.locator('app-navbar').getByText(option).click()

		return this.page.getByRole('dialog').filter({ has: this.page.locator('form') })
	}

	/** Chooses an option of a list, by its name. */
	public async choose(form: Locator | Page, title: string, option: string): Promise<void> {
		await form.getByRole('combobox', { name: title, exact: true }).click()
		await this.page.getByRole('option', { name: option, exact: true }).click()
		// It takes the focus back as it closes, which would steal what is typed meanwhile
		await expect(this.page.locator('.p-dropdown-panel')).toBeHidden()
	}

	/** Waits for a notice with a title. */
	public async expectNotice(title: string): Promise<void> {
		await expect(this.page.locator('.p-toast-message').filter({ hasText: title })).toBeVisible()
	}
}
