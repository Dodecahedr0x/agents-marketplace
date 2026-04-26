export function providerProfilePath(provider: string): string {
  return `/profile/${encodeURIComponent(provider)}`;
}
