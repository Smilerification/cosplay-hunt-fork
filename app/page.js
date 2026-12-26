import { cookies } from "next/headers";
import CosplayHunt from "./components/CosplayHunt";
import { getCurrentConvention } from "@/lib/data/conventions";
import { loadPlayerFromUid } from "@/lib/data/players";
import { readHunterSession } from "@/lib/auth/hunterSession";

// Load the convention on every visit. Without this, a build without a current
// convention saves "No Convention found" as a fixed page until the next deploy
export const dynamic = "force-dynamic";

export default async function Page() {
  let conventionData = await getCurrentConvention();
  let hunterData = null;

  if (conventionData) {
    const cookieStore = await cookies();
    const session = readHunterSession(cookieStore);

    if (session && session.cid === String(conventionData.id)) {
      hunterData = await loadPlayerFromUid(session.uid);
    }

    return (
      <CosplayHunt
        convention={conventionData}
        hunter={hunterData}
        serverNow={Date.now()}
      />
    );
  } else {
    return <div>No Convention found</div>;
  }
}