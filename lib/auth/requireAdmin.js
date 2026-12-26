import { cookies } from "next/headers";
import { supabase } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/auth/adminSession";

/**
 * Stops anyone who isn't logged in as an Admin. Every server action that is
 * meant for Admins must call this first: anyone can call a server action
 * directly, whether or not the page that uses it asks for a login.
 */
export async function requireAdmin() {
    if (!(await isAdminRequest(await cookies(), supabase))) {
        throw new Error("Admin login required.");
    }
}
