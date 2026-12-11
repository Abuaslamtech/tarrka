import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import bs58 from 'bs58';
import { vi } from 'vitest';
import {
  DevnetRelayerService,
  MEMO_PROGRAM_ID,
} from './devnet-relayer.service.js';

describe('DevnetRelayerService (Security Gate)', () => {
  const sponsor = Keypair.generate();
  const user = Keypair.generate();
  let service: DevnetRelayerService;
  let mockConnection: {
    getLatestBlockhash: ReturnType<typeof vi.fn>;
    sendRawTransaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    const configService = {
      get: (key: string, defaultValue?: string) => {
        if (key === 'DEVNET_SPONSOR_PRIVATE_KEY') {
          return bs58.encode(Uint8Array.from(sponsor.secretKey));
        }
        if (key === 'SOLANA_DEVNET_RPC_URL') {
          return 'https://api.devnet.solana.com';
        }
        return defaultValue;
      },
    } as unknown as ConfigService;

    service = new DevnetRelayerService(configService);
    mockConnection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: '11111111111111111111111111111111',
        lastValidBlockHeight: 12345,
      }),
      sendRawTransaction: vi
        .fn()
        .mockResolvedValue('5TestSignature11111111111111111111111111111'),
    };
    service.setConnectionForTest(mockConnection as never);
  });

  it('builds a Devnet Memo transaction with sponsor as feePayer and user as required signer', async () => {
    const built = await service.buildDevnetMemoTransaction({
      userPublicKey: user.publicKey.toBase58(),
      symbol: 'NVDA',
      side: 'BUY',
      amount: 10,
      payAsset: 'USDC',
      spreadPct: -1.8,
    });

    const tx = Transaction.from(
      Buffer.from(built.serializedTransactionBase64, 'base64'),
    );
    expect(tx.feePayer?.equals(sponsor.publicKey)).toBe(true);
    expect(tx.instructions).toHaveLength(1);
    expect(tx.instructions[0].programId.equals(MEMO_PROGRAM_ID)).toBe(true);
    expect(built.memoText).toBe('Tarkka|BUY|NVDA|10USDC|spread:-1.80%');
    expect(built.sponsorPublicKey).toBe(sponsor.publicKey.toBase58());
  });

  it('REJECTS any transaction containing a SystemProgram transfer attempting to drain sponsor SOL', async () => {
    const maliciousTx = new Transaction({
      feePayer: sponsor.publicKey,
      recentBlockhash: '11111111111111111111111111111111',
    });
    maliciousTx.add(
      new TransactionInstruction({
        programId: MEMO_PROGRAM_ID,
        keys: [{ pubkey: user.publicKey, isSigner: true, isWritable: false }],
        data: Buffer.from('Tarkka|BUY|NVDA|10USDC|spread:-1.80%', 'utf8'),
      }),
      SystemProgram.transfer({
        fromPubkey: sponsor.publicKey,
        toPubkey: user.publicKey,
        lamports: 1_000_000,
      }),
    );
    maliciousTx.partialSign(user);
    const serialized = maliciousTx
      .serialize({ requireAllSignatures: false })
      .toString('base64');

    await expect(
      service.submitDevnetMemoTransaction(
        serialized,
        user.publicKey.toBase58(),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(mockConnection.sendRawTransaction).not.toHaveBeenCalled();
  });

  it('REJECTS any transaction where sponsor is writable on an instruction other than feePayer', async () => {
    const sneakyTx = new Transaction({
      feePayer: sponsor.publicKey,
      recentBlockhash: '11111111111111111111111111111111',
    });
    sneakyTx.add(
      new TransactionInstruction({
        programId: MEMO_PROGRAM_ID,
        keys: [
          { pubkey: user.publicKey, isSigner: true, isWritable: false },
          { pubkey: sponsor.publicKey, isSigner: false, isWritable: true },
        ],
        data: Buffer.from('Tarkka|BUY|NVDA|10USDC|spread:-1.80%', 'utf8'),
      }),
    );
    sneakyTx.partialSign(user);
    const serialized = sneakyTx
      .serialize({ requireAllSignatures: false })
      .toString('base64');

    await expect(
      service.submitDevnetMemoTransaction(
        serialized,
        user.publicKey.toBase58(),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(mockConnection.sendRawTransaction).not.toHaveBeenCalled();
  });

  it('co-signs a valid user-signed Memo tx and returns signature + devnet explorerUrl', async () => {
    const built = await service.buildDevnetMemoTransaction({
      userPublicKey: user.publicKey.toBase58(),
      symbol: 'NVDA',
      side: 'BUY',
      amount: 10,
      payAsset: 'USDC',
      spreadPct: -1.8,
    });

    const tx = Transaction.from(
      Buffer.from(built.serializedTransactionBase64, 'base64'),
    );
    tx.partialSign(user);
    const userSignedBase64 = tx
      .serialize({ requireAllSignatures: false })
      .toString('base64');

    const result = await service.submitDevnetMemoTransaction(
      userSignedBase64,
      user.publicKey.toBase58(),
    );

    expect(mockConnection.sendRawTransaction).toHaveBeenCalledTimes(1);
    expect(result.signature).toBe(
      '5TestSignature11111111111111111111111111111',
    );
    expect(result.explorerUrl).toContain('?cluster=devnet');
    expect(result.memoText).toBe('Tarkka|BUY|NVDA|10USDC|spread:-1.80%');
  });
});
