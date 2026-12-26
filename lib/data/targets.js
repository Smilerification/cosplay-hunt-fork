import { supabase } from "@/lib/supabase/server";
import { requireHunter } from "@/lib/auth/requireHunter";
import { approvalStatuses, NR_TARGETS } from "@/lib/constants";
import { getHunterCaptureIds } from "@/lib/data/captures";
import { stringFromTargetList, targetListFromString } from "@/lib/data/targetList";
import { throwOnError } from "@/lib/errors/dbErrors";
import { getPhotoRoute } from "@/lib/photos/photoUrls";

// Server only, and without any login check, except getTargetProfiles. Keep these
// out of "use server" files: everything exported there can be called by anyone.

/* Get the UIDs of all fellow hunters that can be a target and aren't captured yet */
export async function loadPossibleTargets(conventionId, hunterId) {
  const [capturedTargets, { data: candidates, error }] = await Promise.all([
    getHunterCaptureIds(conventionId, hunterId),
    supabase
      .from("players")
      .select("app_uid")
      .eq("convention_id", conventionId)
      .eq("invisible", false)
      .eq("approved", approvalStatuses.APPROVED)
      .neq("app_uid", hunterId),
  ]);

  throwOnError(error, "Could not load possible targets");

  const captured = new Set(capturedTargets);
  return candidates.map((player) => player.app_uid).filter((id) => !captured.has(id));
}

/* Get the hunters current target list */
export async function getHunterTargetIds(conventionId, hunterId) {
  const { data: hunter, error } = await supabase
    .from("players")
    .select("targets")
    .eq("convention_id", conventionId)
    .eq("app_uid", hunterId)
    .maybeSingle();

  throwOnError(error, "Could not load the target list");

  return targetListFromString(hunter?.targets);
}

/* Save the hunters target list */
export async function saveTargetIds(conventionId, hunterId, targetIds) {
  const { error } = await supabase
    .from("players")
    .update({ targets: stringFromTargetList(targetIds) })
    .eq("convention_id", conventionId)
    .eq("app_uid", hunterId);

  throwOnError(error, "Could not save the target list");
}

/* Returns the list with its open slots filled at random, as far as there are possible targets left.
   Picks all new targets at once: one by one takes several queries per target, which made joining slow */
export function addNewTargets(targetIds, possibleTargets) {
  const filled = [...targetIds];
  const available = possibleTargets.filter((id) => !filled.includes(id));

  while (filled.length < NR_TARGETS && available.length > 0) {
    const index = Math.floor(Math.random() * available.length);
    filled.push(...available.splice(index, 1));
  }

  return filled;
}

/* Remove a captured target from the hunter's list and fill the open slot */
export async function replaceCapturedTarget(conventionId, hunterId, targetId) {
  const currentTargets = await getHunterTargetIds(conventionId, hunterId);
  if (!currentTargets.includes(targetId)) return;

  let newTargets = currentTargets.filter((id) => id !== targetId);

  try {
    newTargets = addNewTargets(newTargets, await loadPossibleTargets(conventionId, hunterId));
  } catch {
    // Already logged. The slot stays open, so the hunter can request a new target later
  }

  await saveTargetIds(conventionId, hunterId, newTargets);
}

/* Returns the player-visible data for the targets of a given hunter */
export async function getTargetProfiles(conventionId, hunterId) {
  await requireHunter(hunterId, conventionId);

  const targetIds = await getHunterTargetIds(conventionId, hunterId);
  let ret = (
    await Promise.all(targetIds.map((id) => getTargetInformation(id, conventionId)))
  ).filter(Boolean)
  return ret;
}

// Returns only what a hunter is allowed to know about one of their targets —
// never the full player row (no code, no contact, no invisible/approved
// flags, no raw storage key). Photos are exposed as a stable link to
// /c/[conventionId]/player/[playerUid]/photo, which resolves the actual
// signed URL server-side, on demand, the first (and only) time it's
// requested — we never call createSignedUrl ourselves here.
// ----------------------------------------------------
// PLAYER ACCESS (Public / Shielded)
// ----------------------------------------------------
// Not exported, as it doesn't check whose target this is. Use getTargetProfiles.
async function getTargetInformation(targetId, conventionId) {
  return fetchPlayerRecord(
    conventionId,
    targetId,
    "app_uid, character, series, description, name"
  );
}

// Internal base fetcher (not exported as a server action)
async function fetchPlayerRecord(conventionId, playerId, selectFields = "*") {
  const { data, error } = await supabase
    .from("players")
    .select(selectFields)
    .eq("convention_id", conventionId)
    .eq("app_uid", playerId)
    .maybeSingle();

  throwOnError(error, "Could not load the player");
  if (!data) return null;

  return {
    ...data,
    photoUrl: getPhotoRoute(conventionId, data.app_uid),
  };
}
