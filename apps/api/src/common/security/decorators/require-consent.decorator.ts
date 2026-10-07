import { SetMetadata } from "@nestjs/common";
import { ConsentCode } from "@campusmente/contracts";

export const REQUIRE_CONSENT_KEY = "campusmente:require_consent";

/**
 * Decorador para restringir endpoints que requieren consentimientos informados vigentes específicos
 * (CM-IDN-010 / RF-AUTH-06, RF-LLM-01, RNF-PRI-10, HU-AUTH-04).
 *
 * Ejemplo:
 *   @RequireConsent(ConsentCode.GENERAL_PRIVACY)
 *   @RequireConsent(ConsentCode.GENERAL_PRIVACY, ConsentCode.LLM_LIMITS)
 */
export const RequireConsent = (...codes: ConsentCode[]) =>
  SetMetadata(REQUIRE_CONSENT_KEY, codes);
