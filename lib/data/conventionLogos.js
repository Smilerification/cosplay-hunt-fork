import { supabase } from "@/lib/supabase/server";
import { loadConvention } from "@/lib/data/conventions";
import { isNonEmptyFile } from "@/lib/forms/formFields";

// Server only, and without any login check. Keep these out of "use server"
// files: everything exported there can be called by anyone.

export async function createConventionLogo(conventionId, logo) {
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

export async function updateConventionLogo(conventionId, logo) {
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

export async function deleteConventionLogo(conventionId) {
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
