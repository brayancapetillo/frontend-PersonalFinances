import { expect, test } from '@playwright/test'

import { App, newEmail, PASSWORD } from './support/app'
import { Mailbox } from './support/mailbox'

const NEW_PASSWORD: string = 'Nueva456#'

const mailbox: Mailbox = new Mailbox()
let email: string

test.beforeAll(async ({ browser }) => {
	await mailbox.open()

	const page = await browser.newPage()
	email = newEmail()
	await new App(page).signUp(email)
	await page.goto(await mailbox.linkTo(email, '/auth/verifyEmail'))
	await expect(page.getByText('¡Correo confirmado!')).toBeVisible()
	await page.close()
})

test.afterAll(async () => await mailbox.close())

test('the session survives a reload, out of reach of the page, until the user signs out', async ({ page, context }) => {
	const app: App = new App(page)
	await app.signIn(email)
	await expect(page).toHaveURL(/dashboard\/home/)

	const session = (await context.cookies('http://localhost:4010/_api/v/auth/refreshToken')).find((cookie) => cookie.name === 'session')
	expect(session?.httpOnly).toBe(true)
	expect(await page.evaluate(() => document.cookie)).not.toContain(session?.value)

	await page.reload()
	await expect(page).toHaveURL(/dashboard\/home/)

	await page.locator('app-sidebar').getByRole('button', { name: 'Cerrar sesión' }).click()
	await expect(page).toHaveURL(/auth\/login/)
	await page.goto('/dashboard/goals')
	await expect(page).toHaveURL(/auth\/login\?returnUrl=/)
})

test('a wrong password does not let anybody in', async ({ page }) => {
	const app: App = new App(page)
	await app.signIn(email, 'Equivocada1#')

	await app.expectNotice('Correo o contraseña incorrectos')
	await expect(page).toHaveURL(/auth\/login/)
})

test('a forgotten password is recovered by email', async ({ page }) => {
	const app: App = new App(page)
	await page.goto('/auth/forgotPassword')
	await page.getByLabel('Correo electrónico').fill(email)
	await page.getByRole('button', { name: 'Enviar enlace' }).click()
	await expect(page.getByText('Revisa tu correo')).toBeVisible()

	await page.goto(await mailbox.linkTo(email, '/auth/resetPassword'))
	await page.locator('#reset-password').fill(NEW_PASSWORD)
	await page.locator('#reset-confirm').fill(NEW_PASSWORD)
	await page.keyboard.press('Enter')
	await expect(page.locator('#reset-password')).toBeHidden()

	await app.signIn(email, PASSWORD)
	await app.expectNotice('Correo o contraseña incorrectos')
	await app.signIn(email, NEW_PASSWORD)
	await expect(page).toHaveURL(/dashboard\/home/)
})
