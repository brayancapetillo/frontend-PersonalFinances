import { expect, Page, test } from '@playwright/test'

import { App, newEmail } from './support/app'
import { Mailbox } from './support/mailbox'

const API: string = '**/_api/v/**'

const mailbox: Mailbox = new Mailbox()

test.beforeAll(async () => await mailbox.open())
test.afterAll(async () => await mailbox.close())

/** The computer with the server is off: nobody answers. */
const turnServerOff = async (page: Page): Promise<void> => {
	await page.route(API, async (route) => await route.abort())
}

const turnServerOn = async (page: Page): Promise<void> => {
	await page.unrouteAll()
	await page.getByRole('button', { name: /por enviar/ }).click()
	await page.getByRole('button', { name: 'Buscar mi servidor' }).click()
}

/** Balance of the only account, asked to the server and not to the copy of the device. */
const balanceInServer = async (page: Page): Promise<number> => {
	// Once the page starts to load, every answer belongs to it
	await page.goto('/dashboard/cards', { waitUntil: 'commit' })
	const answer = await page.waitForResponse((response) => response.url().endsWith('/accounts') && response.status() === 200)

	return (await answer.json()).data[0].balance
}

test('the finances go on with the server off, and arrive once when it is back', async ({ page }) => {
	const app: App = new App(page)
	const email: string = newEmail()

	const spend = async (amount: string, concept: string): Promise<void> => {
		const form = await app.add('Nueva transacción')
		await form.locator('app-input-number input').fill(amount)
		await app.choose(form, 'Categoría', 'Entretenimiento')
		await app.choose(form, 'Cuenta', 'Banco')
		await form.getByText('Necesario', { exact: true }).click()
		await form.getByLabel('Concepto').fill(concept)
		await form.getByRole('button', { name: 'Registrar transacción' }).click()
		await app.expectNotice('Transacción registrada')
		await expect(form).toBeHidden()
	}

	await test.step('takes a copy while the server is there', async () => {
		await app.signUp(email)
		await page.goto(await mailbox.linkTo(email, '/auth/verifyEmail'))
		await expect(page.getByText('¡Correo confirmado!')).toBeVisible()
		await app.signIn(email)
		await expect(page).toHaveURL(/dashboard\/home/)

		const form = await app.add('Nueva cuenta')
		await form.getByLabel('Nombre').fill('Banco')
		await app.choose(form, 'Banco', 'Banorte')
		await form.locator('app-input-mask input').pressSequentially(String(Date.now()).padStart(16, '5'))
		await form.locator('app-input-number input').fill('1000')
		// Only the copy asks for it on this page
		const copy = page.waitForResponse((response) => response.url().endsWith('/user/sexes'))
		await form.getByRole('button', { name: 'Agregar cuenta' }).click()
		await copy
		await expect(page.getByText('1 de 3')).toBeVisible()
	})

	await test.step('opens and registers with the server off', async () => {
		await turnServerOff(page)
		await page.goto('/dashboard/cards')
		await expect(page.locator('app-cards')).toContainText('1,000.00')
		await expect(page.getByRole('button', { name: 'Sin conexión con tu servidor, 0 por enviar' })).toBeVisible()

		await spend('250.5', 'Sin servidor')
		await expect(page.locator('app-cards')).toContainText('749.50')
		await page.goto('/dashboard/transactions')
		await expect(page.locator('tbody tr').filter({ hasText: 'Sin servidor' })).toContainText('250.50')
		await expect(page.getByRole('button', { name: 'Sin conexión con tu servidor, 1 por enviar' })).toBeVisible()
	})

	await test.step('does not let the user leave without sending it', async () => {
		await page.locator('app-sidebar').getByRole('button', { name: 'Cerrar sesión' }).click()
		await app.expectNotice('Tienes cambios por sincronizar')
		await expect(page).toHaveURL(/dashboard/)
	})

	await test.step('sends it when the server is back', async () => {
		await turnServerOn(page)
		await app.expectNotice('Todo sincronizado')
		expect(await balanceInServer(page)).toBe(749.5)
	})

	await test.step('counts once a change whose answer was lost', async () => {
		await page.route('**/_api/v/transaction', async (route) => {
			// The server gets it, but the connection falls before it can say so
			if (route.request().method() === 'POST') await route.fetch()
			await route.abort()
		})
		await page.route('**/_api/v/health', async (route) => await route.abort())
		await spend('100', 'Respuesta perdida')
		await expect(page.getByRole('button', { name: 'Sin conexión con tu servidor, 1 por enviar' })).toBeVisible()

		await turnServerOn(page)
		await app.expectNotice('Todo sincronizado')
		expect(await balanceInServer(page)).toBe(649.5)
	})

	await test.step('archives the account, which has movements, and brings it back', async () => {
		await page.getByRole('button', { name: 'Eliminar cuenta' }).click()
		await page.getByRole('button', { name: 'Sí, eliminar' }).click()
		await app.expectNotice('La cuenta tiene movimientos')

		await page.getByRole('button', { name: 'Archivar cuenta' }).click()
		await app.expectNotice('Cuenta archivada')
		await expect(page.getByRole('heading', { name: 'Cuentas archivadas' })).toBeVisible()
		await expect(page.getByRole('button', { name: 'Editar cuenta' })).toBeHidden()

		await page.getByRole('button', { name: 'Recuperar cuenta' }).click()
		await app.expectNotice('Cuenta recuperada')
		await expect(page.getByRole('button', { name: 'Editar cuenta' })).toBeVisible()
	})
})
