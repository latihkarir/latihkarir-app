import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { register } from "@/instrumentation";
import {
  resetOpenTelemetryForTests,
  resolveTelemetryConfig,
  startOpenTelemetry,
} from "@/instrumentation.node";

describe("OpenTelemetry instrumentation", () => {
  beforeEach(async () => {
    await resetOpenTelemetryForTests();
  });

  afterEach(async () => {
    await resetOpenTelemetryForTests();
    vi.unstubAllEnvs();
  });

  it("disables telemetry by default in test env or when OTLP endpoint is unset", () => {
    expect(resolveTelemetryConfig({ NODE_ENV: "production" })).toMatchObject({
      enabled: false,
      serviceName: "lamarin-web",
      environment: "production",
    });

    expect(
      resolveTelemetryConfig({
        NODE_ENV: "test",
        VITEST: "true",
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318",
      }),
    ).toMatchObject({ enabled: false });

    expect(
      resolveTelemetryConfig({
        NODE_ENV: "production",
        OTEL_SDK_DISABLED: "true",
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318",
      }),
    ).toMatchObject({ enabled: false });
  });

  it("derives OTLP HTTP trace and metric URLs cleanly from base endpoint", () => {
    const config = resolveTelemetryConfig({
      NODE_ENV: "production",
      OTEL_SERVICE_NAME: "lamarin-web-prod",
      OTEL_DEPLOYMENT_ENVIRONMENT: "production",
      OTEL_EXPORTER_OTLP_ENDPOINT: "http://host.docker.internal:4318/",
    });

    expect(config).toEqual({
      enabled: true,
      serviceName: "lamarin-web-prod",
      environment: "production",
      tracesUrl: "http://host.docker.internal:4318/v1/traces",
      metricsUrl: "http://host.docker.internal:4318/v1/metrics",
    });
  });

  it("respects explicit traces endpoint and OTEL_METRICS_EXPORTER=none", () => {
    const config = resolveTelemetryConfig({
      NODE_ENV: "production",
      OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "http://tempo:4318/v1/traces",
      OTEL_METRICS_EXPORTER: "none",
    });

    expect(config).toEqual({
      enabled: true,
      serviceName: "lamarin-web",
      environment: "production",
      tracesUrl: "http://tempo:4318/v1/traces",
    });
  });

  it("initializes NodeSDK once idempotently when explicitly enabled", () => {
    const env = {
      NODE_ENV: "production",
      OTEL_SERVICE_NAME: "lamarin-web-staging",
      OTEL_DEPLOYMENT_ENVIRONMENT: "staging",
      OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318",
      OTEL_METRICS_EXPORTER: "none",
    };
    const first = startOpenTelemetry({ env, allowInTest: true });
    const second = startOpenTelemetry({ env, allowInTest: true });

    expect(first).not.toBeNull();
    expect(second).toBe(first);
  });

  it("skips NodeSDK startup during register() when NEXT_RUNTIME is edge or unset", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await expect(register()).resolves.toBeUndefined();

    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await expect(register()).resolves.toBeUndefined();
  });
});
