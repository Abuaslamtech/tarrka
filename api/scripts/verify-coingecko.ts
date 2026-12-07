import 'dotenv/config';

const apiKey = (process.env.COINGECKO_API_KEY ?? '').trim();
const baseUrl = (process.env.COINGECKO_BASE_URL ?? 'https://pro-api.coingecko.com/api/v3').replace(
  /\/+$/,
  '',
);

if (!apiKey) {
  console.error('COINGECKO_API_KEY is not set in api/.env. Add your Analyst API key and re-run.');
  process.exit(1);
}

async function fetchEndpoint(path: string): Promise<unknown> {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: {
      accept: 'application/json',
      'x-cg-pro-api-key': apiKey,
    },
  });
  if (!response.ok) {
    throw new Error(`${path} -> HTTP ${response.status} ${response.statusText}`);
  }
  return response.json();
}

async function main(): Promise<void> {
  console.log(`Checking CoinGecko Analyst API at ${baseUrl}...`);

  const rwas = (await fetchEndpoint('/rwas/markets?vs_currency=usd&per_page=100')) as Array<
    Record<string, unknown>
  >;
  console.log(`RWA markets returned: ${Array.isArray(rwas) ? rwas.length : 0}`);

  const stockCandidates = (Array.isArray(rwas) ? rwas : []).filter((item) => {
    const sym = String(item.symbol ?? '').toUpperCase();
    return /NVDA|TSLA|AAPL|SPY|QQQ|AMZN|MSFT|GOOGL|META|COIN|GLD|KO|MCD|NFLX|NKE|SBUX/.test(
      sym,
    );
  });

  console.log('Sample stock RWA entries:', JSON.stringify(stockCandidates.slice(0, 5), null, 2));

  // Sample Solana pool lookup for NVDAx (Backed xStocks mint if live)
  const sampleMint = 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh';
  try {
    const pools = await fetchEndpoint(`/onchain/networks/solana/tokens/${sampleMint}/pools?page=1`);
    console.log('Sample Solana pools:', JSON.stringify(pools, null, 2).slice(0, 1500));
  } catch (err) {
    console.warn('Sample Solana pool check failed:', (err as Error).message);
  }
}

await main();
