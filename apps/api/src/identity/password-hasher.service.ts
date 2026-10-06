import { Injectable, BadRequestException } from "@nestjs/common";
import {
  hashPassword,
  verifyPassword,
  validatePasswordPolicy,
  isHashedPassword,
} from "@campusmente/contracts";

/**
 * Servicio inyectable para derivación y verificación segura de contraseñas (RNF-SEC-02/CA-01, RF-AUTH-01/CA-04)
 */
@Injectable()
export class PasswordHasherService {
  /**
   * Hashea una contraseña en texto plano utilizando scrypt con sal aleatoria criptográfica
   */
  async hash(password: string): Promise<string> {
    const policy = validatePasswordPolicy(password);
    if (!policy.valid) {
      throw new BadRequestException(
        policy.error || "La contraseña no cumple la política institucional",
      );
    }
    return hashPassword(password);
  }

  /**
   * Verifica una contraseña en texto plano contra el hash almacenado usando tiempo constante
   */
  async verify(password: string, hash: string): Promise<boolean> {
    return verifyPassword(password, hash);
  }

  /**
   * Comprueba si un valor ya tiene formato de hash
   */
  isHashed(value: string): boolean {
    return isHashedPassword(value);
  }

  /**
   * Valida la política de contraseñas institucional
   */
  validatePolicy(password: string): { valid: boolean; error?: string } {
    return validatePasswordPolicy(password);
  }
}
