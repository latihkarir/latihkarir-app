import type { InterviewClipKey, InterviewPersonaKey } from "@lamarin/db";

export interface InterviewPersonaUiMeta {
  key: InterviewPersonaKey;
  name: string;
  roleTitle: string;
  shortLabel: string;
  tagline: string;
  description: string;
  badge: string;
  toneLevel: "warm" | "sharp" | "sarcastic" | "brutal";
  requiresConsent: boolean;
  accentHex: string;
  portraitUrl: string | null;
  videoBasePath: string;
  availableClips: readonly InterviewClipKey[];
}

export const INTERVIEW_PERSONA_UI: Readonly<Record<InterviewPersonaKey, InterviewPersonaUiMeta>> = {
  rina: {
    key: "rina",
    name: "Rina",
    roleTitle: "HRD Recruiter",
    shortLabel: "Rina · Profesional",
    tagline: "Hangat, suportif, terstruktur",
    description:
      "Cocok untuk pemanasan. Fokus pada kecocokan budaya kerja, pengenalan diri, dan alur cerita STAR yang jelas.",
    badge: "Profesional",
    toneLevel: "warm",
    requiresConsent: false,
    accentHex: "#0F766E",
    portraitUrl: "/interview-videos/rina-profesional/base.jpg",
    videoBasePath: "/interview-videos/rina-profesional",
    availableClips: ["idle_neutral", "listening_nod", "thinking_notes", "speaking_normal"],
  },
  bima: {
    key: "bima",
    name: "Bima",
    roleTitle: "Hiring Manager",
    shortLabel: "Bima · Kritis",
    tagline: "Tajam, logis, kejar metrik",
    description:
      "Mengejar angka, tradeoff keputusan, dan bukti teknis langsung dari klaim di CV kamu. Tanpa basa-basi berlebih.",
    badge: "Kritis",
    toneLevel: "sharp",
    requiresConsent: false,
    accentHex: "#0369A1",
    portraitUrl: "/interview-videos/bima-kritis/base.jpg",
    videoBasePath: "/interview-videos/bima-kritis",
    availableClips: ["idle_neutral", "listening_nod", "thinking_notes", "speaking_normal"],
  },
  dian: {
    key: "dian",
    name: "Dian",
    roleTitle: "Team Lead",
    shortLabel: "Dian · Nyebelin",
    tagline: "Sarkas, judes, gampang bosen",
    description:
      "Pewawancara pasif-agresif yang gampang tidak terkesan, suka menyindir jawaban bertele-tele, dan menguji ketenanganmu.",
    badge: "Nyebelin",
    toneLevel: "sarcastic",
    requiresConsent: false,
    accentHex: "#B45309",
    portraitUrl: "/interview-videos/dian-nyebelin/base.jpg",
    videoBasePath: "/interview-videos/dian-nyebelin",
    availableClips: [
      "idle_neutral",
      "listening_nod",
      "thinking_notes",
      "speaking_normal",
      "speaking_annoyed",
    ],
  },
  raka: {
    key: "raka",
    name: "Raka",
    roleTitle: "Direktur · Stress Test",
    shortLabel: "Raka · Brutal",
    tagline: "Galak, kasar, mental stress-test",
    description:
      "Mode opt-in tekanan tinggi. Marah-marah, blak-blakan, dan pakai bahasa kasar untuk mengkritik jawaban dangkal (tanpa SARA/ancaman).",
    badge: "Brutal 18+",
    toneLevel: "brutal",
    requiresConsent: true,
    accentHex: "#BE123C",
    portraitUrl: "/interview-videos/raka-brutal/base.jpg",
    videoBasePath: "/interview-videos/raka-brutal",
    availableClips: [
      "idle_neutral",
      "listening_nod",
      "thinking_notes",
      "speaking_normal",
      "speaking_annoyed",
      "speaking_angry",
    ],
  },
};

export const INTERVIEW_PERSONA_UI_LIST: readonly InterviewPersonaUiMeta[] = [
  INTERVIEW_PERSONA_UI.rina,
  INTERVIEW_PERSONA_UI.bima,
  INTERVIEW_PERSONA_UI.dian,
  INTERVIEW_PERSONA_UI.raka,
];

export function resolveUiClipUrl(
  persona: InterviewPersonaUiMeta,
  clip: InterviewClipKey,
): string | null {
  if (persona.availableClips.length === 0) {
    return null;
  }
  if (persona.availableClips.includes(clip)) {
    return `${persona.videoBasePath}/${clip}.mp4`;
  }
  if (
    (clip === "speaking_angry" ||
      clip === "speaking_annoyed" ||
      clip === "reaction_facepalm" ||
      clip === "reaction_mock_laugh") &&
    persona.availableClips.includes("speaking_annoyed")
  ) {
    return `${persona.videoBasePath}/speaking_annoyed.mp4`;
  }
  if (persona.availableClips.includes("speaking_normal")) {
    return `${persona.videoBasePath}/speaking_normal.mp4`;
  }
  return `${persona.videoBasePath}/idle_neutral.mp4`;
}
