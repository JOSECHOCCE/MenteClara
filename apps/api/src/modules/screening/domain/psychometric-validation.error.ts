/** Error de dominio ante entradas psicométricas incompletas o fuera de rango. */
export class PsychometricValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PsychometricValidationError';
  }
}
