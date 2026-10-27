import fs from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadStartupEnv } from "./startup-env.js";

const fixtureRoot = new URL("file:///C:/synthetic/campusmente/apps/api/");
const fixtureEnvPath = fileURLToPath(new URL(".env", fixtureRoot));
const fixtureContents =
  "STARTUP_FIXTURE=file-value\nSTARTUP_OTHER=local-value\n";

// All filesystem reads during loading are intercepted; no private env is read.
beforeEach(() => {
  vi.spyOn(fs, "readFileSync").mockImplementation(() => fixtureContents);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("loadStartupEnv", () => {
  it("defaults to the current API module location with synthetic file contents", () => {
    const environment: NodeJS.ProcessEnv = {};

    loadStartupEnv(undefined, environment);

    expect(fs.readFileSync).toHaveBeenCalledExactlyOnceWith(
      resolve(__dirname, "../.env"),
      { encoding: "utf8" },
    );
    expect(environment.STARTUP_FIXTURE).toBe("file-value");
  });

  it.each(["src", "dist"])(
    "loads the API-local env relative to the %s module, not cwd",
    (directory) => {
      const environment: NodeJS.ProcessEnv = {};
      const moduleUrl = new URL(`${directory}/startup-env.js`, fixtureRoot)
        .href;

      loadStartupEnv(moduleUrl, environment);

      expect(fs.readFileSync).toHaveBeenCalledExactlyOnceWith(fixtureEnvPath, {
        encoding: "utf8",
      });
      expect(environment.STARTUP_FIXTURE).toBe("file-value");
      expect(environment.STARTUP_OTHER).toBe("local-value");
    },
  );

  it("preserves inherited values while filling missing variables", () => {
    const environment: NodeJS.ProcessEnv = {
      STARTUP_FIXTURE: "inherited-value",
    };

    loadStartupEnv(
      new URL("src/startup-env.ts", fixtureRoot).href,
      environment,
    );

    expect(environment.STARTUP_FIXTURE).toBe("inherited-value");
    expect(environment.STARTUP_OTHER).toBe("local-value");
  });

  it("preserves an explicitly inherited empty value", () => {
    const environment: NodeJS.ProcessEnv = { STARTUP_FIXTURE: "" };

    loadStartupEnv(
      new URL("src/startup-env.ts", fixtureRoot).href,
      environment,
    );

    expect(environment.STARTUP_FIXTURE).toBe("");
  });

  it("tolerates a missing local file without changing inherited env", () => {
    vi.mocked(fs.readFileSync).mockImplementation(() => {
      throw Object.assign(new Error("Synthetic missing file"), {
        code: "ENOENT",
      });
    });
    const environment: NodeJS.ProcessEnv = {
      NODE_ENV: "development",
      STARTUP_FIXTURE: "inherited-value",
    };
    const original = { ...environment };

    expect(() =>
      loadStartupEnv(
        new URL("dist/startup-env.js", fixtureRoot).href,
        environment,
      ),
    ).not.toThrow();
    expect(environment).toEqual(original);
  });

  it("does not read any file when inherited NODE_ENV is production", () => {
    const environment: NodeJS.ProcessEnv = { NODE_ENV: "production" };

    loadStartupEnv(
      new URL("dist/startup-env.js", fixtureRoot).href,
      environment,
    );

    expect(fs.readFileSync).not.toHaveBeenCalled();
    expect(environment).toEqual({ NODE_ENV: "production" });
  });

  it("keeps synthetic loading isolated from the actual process env", () => {
    const original = { ...process.env };

    loadStartupEnv(new URL("src/startup-env.ts", fixtureRoot).href, {});

    expect(process.env).toEqual(original);
  });
});
