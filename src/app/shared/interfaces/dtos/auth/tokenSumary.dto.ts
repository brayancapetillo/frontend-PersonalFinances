/** A session as the API opens or renews it. What renews it travels in a cookie that no page can read. */
export interface sessionDTO {
	/** Signs the requests. It lasts a few minutes */
	accessToken: string
	/** When the session ends unless it is renewed. Serialised as an ISO string over the wire */
	expiresAt: string
}
