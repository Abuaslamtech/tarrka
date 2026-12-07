import { BadRequestException, Injectable } from '@nestjs/common';
import { PublicKey } from '@solana/web3.js';
import bs58 from 'bs58';
import { randomBytes } from 'node:crypto';
import nacl from 'tweetnacl';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class WalletAuthService {
  constructor(private readonly prisma: PrismaService) {}

  static buildAuthMessage(walletAddress: string, nonce: string): string {
    return `AfterHours Alert Auth\nWallet: ${walletAddress}\nNonce: ${nonce}`;
  }

  async createChallenge(walletAddress: string): Promise<{ nonce: string; message: string }> {
    this.validatePublicKey(walletAddress);
    const nonce = randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + 5 * 60_000);

    await this.prisma.authNonce.upsert({
      where: { walletAddress },
      create: { walletAddress, nonce, expiresAt },
      update: { nonce, expiresAt },
    });

    return {
      nonce,
      message: WalletAuthService.buildAuthMessage(walletAddress, nonce),
    };
  }

  async verifyAndConsume(
    walletAddress: string,
    nonce: string,
    signatureBase58: string,
  ): Promise<void> {
    const pubkey = this.validatePublicKey(walletAddress);
    const record = await this.prisma.authNonce.findUnique({ where: { walletAddress } });

    if (!record || record.nonce !== nonce || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Invalid or expired authentication nonce');
    }

    let signatureBytes: Uint8Array;
    try {
      signatureBytes = Uint8Array.from(bs58.decode(signatureBase58));
    } catch {
      throw new BadRequestException('Invalid base58 signature');
    }

    if (signatureBytes.length !== 64) {
      throw new BadRequestException('Invalid Ed25519 signature length');
    }

    const message = WalletAuthService.buildAuthMessage(walletAddress, nonce);
    const verified = nacl.sign.detached.verify(
      Buffer.from(message, 'utf8'),
      signatureBytes,
      pubkey.toBytes(),
    );

    if (!verified) {
      throw new BadRequestException('Wallet signature verification failed');
    }

    try {
      await this.prisma.authNonce.delete({ where: { walletAddress } });
    } catch {
      // ignore if already deleted
    }
  }

  private validatePublicKey(walletAddress: string): PublicKey {
    try {
      return new PublicKey(walletAddress);
    } catch {
      throw new BadRequestException('Invalid Solana wallet address');
    }
  }
}
