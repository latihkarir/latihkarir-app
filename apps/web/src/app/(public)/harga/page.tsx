import { permanentRedirect } from "next/navigation";

export default function LegacyHargaRedirect() {
  permanentRedirect("/pricing");
}
