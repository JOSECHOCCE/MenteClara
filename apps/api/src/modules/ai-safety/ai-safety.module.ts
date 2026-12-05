import { Global, Module } from '@nestjs/common';
import { CompoundAiOrchestrator } from './application/compound-ai.orchestrator';

@Global()
@Module({
  providers: [CompoundAiOrchestrator],
  exports: [CompoundAiOrchestrator],
})
export class AiSafetyModule {}
