import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PiiCipher } from './pii-cipher';
import { buildPiiCipher, setPiiCipher } from './pii-cipher.holder';

// Global so any repository can inject PiiCipher without every module
// importing CryptoModule. Fails app boot (in every environment) when the
// keys are missing or malformed: running without them would either store
// plaintext PII or make existing ciphertext unreadable.
@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: PiiCipher,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const cipher = buildPiiCipher({
          keysJson: config.get<string>('pii.keysJson'),
          activeKeyId: config.get<string>('pii.activeKeyId'),
          blindIndexKey: config.get<string>('pii.blindIndexKey'),
        });
        setPiiCipher(cipher);
        return cipher;
      },
    },
  ],
  exports: [PiiCipher],
})
export class CryptoModule {}
