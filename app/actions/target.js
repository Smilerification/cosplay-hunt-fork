"use server";

import {
  approvalStatuses,
  CAPTURE_REWARD,
  NR_TARGETS,
  REFRESH_COOLDOWN_MILLISECONDS,
  REFRESH_COOLDOWN_MINUTES,
} from "@/lib/constants";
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

/* Get the UID of a random fellow hunter */
export async function getNewTarget(conventionId, hunterId, currentTargets) {
  // TODO: Implement query that only considers records that are:
  // * not already in the logged captures
  // * not already in the target list of the current hunter
  const captures = await getHunterCaptureIds(conventionId, hunterId)

  if (captures.error) {
    console.error(captures.error)
    // Empty target but nonempty error indicates something went wrong on the backend side
    return { newTarget: undefined, error: captures.error }
  }

  const forbiddenTargets = currentTargets.concat(captures.targets)

  /* Select all hunters not equal to the requesting hunter */
  const { data: candidateTargetIds, findError } = await supabase
    .from("players")
    .select("app_uid")
    .eq("convention_id", conventionId)
    .eq("invisible", false)
    .eq("approved", approvalStatuses.APPROVED)
    .notIn("app_uid", forbiddenTargets)
    .neq("app_uid", hunterId);

  if (findError) {
    // Empty target but nonempty error indicates something went wrong on the backend side
    return { newTarget: undefined, error: findError }
  }

  let candidates = candidateTargetIds ? candidateTargetIds : [];
  let index = Math.floor(Math.random() * candidates.length)
  let target = candidates[index];
  // If there is a target, return it. Otherwise return empty with no error, indicating "No targets left"
  return target ? { newTarget: target.app_uid, error: undefined } : { newTarget: undefined, error: undefined }
}

/* Get the hunters current target list */
export async function getHunterTargetIds(conventionId, hunterId) {
  return new Promise(async (resolve) => {
    /* Select all hunters not equal to the requesting hunter */
    let { data: hunterLine, error } = await supabase
      .from("players")
      .select("*")
      .eq("convention_id", conventionId)
      .eq("app_uid", hunterId)

    if (hunterLine.length > 0) {
      hunterLine = hunterLine[0]
    }
    resolve(targetListFromString(hunterLine?.targets))
  })
}

/* Request a new target */
export async function requestNewTargetAssignment(conventionId, hunterId) {
  const reqId = Math.random().toString(36).substring(2, 9);
  const errorStyle = "color: #ef4444; font-weight: bold; background: #450a0a; padding: 2px 6px; border-radius: 4px;";

  let currentTargets = await getHunterTargetIds(conventionId, hunterId);

  const targetCap = typeof NR_TARGETS !== "undefined" ? NR_TARGETS : 0;
  if (currentTargets.length >= targetCap) {
    return { newTarget: undefined, targets: currentTargets };
  }

  const { newTarget, error } = await getNewTarget(conventionId, hunterId, currentTargets);

  if (!newTarget) {
    return { newTarget: undefined, targets: currentTargets, error };
  }

  currentTargets.push(newTarget);
  let targetListString = stringFromTargetList(currentTargets);

  const updateStartTime = performance.now();

  const { data, updateError } = await supabase
    .from("players")
    .update({ "targets": targetListString })
    .eq("convention_id", conventionId)
    .eq("app_uid", hunterId);

  const updateDuration = (performance.now() - updateStartTime).toFixed(2);

  if (updateError) {
    console.error(`%c[requestNewTargetAssignment:${reqId}] DB Target String Update Failed (${updateDuration}ms):`, errorStyle, updateError);
  }

  const fullProfiles = await getTargetProfiles(conventionId, hunterId);

  return { newTarget: newTarget, targets: fullProfiles, error: updateError };
}

/* Fill the open slots in the hunter's target list. Never removes targets, so it needs no cooldown.
   Picks all new targets at once: one by one takes several queries per target, which made joining slow */
export async function fillTargetList(conventionId, hunterId) {
  const [currentTargets, captures, candidates] = await Promise.all([
    getHunterTargetIds(conventionId, hunterId),
    getHunterCaptureIds(conventionId, hunterId),
    supabase
      .from("players")
      .select("app_uid")
      .eq("convention_id", conventionId)
      .eq("invisible", false)
      .eq("approved", approvalStatuses.APPROVED)
      .neq("app_uid", hunterId),
  ]);

  const readError = captures.error || candidates.error;
  if (readError) {
    console.error("[fillTargetList] Could not load possible targets:", readError);
    return getTargetProfiles(conventionId, hunterId);
  }

  const forbiddenTargets = new Set([...currentTargets, ...captures.targets]);
  const available = candidates.data
    .map((player) => player.app_uid)
    .filter((id) => !forbiddenTargets.has(id));

  const newTargets = [];
  while (currentTargets.length + newTargets.length < NR_TARGETS && available.length > 0) {
    const index = Math.floor(Math.random() * available.length);
    newTargets.push(...available.splice(index, 1));
  }

  if (newTargets.length > 0) {
    const { error } = await supabase
      .from("players")
      .update({ "targets": stringFromTargetList([...currentTargets, ...newTargets]) })
      .eq("convention_id", conventionId)
      .eq("app_uid", hunterId);

    if (error) {
      console.error("[fillTargetList] Could not save targets:", error);
    }
  }

  return getTargetProfiles(conventionId, hunterId);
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
    .update({ targets: "", last_refresh: lastRefresh })
    .eq("convention_id", conventionId)
    .eq("app_uid", hunterId)
    .or(`last_refresh.is.null,last_refresh.lte."${cooldownStart}"`)
    .select("app_uid");

  if (error) {
    console.error("[refreshTargets] Could not start the refresh:", error);
    throw new Error("Could not refresh targets");
  }

  if (refreshed.length === 0) {
    return refreshRefused(conventionId, hunterId);
  }

  return { ok: true, targets: await fillTargetList(conventionId, hunterId), lastRefresh };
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
    .single();

  if (error || !data) return null;

  return {
    ...data,
    photoUrl: `/c/${conventionId}/player/${data.app_uid}/photo`,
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

  const newTargets = currentTargets.filter((id) => id !== targetId);

  if (newTargets.length < NR_TARGETS) {
    const { newTarget } = await getNewTarget(conventionId, hunterId, newTargets);
    if (newTarget) newTargets.push(newTarget);
  }

  const { error } = await supabase
    .from("players")
    .update({ "targets": stringFromTargetList(newTargets) })
    .eq("convention_id", conventionId)
    .eq("app_uid", hunterId);

  if (error) {
    console.error("[replaceCapturedTarget] Could not update targets:", error);
  }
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

/* Get the hunters current target list */
async function getHunterCaptureIds(conventionId, hunterId) {
  return new Promise(async (resolve) => {
    /* Select all hunters not equal to the requesting hunter */
    const { data: captures, error } = await supabase
      .from("captures")
      .select("target_id")
      .eq("convention_id", conventionId)
      .eq("hunter_id", hunterId)
    resolve({ targets: captures?.map((target) => target.target_id), error: error })
  })
}