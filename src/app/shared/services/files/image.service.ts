// - Angular Imports
import { Injectable } from '@angular/core'

/** Side of the stored picture, in pixels: twice the largest place it is shown at. */
const PHOTO_SIDE: number = 256

/** Longest data URL the API accepts. */
const PHOTO_MAX_LENGTH: number = 95000

/** Longest text the server accepts for the photo of a receipt */
const RECEIPT_MAX_LENGTH: number = 700000

/** Longest side and quality to try with a receipt, the best first */
const RECEIPT_SIZES: ReadonlyArray<[side: number, quality: number]> = [
	[1600, 0.8],
	[1600, 0.6],
	[1200, 0.6],
	[900, 0.5]
]

/**
 * Prepares pictures before they are uploaded.
 */
@Injectable({
	providedIn: 'root'
})
export class ImageService {
	/**
	 * Turns any picture into a small square JPEG, cropped from its centre.
	 *
	 * It happens in the browser so a photo of several megabytes never travels,
	 * and redrawing it also leaves behind the location a phone writes inside.
	 *
	 * @public
	 * @param {File} file - Picture chosen by the user.
	 * @returns {Promise<string>} The picture as a data URL.
	 * @throws When the browser cannot read the file as a picture.
	 */
	public async toProfilePhoto(file: File): Promise<string> {
		const image: ImageBitmap = await createImageBitmap(file)
		const side: number = Math.min(image.width, image.height)

		const canvas: HTMLCanvasElement = document.createElement('canvas')
		canvas.width = PHOTO_SIDE
		canvas.height = PHOTO_SIDE

		const context: CanvasRenderingContext2D | null = canvas.getContext('2d')
		if (context === null) throw new Error('canvas is not available')

		// JPEG has no transparency: without this, a transparent logo would come out on black
		context.fillStyle = '#ffffff'
		context.fillRect(0, 0, PHOTO_SIDE, PHOTO_SIDE)
		context.imageSmoothingQuality = 'high'
		context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, PHOTO_SIDE, PHOTO_SIDE)
		image.close()

		for (const quality of [0.88, 0.7, 0.5]) {
			const photo: string = canvas.toDataURL('image/jpeg', quality)
			if (photo.length <= PHOTO_MAX_LENGTH) return photo
		}

		throw new Error('the picture could not be reduced enough')
	}

	/**
	 * Reduces the photo of a receipt, whole and still readable.
	 *
	 * @public
	 * @param {File} file - Picture chosen by the user.
	 * @returns {Promise<string>} The picture as a data URL.
	 * @throws When the browser cannot read the file as a picture.
	 */
	public async toReceiptPhoto(file: File): Promise<string> {
		const image: ImageBitmap = await createImageBitmap(file)

		try {
			for (const [side, quality] of RECEIPT_SIZES) {
				const scale: number = Math.min(1, side / Math.max(image.width, image.height))
				const canvas: HTMLCanvasElement = document.createElement('canvas')
				canvas.width = Math.max(1, Math.round(image.width * scale))
				canvas.height = Math.max(1, Math.round(image.height * scale))

				const context: CanvasRenderingContext2D | null = canvas.getContext('2d')
				if (context === null) throw new Error('canvas is not available')

				context.fillStyle = '#ffffff'
				context.fillRect(0, 0, canvas.width, canvas.height)
				context.imageSmoothingQuality = 'high'
				context.drawImage(image, 0, 0, canvas.width, canvas.height)

				const photo: string = canvas.toDataURL('image/jpeg', quality)
				if (photo.length <= RECEIPT_MAX_LENGTH) return photo
			}
		} finally {
			image.close()
		}

		throw new Error('the picture could not be reduced enough')
	}
}
