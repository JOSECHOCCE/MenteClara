import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnsupportedMediaTypeException,
} from "@nestjs/common";
import { ApiErrorCode } from "@campusmente/contracts";

/**
 * Guardia de seguridad que bloquea terminantemente subidas de archivos o tipos binarios
 * hasta que se implementen controles específicos (RNF-SEC-07/CA-04)
 */
@Injectable()
export class BlockFileUploadsGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const contentType = (request.headers?.["content-type"] || "").toLowerCase();

    const blockedContentTypes = [
      "multipart/form-data",
      "application/octet-stream",
      "application/x-binary",
    ];

    for (const blocked of blockedContentTypes) {
      if (contentType.includes(blocked)) {
        throw new UnsupportedMediaTypeException({
          code: ApiErrorCode.FILE_UPLOAD_BLOCKED,
          message:
            "Las cargas de archivos no están autorizadas en esta versión del sistema (RNF-SEC-07/CA-04).",
        });
      }
    }

    return true;
  }
}
