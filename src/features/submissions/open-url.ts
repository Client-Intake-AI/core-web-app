/**
 * Opens a signed attachment URL. It downloads (the store sends it as an attachment), so the page stays. Never log or
 * keep the URL: it is as sensitive as the file.
 */
export function openUrl(url: string): void {
	window.location.assign(url);
}
