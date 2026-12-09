import { createClient } from "@supabase/supabase-js";

const PASSWORD = "demo1234";
const PERSONAS = [
  { email: "grace@kodaflow.demo", name: "Grace", role: "shipping_staff" },
  { email: "lim@kodaflow.demo", name: "Mr Lim", role: "shipping_head" },
  { email: "minh@kodaflow.demo", name: "Minh", role: "planner" },
  { email: "mai@kodaflow.demo", name: "Mai", role: "planning_supervisor" },
  { email: "lan@kodaflow.demo", name: "Lan", role: "warehouse" },
] as const;

function need(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing environment variable ${name}`);
    process.exit(1);
  }
  return v;
}

async function main() {
  const url = need("SUPABASE_URL");
  const serviceKey = need("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = need("SUPABASE_ANON_KEY");
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  // Index existing users by email (paged).
  const existing = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`listUsers failed: ${error.message}`);
    for (const u of data.users) if (u.email) existing.set(u.email.toLowerCase(), u.id);
    if (data.users.length < 200) break;
  }

  for (const p of PERSONAS) {
    let id = existing.get(p.email);
    if (id) {
      const { error } = await admin.auth.admin.updateUserById(id, { password: PASSWORD, email_confirm: true });
      if (error) throw new Error(`update ${p.email} failed: ${error.message}`);
    } else {
      const { data, error } = await admin.auth.admin.createUser({
        email: p.email,
        password: PASSWORD,
        email_confirm: true,
      });
      if (error || !data.user) throw new Error(`create ${p.email} failed: ${error?.message}`);
      id = data.user.id;
    }
    const { error } = await admin
      .from("profiles")
      .upsert({ id, workspace: "demo", role: p.role, display_name: p.name, disabled: false }, { onConflict: "id" });
    if (error) throw new Error(`profile upsert ${p.email} failed: ${error.message}`);
    console.log(`ok  ${p.email} (${p.role})`);
  }

  const anon = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: signInError } = await anon.auth.signInWithPassword({ email: PERSONAS[0].email, password: PASSWORD });
  if (signInError) throw new Error(`sign in as Grace failed: ${signInError.message}`);
  const { error: resetError } = await anon.rpc("reset_demo_workspace");
  if (resetError) throw new Error(`reset_demo_workspace failed: ${resetError.message}`);
  console.log("Demo workspace reset.");
}

main().catch((e) => {
  console.error(`seed-demo: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
