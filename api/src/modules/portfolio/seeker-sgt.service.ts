import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Connection, PublicKey } from '@solana/web3.js';

// Solana Token-2022 Program ID (used by Seeker Genesis Token)
const TOKEN_2022_PROGRAM_ID = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
// Official Seeker Genesis Token collection/group mint authority prefix / known mint
const SGT_KNOWN_MINT = 'GT2zuHVaZQYZSyQMgJPLzvkmyztfyXg2NJunqFp4p3A4';

@Injectable()
export class SeekerSgtService {
  private readonly logger = new Logger(SeekerSgtService.name);
  private readonly connection: Connection;

  constructor(private readonly configService: ConfigService) {
    const rpcUrl =
      this.configService.get<string>('SOLANA_MAINNET_RPC_URL') ??
      'https://api.mainnet-beta.solana.com';
    this.connection = new Connection(rpcUrl, 'confirmed');
  }

  async isSeekerHolder(walletAddress: string): Promise<boolean> {
    try {
      const owner = new PublicKey(walletAddress);
      const response = await this.connection.getParsedTokenAccountsByOwner(owner, {
        programId: TOKEN_2022_PROGRAM_ID,
      });

      return response.value.some((account) => {
        const info = account.account.data.parsed?.info as
          | { mint?: string; tokenAmount?: { uiAmount?: number } }
          | undefined;
        const amount = info?.tokenAmount?.uiAmount ?? 0;
        if (amount <= 0) return false;
        return info?.mint === SGT_KNOWN_MINT;
      });
    } catch (error) {
      this.logger.debug(`SGT check fallback to false for ${walletAddress}: ${String(error)}`);
      return false;
    }
  }
}
