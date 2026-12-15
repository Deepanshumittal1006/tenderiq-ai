import { TenderProvider } from "@/context/TenderContext";
import { AppShell } from "@/components/AppShell";

export default function HomePage() {
  return (
    <TenderProvider>
      <AppShell />
    </TenderProvider>
  );
}
