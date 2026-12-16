import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { defaultResource, resourceFromAttributes } from "@opentelemetry/resources";
import { PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { NodeSDK } from "@opentelemetry/sdk-node";
import {
  ATTR_DEPLOYMENT_ENVIRONMENT_NAME,
  ATTR_SERVICE_NAME,
} from "@opentelemetry/semantic-conventions";

export interface TelemetryConfig {
  enabled: boolean;
  serviceName: string;
  environment: string;
  tracesUrl?: string;
  metricsUrl?: string;
}

const OTEL_SDK_SYMBOL = Symbol.for("lamarin.otel.sdk");
const OTEL_SHUTDOWN_REGISTERED_SYMBOL = Symbol.for("lamarin.otel.shutdownRegistered");

type GlobalWithOtel = typeof globalThis & {
  [OTEL_SDK_SYMBOL]?: NodeSDK;
  [OTEL_SHUTDOWN_REGISTERED_SYMBOL]?: boolean;
};

function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

export function resolveTelemetryConfig(
  env: Record<string, string | undefined> = process.env,
  options: { allowInTest?: boolean } = {},
): TelemetryConfig {
  const serviceName = env.OTEL_SERVICE_NAME?.trim() || "lamarin-web";
  const environment =
    env.OTEL_DEPLOYMENT_ENVIRONMENT?.trim() || env.NODE_ENV?.trim() || "development";

  const isDisabled = env.OTEL_SDK_DISABLED?.trim().toLowerCase() === "true";
  const isTestEnv = Boolean(env.VITEST) || env.NODE_ENV === "test";
  if (isDisabled || (isTestEnv && !options.allowInTest)) {
    return { enabled: false, serviceName, environment };
  }

  const baseEndpoint = env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim();
  const explicitTraces = env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim();
  const explicitMetrics = env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT?.trim();

  const normalizedBase = baseEndpoint ? trimTrailingSlashes(baseEndpoint) : "";
  const tracesUrl = explicitTraces || (normalizedBase ? `${normalizedBase}/v1/traces` : undefined);
  const metricsDisabled = env.OTEL_METRICS_EXPORTER?.trim().toLowerCase() === "none";
  const metricsUrl = metricsDisabled
    ? undefined
    : explicitMetrics || (normalizedBase ? `${normalizedBase}/v1/metrics` : undefined);

  if (!tracesUrl && !metricsUrl) {
    return { enabled: false, serviceName, environment };
  }

  return {
    enabled: true,
    serviceName,
    environment,
    ...(tracesUrl ? { tracesUrl } : {}),
    ...(metricsUrl ? { metricsUrl } : {}),
  };
}

export function startOpenTelemetry(
  options: { env?: Record<string, string | undefined>; allowInTest?: boolean } = {},
): NodeSDK | null {
  const globalStore = globalThis as GlobalWithOtel;
  if (globalStore[OTEL_SDK_SYMBOL]) {
    return globalStore[OTEL_SDK_SYMBOL];
  }

  const config = resolveTelemetryConfig(options.env, { allowInTest: options.allowInTest });
  if (!config.enabled) {
    return null;
  }

  const resource = defaultResource().merge(
    resourceFromAttributes({
      [ATTR_SERVICE_NAME]: config.serviceName,
      [ATTR_DEPLOYMENT_ENVIRONMENT_NAME]: config.environment,
    }),
  );

  const metricReaders = config.metricsUrl
    ? [
        new PeriodicExportingMetricReader({
          exporter: new OTLPMetricExporter({ url: config.metricsUrl }),
          exportIntervalMillis: 60_000,
        }),
      ]
    : undefined;

  const sdk = new NodeSDK({
    resource,
    logRecordProcessors: [],
    ...(config.tracesUrl
      ? { traceExporter: new OTLPTraceExporter({ url: config.tracesUrl }) }
      : {}),
    ...(metricReaders ? { metricReaders } : {}),
  });

  sdk.start();
  globalStore[OTEL_SDK_SYMBOL] = sdk;

  if (!globalStore[OTEL_SHUTDOWN_REGISTERED_SYMBOL]) {
    globalStore[OTEL_SHUTDOWN_REGISTERED_SYMBOL] = true;
    const shutdown = () => {
      void sdk.shutdown().catch(() => undefined);
    };
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
  }

  return sdk;
}

export async function resetOpenTelemetryForTests(): Promise<void> {
  const globalStore = globalThis as GlobalWithOtel;
  const sdk = globalStore[OTEL_SDK_SYMBOL];
  globalStore[OTEL_SDK_SYMBOL] = undefined;
  if (sdk) {
    await sdk.shutdown().catch(() => undefined);
  }
}
