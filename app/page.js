import { cookies } from "next/headers";
import CosplayHunt from "./components/CosplayHunt";
import { getCurrentConvention } from "@/lib/data/conventions";
import { loadPlayerFromUid } from "@/lib/data/players";
import { readHunterSession } from "@/lib/auth/hunterSession";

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