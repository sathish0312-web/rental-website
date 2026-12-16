export function isAdminHostAllowed(
  requestHostname: string,
  configuredHost = process.env.ADMIN_HOST,
  nodeEnv = process.env.NODE_ENV,
) {
  const host = configuredHost?.trim();
  if (!host) return nodeEnv !== "production";

  let allowedHostname: string;
  try {
    const url = new URL(host.includes("://") ? host : `https://${host}`);
    if (url.pathname !== "/" || url.search || url.hash) return false;
    allowedHostname = url.hostname.toLowerCase();
  } catch {
    return false;
  }

  return requestHostname.toLowerCase() === allowedHostname;
}
