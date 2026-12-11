import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import bs58 from 'bs58';
import nacl from 'tweetnacl';

export const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');

export interface BuildDevnetMemoParams {
  userPublicKey: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  amount: number;
  payAsset: 'USDC' | 'SOL';
  spreadPct?: number | null;
}

@Injectable()
export class DevnetRelayerService {
  private connection: Connection;
  private sponsorKeypair: Keypair | null = null;

  constructor(private readonly configService: ConfigService) {
    const rpcUrl =
      this.configService.get<string>('SOLANA_DEVNET_RPC_URL') ?? 'https://api.devnet.solana.com';
    this.connection = new Connection(rpcUrl, 'confirmed');

    const rawSecret = (this.configService.get<string>('DEVNET_SPONSOR_PRIVATE_KEY') ?? '').trim();
    if (rawSecret) {
      this.sponsorKeypair = this.parseKeypair(rawSecret);
    }
  }

  setConnectionForTest(connection: Connection): void {
    this.connection = connection;
  }

  async buildDevnetMemoTransaction(params: BuildDevnetMemoParams): Promise<{
    serializedTransactionBase64: string;
    memoText: string;
    sponsorPublicKey: string;
  }> {
    const sponsor = this.requireSponsorKeypair();
    const userPubkey = this.parsePublicKey(params.userPublicKey);

    const spreadLabel =
      params.spreadPct !== null && params.spreadPct !== undefined && Number.isFinite(params.spreadPct)
        ? `${params.spreadPct.toFixed(2)}%`
        : 'N/A';
    const memoText = `Tarkka|${params.side}|${params.symbol.toUpperCase()}|${params.amount}${params.payAsset}|spread:${spreadLabel}`;

    const { blockhash } = await this.connection.getLatestBlockhash('finalized');
    const tx = new Transaction({
      feePayer: sponsor.publicKey,
      recentBlockhash: blockhash,
    });

    tx.add(
      new TransactionInstruction({
        programId: MEMO_PROGRAM_ID,
        keys: [{ pubkey: userPubkey, isSigner: true, isWritable: false }],
        data: Buffer.from(memoText, 'utf8'),
      }),
    );

    const serializedTransactionBase64 = tx
      .serialize({ requireAllSignatures: false })
      .toString('base64');

    return {
      serializedTransactionBase64,
      memoText,
      sponsorPublicKey: sponsor.publicKey.toBase58(),
    };
  }

  async submitDevnetMemoTransaction(
    signedTransactionBase64: string,
    userPublicKey: string,
  ): Promise<{ signature: string; explorerUrl: string; memoText: string }> {
    const sponsor = this.requireSponsorKeypair();
    const userPubkey = this.parsePublicKey(userPublicKey);

    let tx: Transaction;
    try {
      tx = Transaction.from(Buffer.from(signedTransactionBase64, 'base64'));
    } catch {
      throw new BadRequestException('Invalid base64 transaction payload');
    }

    const memoText = this.verifySafeMemoTransaction(tx, userPubkey, sponsor.publicKey);
    tx.partialSign(sponsor);

    let signature: string;
    try {
      signature = await this.connection.sendRawTransaction(tx.serialize(), {
        skipPreflight: false,
        preflightCommitment: 'confirmed',
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Devnet transaction submission failed';
      if (/blockhash not found/i.test(message)) {
        throw new BadRequestException(
          'Devnet blockhash expired before submission. Please retry the trade.',
        );
      }
      throw new BadRequestException(message);
    }

    return {
      signature,
      explorerUrl: `https://explorer.solana.com/tx/${signature}?cluster=devnet`,
      memoText,
    };
  }

  verifySafeMemoTransaction(
    tx: Transaction,
    userPubkey: PublicKey,
    sponsorPubkey: PublicKey,
  ): string {
    if (!tx.feePayer || !tx.feePayer.equals(sponsorPubkey)) {
      throw new BadRequestException('Transaction feePayer must match the Devnet sponsor');
    }

    if (tx.instructions.length !== 1) {
      throw new BadRequestException('Devnet relayer accepts exactly one Memo instruction');
    }

    const ix = tx.instructions[0];
    if (!ix.programId.equals(MEMO_PROGRAM_ID)) {
      throw new BadRequestException('Only Solana Memo program instructions are permitted');
    }

    const touchesSponsor = ix.keys.some((meta) => meta.pubkey.equals(sponsorPubkey));
    if (touchesSponsor) {
      throw new BadRequestException('Instruction cannot reference sponsor account');
    }

    const hasUserSigner = ix.keys.some((meta) => meta.pubkey.equals(userPubkey) && meta.isSigner);
    if (!hasUserSigner) {
      throw new BadRequestException('Transaction must require the user wallet as signer');
    }

    const memoText = ix.data.toString('utf8');
    if (!memoText.startsWith('Tarkka|')) {
      throw new BadRequestException('Memo payload must start with Tarkka|');
    }

    const userSigEntry = tx.signatures.find((entry) => entry.publicKey.equals(userPubkey));
    if (!userSigEntry?.signature) {
      throw new BadRequestException('Missing user wallet signature');
    }

    const isValidSig = nacl.sign.detached.verify(
      tx.serializeMessage(),
      userSigEntry.signature,
      userPubkey.toBytes(),
    );
    if (!isValidSig) {
      throw new BadRequestException('Invalid user wallet signature');
    }

    return memoText;
  }

  private requireSponsorKeypair(): Keypair {
    if (!this.sponsorKeypair) {
      throw new ServiceUnavailableException('DEVNET_SPONSOR_PRIVATE_KEY is not configured');
    }
    return this.sponsorKeypair;
  }

  private parsePublicKey(value: string): PublicKey {
    try {
      return new PublicKey(value);
    } catch {
      throw new BadRequestException('Invalid Solana public key');
    }
  }

  private parseKeypair(secret: string): Keypair {
    if (secret.startsWith('[')) {
      const bytes = Uint8Array.from(JSON.parse(secret) as number[]);
      return Keypair.fromSecretKey(bytes);
    }
    return Keypair.fromSecretKey(bs58.decode(secret));
  }
}
