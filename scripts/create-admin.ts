import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function need(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing environment variable ${name}`);
    process.exit(1);
  }
  return v;
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const [email, name] = args.filter((a) => a !== "--force");
  if (!email || !name) {
    console.error("Usage: create-admin.ts <email> <name> [--force]");
    process.exit(1);
  }
  const admin = createClient(need("SUPABASE_URL"), need("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let id: string | undefined;
  for (let page = 1; !id; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`listUsers failed: ${error.message}`);
    id = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
    if (data.users.length < 200) break;
  }

  let passwordNote = "(unchanged: user already existed)";
  if (!id) {
    const password = randomBytes(18).toString("base64url"); // 24 chars
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw new Error(`create user failed: ${error?.message}`);
    id = data.user.id;
    passwordNote = password;
  }

  const { data: prof, error: profErr } = await admin
    .from("profiles")
    .select("workspace, role, disabled")
    .eq("id", id)
    .maybeSingle();
  if (profErr) throw new Error(`profile lookup failed: ${profErr.message}`);
  if (prof && prof.workspace !== "live") throw new Error(`${email} belongs to the ${prof.workspace} workspace; refusing to change it`);
  // Promoting an existing colleague, or re-enabling a disabled account, must be deliberate.
  if (prof && (prof.role !== "admin" || prof.disabled) && !force) {
    const what = prof.disabled ? `a disabled ${prof.role} account` : `an existing ${prof.role} account`;
    throw new Error(`${email} is ${what}; refusing to make it an active admin. Re-run with --force to do so.`);
  }

  const { error } = await admin
    .from("profiles")
    .upsert({ id, workspace: "live", role: "admin", display_name: name, disabled: false }, { onConflict: "id" });
  if (error) throw new Error(`profile upsert failed: ${error.message}`);

  console.log(`Admin ready: ${email}`);
  console.log(`Password (shown once): ${passwordNote}`);
}

main().catch((e) => {
  console.error(`create-admin: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
