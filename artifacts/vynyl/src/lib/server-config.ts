const STORAGE_KEY = "vynyl_server_url";
// Build-time default (replace with your Render API URL after deployment)
const BUILD_DEFAULT_URL = import.meta.env.VITE_API_URL || "";
const DEFAULT_URL = BUILD_DEFAULT_URL;

let _serverUrl: string = "";

export function getServerUrl(): string {
  if (_serverUrl) return _serverUrl;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    _serverUrl = stored || DEFAULT_URL;
  } catch {
    _serverUrl = DEFAULT_URL;
  }
  return _serverUrl;
}

export function setServerUrl(url: string): void {
  _serverUrl = url.replace(/\/+$/, "");
  try {
    localStorage.setItem(STORAGE_KEY, _serverUrl);
  } catch { /* ignore */ }
}
