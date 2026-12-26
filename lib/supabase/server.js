import { createClient } from "@supabase/supabase-js";

// Server only. Uses the service_role key, which bypasses all RLS policies, so
// check who is asking before reading or changing data (see requireAdmin and
// requireHunter). Never import this in a client component.
export const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
