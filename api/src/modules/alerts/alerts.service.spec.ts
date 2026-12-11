import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Keypair } from '@solana/web3.js';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CoingeckoService } from '../coingecko/coingecko.service.js';
import { MarketsService } from '../markets/markets.service.js';
import { SeekerSgtService } from '../portfolio/seeker-sgt.service.js';
import { AlertsService } from './alerts.service.js';
import { WalletAuthService } from './wallet-auth.service.js';

describe('AlertsService', () => {
  const wallet = Keypair.generate();
  const walletAddress = wallet.publicKey.toBase58();
  const tokenMint = 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn';

  let prismaMock: {
    authNonce: { upsert: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
    alert: { count: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
    pushDevice: { upsert: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
  };
  let marketsMock: { getAllStocks: ReturnType<typeof vi.fn> };
  let seekerMock: { isSeekerHolder: ReturnType<typeof vi.fn> };
  let coingeckoMock: { getTokensMulti: ReturnType<typeof vi.fn> };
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
    coingeckoMock = {
      getTokensMulti: vi.fn(),
    };
    expoSendMock = vi.fn().mockResolvedValue([{ status: 'ok', id: 'ticket-1' }]);

    walletAuth = new WalletAuthService(prismaMock as unknown as PrismaService);
    service = new AlertsService(
      prismaMock as unknown as PrismaService,
      walletAuth,
      marketsMock as unknown as MarketsService,
      seekerMock as unknown as SeekerSgtService,
      coingeckoMock as unknown as CoingeckoService,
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
      mint: null,
      tokenSymbol: null,
      amount: null,
      baselineLiquidityUsd: null,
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

  it('captures baselineLiquidityUsd when creating LIQUIDITY_DRAIN_PCT alert', async () => {
    const nonce = 'nonce-drain';
    prismaMock.authNonce.findUnique.mockResolvedValue({
      walletAddress,
      nonce,
      expiresAt: new Date(Date.now() + 300_000),
    });
    prismaMock.alert.count.mockResolvedValue(0);
    coingeckoMock.getTokensMulti.mockResolvedValue({
      data: [
        {
          mint: tokenMint,
          symbol: 'NIKU',
          name: 'Nikumaru',
          decimals: 6,
          priceUsd: 0.00004,
          totalLiquidityUsd: 20_000,
          topPool: { address: 'p1', dex: 'pumpswap', liquidityUsd: 20_000, volume24hUsd: 5000, createdAt: null, buys24h: 10, sells24h: 10 },
        },
      ],
    });
    prismaMock.alert.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'alert-drain',
      ...data,
      isActive: true,
      lastTriggeredAt: null,
      createdAt: new Date(),
    }));

    const created = await service.createAlert({
      walletAddress,
      signatureBase58: signChallenge(nonce),
      nonce,
      expoPushToken: 'ExponentPushToken[test-token]',
      symbol: 'NIKU',
      mint: tokenMint,
      tokenSymbol: 'NIKU',
      side: 'SELL',
      triggerType: 'LIQUIDITY_DRAIN_PCT',
      thresholdValue: 30,
    });

    expect(created.baselineLiquidityUsd).toBe(20_000);
    expect(created.mint).toBe(tokenMint);
  });

  it('triggers stock alerts and token EXIT_BELOW_USD / EXIT_ABOVE_USD / LIQUIDITY_DRAIN_PCT alerts in one batched tokens/multi call', async () => {
    marketsMock.getAllStocks.mockResolvedValue({
      stocks: [{ symbol: 'NVDA', spreadPct: -1.8, onchainPriceUsd: 140 }],
    });
    coingeckoMock.getTokensMulti.mockResolvedValue({
      data: [
        {
          mint: tokenMint,
          symbol: 'NIKU',
          name: 'Nikumaru',
          decimals: 6,
          priceUsd: 0.00004,
          totalLiquidityUsd: 10_000,
          topPool: { address: 'p1', dex: 'pumpswap', liquidityUsd: 10_000, volume24hUsd: 5000, createdAt: null, buys24h: 10, sells24h: 10 },
        },
      ],
    });
    prismaMock.alert.findMany.mockResolvedValue([
      {
        id: 'a-stock',
        walletAddress,
        symbol: 'NVDA',
        mint: null,
        tokenSymbol: null,
        amount: null,
        baselineLiquidityUsd: null,
        side: 'BUY',
        triggerType: 'SPREAD_PCT',
        thresholdValue: -1.5,
        isActive: true,
        lastTriggeredAt: null,
      },
      {
        id: 'a-below',
        walletAddress,
        symbol: 'NIKU',
        mint: tokenMint,
        tokenSymbol: 'NIKU',
        amount: 25_000_000, // paper $1000, pool $10k => exit ~$831
        baselineLiquidityUsd: null,
        side: 'SELL',
        triggerType: 'EXIT_BELOW_USD',
        thresholdValue: 900,
        isActive: true,
        lastTriggeredAt: null,
      },
      {
        id: 'a-above',
        walletAddress,
        symbol: 'NIKU',
        mint: tokenMint,
        tokenSymbol: 'NIKU',
        amount: 25_000_000, // exit ~$831
        baselineLiquidityUsd: null,
        side: 'SELL',
        triggerType: 'EXIT_ABOVE_USD',
        thresholdValue: 800,
        isActive: true,
        lastTriggeredAt: null,
      },
      {
        id: 'a-drain',
        walletAddress,
        symbol: 'NIKU',
        mint: tokenMint,
        tokenSymbol: 'NIKU',
        amount: null,
        baselineLiquidityUsd: 20_000, // dropped 50% to 10_000 >= 30%
        baselineTriggeredAt: null,
        side: 'SELL',
        triggerType: 'LIQUIDITY_DRAIN_PCT',
        thresholdValue: 30,
        isActive: true,
        lastTriggeredAt: null,
      },
    ]);
    prismaMock.pushDevice.findMany.mockResolvedValue([
      { walletAddress, expoPushToken: 'ExponentPushToken[test-token]' },
    ]);

    const sentCount = await service.evaluateAlertsCron();

    expect(coingeckoMock.getTokensMulti).toHaveBeenCalledTimes(1);
    expect(sentCount).toBe(4);
    const messages = expoSendMock.mock.calls[0][0] as Array<{
      body: string;
      data: Record<string, unknown>;
    }>;
    expect(messages[0].data).toEqual({ symbol: 'NVDA', side: 'BUY' });
    expect(messages[1].body).toContain('Your real exit on NIKU fell to');
    expect(messages[1].data).toEqual({
      mint: tokenMint,
      tokenSymbol: 'NIKU',
      side: 'SELL',
      presetPercent: 100,
    });
    expect(messages[2].body).toContain('You can really cash out');
    expect(messages[3].body).toContain('NIKU pool lost 50% of its liquidity');
  });
});
