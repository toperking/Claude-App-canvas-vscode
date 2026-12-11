/**
 * The address the app may open outside VS Code, or null. Only web pages: other schemes
 * (file:, vscode:, ms-settings:, ...) would hand third-party input to whatever program is
 * registered for them. Loopback addresses are the extension's own server; opened in a
 * browser they would be a different origin with none of the user's designs.
 */
export function safeExternalUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host === "::1" || /^127\./.test(host) || host === "0.0.0.0") return null;
  return u.href;
}
