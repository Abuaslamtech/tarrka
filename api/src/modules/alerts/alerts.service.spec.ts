import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Keypair } from '@solana/web3.js';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MarketsService } from '../markets/markets.service.js';
import { SeekerSgtService } from '../portfolio/seeker-sgt.service.js';
import { AlertsService } from './alerts.service.js';
import { WalletAuthService } from './wallet-auth.service.js';

describe('AlertsService', () => {
  const wallet = Keypair.generate();
  const walletAddress = wallet.publicKey.toBase58();

  let prismaMock: {
    authNonce: { upsert: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
    alert: { count: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
    pushDevice: { upsert: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
  };
  let marketsMock: { getAllStocks: ReturnType<typeof vi.fn> };
  let seekerMock: { isSeekerHolder: ReturnType<typeof vi.fn> };
  let expoSendMock: ReturnType<typeof vi.fn>;
  let walletAuth: WalletAuthService;
  let service: AlertsService;

  beforeEach(() => {
    prismaMock = {
      authNonce: {
        upsert: vi.fn(),
        findUnique: vi.fn(),
        delete: vi.fn(),
      },
      alert: {
        count: vi.fn(),
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      pushDevice: {
        upsert: vi.fn(),
        findMany: vi.fn(),
      },
    };
    marketsMock = {
      getAllStocks: vi.fn(),
    };
    seekerMock = {
      isSeekerHolder: vi.fn().mockResolvedValue(false),
    };
    expoSendMock = vi.fn().mockResolvedValue([{ status: 'ok', id: 'ticket-1' }]);

    walletAuth = new WalletAuthService(prismaMock as unknown as PrismaService);
    service = new AlertsService(
      prismaMock as unknown as PrismaService,
      walletAuth,
      marketsMock as unknown as MarketsService,
      seekerMock as unknown as SeekerSgtService,
    );
    service.setExpoSenderForTest(expoSendMock);
  });

  function signChallenge(nonce: string): string {
    const msg = WalletAuthService.buildAuthMessage(walletAddress, nonce);
    const sig = nacl.sign.detached(Buffer.from(msg, 'utf8'), wallet.secretKey);
    return bs58.encode(Uint8Array.from(sig));
  }

  it('verifies Ed25519 Solana signature and enforces 3-alert cap for non-Seeker wallets', async () => {
    const nonce = 'nonce-123';
    prismaMock.authNonce.findUnique.mockResolvedValue({
      walletAddress,
      nonce,
      expiresAt: new Date(Date.now() + 300_000),
    });
    prismaMock.alert.count.mockResolvedValue(3);
    seekerMock.isSeekerHolder.mockResolvedValue(false);

    await expect(
      service.createAlert({
        walletAddress,
        signatureBase58: signChallenge(nonce),
        nonce,
        expoPushToken: 'ExponentPushToken[test-token]',
        symbol: 'NVDA',
        side: 'BUY',
        triggerType: 'SPREAD_PCT',
        thresholdValue: -1.5,
      }),
    ).rejects.toThrow(ForbiddenException);

    // SGT holders bypass the 3-alert cap
    seekerMock.isSeekerHolder.mockResolvedValue(true);
    prismaMock.alert.create.mockResolvedValue({
      id: 'alert-4',
      walletAddress,
      symbol: 'NVDA',
      side: 'BUY',
      triggerType: 'SPREAD_PCT',
      thresholdValue: -1.5,
      isActive: true,
      lastTriggeredAt: null,
      createdAt: new Date(),
    });

    const created = await service.createAlert({
      walletAddress,
      signatureBase58: signChallenge(nonce),
      nonce,
      expoPushToken: 'ExponentPushToken[test-token]',
      symbol: 'NVDA',
      side: 'BUY',
      triggerType: 'SPREAD_PCT',
      thresholdValue: -1.5,
    });
    expect(created.id).toBe('alert-4');
  });

  it('rejects invalid Ed25519 signatures', async () => {
    const nonce = 'nonce-bad';
    prismaMock.authNonce.findUnique.mockResolvedValue({
      walletAddress,
      nonce,
      expiresAt: new Date(Date.now() + 300_000),
    });

    await expect(
      service.createAlert({
        walletAddress,
        signatureBase58: bs58.encode(new Uint8Array(64)),
        nonce,
        expoPushToken: 'ExponentPushToken[test-token]',
        symbol: 'NVDA',
        side: 'BUY',
        triggerType: 'SPREAD_PCT',
        thresholdValue: -1.5,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('triggers Expo Push payload containing deep-link { symbol, side } when Buy/Sell spread crosses threshold', async () => {
    marketsMock.getAllStocks.mockResolvedValue({
      stocks: [
        { symbol: 'NVDA', spreadPct: -1.8, onchainPriceUsd: 140 },
        { symbol: 'TSLA', spreadPct: 2.1, onchainPriceUsd: 390 },
      ],
    });
    prismaMock.alert.findMany.mockResolvedValue([
      {
        id: 'a-buy',
        walletAddress,
        symbol: 'NVDA',
        side: 'BUY',
        triggerType: 'SPREAD_PCT',
        thresholdValue: -1.5,
        isActive: true,
        lastTriggeredAt: null,
      },
      {
        id: 'a-sell',
        walletAddress,
        symbol: 'TSLA',
        side: 'SELL',
        triggerType: 'SPREAD_PCT',
        thresholdValue: 1.5,
        isActive: true,
        lastTriggeredAt: null,
      },
    ]);
    prismaMock.pushDevice.findMany.mockResolvedValue([
      { walletAddress, expoPushToken: 'ExponentPushToken[test-token]' },
    ]);

    const sentCount = await service.evaluateAlertsCron();

    expect(sentCount).toBe(2);
    expect(expoSendMock).toHaveBeenCalledTimes(1);
    const messages = expoSendMock.mock.calls[0][0] as Array<{
      to: string;
      data: { symbol: string; side: string };
    }>;
    expect(messages[0].data).toEqual({ symbol: 'NVDA', side: 'BUY' });
    expect(messages[1].data).toEqual({ symbol: 'TSLA', side: 'SELL' });
  });
});
