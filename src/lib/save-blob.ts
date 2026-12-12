/**
 * Saves a downloaded file under `filename`. Downloads from core-api need the bearer token, so they are fetched as a
 * blob first; CORS hides `Content-Disposition`, so the caller names the file.
 */
export function saveBlob(blob: Blob, filename: string): void {
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;
	link.click();
	// Revoked after the click has started the download, not during it.
	setTimeout(() => URL.revokeObjectURL(url));
}
