import { fileURLToPath, pathToFileURL } from "node:url";
import { config, type DotenvPopulateInput } from "dotenv";

export function loadStartupEnv(
  moduleUrl: string = pathToFileURL(__filename).href,
  environment: NodeJS.ProcessEnv = process.env,
): void {
  // Production uses only the inherited environment, never local configuration.
  if (environment.NODE_ENV === "production") return;

  config({
    path: fileURLToPath(new URL("../.env", moduleUrl)),
    processEnv: environment as DotenvPopulateInput,
    override: false,
  });
}
