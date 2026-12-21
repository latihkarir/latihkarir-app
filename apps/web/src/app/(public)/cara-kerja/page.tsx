import { permanentRedirect } from "next/navigation";

export default function LegacyCaraKerjaRedirect() {
  permanentRedirect("/how-it-works");
}
