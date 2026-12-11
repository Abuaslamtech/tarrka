import { Injectable, Logger } from '@nestjs/common';
import { MarketsService, StockDetailResponse } from '../markets/markets.service.js';
import { BRAND_MAPPINGS, matchBrandByBarcode, matchBrandByText } from './brand-map.js';

export interface ScanIdentifyInput {
  barcode?: string;
  qrText?: string;
  imageBase64?: string;
  sampleBrand?: string;
}

export interface ScanIdentifyResponse {
  tier: 'DIRECT' | 'ETF_PROXY' | 'UNLISTED';
  detectedBrand: string;
  matchedSymbol?: string;
  proxyReason?: string;
  stockDetail?: StockDetailResponse;
}

@Injectable()
export class ScannerService {
  private readonly logger = new Logger(ScannerService.name);

  constructor(private readonly marketsService: MarketsService) {}

  async identify(input: ScanIdentifyInput): Promise<ScanIdentifyResponse> {
    const textCandidate = [input.sampleBrand, input.qrText].filter(Boolean).join(' ').trim();
    let matched = textCandidate ? matchBrandByText(textCandidate) : undefined;

    if (!matched && input.barcode) {
      matched = matchBrandByBarcode(input.barcode);
      if (!matched && !/^0+$/.test(input.barcode.trim())) {
        const offBrand = await this.lookupOpenFoodFactsBrand(input.barcode.trim());
        if (offBrand) {
          matched = matchBrandByText(offBrand);
          if (!matched) {
            return {
              tier: 'UNLISTED',
              detectedBrand: offBrand,
            };
          }
        }
      }
    }

    if (!matched && input.imageBase64) {
      const visionText = await this.detectBrandFromVision(input.imageBase64);
      if (visionText) {
        matched = matchBrandByText(visionText);
        if (!matched) {
          return {
            tier: 'UNLISTED',
            detectedBrand: visionText,
          };
        }
      }
    }

    if (!matched) {
      return {
        tier: 'UNLISTED',
        detectedBrand: input.sampleBrand ?? input.barcode ?? 'Unrecognized Item',
      };
    }

    const stockDetail = await this.marketsService.getStockDetail(matched.symbol);

    return {
      tier: matched.tier,
      detectedBrand: matched.brand,
      matchedSymbol: matched.symbol,
      proxyReason: matched.proxyReason,
      stockDetail,
    };
  }

  getSupportedBrands(): Array<{ brand: string; tier: 'DIRECT' | 'ETF_PROXY'; symbol: string }> {
    return BRAND_MAPPINGS.map((b) => ({ brand: b.brand, tier: b.tier, symbol: b.symbol }));
  }

  private async lookupOpenFoodFactsBrand(barcode: string): Promise<string | null> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json`, {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) return null;
      const data = (await res.json()) as {
        status?: number;
        product?: { brands?: string; product_name?: string };
      };
      if (data.status !== 1 || !data.product) return null;
      return data.product.brands || data.product.product_name || null;
    } catch {
      return null;
    }
  }

  private async detectBrandFromVision(imageBase64: string): Promise<string | null> {
    const apiKey = (process.env.VISION_API_KEY ?? '').trim();
    if (!apiKey || !imageBase64) {
      return null;
    }
    try {
      const res = await fetch(
        `https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            requests: [
              {
                image: { content: imageBase64.replace(/^data:image\/\w+;base64,/, '') },
                features: [
                  { type: 'LOGO_DETECTION', maxResults: 5 },
                  { type: 'TEXT_DETECTION', maxResults: 5 },
                ],
              },
            ],
          }),
        },
      );
      if (!res.ok) {
        this.logger.warn(`Vision API returned HTTP ${res.status}`);
        return null;
      }
      const json = (await res.json()) as {
        responses?: Array<{
          error?: { message?: string };
          logoAnnotations?: Array<{ description?: string }>;
          textAnnotations?: Array<{ description?: string }>;
        }>;
      };
      const first = json.responses?.[0];
      if (first?.error?.message) {
        this.logger.warn(`Vision API error: ${first.error.message}`);
        return null;
      }
      const candidates = [
        ...(first?.logoAnnotations ?? []).map((a) => a.description ?? ''),
        ...(first?.textAnnotations ?? []).map((a) => a.description ?? ''),
      ]
        .map((s) => s.trim())
        .filter(Boolean);

      if (candidates.length === 0) {
        return null;
      }
      const matched = candidates.find((c) => matchBrandByText(c));
      return matched ?? candidates[0];
    } catch (error) {
      this.logger.warn(`Vision lookup failed: ${String(error)}`);
      return null;
    }
  }
}
