"use server";
import { supabase } from "@/lib/supabaseServer";
import { randomUUID } from "crypto";
import { removeCaptures } from "./target";
import { removePlayers } from "./player";
import { zonedDateTimeToUtcIso } from "@/lib/convertTime";

// Create convention data
export async function createConvention(formData) {
  try {
    // Required fields
    const name = formData.get("name");
    const venue = formData.get("venue");
    const rawStartDate = formData.get("start_date")?.toString() || "";
    const rawEndDate = formData.get("end_date")?.toString() || "";

    const start_date = zonedDateTimeToUtcIso(rawStartDate);
    const end_date = zonedDateTimeToUtcIso(rawEndDate);

    if (!start_date || !end_date) {
      throw new Error("Start and end dates are required.");
    }

    // Optional fields
    const theme = formData.get("theme");
    const address = formData.get("address");
    const stand_location = formData.get("stand_location");
    const logo = formData.get("logo");

    const conventionId = randomUUID();

    const logoPath = await createConventionLogo(conventionId, logo);

    const newRow = {
      id: conventionId,
      name: name?.toString().trim() || "",
      theme: theme?.toString().trim() || "",
      logo_url: logoPath,
      start_date,
      end_date,
      created_at: new Date().toISOString(),
      venue: venue?.toString().trim() || "",
      address: address?.toString().trim() || "",
      stand_location: stand_location?.toString().trim() || "",
    };

    const { error } = await supabase.from("conventions").insert(newRow);

    if (error) {
      console.error(`❌ [createConvention] DB Insert Failed:`, {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      throw new Error("Could not create convention.");
    }
  } catch (err) {
    console.error(`❌ [createConvention] Aborted with error:`, err.message);
    throw err;
  }
}

async function createConventionLogo(conventionId, logo) {
  try {
    if (!(logo instanceof File) || logo.size === 0) {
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
    // Required fields
    const name = formData.get("name");
    const venue = formData.get("venue");
    const rawStartDate = formData.get("start_date")?.toString() || "";
    const rawEndDate = formData.get("end_date")?.toString() || "";

    const start_date = zonedDateTimeToUtcIso(rawStartDate);
    const end_date = zonedDateTimeToUtcIso(rawEndDate);

    // Optional fields
    const theme = formData.get("theme");
    const address = formData.get("address");
    const stand_location = formData.get("stand_location");
    const logo = formData.get("logo");

    const updates = {
      name: name?.toString().trim() || "",
      start_date,
      end_date,
      theme: theme?.toString().trim() || "",
      venue: venue?.toString().trim() || "",
      address: address?.toString().trim() || "",
      stand_location: stand_location?.toString().trim() || "",
    };

    const logoPath = await updateConventionLogo(conventionId, logo);
    if (logoPath) {
      updates.logo_url = logoPath;
    }

    const { data, error } = await supabase
      .from("conventions")
      .update(updates)
      .eq("id", conventionId)
      .select();

    if (error) {
      console.error(`❌ [updateConvention] DB Update Failed:`, {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      throw new Error("Could not update convention.");
    }

  } catch (err) {
    console.error(`❌ [updateConvention] Error during updateConvention:`, err.message);
    throw err;
  }
}

export async function updateConventionLogo(conventionId, logo) {
  try {
    if (!conventionId) {
      throw new Error("Convention ID is required.");
    }

    if (!(logo instanceof File) || logo.size === 0) {
      return null;
    }

    // 1. Check if a logo path already exists for this convention ID
    const existingConvention = await loadConvention(conventionId);
    if (!existingConvention) {
      throw new Error(`Convention not found: ${conventionId}`);
    }

    // 2. Delete the existing logo first if one exists
    if (existingConvention.logo_url) {
      const deleteError = await removeConventionLogo(conventionId);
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
  try {
    // 0. Remove convention logo from storage first
    await removeConventionLogo(conventionId);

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

export async function removeConventionLogoPath(conventionId) {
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

// Load convention data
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
      console.error(`❌ [loadConvention] Supabase Query Error:`, {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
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