import { Global, Module } from '@nestjs/common';
import { AI_ROUTER_PORT } from '../../core/ports/ai-router.port';
import { AI_GATEWAY_OPTIONS, CloudflareAiGatewayAdapter } from './cloudflare-ai-gateway.adapter';

@Global()
@Module({
  providers: [
    {
      provide: AI_GATEWAY_OPTIONS,
      useFactory: () => ({}),
    },
    CloudflareAiGatewayAdapter,
    {
      provide: AI_ROUTER_PORT,
      useExisting: CloudflareAiGatewayAdapter,
    },
  ],
  exports: [AI_ROUTER_PORT, CloudflareAiGatewayAdapter],
})
export class AiModule {}
