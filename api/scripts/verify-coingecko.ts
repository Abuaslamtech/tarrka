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
    console.log('Sample Solana pools:', JSON.stringify(pools, null, 2).slice(0, 800));
  } catch (err) {
    console.warn('Sample Solana pool check failed:', (err as Error).message);
  }

  // TrueExit onchain endpoints check
  const bonkMint = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
  const jupMint = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';
  let firstPool = '';
  try {
    const multi = (await fetchEndpoint(
      `/onchain/networks/solana/tokens/multi/${bonkMint},${jupMint}?include=top_pools`,
    )) as { data?: unknown[]; included?: Array<{ attributes?: { address?: string } }> };
    console.log('tokens/multi items:', multi.data?.length ?? 0, 'included pools:', multi.included?.length ?? 0);
    firstPool = String(multi.included?.[0]?.attributes?.address ?? '').replace(/^solana_/, '');
  } catch (err) {
    console.warn('tokens/multi check failed:', (err as Error).message);
  }

  try {
    const info = await fetchEndpoint(`/onchain/networks/solana/tokens/${bonkMint}/info`);
    console.log('tokens/{mint}/info keys:', Object.keys(((info as { data?: { attributes?: object } }).data?.attributes) ?? {}));
  } catch (err) {
    console.warn('tokens/{mint}/info check failed:', (err as Error).message);
  }

  if (firstPool) {
    try {
      const pool = await fetchEndpoint(`/onchain/networks/solana/pools/${firstPool}`);
      console.log('pools/{addr} keys:', Object.keys(((pool as { data?: { attributes?: object } }).data?.attributes) ?? {}));
    } catch (err) {
      console.warn('pools/{addr} check failed:', (err as Error).message);
    }
  }

  try {
    const newPools = (await fetchEndpoint('/onchain/networks/solana/new_pools?page=1')) as {
      data?: unknown[];
    };
    console.log('new_pools items:', newPools.data?.length ?? 0);
  } catch (err) {
    console.warn('new_pools check failed:', (err as Error).message);
  }
}

await main();
