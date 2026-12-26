import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL || "http://localhost:54321";
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "missing";
export const supabase = createClient(url, key, {
  auth: { flowType: "pkce", detectSessionInUrl: false },
});
export async function providers() {
  const response = await fetch(url + "/auth/v1/settings", {
    headers: { apikey: key },
  });
  if (!response.ok) throw Error("Unable to check providers");
  return (await response.json()).external || {};
}
