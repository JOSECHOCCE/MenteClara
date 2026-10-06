import {
  PipeTransform,
  Injectable,
  ArgumentMetadata,
  BadRequestException,
} from "@nestjs/common";
import { ZodTypeAny, ZodObject } from "zod";
import { ApiErrorCode, sanitizeUserText } from "@campusmente/contracts";

export interface ZodValidationPipeOptions {
  sanitizeStrings?: boolean;
}

/**
 * Pipe de validación basado en esquemas Zod con lista blanca estricta (forbidNonWhitelisted)
 * y protección de datos sensibles (RNF-SEC-07, RNF-SEC-09, RNF-PERF-09)
 */
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(
    private readonly schema: ZodTypeAny,
    private readonly options: ZodValidationPipeOptions = {},
  ) {}

  transform(value: unknown, _metadata?: ArgumentMetadata) {
    if (value === null || value === undefined) {
      value = {};
    }

    // Aplicar .strict() si es un ZodObject para garantizar lista blanca (rechaza campos desconocidos)
    let effectiveSchema = this.schema;
    if (this.schema instanceof ZodObject) {
      effectiveSchema = (this.schema as ZodObject<any>).strict();
    }

    const result = effectiveSchema.safeParse(value);

    if (!result.success) {
      const fieldErrors = result.error.errors.map((err) => {
        let code = "INVALID_FIELD";
        if (err.code === "unrecognized_keys") {
          code = "FIELD_FORBIDDEN";
        } else if (err.code === "too_big") {
          code = "TOO_BIG";
        } else if (err.code === "too_small") {
          code = "TOO_SMALL";
        } else if (err.code === "invalid_type") {
          code = "INVALID_TYPE";
        }

        const field =
          err.code === "unrecognized_keys" && (err as any).keys?.length
            ? (err as any).keys.join(", ")
            : err.path.join(".") || "body";

        return {
          field,
          code,
        };
      });

      // Expandir unrecognized_keys si hay múltiples campos desconocidos para que cada uno sea un fieldError
      const expandedErrors: Array<{ field: string; code: string }> = [];
      for (const fe of fieldErrors) {
        if (fe.field.includes(", ")) {
          const individualFields = fe.field.split(", ");
          for (const f of individualFields) {
            expandedErrors.push({ field: f, code: fe.code });
          }
        } else {
          expandedErrors.push(fe);
        }
      }

      // CRÍTICO: No se incluye err.input ni valores enviados por el usuario
      throw new BadRequestException({
        code: ApiErrorCode.VALIDATION_ERROR,
        message: "Fallo de validación en la solicitud.",
        fieldErrors: expandedErrors,
      });
    }

    let parsedData = result.data;

    // Sanitización opcional de strings para neutralizar XSS en persistencia/render
    if (this.options.sanitizeStrings) {
      parsedData = this.sanitizeObject(parsedData);
    }

    return parsedData;
  }

  private sanitizeObject(obj: any): any {
    if (typeof obj === "string") {
      return sanitizeUserText(obj);
    }
    if (Array.isArray(obj)) {
      return obj.map((item) => this.sanitizeObject(item));
    }
    if (obj !== null && typeof obj === "object") {
      const sanitized: Record<string, any> = {};
      for (const key of Object.keys(obj)) {
        sanitized[key] = this.sanitizeObject(obj[key]);
      }
      return sanitized;
    }
    return obj;
  }
}
