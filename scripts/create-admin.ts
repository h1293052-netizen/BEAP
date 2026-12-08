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
  const [email, name] = process.argv.slice(2);
  if (!email || !name) {
    console.error("Usage: create-admin.ts <email> <name>");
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

  const { data: prof, error: profErr } = await admin.from("profiles").select("workspace").eq("id", id).maybeSingle();
  if (profErr) throw new Error(`profile lookup failed: ${profErr.message}`);
  if (prof && prof.workspace !== "live") throw new Error(`${email} belongs to the ${prof.workspace} workspace; refusing to change it`);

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
