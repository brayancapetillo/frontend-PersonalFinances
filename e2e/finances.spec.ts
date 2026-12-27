import { expect, test } from '@playwright/test'

import { App, newEmail } from './support/app'
import { Mailbox } from './support/mailbox'

const mailbox: Mailbox = new Mailbox()

test.beforeAll(async () => await mailbox.open())
test.afterAll(async () => await mailbox.close())

test('a new user registers, confirms the email and keeps their finances', async ({ page }) => {
	const app: App = new App(page)
	const email: string = newEmail()

	await test.step('registers', async () => {
		await app.signUp(email)
		await expect(page).toHaveURL(/verifyEmail/)
	})

	await test.step('cannot get in until the email is confirmed', async () => {
		await app.signIn(email)
		await expect(page).toHaveURL(/verifyEmail/)

		await page.goto(await mailbox.linkTo(email, '/auth/verifyEmail'))
		await expect(page.getByText('¡Correo confirmado!')).toBeVisible()
	})

	await test.step('signs in', async () => {
		await app.signIn(email)
		await expect(page).toHaveURL(/dashboard\/home/)
		await expect(page.getByText('0 de 3')).toBeVisible()
	})

	await test.step('opens an account', async () => {
		const form = await app.add('Nueva cuenta')
		await form.getByLabel('Nombre').fill('Banco')
		await app.choose(form, 'Banco', 'Banorte')
		await app.choose(form, 'Tipo de cuenta', 'Débito')
		await form.locator('app-input-mask input').pressSequentially(String(Date.now()).padStart(16, '4'))
		await form.locator('app-input-number input').fill('1000')
		await form.getByRole('button', { name: 'Agregar cuenta' }).click()
		await app.expectNotice('Cuenta registrada')
		await expect(page.getByText('1 de 3')).toBeVisible()
	})

	await test.step('registers an expense and its account goes down', async () => {
		const form = await app.add('Nueva transacción')
		await form.locator('app-input-number input').fill('250.5')
		await app.choose(form, 'Categoría', 'Entretenimiento')
		await app.choose(form, 'Cuenta', 'Banco')
		await form.locator('p-calendar input').click()
		await page.locator('.p-datepicker-today').click()
		await page.keyboard.press('Escape')
		await app.choose(form, 'Qué tan necesario es', 'Necesario')
		await app.choose(form, '¿Es de terceros?', 'No')
		await form.locator('input[placeholder="Opcional"]').fill('Despensa')
		await form.getByRole('button', { name: 'Registrar transacción' }).click()
		await app.expectNotice('Transacción registrada')

		await page.goto('/dashboard/transactions')
		await expect(page.locator('tbody tr').filter({ hasText: 'Despensa' })).toContainText('250.50')
		await page.goto('/dashboard/cards')
		await expect(page.locator('app-cards')).toContainText('749.50')
	})

	await test.step('creates a category of their own', async () => {
		await page.goto('/dashboard/settings?section=categories')
		await page.getByRole('button', { name: 'Crear la primera' }).click()
		await page.getByLabel('Nombre').fill('Mascota')
		await page.getByLabel('Tipo', { exact: true }).selectOption({ label: 'Mascotas' })
		await page.getByRole('button', { name: 'Guardar categoría' }).click()
		await app.expectNotice('Categoría guardada')
	})

	await test.step('says what they spent and confirms it', async () => {
		await app.add('Registrar con voz')
		await page.getByLabel('Qué pasó').fill('Gasté cien pesos en croquetas para la mascota ayer')
		await expect(page.locator('app-voice-entry dl')).toContainText('$100.00')
		await page.getByRole('button', { name: 'Continuar' }).click()

		await page.getByRole('button', { name: 'Registrar transacción' }).click()
		await app.expectNotice('Transacción registrada')
	})

	await test.step('imports a statement without repeating what is registered', async () => {
		await page.goto('/dashboard/transactions')
		await page.getByRole('button', { name: 'Importar' }).click()
		const today: string = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Mexico_City' })
		await page.locator('app-statement-import input[type=file]').setInputFiles({
			name: 'estado.csv',
			mimeType: 'text/csv',
			buffer: Buffer.from(`Fecha,Concepto,Importe\n${today},CINE CENTRO,-250.50\n${today},UBER VIAJE,-49.50`)
		})

		const lines = page.locator('app-statement-import li')
		await expect(lines.filter({ hasText: 'CINE CENTRO' })).toContainText('Ya está registrado')
		await expect(lines.filter({ hasText: 'UBER VIAJE' }).getByRole('checkbox')).toBeChecked()
		await page.getByRole('switch', { name: 'Cambiar también el saldo de la cuenta' }).click()
		await page.locator('app-statement-import').getByRole('button', { name: 'Importar' }).click()
		await app.expectNotice('Estado de cuenta importado')

		await expect(page.locator('tbody tr').filter({ hasText: 'UBER VIAJE' })).toContainText('Transporte')
		await expect(page.locator('tbody tr').filter({ hasText: 'CINE CENTRO' })).toHaveCount(0)
		await page.goto('/dashboard/cards')
		await expect(page.locator('app-cards')).toContainText('600.00')
	})

	await test.step('schedules the payroll from the first steps', async () => {
		await page.goto('/dashboard/home')
		await page.getByRole('button', { name: 'Programar nómina' }).click()
		await page.locator('#job-amount').fill('11980')
		await page.getByRole('button', { name: 'Programar', exact: true }).click()

		const job = page.locator('app-scheduled-jobs li').filter({ hasText: '11,980.00' })
		await expect(job.getByLabel('Próximas fechas')).toContainText('15')
		await page.reload()
		await expect(job).toBeVisible()
	})

	await test.step('budgets a category and the first steps leave', async () => {
		await page.goto('/dashboard/home')
		await page.getByRole('button', { name: 'Crear presupuesto' }).click()
		await page.locator('app-budgets select').selectOption({ label: 'Entretenimiento' })
		await page.locator('app-budgets input[type=number]').fill('500')
		await page.getByRole('button', { name: 'Guardar', exact: true }).click()
		await app.expectNotice('Presupuesto creado')

		await page.goto('/dashboard/home')
		await expect(page.getByText('Últimos movimientos')).toBeVisible()
		await expect(page.getByText('Primeros pasos')).toBeHidden()
	})

	await test.step('reads everything in English', async () => {
		await page.goto('/dashboard/settings?section=appearance')
		await page.getByLabel('Idioma', { exact: true }).selectOption('en')
		await expect(page.getByRole('heading', { name: 'Appearance' })).toBeVisible()

		await page.goto('/dashboard/transactions')
		await expect(page.locator('tbody tr').filter({ hasText: 'Despensa' })).toContainText('Entertainment')
		await expect(page.locator('html')).toHaveAttribute('lang', 'en')
	})
})
