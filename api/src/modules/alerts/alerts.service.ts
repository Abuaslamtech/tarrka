import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MarketsService } from '../markets/markets.service.js';
import { SeekerSgtService } from '../portfolio/seeker-sgt.service.js';
import { WalletAuthService } from './wallet-auth.service.js';

const FREE_ALERT_CAP = 3;
const ALERT_COOLDOWN_MS = 15 * 60_000;

export interface CreateAlertInput {
  walletAddress: string;
  signatureBase58: string;
  nonce: string;
  expoPushToken: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  triggerType: 'SPREAD_PCT' | 'TARGET_PRICE';
  thresholdValue: number;
}

export interface AlertDto {
  id: string;
  walletAddress: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  triggerType: 'SPREAD_PCT' | 'TARGET_PRICE';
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

    await this.prisma.pushDevice.upsert({
      where: { walletAddress: input.walletAddress },
      create: { walletAddress: input.walletAddress, expoPushToken: input.expoPushToken },
      update: { expoPushToken: input.expoPushToken },
    });

    const created = await this.prisma.alert.create({
      data: {
        walletAddress: input.walletAddress,
        symbol: input.symbol.toUpperCase(),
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
    symbol: string = 'NVDA',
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

    await this.expoSender([
      {
        to: expoPushToken,
        sound: 'default',
        title: `AfterHours Deal Alert: ${symbol.toUpperCase()}`,
        body: `${symbol.toUpperCase()}x is trading at a -1.8% after-hours discount vs Wall Street. Tap to trade.`,
        channelId: 'deal-alerts',
        data: { symbol: symbol.toUpperCase(), side: 'BUY' },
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

    const feed = await this.marketsService.getAllStocks();
    const stockMap = new Map(feed.stocks.map((s) => [s.symbol.toUpperCase(), s]));

    const walletAddresses = [...new Set(activeAlerts.map((a) => a.walletAddress))];
    const devices = await this.prisma.pushDevice.findMany({
      where: { walletAddress: { in: walletAddresses } },
    });
    const tokenByWallet = new Map(devices.map((d) => [d.walletAddress, d.expoPushToken]));

    const now = Date.now();
    const messages: ExpoPushMessage[] = [];
    const triggeredIds: string[] = [];

    for (const alert of activeAlerts) {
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

      if (this.shouldTrigger(alert, stock.spreadPct, stock.onchainPriceUsd)) {
        const sideLabel = alert.side === 'BUY' ? 'Buy Discount' : 'Sell Premium';
        const metricText =
          alert.triggerType === 'SPREAD_PCT' && stock.spreadPct !== null
            ? `${stock.spreadPct.toFixed(2)}% spread`
            : `$${(stock.onchainPriceUsd ?? 0).toFixed(2)}`;

        messages.push({
          to: token,
          sound: 'default',
          title: `AfterHours ${sideLabel}: ${alert.symbol}`,
          body: `${alert.symbol} hit ${metricText}. Tap to open 1-Tap ${alert.side} sheet.`,
          channelId: 'deal-alerts',
          data: { symbol: alert.symbol, side: alert.side },
        });
        triggeredIds.push(alert.id);
      }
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

  private shouldTrigger(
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
      side: record.side as 'BUY' | 'SELL',
      triggerType: record.triggerType as 'SPREAD_PCT' | 'TARGET_PRICE',
      thresholdValue: record.thresholdValue,
      isActive: record.isActive,
      lastTriggeredAt: record.lastTriggeredAt ? record.lastTriggeredAt.toISOString() : null,
      createdAt: record.createdAt.toISOString(),
    };
  }
}
