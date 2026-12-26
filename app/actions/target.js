"use server";

import { supabase } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { requireHunter } from "@/lib/auth/requireHunter";
import {
  CAPTURE_REWARD,
  REFRESH_COOLDOWN_MILLISECONDS,
  REFRESH_COOLDOWN_MINUTES,
} from "@/lib/constants";
import { insertCapture } from "@/lib/data/captures";
import { checkPlayerCode, getCurrentScore, incrementScore } from "@/lib/data/players";
import {
  addNewTargets,
  getHunterTargetIds,
  getTargetProfiles,
  loadPossibleTargets,
  replaceCapturedTarget,
  saveTargetIds,
} from "@/lib/data/targets";
import { throwOnError } from "@/lib/errors/dbErrors";

// Load capture data
export async function loadCaptures(conventionId) {
  await requireAdmin();

  const { data: captures, error } = await supabase
    .from("captures")
    .select("*")
    .eq("convention_id", conventionId);

  if (error) {
    console.error("Supabase Query Error:", error);
  }

  return captures;
}

/* Fill the open slots in the hunter's target list. Never removes targets, so it needs no cooldown.
   Returns the updated targets and how many were added */
export async function fillTargetList(conventionId, hunterId) {
  await requireHunter(hunterId, conventionId);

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
  await requireHunter(hunterId, conventionId);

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

// Postgres error code for a row that a unique index refuses
const UNIQUE_VIOLATION = "23505";

/* Check the target's code, log the capture, award its points and replace the target.
   Returns the updated target list, or { wrongCode: true } if the code doesn't match.
   A repeated capture gives no points and sets alreadyCaptured. */
export async function performCapture(conventionId, hunterId, targetId, code) {
  await requireHunter(hunterId, conventionId);

  if (hunterId === targetId || !(await checkPlayerCode(conventionId, targetId, code))) {
    return { wrongCode: true };
  }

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
