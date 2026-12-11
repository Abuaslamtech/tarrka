import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CoingeckoService } from '../coingecko/coingecko.service.js';
import { TokenMarketItem } from '../coingecko/coingecko.types.js';
import { estimateExitUsd, isDeepAsset } from '../exit/exit-math.js';
import { MarketsService } from '../markets/markets.service.js';
import { SeekerSgtService } from '../portfolio/seeker-sgt.service.js';
import { WalletAuthService } from './wallet-auth.service.js';

const FREE_ALERT_CAP = 3;
const ALERT_COOLDOWN_MS = 15 * 60_000;
const DEMO_ALERT_MINT = 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn';

export type AlertTriggerType =
  | 'SPREAD_PCT'
  | 'TARGET_PRICE'
  | 'EXIT_BELOW_USD'
  | 'EXIT_ABOVE_USD'
  | 'LIQUIDITY_DRAIN_PCT';

const TOKEN_TRIGGER_TYPES = new Set<AlertTriggerType>([
  'EXIT_BELOW_USD',
  'EXIT_ABOVE_USD',
  'LIQUIDITY_DRAIN_PCT',
]);

export interface CreateAlertInput {
  walletAddress: string;
  signatureBase58: string;
  nonce: string;
  expoPushToken: string;
  symbol: string;
  mint?: string;
  tokenSymbol?: string;
  amount?: number;
  side: 'BUY' | 'SELL';
  triggerType: AlertTriggerType;
  thresholdValue: number;
}

export interface AlertDto {
  id: string;
  walletAddress: string;
  symbol: string;
  mint: string | null;
  tokenSymbol: string | null;
  amount: number | null;
  baselineLiquidityUsd: number | null;
  side: 'BUY' | 'SELL';
  triggerType: AlertTriggerType;
  thresholdValue: number;
  isActive: boolean;
  lastTriggeredAt: string | null;
  createdAt: string;
}

type ExpoSenderFn = (messages: ExpoPushMessage[]) => Promise<ExpoPushTicket[]>;

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);
  private readonly expo = new Expo();
  private expoSender: ExpoSenderFn;

  constructor(
    private readonly prisma: PrismaService,
    private readonly walletAuth: WalletAuthService,
    private readonly marketsService: MarketsService,
    private readonly seekerSgt: SeekerSgtService,
    private readonly coingeckoService?: CoingeckoService,
  ) {
    this.expoSender = (messages) => this.sendExpoChunks(messages);
  }

  setExpoSenderForTest(sender: ExpoSenderFn): void {
    this.expoSender = sender;
  }

  createAuthChallenge(walletAddress: string): Promise<{ nonce: string; message: string }> {
    return this.walletAuth.createChallenge(walletAddress);
  }

  async createAlert(input: CreateAlertInput): Promise<AlertDto> {
    await this.walletAuth.verifyAndConsume(input.walletAddress, input.nonce, input.signatureBase58);

    const isTokenTrigger = TOKEN_TRIGGER_TYPES.has(input.triggerType);
    const mint = input.mint?.trim() || null;

    if (isTokenTrigger && !mint) {
      throw new BadRequestException(`${input.triggerType} alerts require a token mint`);
    }
    if (
      (input.triggerType === 'EXIT_BELOW_USD' || input.triggerType === 'EXIT_ABOVE_USD') &&
      (!Number.isFinite(input.amount) || (input.amount ?? 0) <= 0)
    ) {
      throw new BadRequestException(`${input.triggerType} alerts require a positive token amount`);
    }

    const isSeekerVerified = await this.seekerSgt.isSeekerHolder(input.walletAddress);
    if (!isSeekerVerified) {
      const activeCount = await this.prisma.alert.count({
        where: { walletAddress: input.walletAddress, isActive: true },
      });
      if (activeCount >= FREE_ALERT_CAP) {
        throw new ForbiddenException(
          `Free tier allows up to ${FREE_ALERT_CAP} active alerts. Seeker Genesis holders unlock unlimited alerts.`,
        );
      }
    }

    let baselineLiquidityUsd: number | null = null;
    let resolvedTokenSymbol = input.tokenSymbol?.trim().toUpperCase() || null;
    if (mint && this.coingeckoService && input.triggerType === 'LIQUIDITY_DRAIN_PCT') {
      try {
        const res = await this.coingeckoService.getTokensMulti([mint]);
        const market = res.data[0];
        if (market) {
          baselineLiquidityUsd = market.topPool?.liquidityUsd ?? market.totalLiquidityUsd ?? null;
          if (!resolvedTokenSymbol && market.symbol) {
            resolvedTokenSymbol = market.symbol.toUpperCase();
          }
        }
      } catch (err) {
        this.logger.warn(`Could not capture baseline liquidity for ${mint}: ${String(err)}`);
      }
    }

    await this.prisma.pushDevice.upsert({
      where: { walletAddress: input.walletAddress },
      create: { walletAddress: input.walletAddress, expoPushToken: input.expoPushToken },
      update: { expoPushToken: input.expoPushToken },
    });

    const normalizedSymbol = (resolvedTokenSymbol || input.symbol).toUpperCase();
    const created = await this.prisma.alert.create({
      data: {
        walletAddress: input.walletAddress,
        symbol: normalizedSymbol,
        mint,
        tokenSymbol: resolvedTokenSymbol ?? (mint ? normalizedSymbol : null),
        amount: input.amount ?? null,
        baselineLiquidityUsd,
        side: input.side,
        triggerType: input.triggerType,
        thresholdValue: input.thresholdValue,
        isActive: true,
      },
    });

    return this.toDto(created);
  }

  async listAlerts(walletAddress: string): Promise<{
    alerts: AlertDto[];
    limit: number | null;
    isSeekerVerified: boolean;
  }> {
    const [records, isSeekerVerified] = await Promise.all([
      this.prisma.alert.findMany({
        where: { walletAddress, isActive: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.seekerSgt.isSeekerHolder(walletAddress),
    ]);

    return {
      alerts: records.map((r) => this.toDto(r)),
      limit: isSeekerVerified ? null : FREE_ALERT_CAP,
      isSeekerVerified,
    };
  }

  async deleteAlert(
    id: string,
    walletAddress: string,
    nonce: string,
    signatureBase58: string,
  ): Promise<{ deleted: boolean }> {
    await this.walletAuth.verifyAndConsume(walletAddress, nonce, signatureBase58);

    const existing = await this.prisma.alert.findUnique({ where: { id } });
    if (!existing || existing.walletAddress !== walletAddress) {
      throw new NotFoundException('Alert not found');
    }

    await this.prisma.alert.delete({ where: { id } });
    return { deleted: true };
  }

  async sendTestPush(
    walletAddress: string,
    expoPushToken: string,
    symbol: string = 'NIKU',
    mint?: string,
  ): Promise<{ delivered: boolean }> {
    await this.prisma.pushDevice.upsert({
      where: { walletAddress },
      create: { walletAddress, expoPushToken },
      update: { expoPushToken },
    });

    if (!Expo.isExpoPushToken(expoPushToken)) {
      this.logger.warn(`Invalid Expo push token format for test-push: ${expoPushToken}`);
      return { delivered: false };
    }

    const sym = symbol.toUpperCase();
    const targetMint = mint?.trim() || DEMO_ALERT_MINT;

    await this.expoSender([
      {
        to: expoPushToken,
        sound: 'default',
        title: `Tarkka Exit Alert: ${sym}`,
        body: `${sym} pool lost 35% of its liquidity. Tap to skim before you're trapped.`,
        channelId: 'deal-alerts',
        data: { mint: targetMint, tokenSymbol: sym, side: 'SELL', presetPercent: 100 },
      },
    ]);

    return { delivered: true };
  }

  @Cron('*/60 * * * * *')
  async evaluateAlertsCron(): Promise<number> {
    const activeAlerts = await this.prisma.alert.findMany({ where: { isActive: true } });
    if (activeAlerts.length === 0) {
      return 0;
    }

    const stockAlerts = activeAlerts.filter((a) => !a.mint);
    const tokenAlerts = activeAlerts.filter((a) => Boolean(a.mint));

    const stockFeedPromise =
      stockAlerts.length > 0
        ? this.marketsService.getAllStocks()
        : Promise.resolve(null);

    const uniqueMints = [...new Set(tokenAlerts.map((a) => a.mint as string))];
    const tokenMarketsPromise =
      uniqueMints.length > 0 && this.coingeckoService
        ? this.coingeckoService.getTokensMulti(uniqueMints)
        : Promise.resolve(null);

    const [feed, tokenRes, devices] = await Promise.all([
      stockFeedPromise,
      tokenMarketsPromise,
      this.prisma.pushDevice.findMany({
        where: { walletAddress: { in: [...new Set(activeAlerts.map((a) => a.walletAddress))] } },
      }),
    ]);

    const stockMap = new Map((feed?.stocks ?? []).map((s) => [s.symbol.toUpperCase(), s]));
    const tokenMap = new Map<string, TokenMarketItem>(
      (tokenRes?.data ?? []).map((t) => [t.mint, t]),
    );
    const tokenByWallet = new Map(devices.map((d) => [d.walletAddress, d.expoPushToken]));

    const now = Date.now();
    const messages: ExpoPushMessage[] = [];
    const triggeredIds: string[] = [];

    for (const alert of stockAlerts) {
      if (
        alert.lastTriggeredAt &&
        now - alert.lastTriggeredAt.getTime() < ALERT_COOLDOWN_MS
      ) {
        continue;
      }

      const stock = stockMap.get(alert.symbol.toUpperCase());
      const token = tokenByWallet.get(alert.walletAddress);
      if (!stock || !token || !Expo.isExpoPushToken(token)) {
        continue;
      }

      if (this.shouldTriggerStock(alert, stock.spreadPct, stock.onchainPriceUsd)) {
        const sideLabel = alert.side === 'BUY' ? 'Buy Discount' : 'Sell Premium';
        const metricText =
          alert.triggerType === 'SPREAD_PCT' && stock.spreadPct !== null
            ? `${stock.spreadPct.toFixed(2)}% spread`
            : `$${(stock.onchainPriceUsd ?? 0).toFixed(2)}`;

        messages.push({
          to: token,
          sound: 'default',
          title: `Tarkka ${sideLabel}: ${alert.symbol}`,
          body: `${alert.symbol} hit ${metricText}. Tap to open 1-Tap ${alert.side} sheet.`,
          channelId: 'deal-alerts',
          data: { symbol: alert.symbol, side: alert.side },
        });
        triggeredIds.push(alert.id);
      }
    }

    for (const alert of tokenAlerts) {
      if (
        alert.lastTriggeredAt &&
        now - alert.lastTriggeredAt.getTime() < ALERT_COOLDOWN_MS
      ) {
        continue;
      }
      const mint = alert.mint as string;
      const market = tokenMap.get(mint);
      const pushToken = tokenByWallet.get(alert.walletAddress);
      if (!market || !pushToken || !Expo.isExpoPushToken(pushToken)) {
        continue;
      }

      const sym = (alert.tokenSymbol || market.symbol || alert.symbol).toUpperCase();
      const body = this.evaluateTokenAlertMessage(alert, market, sym);
      if (!body) {
        continue;
      }

      messages.push({
        to: pushToken,
        sound: 'default',
        title: `Tarkka Exit Alert: ${sym}`,
        body,
        channelId: 'deal-alerts',
        data: { mint, tokenSymbol: sym, side: 'SELL', presetPercent: 100 },
      });
      triggeredIds.push(alert.id);
    }

    if (messages.length > 0) {
      await this.expoSender(messages);
      await Promise.all(
        triggeredIds.map((id) =>
          this.prisma.alert.update({
            where: { id },
            data: { lastTriggeredAt: new Date(now) },
          }),
        ),
      );
    }

    return messages.length;
  }

  private evaluateTokenAlertMessage(
    alert: {
      mint: string | null;
      amount: number | null;
      baselineLiquidityUsd: number | null;
      triggerType: string;
      thresholdValue: number;
    },
    market: TokenMarketItem,
    sym: string,
  ): string | null {
    const liquidity = market.topPool?.liquidityUsd ?? market.totalLiquidityUsd ?? 0;
    const price = market.priceUsd ?? 0;
    const paperUsd = (alert.amount ?? 0) * price;
    const exitUsd =
      alert.mint && isDeepAsset(alert.mint)
        ? paperUsd
        : estimateExitUsd(paperUsd, liquidity);

    if (alert.triggerType === 'EXIT_BELOW_USD') {
      if ((alert.amount ?? 0) > 0 && exitUsd <= alert.thresholdValue) {
        return `Your real exit on ${sym} fell to $${exitUsd.toFixed(0)}`;
      }
      return null;
    }

    if (alert.triggerType === 'EXIT_ABOVE_USD') {
      if ((alert.amount ?? 0) > 0 && exitUsd >= alert.thresholdValue) {
        return `You can really cash out $${exitUsd.toFixed(0)} of ${sym} now`;
      }
      return null;
    }

    if (alert.triggerType === 'LIQUIDITY_DRAIN_PCT') {
      const baseline = alert.baselineLiquidityUsd ?? 0;
      if (baseline <= 0) {
        return null;
      }
      const drainPct = ((baseline - liquidity) / baseline) * 100;
      if (drainPct >= alert.thresholdValue) {
        return `${sym} pool lost ${Math.round(drainPct)}% of its liquidity`;
      }
    }

    return null;
  }

  private shouldTriggerStock(
    alert: { side: string; triggerType: string; thresholdValue: number },
    spreadPct: number | null,
    onchainPriceUsd: number | null,
  ): boolean {
    if (alert.triggerType === 'SPREAD_PCT') {
      if (spreadPct === null) return false;
      return alert.side === 'BUY'
        ? spreadPct <= alert.thresholdValue
        : spreadPct >= alert.thresholdValue;
    }

    if (onchainPriceUsd === null) return false;
    return alert.side === 'BUY'
      ? onchainPriceUsd <= alert.thresholdValue
      : onchainPriceUsd >= alert.thresholdValue;
  }

  private async sendExpoChunks(messages: ExpoPushMessage[]): Promise<ExpoPushTicket[]> {
    const chunks = this.expo.chunkPushNotifications(messages);
    const tickets: ExpoPushTicket[] = [];
    for (const chunk of chunks) {
      const result = await this.expo.sendPushNotificationsAsync(chunk);
      tickets.push(...result);
    }
    return tickets;
  }

  private toDto(record: {
    id: string;
    walletAddress: string;
    symbol: string;
    mint?: string | null;
    tokenSymbol?: string | null;
    amount?: number | null;
    baselineLiquidityUsd?: number | null;
    side: string;
    triggerType: string;
    thresholdValue: number;
    isActive: boolean;
    lastTriggeredAt: Date | null;
    createdAt: Date;
  }): AlertDto {
    return {
      id: record.id,
      walletAddress: record.walletAddress,
      symbol: record.symbol,
      mint: record.mint ?? null,
      tokenSymbol: record.tokenSymbol ?? null,
      amount: record.amount ?? null,
      baselineLiquidityUsd: record.baselineLiquidityUsd ?? null,
      side: record.side as 'BUY' | 'SELL',
      triggerType: record.triggerType as AlertTriggerType,
      thresholdValue: record.thresholdValue,
      isActive: record.isActive,
      lastTriggeredAt: record.lastTriggeredAt ? record.lastTriggeredAt.toISOString() : null,
      createdAt: record.createdAt.toISOString(),
    };
  }
}
