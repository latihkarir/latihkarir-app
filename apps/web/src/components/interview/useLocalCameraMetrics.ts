"use client";

import type { InterviewCameraMetrics } from "@lamarin/db";
import { useCallback, useEffect, useRef, useState } from "react";

interface NativeFaceDetectorResult {
  boundingBox: DOMRectReadOnly;
}

interface NativeFaceDetector {
  detect(source: HTMLVideoElement | HTMLCanvasElement): Promise<NativeFaceDetectorResult[]>;
}

type FaceDetectorCtor = new (options?: {
  fastMode?: boolean;
  maxDetectedFaces?: number;
}) => NativeFaceDetector;

export interface LiveCameraStatus {
  lightingLabel: InterviewCameraMetrics["lightingLabel"];
  framingLabel: InterviewCameraMetrics["framingLabel"];
  eyeContactPercent: number | null;
  lightingScore: number | null;
  framingScore: number | null;
}

interface AccumulatorState {
  samples: number;
  centeredSamples: number;
  eyeContactSamples: number;
  lightingSum: number;
  framingSum: number;
  cameraEnabledSeconds: number;
  lastTickAt: number;
}

const INITIAL_STATUS: LiveCameraStatus = {
  lightingLabel: "unknown",
  framingLabel: "unknown",
  eyeContactPercent: null,
  lightingScore: null,
  framingScore: null,
};

export function useLocalCameraMetrics(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  enabled: boolean,
  active: boolean,
) {
  const [liveStatus, setLiveStatus] = useState<LiveCameraStatus>(INITIAL_STATUS);
  const accRef = useRef<AccumulatorState>({
    samples: 0,
    centeredSamples: 0,
    eyeContactSamples: 0,
    lightingSum: 0,
    framingSum: 0,
    cameraEnabledSeconds: 0,
    lastTickAt: Date.now(),
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const detectorRef = useRef<NativeFaceDetector | null>(null);

  const resetMetrics = useCallback(() => {
    accRef.current = {
      samples: 0,
      centeredSamples: 0,
      eyeContactSamples: 0,
      lightingSum: 0,
      framingSum: 0,
      cameraEnabledSeconds: 0,
      lastTickAt: Date.now(),
    };
    setLiveStatus(INITIAL_STATUS);
  }, []);

  const getMetricsSnapshot = useCallback((): InterviewCameraMetrics => {
    const a = accRef.current;
    if (a.samples === 0) {
      return {
        eyeContactPercent: null,
        framingScore: null,
        lightingScore: null,
        cameraEnabledSeconds: Math.round(a.cameraEnabledSeconds),
        samplesCount: 0,
        lightingLabel: "unknown",
        framingLabel: "unknown",
      };
    }
    const lightingScore = Math.round(a.lightingSum / a.samples);
    const framingScore = Math.round(a.framingSum / a.samples);
    const eyeContactPercent = Math.round((a.eyeContactSamples / a.samples) * 100);
    const lightingLabel: InterviewCameraMetrics["lightingLabel"] =
      lightingScore < 42 ? "too_dark" : lightingScore > 92 ? "too_bright" : "optimal";
    const framingLabel: InterviewCameraMetrics["framingLabel"] =
      framingScore >= 70 ? "centered" : framingScore >= 45 ? "off_center" : "too_far";

    return {
      eyeContactPercent,
      framingScore,
      lightingScore,
      cameraEnabledSeconds: Math.round(a.cameraEnabledSeconds),
      samplesCount: a.samples,
      lightingLabel,
      framingLabel,
    };
  }, []);

  useEffect(() => {
    if (!enabled || !active) {
      return;
    }

    if (!canvasRef.current) {
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 90;
      canvasRef.current = c;
    }

    if (!detectorRef.current && typeof window !== "undefined") {
      const Ctor = (window as unknown as { FaceDetector?: FaceDetectorCtor }).FaceDetector;
      if (typeof Ctor === "function") {
        try {
          detectorRef.current = new Ctor({ fastMode: true, maxDetectedFaces: 1 });
        } catch {
          detectorRef.current = null;
        }
      }
    }

    accRef.current.lastTickAt = Date.now();
    let cancelled = false;

    const sampleFrame = async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || video.videoWidth === 0) {
        return;
      }

      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Compute center-weighted luminance (100% local, zero network transfer).
      const img = ctx.getImageData(32, 12, 96, 66).data;
      let lumSum = 0;
      const pixels = img.length / 4;
      for (let i = 0; i < img.length; i += 4) {
        const r = img[i] ?? 0;
        const g = img[i + 1] ?? 0;
        const b = img[i + 2] ?? 0;
        lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
      }
      const avgLum = pixels > 0 ? lumSum / pixels : 120;
      const lightingScore =
        avgLum < 55
          ? Math.max(15, Math.round((avgLum / 55) * 45))
          : avgLum > 215
            ? Math.max(40, Math.round(100 - ((avgLum - 215) / 40) * 50))
            : Math.min(98, Math.round(72 + ((avgLum - 55) / 160) * 24));

      let framingScore = 72;
      let isEyeAligned = avgLum >= 48;

      if (detectorRef.current) {
        try {
          const faces = await detectorRef.current.detect(canvas);
          if (faces.length > 0 && faces[0]) {
            const box = faces[0].boundingBox;
            const cx = (box.x + box.width / 2) / canvas.width;
            const cy = (box.y + box.height / 2) / canvas.height;
            const sizeRatio = box.height / canvas.height;
            const distFromCenter = Math.hypot(cx - 0.5, cy - 0.42);
            framingScore = Math.max(
              25,
              Math.min(98, Math.round(100 - distFromCenter * 125 - (sizeRatio < 0.22 ? 22 : 0))),
            );
            isEyeAligned = distFromCenter < 0.22 && sizeRatio >= 0.2;
          } else {
            framingScore = 30;
            isEyeAligned = false;
          }
        } catch {
          // Keep luminance-based fallback.
        }
      }

      if (cancelled) {
        return;
      }

      const now = Date.now();
      const dt = Math.min(5, Math.max(0, (now - accRef.current.lastTickAt) / 1000));
      accRef.current.lastTickAt = now;
      accRef.current.cameraEnabledSeconds += dt;
      accRef.current.samples += 1;
      accRef.current.lightingSum += lightingScore;
      accRef.current.framingSum += framingScore;
      if (framingScore >= 70) {
        accRef.current.centeredSamples += 1;
      }
      if (isEyeAligned) {
        accRef.current.eyeContactSamples += 1;
      }

      const avgLight = Math.round(accRef.current.lightingSum / accRef.current.samples);
      const avgFrame = Math.round(accRef.current.framingSum / accRef.current.samples);
      setLiveStatus({
        lightingLabel: avgLight < 42 ? "too_dark" : avgLight > 92 ? "too_bright" : "optimal",
        framingLabel: avgFrame >= 70 ? "centered" : avgFrame >= 45 ? "off_center" : "too_far",
        eyeContactPercent: Math.round(
          (accRef.current.eyeContactSamples / accRef.current.samples) * 100,
        ),
        lightingScore: avgLight,
        framingScore: avgFrame,
      });
    };

    const timer = window.setInterval(() => {
      void sampleFrame();
    }, 1500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [active, enabled, videoRef]);

  return {
    liveStatus,
    getMetricsSnapshot,
    resetMetrics,
  };
}
