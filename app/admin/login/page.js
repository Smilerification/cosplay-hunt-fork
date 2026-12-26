"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { LoadingDots } from "@/components/ui/LoadingDots";
import { FormField } from "@/components/ui/FormField";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    router.push("/admin");
  }

  return (
    <div className="mx-auto max-w-sm">
      <p className="eyebrow mb-3">Admin</p>
      <h1 className="mb-8 text-3xl font-bold">Sign in</h1>

      <form onSubmit={handleSubmit} className="card-shell space-y-4">
        <FormField
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          required
        />
        <FormField
          id="password"
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          required
        />

        {error && <p className="text-sm text-flare">{error}</p>}

        <button className="btn-primary w-full" type="submit" disabled={loading}>
          {loading ? <>Signing in<LoadingDots /></> : "Sign in"}
        </button>
      </form>

      <p className="mt-4 text-xs text-parchment/40">
        Admin accounts are created in the Supabase dashboard under
        Authentication → Users — there&rsquo;s no public sign-up.
      </p>
    </div>
  );
}
