import { supabase } from "@/lib/supabase/server";
import { loadConvention } from "@/lib/data/conventions";
import { MAX_PHOTO_BYTES, MAX_PHOTO_MB } from "@/lib/constants";
import { UserFacingError } from "@/lib/errors/userFacingError";
import { isNonEmptyFile } from "@/lib/forms/formFields";
import { detectPhotoFormat } from "@/lib/photos/photoFormat";

// Server only, and without any login check. Keep these out of "use server"
// files: everything exported there can be called by anyone.

export async function createConventionLogo(conventionId, logo) {
  try {
    if (!isNonEmptyFile(logo)) {
      return null;
    }

    if (logo.size > MAX_PHOTO_BYTES) {
      throw new UserFacingError(`This logo is too large. The maximum size is ${MAX_PHOTO_MB} MB.`);
    }

    const arrayBuffer = await logo.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const format = detectPhotoFormat(buffer, { allowPng: true });
    if (!format) {
      throw new UserFacingError("This logo could not be read. Please use a JPG, PNG or WebP image.");
    }

    // Every upload gets its own path, so a replaced logo is never served from cache
    const logoPath = `${conventionId}-${Date.now()}.${format.extension}`;

    const { data, error: uploadError } = await supabase.storage
      .from("convention-logos")
      .upload(logoPath, buffer, {
        contentType: format.contentType,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error(`❌ [createConventionLogo] Photo Upload Failed:`, uploadError);
      throw new UserFacingError("Could not upload the logo.");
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

    // 2. Upload the new logo first, so that a rejected one leaves the current logo in place
    const newLogoPath = await createConventionLogo(conventionId, logo);

    // 3. Update logo_url in the database
    const { error: updateError } = await supabase
      .from("conventions")
      .update({ logo_url: newLogoPath })
      .eq("id", conventionId);

    if (updateError) {
      console.error(`❌ [updateConventionLogo] DB Update Failed:`, updateError);
      await removeLogoFile(newLogoPath);
      throw new UserFacingError("Could not save the new logo.");
    }

    // 4. Delete the old logo. A failed delete only leaves an unused file behind
    if (existingConvention.logo_url) {
      await removeLogoFile(existingConvention.logo_url);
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

    const error = await removeLogoFile(convention.logo_url);

    await removeConventionLogoPath(conventionId);

    return error;
  } finally {
  }
}

async function removeLogoFile(logoPath) {
  const { error } = await supabase.storage
    .from("convention-logos")
    .remove([logoPath]);

  if (error) {
    console.error(`❌ [removeLogoFile] Failed to delete convention logo from storage:`, error.message);
  }

  return error;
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
