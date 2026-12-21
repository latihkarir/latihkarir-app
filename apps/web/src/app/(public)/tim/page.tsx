import { permanentRedirect } from "next/navigation";

export default function LegacyTimRedirect() {
  permanentRedirect("/team");
}
