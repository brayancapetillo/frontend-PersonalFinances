import { SMTPServer, SMTPServerDataStream } from 'smtp-server'

import { MAIL_PORT } from './addresses'

/**
 * A mail server that keeps what it receives, so the tests open the same links
 * the user would.
 */
export class Mailbox {
	private readonly messages: { to: string; content: string }[] = []

	private readonly server: SMTPServer = new SMTPServer({
		disabledCommands: ['STARTTLS', 'AUTH'],
		onData: (stream: SMTPServerDataStream, session, done) => {
			const chunks: Buffer[] = []
			stream.on('data', (chunk: Buffer) => chunks.push(chunk))
			stream.on('end', () => {
				// Long lines arrive cut with an equals sign at the end
				const content: string = Buffer.concat(chunks)
					.toString('utf8')
					.replace(/=\r?\n/g, '')
					.replace(/=3D/g, '=')
				for (const { address } of session.envelope.rcptTo) this.messages.push({ to: address, content })
				done()
			})
		}
	})

	/** Starts receiving. */
	public async open(): Promise<void> {
		await new Promise<void>((resolve, reject) => this.server.once('error', reject).listen(MAIL_PORT, '127.0.0.1', resolve))
	}

	/** Stops receiving. */
	public async close(): Promise<void> {
		await new Promise<void>((resolve) => this.server.close(resolve))
	}

	/**
	 * Waits for an email with a link to a page.
	 *
	 * @param {string} to - Who it is for.
	 * @param {string} page - Page the link opens.
	 * @returns {Promise<string>} The address of the link, without the domain.
	 */
	public async linkTo(to: string, page: string): Promise<string> {
		const link: RegExp = new RegExp(`${page}\\?token=[a-f\\d]{64}`)

		for (let tries: number = 0; tries < 100; tries++) {
			const found: string | undefined = this.messages.find((message) => message.to === to && link.test(message.content))?.content.match(link)?.[0]
			if (found !== undefined) return found

			await new Promise((resolve) => setTimeout(resolve, 100))
		}

		throw new Error(`No email for ${to} with a link to ${page}`)
	}
}
