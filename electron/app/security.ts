import { session } from 'electron';

export function buildContentSecurityPolicy(devServerUrl = process.env.VITE_DEV_SERVER_URL): string {
  const devOrigin = devServerUrl ? new URL(devServerUrl).origin : null;
  const connectSources = ["'self'", 'https:', 'data:'];
  const scriptSources = ["'self'"];
  const styleSources = ["'self'", "'unsafe-inline'"];
  const imgSources = ["'self'", 'data:', 'blob:', 'https:'];
  const fontSources = ["'self'", 'data:', 'https:'];

  if (devOrigin) {
    connectSources.push(devOrigin);
    connectSources.push(devOrigin.replace(/^http/, 'ws'));
    scriptSources.push(devOrigin);
    scriptSources.push("'unsafe-inline'");
    styleSources.push(devOrigin);
    imgSources.push(devOrigin);
    fontSources.push(devOrigin);
  }

  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(' ')}`,
    `style-src ${styleSources.join(' ')}`,
    `img-src ${imgSources.join(' ')}`,
    `font-src ${fontSources.join(' ')}`,
    `connect-src ${connectSources.join(' ')}`,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function registerAppSecurity(devServerUrl = process.env.VITE_DEV_SERVER_URL): void {
  const csp = buildContentSecurityPolicy(devServerUrl);

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...(details.responseHeaders ?? {}) };
    responseHeaders['Content-Security-Policy'] = [csp];
    callback({ responseHeaders });
  });

  // Always deny renderer permission requests in both dev and production builds.
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
}
