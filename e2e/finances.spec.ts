import { expect, test } from '@playwright/test'

import { App, newEmail } from './support/app'
import { Mailbox } from './support/mailbox'

const mailbox: Mailbox = new Mailbox()

test.beforeAll(async () => await mailbox.open())
test.afterAll(async () => await mailbox.close())

test('a new user registers, confirms the email and keeps their finances', async ({ page }) => {
	// It goes through the whole application
	test.slow()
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
		// It closes by itself and takes the focus back, which would steal what is typed meanwhile
		await expect(page.locator('.p-datepicker')).toBeHidden()
		await form.getByText('Necesario', { exact: true }).click()
		await form.getByLabel('Concepto').fill('Cine')
		await form.getByLabel('Nota').fill('Con Ana')
		await form.getByRole('button', { name: 'Registrar transacción' }).click()
		await app.expectNotice('Transacción registrada')

		await page.goto('/dashboard/transactions')
		await expect(page.locator('tbody tr').filter({ hasText: 'Cine' })).toContainText('Con Ana')
		await page.goto('/dashboard/cards')
		await expect(page.locator('app-cards')).toContainText('749.50')
	})

	await test.step('corrects the account', async () => {
		await page.getByRole('button', { name: 'Editar cuenta' }).click()
		const form = page.getByRole('dialog')
		await expect(form.getByLabel('Nombre')).toHaveValue('Banco')
		await form.getByLabel('Nombre').fill('Nómina')
		await form.getByRole('button', { name: 'Guardar cambios' }).click()
		await app.expectNotice('Cuenta actualizada')
		await expect(page.locator('app-cards')).toContainText('749.50')
	})

	await test.step('creates a category of their own', async () => {
		await page.goto('/dashboard/settings?section=categories')
		await page.getByRole('button', { name: 'Crear la primera' }).click()
		await page.getByLabel('Nombre').fill('Mascota')
		await app.choose(page, 'Tipo', 'Mascotas')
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

	await test.step('sees what a category was spent on, and joins two concepts', async () => {
		await page.goto('/dashboard/transactions')
		const form = await app.add('Nueva transacción')
		await form.locator('app-input-number input').fill('10')
		await form.getByLabel('Concepto').click()
		// It was written before: it comes with its category
		await page.getByRole('option', { name: 'Cine', exact: true }).click()
		await expect(form.locator('p-dropdown').filter({ hasText: 'Entretenimiento' })).toBeVisible()
		await form.getByLabel('Concepto').fill('Cinema')
		await app.choose(form, 'Cuenta', 'Nómina')
		await form.getByText('Necesario', { exact: true }).click()
		await form.getByRole('button', { name: 'Registrar transacción' }).click()
		await app.expectNotice('Transacción registrada')

		await page.goto('/dashboard/analitycs')
		const spending = page.locator('app-spending-breakdown')
		await spending.getByRole('button', { name: /^Entretenimiento/ }).click()
		await expect(spending.getByRole('button', { name: /^Cinema/ })).toContainText('10.00')
		await spending.getByRole('button', { name: 'Organizar conceptos' }).click()
		await spending.getByRole('button', { name: /^Cine 1/ }).click()
		await spending.getByRole('button', { name: /^Cinema 1/ }).click()
		await spending.getByRole('button', { name: 'Unir conceptos' }).click()
		await app.expectNotice('Conceptos actualizados')
		await expect(spending.getByRole('button', { name: /^Cine/ })).toContainText('260.50')

		await spending.getByRole('button', { name: /^Cine/ }).click()
		await expect(page.locator('app-table-simple tbody tr')).toHaveCount(2)
	})

	await test.step('budgets a category and the first steps leave', async () => {
		await page.goto('/dashboard/home')
		await page.getByRole('button', { name: 'Crear presupuesto' }).click()
		const form = page.getByRole('dialog')
		await app.choose(form, 'Categoría', 'Entretenimiento')
		await form.getByLabel('Monto').pressSequentially('1540.10')
		await expect(form.getByLabel('Monto')).toHaveValue('$1,540.10')
		await form.getByRole('button', { name: 'Crear presupuesto' }).click()
		await app.expectNotice('Presupuesto creado')

		await page.goto('/dashboard/home')
		await expect(page.getByText('Últimos movimientos')).toBeVisible()
		await expect(page.getByText('Primeros pasos')).toBeHidden()
	})

	await test.step('opens the vouchers without a number', async () => {
		const form = await app.add('Nueva cuenta')
		await form.getByText('Vales', { exact: true }).click()
		await form.getByLabel('Nombre').fill('Despensa')
		await app.choose(form, 'Emisor', 'Edenred')
		await form.locator('app-input-number input').fill('1200')
		await form.getByRole('button', { name: 'Agregar cuenta' }).click()
		await app.expectNotice('Cuenta registrada')

		await page.goto('/dashboard/cards')
		await expect(page.locator('app-cards')).toContainText('En vales')
	})

	await test.step('saves for a goal, takes money out saying why and corrects it', async () => {
		await page.goto('/dashboard/goals')
		await page.getByRole('button', { name: 'Nueva meta' }).click()
		let form = page.getByRole('dialog')
		await form.getByLabel('Nombre').fill('Viaje')
		await form.getByLabel('Objetivo').fill('50000')
		await form.getByLabel('Fecha límite').pressSequentially('31/05/2099')
		// Leaving the field closes its calendar
		await form.getByLabel('Fecha límite').press('Tab')
		await form.getByLabel('Ya ahorrado').fill('2000')
		await form.getByRole('button', { name: 'Crear meta' }).click()
		await app.expectNotice('Meta creada')

		await page.getByRole('button', { name: 'Retirar' }).click()
		form = page.getByRole('dialog')
		await form.getByLabel('Monto').fill('500')
		await form.getByRole('button', { name: 'Retirar', exact: true }).click()
		await expect(form.getByText('Escribe por qué lo retiras.')).toBeVisible()
		await form.getByLabel('Motivo').fill('Una llanta')
		await form.getByRole('button', { name: 'Retirar', exact: true }).click()
		await app.expectNotice('Retiro registrado')
		await expect(page.locator('app-goals')).toContainText('$1,500')

		await page.getByRole('button', { name: 'Ver movimientos' }).click()
		await form.getByRole('button', { name: 'Editar Una llanta' }).click()
		await form.getByLabel('Monto').fill('300')
		await form.getByRole('button', { name: 'Guardar cambios' }).click()
		await expect(form.locator('li').filter({ hasText: 'Una llanta' })).toContainText('300.00')
		await expect(form).toContainText('$1,700.00')
		// The whole circle closes it, not only its cross
		await form.locator('.p-dialog-header-icon').click({ position: { x: 4, y: 20 } })
		await expect(form).toBeHidden()
	})

	await test.step('makes the goal follow an account', async () => {
		await page.getByRole('button', { name: 'Editar meta' }).click()
		const form = page.getByRole('dialog')
		await form.getByText('Sigue a una cuenta', { exact: true }).click()
		await app.choose(form, 'Cuenta', 'Despensa')
		await form.getByRole('button', { name: 'Guardar cambios' }).click()
		await app.expectNotice('Meta actualizada')
		await expect(page.locator('app-goals')).toContainText('Sigue a Despensa')
		await expect(page.locator('app-goals')).toContainText('$1,200')
		await expect(page.getByRole('button', { name: 'Abonar' })).toHaveCount(0)
	})

	await test.step('reads everything in English', async () => {
		await page.goto('/dashboard/settings?section=appearance')
		await app.choose(page, 'Idioma', 'English')
		await expect(page.getByRole('heading', { name: 'Appearance' })).toBeVisible()

		await page.goto('/dashboard/transactions')
		await expect(page.locator('tbody tr').filter({ hasText: 'Con Ana' })).toContainText('Entertainment')
		await expect(page.locator('html')).toHaveAttribute('lang', 'en')
	})
})
