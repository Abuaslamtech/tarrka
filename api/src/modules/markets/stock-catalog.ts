export interface StockIssuerDefinition {
  issuerId: 'xstocks' | 'ondo';
  issuerName: string;
  tokenSymbol: string;
  solanaMint: string;
  decimals: number;
}

export interface StockCatalogEntry {
  symbol: string;
  name: string;
  category: 'TECH' | 'ETF' | 'CONSUMER' | 'CRYPTO_PROXY' | 'COMMODITY';
  isEtf: boolean;
  issuers: StockIssuerDefinition[];
}

export const STOCK_CATALOG: StockCatalogEntry[] = [
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    category: 'TECH',
    isEtf: false,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'NVDAx',
        solanaMint: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
        decimals: 8,
      },
      {
        issuerId: 'ondo',
        issuerName: 'Ondo Global Markets',
        tokenSymbol: 'NVDAon',
        solanaMint: 'gEGtLTPNQ7jcg25zTetkbmF7teoDLcrfTnQfmn2ondo',
        decimals: 8,
      },
    ],
  },
  {
    symbol: 'TSLA',
    name: 'Tesla, Inc.',
    category: 'TECH',
    isEtf: false,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'TSLAx',
        solanaMint: 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB',
        decimals: 8,
      },
      {
        issuerId: 'ondo',
        issuerName: 'Ondo Global Markets',
        tokenSymbol: 'TSLAon',
        solanaMint: 'KeGv7bsfR4MheC1CkmnAVceoApjrkvBhHYjWb67ondo',
        decimals: 8,
      },
    ],
  },
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    category: 'TECH',
    isEtf: false,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'AAPLx',
        solanaMint: 'XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp',
        decimals: 8,
      },
      {
        issuerId: 'ondo',
        issuerName: 'Ondo Global Markets',
        tokenSymbol: 'AAPLon',
        solanaMint: '123mYEnRLM2LLYsJW3K6oyYh8uP1fngj732iG638ondo',
        decimals: 8,
      },
    ],
  },
  {
    symbol: 'SPY',
    name: 'SPDR S&P 500 ETF',
    category: 'ETF',
    isEtf: true,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'SPYx',
        solanaMint: 'XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W',
        decimals: 8,
      },
    ],
  },
  {
    symbol: 'QQQ',
    name: 'Invesco QQQ Trust',
    category: 'ETF',
    isEtf: true,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'QQQx',
        solanaMint: 'Xs8S1uUs1zvS2p7iwtsG3b6fkhpvmwz4GYU3gWAmWHZ',
        decimals: 8,
      },
    ],
  },
  {
    symbol: 'AMZN',
    name: 'Amazon.com, Inc.',
    category: 'CONSUMER',
    isEtf: false,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'AMZNx',
        solanaMint: 'Xs3eBt7uRfJX8QUs4suhyU8p2M6DoUDrJyWBa8LLZsg',
        decimals: 8,
      },
    ],
  },
  {
    symbol: 'MSFT',
    name: 'Microsoft Corporation',
    category: 'TECH',
    isEtf: false,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'MSFTx',
        solanaMint: 'XspzcW1PRtgf6Wj92HCiZdjzKCyFekVD8P5Ueh3dRMX',
        decimals: 8,
      },
    ],
  },
  {
    symbol: 'GOOGL',
    name: 'Alphabet Inc.',
    category: 'TECH',
    isEtf: false,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'GOOGLx',
        solanaMint: 'XsCPL9dNWBMvFtTmwcCA5v3xWPSMEBCszbQdiLLq6aN',
        decimals: 8,
      },
    ],
  },
  {
    symbol: 'META',
    name: 'Meta Platforms, Inc.',
    category: 'TECH',
    isEtf: false,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'METAx',
        solanaMint: 'Xsa62P5mvPszXL1krVUnU5ar38bBSVcWAB6fmPCo5Zu',
        decimals: 8,
      },
    ],
  },
  {
    symbol: 'COIN',
    name: 'Coinbase Global, Inc.',
    category: 'CRYPTO_PROXY',
    isEtf: false,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'COINx',
        solanaMint: 'Xs7ZdzSHLU9ftNJsii5fCeJhoRWSC32SQGzGQtePxNu',
        decimals: 8,
      },
    ],
  },
  {
    symbol: 'GLD',
    name: 'SPDR Gold Shares',
    category: 'COMMODITY',
    isEtf: true,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'GLDx',
        solanaMint: 'Xsv9hRk1z5ystj9MhnA7Lq4ajSsLwzL296M81V7dR52',
        decimals: 8,
      },
    ],
  },
  {
    symbol: 'KO',
    name: 'The Coca-Cola Company',
    category: 'CONSUMER',
    isEtf: false,
    issuers: [
      {
        issuerId: 'xstocks',
        issuerName: 'Backed xStocks',
        tokenSymbol: 'KOx',
        solanaMint: 'XsaBXg8dU5cPM6ehmVctMkGclyWC2fWv1aH2M17o3vK',
        decimals: 8,
      },
    ],
  },
];

export function findCatalogStock(symbol: string): StockCatalogEntry | undefined {
  const normalized = symbol.trim().toUpperCase();
  return STOCK_CATALOG.find(
    (entry) =>
      entry.symbol === normalized ||
      entry.issuers.some((issuer) => issuer.tokenSymbol.toUpperCase() === normalized),
  );
}
