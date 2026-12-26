import { supabase } from "@/lib/supabase/server";
import { CAPTURE_REWARD } from "@/lib/constants";
import { throwOnError } from "@/lib/errors/dbErrors";

// Server only, and without any login check. Keep these out of "use server"
// files: everything exported there can be called by anyone.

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
export async function getHunterCaptureIds(conventionId, hunterId) {
  const { data: captures, error } = await supabase
    .from("captures")
    .select("target_id")
    .eq("convention_id", conventionId)
    .eq("hunter_id", hunterId);

  throwOnError(error, "Could not load the hunter's captures");

  return captures.map((capture) => capture.target_id);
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
