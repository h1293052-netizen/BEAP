import { execSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { ADMIN } from "./helpers";
import { assertLocalSupabase } from "./localOnly";

/** Local stack settings: explicit env wins, otherwise read them from `supabase status`. */
function supabaseEnv(): Record<string, string> {
  const have = (k: string) => process.env[k];
  if (have("SUPABASE_URL") && have("SUPABASE_SERVICE_ROLE_KEY") && have("SUPABASE_ANON_KEY")) {
    return {
      SUPABASE_URL: have("SUPABASE_URL")!,
      SUPABASE_SERVICE_ROLE_KEY: have("SUPABASE_SERVICE_ROLE_KEY")!,
      SUPABASE_ANON_KEY: have("SUPABASE_ANON_KEY")!,
    };
  }
  const out = execSync("npx supabase status -o env", { encoding: "utf8" });
  const vars = Object.fromEntries(
    out
      .split("\n")
      .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
      .filter((m): m is RegExpMatchArray => Boolean(m))
      .map((m) => [m[1], m[2]]),
  );
  return {
    SUPABASE_URL: vars.API_URL,
    SUPABASE_SERVICE_ROLE_KEY: vars.SERVICE_ROLE_KEY,
    SUPABASE_ANON_KEY: vars.ANON_KEY,
  };
}

/** Make runs repeatable: seed/reset the demo workspace and make sure a test admin exists. */
export default async function globalSetup() {
  const env = { ...process.env, ...supabaseEnv() };
  // Everything below uses the service-role key: local stacks only, unless E2E_ALLOW_REMOTE=1.
  assertLocalSupabase(env.SUPABASE_URL ?? "", env);
  execSync("npm run seed:demo", { env, stdio: "inherit" });
  execSync(`npm run create:admin -- ${ADMIN.email} "${ADMIN.name}"`, { env, stdio: "inherit" });

  // create:admin prints a random password only on creation; pin a known one for the suite.
  const admin = createClient(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Specs change language and theme on shared accounts: start every run from the defaults.
  const { error: prefError } = await admin
    .from("profiles")
    .update({ lang: "en", theme: "light", text_size: "default" })
    .in("role", ["shipping_staff", "shipping_head", "planner", "planning_supervisor", "warehouse"])
    .eq("workspace", "demo");
  if (prefError) throw new Error(`reset preferences failed: ${prefError.message}`);

  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`listUsers failed: ${error.message}`);
    const user = data.users.find((u) => u.email === ADMIN.email);
    if (user) {
      const { error: pwError } = await admin.auth.admin.updateUserById(user.id, { password: ADMIN.password });
      if (pwError) throw new Error(`set admin password failed: ${pwError.message}`);
      return;
    }
    if (data.users.length < 200) throw new Error("test admin not found after create:admin");
  }
}
