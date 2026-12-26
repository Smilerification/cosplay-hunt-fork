"use server";

import { randomUUID } from "crypto";
import { supabase } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { removeCaptures } from "@/lib/data/captures";
import {
  createConventionLogo,
  deleteConventionLogo,
  updateConventionLogo,
} from "@/lib/data/conventionLogos";
import { removePlayers } from "@/lib/data/players";
import { logDbError } from "@/lib/errors/dbErrors";
import { toActionFailure } from "@/lib/errors/userFacingError";
import { zonedDateTimeToUtcIso } from "@/lib/format/convertTime";
import { getTrimmedString } from "@/lib/forms/formFields";

// The fields of the convention form, both when creating and when editing
function readConventionFields(formData) {
  return {
    name: getTrimmedString(formData, "name"),
    theme: getTrimmedString(formData, "theme"),
    venue: getTrimmedString(formData, "venue"),
    address: getTrimmedString(formData, "address"),
    stand_location: getTrimmedString(formData, "stand_location"),
    start_date: zonedDateTimeToUtcIso(getTrimmedString(formData, "start_date")),
    end_date: zonedDateTimeToUtcIso(getTrimmedString(formData, "end_date")),
  };
}

// Create convention data. Returns { ok: false, error } for expected failures
export async function createConvention(formData) {
  try {
    await requireAdmin();

    const conventionFields = readConventionFields(formData);

    if (!conventionFields.start_date || !conventionFields.end_date) {
      throw new Error("Start and end dates are required.");
    }

    const conventionId = randomUUID();

    const logoPath = await createConventionLogo(conventionId, formData.get("logo"));

    const newRow = {
      id: conventionId,
      ...conventionFields,
      logo_url: logoPath,
      created_at: new Date().toISOString(),
    };

    const { error } = await supabase.from("conventions").insert(newRow);

    if (error) {
      logDbError("[createConvention] DB Insert Failed", error);
      throw new Error("Could not create convention.");
    }
  } catch (err) {
    console.error(`❌ [createConvention] Aborted with error:`, err.message);
    return toActionFailure(err);
  }
}

// Update convention data. Returns { ok: false, error } for expected failures
export async function updateConvention(conventionId, formData) {
  try {
    await requireAdmin();

    const updates = readConventionFields(formData);

    const logoPath = await updateConventionLogo(conventionId, formData.get("logo"));
    if (logoPath) {
      updates.logo_url = logoPath;
    }

    const { data, error } = await supabase
      .from("conventions")
      .update(updates)
      .eq("id", conventionId)
      .select();

    if (error) {
      logDbError("[updateConvention] DB Update Failed", error);
      throw new Error("Could not update convention.");
    }

  } catch (err) {
    console.error(`❌ [updateConvention] Error during updateConvention:`, err.message);
    return toActionFailure(err);
  }
}

// Remove convention data
export async function removeConventionLogo(conventionId) {
  await requireAdmin();
  return deleteConventionLogo(conventionId);
}

export async function removeConvention(conventionId) {
  await requireAdmin();

  try {
    // 0. Remove convention logo from storage first
    await deleteConventionLogo(conventionId);

    // 1. Delete related captures first (foreign key dependency)
    const capturesError = await removeCaptures(conventionId);
    if (capturesError) {
      console.error(`❌ [removeConvention] Failed to delete related captures:`, capturesError.message || capturesError);
      return capturesError;
    }

    // 2. Delete related players next (which also clears player photos)
    const playersError = await removePlayers(conventionId);
    if (playersError) {
      console.error(`❌ [removeConvention] Failed to delete related players:`, playersError.message || playersError);
      return playersError;
    }

    // 3. Finally, delete the convention itself from the database
    const { error } = await supabase
      .from("conventions")
      .delete()
      .eq("id", conventionId);

    if (error) {
      console.error(`❌ [removeConvention] Failed to delete convention:`, error.message);
    }
    return error;
  } finally {
  }
}

// Load convention data. Conventions are public, so this needs no login
export async function loadConventions() {
  const { data, error } = await supabase
    .from("conventions")
    .select("id, name, start_date, end_date")
    .order("start_date", { ascending: true });

  if (error) {
    console.error(`❌ [loadConventions] Error:`, error);
  }
  return data;
}
