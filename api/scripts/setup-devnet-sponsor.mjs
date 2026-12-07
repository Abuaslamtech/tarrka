import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';
import bs58 from 'bs58';

async function main() {
  const kp = Keypair.generate();
  const publicKey = kp.publicKey.toBase58();
  const secretBase58 = bs58.encode(Uint8Array.from(kp.secretKey));

  console.log('Generated Devnet-only Sponsor Keypair:');
  console.log(`Public Key: ${publicKey}`);
  console.log(`DEVNET_SPONSOR_PRIVATE_KEY=${secretBase58}`);
  console.log('\nRequesting 1 free Devnet SOL from Solana Devnet faucet...');

  const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
  try {
    const sig = await connection.requestAirdrop(kp.publicKey, LAMPORTS_PER_SOL);
    console.log(`Airdrop requested! Signature: ${sig}`);
  } catch (err) {
    console.warn(
      'Faucet rate-limited or offline. You can fund this public key manually at https://faucet.solana.com:',
      publicKey,
    );
  }
}

await main();
