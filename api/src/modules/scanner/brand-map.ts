export interface BrandMapping {
  brand: string;
  keywords: string[];
  upcPrefixes?: string[];
  tier: 'DIRECT' | 'ETF_PROXY';
  symbol: string;
  proxyReason?: string;
}

export const BRAND_MAPPINGS: BrandMapping[] = [
  // Direct Solana tokenized stocks
  {
    brand: 'NVIDIA',
    keywords: ['nvidia', 'geforce', 'rtx', 'cuda', 'tegra'],
    tier: 'DIRECT',
    symbol: 'NVDA',
  },
  {
    brand: 'Apple',
    keywords: ['apple', 'iphone', 'ipad', 'macbook', 'airpods', 'apple store'],
    upcPrefixes: ['190198', '190199', '194252', '194253', '885909'],
    tier: 'DIRECT',
    symbol: 'AAPL',
  },
  {
    brand: 'Tesla',
    keywords: ['tesla', 'supercharger', 'model 3', 'model y', 'cybertruck'],
    tier: 'DIRECT',
    symbol: 'TSLA',
  },
  {
    brand: 'Amazon',
    keywords: ['amazon', 'prime', 'whole foods', 'kindle', 'echo', 'aws'],
    upcPrefixes: ['848719', '840080'],
    tier: 'DIRECT',
    symbol: 'AMZN',
  },
  {
    brand: 'Microsoft',
    keywords: ['microsoft', 'xbox', 'surface', 'windows', 'office 365'],
    upcPrefixes: ['889842', '885370'],
    tier: 'DIRECT',
    symbol: 'MSFT',
  },
  {
    brand: 'Google',
    keywords: ['google', 'pixel', 'chromecast', 'nest', 'youtube'],
    upcPrefixes: ['842776', '811571'],
    tier: 'DIRECT',
    symbol: 'GOOGL',
  },
  {
    brand: 'Meta',
    keywords: ['meta', 'quest', 'oculus', 'instagram', 'whatsapp'],
    tier: 'DIRECT',
    symbol: 'META',
  },
  {
    brand: 'Coinbase',
    keywords: ['coinbase', 'base'],
    tier: 'DIRECT',
    symbol: 'COIN',
  },
  {
    brand: 'Coca-Cola',
    keywords: ['coca-cola', 'coca cola', 'coke', 'diet coke', 'sprite', 'fanta', 'powerade', 'dasani'],
    upcPrefixes: ['049000', '544900'],
    tier: 'DIRECT',
    symbol: 'KO',
  },

  // ETF Proxy (S&P 500 SPYx / Nasdaq-100 QQQx) consumer brands
  {
    brand: 'Nike',
    keywords: ['nike', 'air jordan', 'jordan', 'swoosh', 'converse'],
    upcPrefixes: ['091201', '883412', '194500'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Nike (NKE) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Starbucks',
    keywords: ['starbucks', 'frappuccino', 'pike place'],
    upcPrefixes: ['762111'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Starbucks (SBUX) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: "McDonald's",
    keywords: ['mcdonald', 'mcdonalds', 'big mac', 'mcflurry'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "McDonald's (MCD) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'PepsiCo',
    keywords: ['pepsi', 'gatorade', 'doritos', 'lays', 'frito-lay', 'quaker', 'tropicana'],
    upcPrefixes: ['012000', '028400'],
    tier: 'ETF_PROXY',
    symbol: 'QQQ',
    proxyReason: "PepsiCo (PEP) isn't directly tokenized on Solana yet — own it inside QQQx (Nasdaq-100 ETF)!",
  },
  {
    brand: 'Netflix',
    keywords: ['netflix'],
    tier: 'ETF_PROXY',
    symbol: 'QQQ',
    proxyReason: "Netflix (NFLX) isn't directly tokenized on Solana yet — own it inside QQQx (Nasdaq-100 ETF)!",
  },
  {
    brand: 'Costco',
    keywords: ['costco', 'kirkland'],
    upcPrefixes: ['096619'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Costco (COST) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Walmart',
    keywords: ['walmart', 'great value', 'equate'],
    upcPrefixes: ['078742', '681131'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Walmart (WMT) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Target',
    keywords: ['target', 'good & gather', 'up & up'],
    upcPrefixes: ['085239'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Target (TGT) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Procter & Gamble',
    keywords: ['tide', 'pampers', 'gillette', 'crest', 'oral-b', 'bounty', 'charmin', 'febreze'],
    upcPrefixes: ['037000'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Procter & Gamble (PG) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Johnson & Johnson',
    keywords: ['tylenol', 'band-aid', 'neutrogena', 'listerine', 'aveeno'],
    upcPrefixes: ['381370', '300450'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Johnson & Johnson (JNJ) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Mondelez',
    keywords: ['oreo', 'cadbury', 'ritz', 'trident', 'chips ahoy', 'toblerone'],
    upcPrefixes: ['044000'],
    tier: 'ETF_PROXY',
    symbol: 'QQQ',
    proxyReason: "Mondelez (MDLZ) isn't directly tokenized on Solana yet — own it inside QQQx (Nasdaq-100 ETF)!",
  },
  {
    brand: 'Kraft Heinz',
    keywords: ['heinz', 'kraft', 'philadelphia', 'oscar mayer'],
    upcPrefixes: ['013000', '021000'],
    tier: 'ETF_PROXY',
    symbol: 'QQQ',
    proxyReason: "Kraft Heinz (KHC) isn't directly tokenized on Solana yet — own it inside QQQx (Nasdaq-100 ETF)!",
  },
  {
    brand: 'Kellanova',
    keywords: ['pringles', 'cheez-it', 'eggo', 'pop-tarts'],
    upcPrefixes: ['038000'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Kellanova (K) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'General Mills',
    keywords: ['cheerios', 'nature valley', 'betty crocker', 'haagen-dazs'],
    upcPrefixes: ['016000'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "General Mills (GIS) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Colgate-Palmolive',
    keywords: ['colgate', 'palmolive', 'ajax', 'speed stick'],
    upcPrefixes: ['035000'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Colgate-Palmolive (CL) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Disney',
    keywords: ['disney', 'pixar', 'marvel', 'espn'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Disney (DIS) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Visa',
    keywords: ['visa'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Visa (V) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Mastercard',
    keywords: ['mastercard'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Mastercard (MA) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'AMD',
    keywords: ['amd', 'ryzen', 'radeon'],
    tier: 'ETF_PROXY',
    symbol: 'QQQ',
    proxyReason: "AMD isn't directly tokenized on Solana yet — own it inside QQQx (Nasdaq-100 ETF)!",
  },
  {
    brand: 'Intel',
    keywords: ['intel', 'core i7', 'core i9'],
    tier: 'ETF_PROXY',
    symbol: 'QQQ',
    proxyReason: "Intel (INTC) isn't directly tokenized on Solana yet — own it inside QQQx (Nasdaq-100 ETF)!",
  },
  {
    brand: 'Adobe',
    keywords: ['adobe', 'photoshop', 'acrobat'],
    tier: 'ETF_PROXY',
    symbol: 'QQQ',
    proxyReason: "Adobe (ADBE) isn't directly tokenized on Solana yet — own it inside QQQx (Nasdaq-100 ETF)!",
  },
  {
    brand: 'Oracle',
    keywords: ['oracle'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Oracle (ORCL) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Cisco',
    keywords: ['cisco', 'linksys'],
    tier: 'ETF_PROXY',
    symbol: 'QQQ',
    proxyReason: "Cisco (CSCO) isn't directly tokenized on Solana yet — own it inside QQQx (Nasdaq-100 ETF)!",
  },
  {
    brand: 'Home Depot',
    keywords: ['home depot', 'husky', 'ryobi'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Home Depot (HD) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Lowe\'s',
    keywords: ['lowes', "lowe's", 'kobalt'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Lowe's (LOW) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Uber',
    keywords: ['uber', 'uber eats'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Uber (UBER) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Airbnb',
    keywords: ['airbnb'],
    tier: 'ETF_PROXY',
    symbol: 'QQQ',
    proxyReason: "Airbnb (ABNB) isn't directly tokenized on Solana yet — own it inside QQQx (Nasdaq-100 ETF)!",
  },
  {
    brand: 'PayPal',
    keywords: ['paypal', 'venmo'],
    tier: 'ETF_PROXY',
    symbol: 'QQQ',
    proxyReason: "PayPal (PYPL) isn't directly tokenized on Solana yet — own it inside QQQx (Nasdaq-100 ETF)!",
  },
  {
    brand: 'Chipotle',
    keywords: ['chipotle'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Chipotle (CMG) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Domino\'s',
    keywords: ['dominos', "domino's"],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Domino's (DPZ) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
  {
    brand: 'Monster Beverage',
    keywords: ['monster energy', 'reign'],
    upcPrefixes: ['070847'],
    tier: 'ETF_PROXY',
    symbol: 'QQQ',
    proxyReason: "Monster (MNST) isn't directly tokenized on Solana yet — own it inside QQQx (Nasdaq-100 ETF)!",
  },
  {
    brand: 'Hershey',
    keywords: ['hershey', 'reeses', "reese's", 'kit kat'],
    upcPrefixes: ['034000'],
    tier: 'ETF_PROXY',
    symbol: 'SPY',
    proxyReason: "Hershey (HSY) isn't directly tokenized on Solana yet — own it inside SPYx (S&P 500 ETF)!",
  },
];

export function matchBrandByText(text: string): BrandMapping | undefined {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return undefined;
  return BRAND_MAPPINGS.find((entry) =>
    entry.keywords.some((kw) => normalized.includes(kw)),
  );
}

export function matchBrandByBarcode(barcode: string): BrandMapping | undefined {
  const cleaned = barcode.replace(/\D/g, '');
  if (!cleaned || /^0+$/.test(cleaned)) {
    return undefined;
  }
  return BRAND_MAPPINGS.find((entry) =>
    entry.upcPrefixes?.some((prefix) => cleaned.startsWith(prefix)),
  );
}
