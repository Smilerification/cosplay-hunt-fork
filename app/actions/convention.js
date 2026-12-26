"use server";
import { supabase } from "@/lib/supabaseServer";
import { randomUUID } from "crypto";
import { removeCaptures, removePlayers } from "@/lib/playerData";
import { requireAdmin } from "@/lib/requireAdmin";
import { zonedDateTimeToUtcIso } from "@/lib/convertTime";
import { getTrimmedString, isNonEmptyFile } from "@/lib/formFields";
import { logDbError } from "@/lib/logDbError";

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

// Create convention data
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
    throw err;
  }
}

async function createConventionLogo(conventionId, logo) {
  try {
    if (!isNonEmptyFile(logo)) {
      return null;
    }

    const extension = logo.name.split(".").pop()?.toLowerCase() || "jpg";
    const logoPath = `${conventionId}.${extension}`;

    const arrayBuffer = await logo.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { data, error: uploadError } = await supabase.storage
      .from("convention-logos")
      .upload(logoPath, buffer, {
        contentType: logo.type,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error(`❌ [createConventionLogo] Photo Upload Failed:`, uploadError);
      throw new Error("Could not upload photo.");
    }

    return logoPath;
  } finally {
  }
}

// Update convention data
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
    throw err;
  }
}

async function updateConventionLogo(conventionId, logo) {
  try {
    if (!conventionId) {
      throw new Error("Convention ID is required.");
    }

    if (!isNonEmptyFile(logo)) {
      return null;
    }

    // 1. Check if a logo path already exists for this convention ID
    const existingConvention = await loadConvention(conventionId);
    if (!existingConvention) {
      throw new Error(`Convention not found: ${conventionId}`);
    }

    // 2. Delete the existing logo first if one exists
    if (existingConvention.logo_url) {
      const deleteError = await deleteConventionLogo(conventionId);
      if (deleteError) {
        console.error(`❌ [updateConventionLogo] Failed deleting old logo:`, deleteError);
        throw new Error("Could not delete existing convention logo.");
      }
    }

    // 3. Upload the new logo
    const newLogoPath = await createConventionLogo(conventionId, logo);

    // 4. Update logo_url in the database
    const { error: updateError } = await supabase
      .from("conventions")
      .update({ logo_url: newLogoPath })
      .eq("id", conventionId);

    if (updateError) {
      console.error(`❌ [updateConventionLogo] DB Update Failed:`, updateError);
      throw new Error("Could not update convention logo_url.");
    }

    return newLogoPath;
  } finally {
  }
}

// Remove convention data
export async function removeConventionLogo(conventionId) {
  await requireAdmin();
  return deleteConventionLogo(conventionId);
}

async function deleteConventionLogo(conventionId) {
  try {
    const convention = await loadConvention(conventionId);

    if (!convention || !convention.logo_url) {
      return;
    }

    const { data: storageData, error } = await supabase.storage
      .from("convention-logos")
      .remove([convention.logo_url]);

    await removeConventionLogoPath(conventionId);

    if (error) {
      console.error(`❌ [removeConventionLogo] Failed to delete convention logo from storage:`, error.message);
    }

    return error;
  } finally {
  }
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

async function removeConventionLogoPath(conventionId) {
  const { data, error } = await supabase
    .from("conventions")
    .update({ logo_url: null })
    .eq("id", conventionId)
    .select();

  if (error) {
    console.error(`❌ [removeConventionLogoPath] DB Update Failed:`, error);
    throw new Error(error.message);
  }
  return data;
}

// Load convention data. Conventions are public, so these need no login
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

export async function getCurrentConvention() {
  const now = new Date().toISOString();

  const { data: convention, error } = await supabase
    .from("conventions")
    .select("*")
    .order("start_date", { ascending: true })
    .gt("end_date", now)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error(`❌ [getCurrentConvention] Error fetching current convention:`, error);
    return null;
  }

  return convention;
}

export async function loadConvention(conventionId) {
  if (!conventionId) {
    return null;
  }

  try {
    const { data, error } = await supabase
      .from("conventions")
      .select("*")
      .eq("id", conventionId);

    if (error) {
      logDbError("[loadConvention] Supabase Query Error", error);
      return null;
    }

    if (!data || data.length === 0) {
      return null;
    }

    return data[0];
  } catch (err) {
    console.error("❌ [loadConvention] Unexpected error during execution:", err);
    return null;
  }
}