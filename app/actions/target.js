"use server";

import {
  approvalStatuses,
  CAPTURE_REWARD,
  NR_TARGETS,
  REFRESH_COOLDOWN_MILLISECONDS,
  REFRESH_COOLDOWN_MINUTES,
} from "@/lib/constants";
import { getPhotoRoute } from "@/lib/getPhotoUrl";
import { supabase } from "@/lib/supabaseServer";
import { stringFromTargetList, targetListFromString } from "@/lib/targetList";

// Load capture data
export async function loadCaptures(conventionId) {
  const { data: captures, error } = await supabase
    .from("captures")
    .select("*")
    .eq("convention_id", conventionId);

  if (error) {
    console.error("Supabase Query Error:", error);
  }

  return captures;
}

// Remove capture data
export async function removeCaptures(conventionId) {
  const { error } = await supabase
    .from("captures")
    .delete()
    .eq("convention_id", conventionId);

  if (error) {
    console.error("Failed to delete captures:", error.message);
  }
  return error
}

// Log a failed query and stop, so it can't pass for an empty result or a successful save
function throwOnError(error, message) {
  if (!error) return;
  console.error(`${message}:`, error);
  throw new Error(message);
}

/* Get the UIDs of all fellow hunters that can be a target and aren't captured yet */
async function loadPossibleTargets(conventionId, hunterId) {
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
async function saveTargetIds(conventionId, hunterId, targetIds) {
  const { error } = await supabase
    .from("players")
    .update({ targets: stringFromTargetList(targetIds) })
    .eq("convention_id", conventionId)
    .eq("app_uid", hunterId);

  throwOnError(error, "Could not save the target list");
}

/* Returns the list with its open slots filled at random, as far as there are possible targets left.
   Picks all new targets at once: one by one takes several queries per target, which made joining slow */
function addNewTargets(targetIds, possibleTargets) {
  const filled = [...targetIds];
  const available = possibleTargets.filter((id) => !filled.includes(id));

  while (filled.length < NR_TARGETS && available.length > 0) {
    const index = Math.floor(Math.random() * available.length);
    filled.push(...available.splice(index, 1));
  }

  return filled;
}

/* Fill the open slots in the hunter's target list. Never removes targets, so it needs no cooldown.
   Returns the updated targets and how many were added */
export async function fillTargetList(conventionId, hunterId) {
  const [currentTargets, possibleTargets] = await Promise.all([
    getHunterTargetIds(conventionId, hunterId),
    loadPossibleTargets(conventionId, hunterId),
  ]);
  const newTargets = addNewTargets(currentTargets, possibleTargets);
  const added = newTargets.length - currentTargets.length;

  if (added > 0) {
    await saveTargetIds(conventionId, hunterId, newTargets);
  }

  return { targets: await getTargetProfiles(conventionId, hunterId), added };
}

/* Replace the hunter's whole target list, at most once per cooldown.
   Returns { ok: true, targets, lastRefresh }, or { ok: false, error, lastRefresh } during the cooldown */
export async function refreshTargets(conventionId, hunterId) {
  const now = Date.now();
  const lastRefresh = new Date(now).toISOString();
  const cooldownStart = new Date(now - REFRESH_COOLDOWN_MILLISECONDS).toISOString();

  // Check and start the cooldown in one query, so two requests at once can't both pass
  const { data: refreshed, error } = await supabase
    .from("players")
    .update({ last_refresh: lastRefresh })
    .eq("convention_id", conventionId)
    .eq("app_uid", hunterId)
    .or(`last_refresh.is.null,last_refresh.lte."${cooldownStart}"`)
    .select("app_uid");

  throwOnError(error, "Could not start the refresh");

  if (refreshed.length === 0) {
    return refreshRefused(conventionId, hunterId);
  }

  try {
    const possibleTargets = await loadPossibleTargets(conventionId, hunterId);
    await saveTargetIds(conventionId, hunterId, addNewTargets([], possibleTargets));
  } catch (err) {
    // The old list is still in place, so let the hunter try again right away
    await cancelCooldown(conventionId, hunterId);
    throw err;
  }

  return { ok: true, targets: await getTargetProfiles(conventionId, hunterId), lastRefresh };
}

async function cancelCooldown(conventionId, hunterId) {
  const { error } = await supabase
    .from("players")
    .update({ last_refresh: null })
    .eq("convention_id", conventionId)
    .eq("app_uid", hunterId);

  if (error) {
    console.error("Could not cancel the refresh cooldown:", error);
  }
}

async function refreshRefused(conventionId, hunterId) {
  const { data: hunter, error } = await supabase
    .from("players")
    .select("last_refresh")
    .eq("convention_id", conventionId)
    .eq("app_uid", hunterId)
    .maybeSingle();

  if (error || !hunter?.last_refresh) {
    console.error("[refreshTargets] Hunter not found:", error);
    throw new Error("Could not refresh targets");
  }

  return {
    ok: false,
    error: `You can only refresh once every ${REFRESH_COOLDOWN_MINUTES} minutes.`,
    lastRefresh: hunter.last_refresh,
  };
}

/* Returns the player-visible data for the targets of a given hunter */
export async function getTargetProfiles(conventionId, hunterId) {
  const targetIds = await getHunterTargetIds(conventionId, hunterId);
  let ret = (
    await Promise.all(targetIds.map(async (id) => await getTargetInformation(id, conventionId, hunterId)))
  ).filter(Boolean)
  return ret;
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

// Returns only what a hunter is allowed to know about one of their targets —
// never the full player row (no code, no contact, no invisible/approved
// flags, no raw storage key). Photos are exposed as a stable link to
// /c/[conventionId]/player/[playerUid]/photo, which resolves the actual
// signed URL server-side, on demand, the first (and only) time it's
// requested — we never call createSignedUrl ourselves here.
// ----------------------------------------------------
// PLAYER ACCESS (Public / Shielded)
// ----------------------------------------------------
export async function getTargetInformation(targetId, conventionId) {
  // TODO: validate that (hunterId, targetId) is an active hunter/target pair
  // for this convention before returning anything — right now any target ID
  // is resolved unconditionally.
  return fetchPlayerRecord(
    conventionId,
    targetId,
    "app_uid, character, series, description, name"
  );
}

// ----------------------------------------------------
// ADMIN ACCESS (Full Data)
// ----------------------------------------------------
export async function getAdminPlayerProfile(conventionId, playerId) {
  // MUST verify admin session / permissions here before returning sensitive data
  // e.g., await assertAdmin(conventionId);

  return fetchPlayerRecord(conventionId, playerId, "*");
}

export async function checkPlayerCode(conventionId, targetId, code) {
  const { data: matches, error } = await supabase
    .from("players")
    .select("*")
    .eq("convention_id", conventionId)
    .eq("app_uid", targetId)
    .eq("code", code);

  // Don't report a failed check as a wrong code
  if (error) {
    console.error("Failed to check player code:", error);
    throw new Error("Failed to check player code");
  }

  const isValid = matches?.length > 0;

  return isValid;
}

async function getCurrentScore(conventionId, hunterId) {
  return new Promise(async (resolve) => {
    const { data } = await supabase
      .from("players")
      .select("score")
      .eq("convention_id", conventionId)
      .eq("app_uid", hunterId)
      .single();
    resolve(data?.score)
  })
}

async function incrementScore(conventionId, hunterId, value) {
  return new Promise(async (resolve) => {
    const currentScore = await getCurrentScore(conventionId, hunterId);
    const newScore = currentScore + value;
    await supabase
      .from("players")
      .update({ "score": newScore })
      .eq("convention_id", conventionId)
      .eq("app_uid", hunterId);
    resolve(newScore);
  })

}

// Postgres error code for a row that a unique index refuses
const UNIQUE_VIOLATION = "23505";

/* Log a capture, award its points and replace the target, returning the updated target list.
   A repeated capture gives no points and sets alreadyCaptured. */
export async function performCapture(conventionId, hunterId, targetId) {
  // 1. Log the capture. The unique index on captures refuses duplicates, also from a second tab or device
  const insertError = await insertCapture(conventionId, hunterId, targetId);
  const alreadyCaptured = insertError?.code === UNIQUE_VIOLATION;

  if (insertError && !alreadyCaptured) {
    console.error("[performCapture] Could not insert capture:", insertError);
    return { error: insertError };
  }

  // 2. Award the points first: a retry is refused as a duplicate, so they can't be added later
  const score = alreadyCaptured
    ? await getCurrentScore(conventionId, hunterId)
    : await incrementScore(conventionId, hunterId, CAPTURE_REWARD);

  // 3. Replace the target. Also for a duplicate, in case this step failed the first time
  await replaceCapturedTarget(conventionId, hunterId, targetId);

  return {
    alreadyCaptured,
    score,
    targets: await getTargetProfiles(conventionId, hunterId),
  };
}

/* Remove a captured target from the hunter's list and fill the open slot */
async function replaceCapturedTarget(conventionId, hunterId, targetId) {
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

/* Given a hunter, target and a convention, insert a capture pair into the captures table */
export async function insertCapture(conventionId, hunterId, targetId) {
  const newRow = {
    // Database fields
    convention_id: conventionId,
    hunter_id: hunterId,
    target_id: targetId,
    capture_time: new Date().toISOString(),
    score: CAPTURE_REWARD
  }

  const { error } = await supabase.from("captures").insert(newRow);
  return error
}

/* Get the UIDs of the targets the hunter has captured */
async function getHunterCaptureIds(conventionId, hunterId) {
  const { data: captures, error } = await supabase
    .from("captures")
    .select("target_id")
    .eq("convention_id", conventionId)
    .eq("hunter_id", hunterId);

  throwOnError(error, "Could not load the hunter's captures");

  return captures.map((capture) => capture.target_id);
}
