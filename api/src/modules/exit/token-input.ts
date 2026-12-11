export interface ParsedTokenInput {
  kind: 'mint' | 'pool' | 'unknown';
  address?: string;
}

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function cleanAddress(candidate: string | undefined): string | undefined {
  if (!candidate) return undefined;
  const trimmed = candidate.trim().replace(/[/?#].*$/, '');
  return BASE58_RE.test(trimmed) ? trimmed : undefined;
}

export function parseTokenInput(raw: string): ParsedTokenInput {
  const input = (raw ?? '').trim();
  if (!input) {
    return { kind: 'unknown' };
  }

  // Raw base58 address
  if (BASE58_RE.test(input)) {
    return { kind: 'mint', address: input };
  }

  // solana:<addr> URI
  if (input.toLowerCase().startsWith('solana:')) {
    const afterScheme = input.slice('solana:'.length).split('?')[0];
    const addr = cleanAddress(afterScheme);
    if (addr) {
      return { kind: 'mint', address: addr };
    }
  }

  // URL patterns
  try {
    const normalized = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    const url = new URL(normalized);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const parts = url.pathname.split('/').filter(Boolean);

    if (host.includes('dexscreener.com') && parts[0]?.toLowerCase() === 'solana') {
      const addr = cleanAddress(parts[1]);
      if (addr) return { kind: 'pool', address: addr };
    }

    if (host.includes('geckoterminal.com')) {
      const poolsIdx = parts.findIndex((p) => p.toLowerCase() === 'pools');
      if (poolsIdx !== -1 && parts[poolsIdx - 1]?.toLowerCase() === 'solana') {
        const addr = cleanAddress(parts[poolsIdx + 1]);
        if (addr) return { kind: 'pool', address: addr };
      }
    }

    if (host.includes('birdeye.so') && parts[0]?.toLowerCase() === 'token') {
      const addr = cleanAddress(parts[1]);
      if (addr) return { kind: 'mint', address: addr };
    }

    if (host.includes('solscan.io') && parts[0]?.toLowerCase() === 'token') {
      const addr = cleanAddress(parts[1]);
      if (addr) return { kind: 'mint', address: addr };
    }

    if (host.includes('pump.fun')) {
      const candidate =
        parts[0]?.toLowerCase() === 'coin' ? parts[1] : parts[0];
      const addr = cleanAddress(candidate);
      if (addr) return { kind: 'mint', address: addr };
    }

    if (host.includes('jup.ag') && parts[0]?.toLowerCase() === 'swap') {
      const pairPart = parts[1] ?? '';
      const segments = pairPart.split('-').filter(Boolean);
      const second = cleanAddress(segments[1]);
      if (second) return { kind: 'mint', address: second };
      const first = cleanAddress(segments[0]);
      if (first) return { kind: 'mint', address: first };
    }
  } catch {
    // Not a URL; fall through
  }

  return { kind: 'unknown' };
}
