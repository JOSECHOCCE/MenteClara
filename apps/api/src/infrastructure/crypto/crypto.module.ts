import { Global, Module } from '@nestjs/common';
import { CRYPTO_PORT } from '../../core/ports/crypto.port';
import { Aes256GcmCryptoAdapter, CRYPTO_ADAPTER_OPTIONS } from './aes256gcm-crypto.adapter';

@Global()
@Module({
  providers: [
    {
      provide: CRYPTO_ADAPTER_OPTIONS,
      useFactory: () => ({}),
    },
    Aes256GcmCryptoAdapter,
    {
      provide: CRYPTO_PORT,
      useExisting: Aes256GcmCryptoAdapter,
    },
  ],
  exports: [CRYPTO_PORT, Aes256GcmCryptoAdapter],
})
export class CryptoModule {}
