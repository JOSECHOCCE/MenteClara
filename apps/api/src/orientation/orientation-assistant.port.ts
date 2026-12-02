import type {
  AllowedGeminiPayload,
  OrientationProviderResult,
} from "@campusmente/contracts";

export const ORIENTATION_ASSISTANT_PORT = Symbol("ORIENTATION_ASSISTANT_PORT");

/**
 * Puerto de abstracción para el proveedor de orientación del copiloto (RNF-LLM-01 / RNF-MOD-04).
 * Permite alternar limpiamente entre adaptadores (Mock determinista y Google Gemini API)
 * sin modificar el motor de evaluación, el protocolo de crisis ni la emisión de pases QR.
 */
export interface OrientationAssistantPort {
  /**
   * Genera una respuesta de orientación a partir de un payload previamente validado por whitelist.
   * RF-LLM-07, DEC-P04.
   */
  generateOrientation(
    payload: AllowedGeminiPayload,
  ): Promise<OrientationProviderResult>;

  /**
   * Modo operativo actual del adaptador ("MOCK" o "GEMINI").
   */
  getMode(): "MOCK" | "GEMINI";

  /**
   * Modelo configurado en el adaptador.
   */
  getModel(): string;
}
