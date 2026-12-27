import { MoveDirection, OutMode, ParticlesOptions, RecursivePartial } from '@tsparticles/engine'

/**
 * Particles behind the sign in screen.
 *
 * @param {string} color - Colour of the dots and of the lines that join them.
 * @param {boolean} isLight - Fewer and slower to draw, so a phone does not pay for them with its battery.
 * @returns {RecursivePartial<ParticlesOptions>}
 */
export const particlesOptions = (color: string, isLight: boolean): RecursivePartial<ParticlesOptions> => ({
	fpsLimit: isLight ? 30 : 120,
	interactivity: {
		events: {
			onClick: {
				enable: false,
				mode: 'push'
			},
			onHover: {
				enable: true,
				mode: 'repulse'
			},
			resize: {
				enable: true
			}
		},
		modes: {
			push: {
				quantity: 4
			},
			repulse: {
				distance: 150,
				duration: 0.4
			},
			bubble: {
				distance: 450,
				duration: 0.4,
				size: 8
			}
		}
	},
	particles: {
		color: {
			value: color
		},
		links: {
			color: color,
			distance: 150,
			enable: true,
			opacity: 0.8,
			width: 1
		},
		move: {
			direction: MoveDirection.none,
			enable: true,
			outModes: {
				default: OutMode.bounce
			},
			random: false,
			speed: 3,
			straight: false
		},
		number: {
			density: {
				enable: true,
				area: 800
			},
			value: isLight ? 25 : 80
		},
		opacity: {
			value: 0.8
		},
		shape: {
			type: 'circle'
		},
		size: {
			value: { min: 1, max: 5 }
		}
	},
	detectRetina: !isLight
})
