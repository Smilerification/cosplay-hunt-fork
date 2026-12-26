"use server"

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { supabase } from "@/lib/supabase/server";
import { targetListFromString } from "@/lib/data/targetList";
import { getTargetProfiles } from "@/lib/data/targets";
import { readHunterSession } from "@/lib/auth/hunterSession";
import HunterPage from "./components/HunterPage";
import HunterProfileClosed from "./components/HunterProfileClosed";

export default async function Page({ params }) {
  const { conventionId, playerUid } = await params;

  // Before returning the page, we first check if the player and convention passed in the URL make sense

  // Get the cookie assigned to the device, this should hold the unique hunter ID, and is 
  // used to validate if the player requesting is the owner of the profile in the URL
  const cookieStore = await cookies();
  const session = readHunterSession(cookieStore);

  // Not logged in (anymore), e.g. after the nightly logout
  if (!session) {
    redirect("/");
  }

  // The URL does not match the player's own cookie.
  if (session.uid !== playerUid || session.cid !== conventionId) {
    notFound();
  }

  // After validating that user indeed is the owner of that profile, check if it exists
  const { data: hunter, error } = await supabase
    .from("players")
    .select("*")
    .eq("convention_id", conventionId)
    .eq("app_uid", playerUid)
    .single();

  if (error || !hunter) {
    notFound();
  }

  // Check if the passed convention is still valid AND ongoing
  const { data: convention } = await supabase
    .from("conventions")
    .select("*")
    .eq("id", conventionId)
    .single();

  // The convention in URL is not a valid convention
  if (convention.id !== conventionId) {
    notFound();
  }
  // The convention in URL valid, but is over already
  if (new Date(convention.end_date) < new Date()) {
    return <HunterProfileClosed
      hunter={hunter}
    />
  }

  let targetProfiles = [];
  if (hunter?.targets) {
    targetProfiles = await getTargetProfiles(convention.id, hunter.app_uid);
  }

  return <HunterPage
    hunter={hunter}
    convention={convention}
    targets={targetProfiles}
  />
}