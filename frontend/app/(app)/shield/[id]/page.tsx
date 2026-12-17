import { Suspense } from "react";

import { FamilyGate } from "@/components/FamilyGate";
import { CallScreen } from "@/screens/CallScreen";

/** The call id is only known per request, so it streams in behind Suspense. */
export default function CallPage({ params }: PageProps<"/shield/[id]">) {
  return (
    <FamilyGate>
      <Suspense fallback={<p className="text-text-500">Loading…</p>}>
        <Call params={params} />
      </Suspense>
    </FamilyGate>
  );
}

async function Call({ params }: { params: PageProps<"/shield/[id]">["params"] }) {
  const { id } = await params;
  return <CallScreen id={id} />;
}
