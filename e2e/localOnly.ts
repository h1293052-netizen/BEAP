/**
 * The e2e setup seeds data, resets passwords and resets the demo workspace
 * with the service-role key. It must never run against a hosted project by
 * accident, so anything in e2e that uses the service key calls this first.
 */
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

export function assertLocalSupabase(url: string, env: Record<string, string | undefined> = process.env): void {
  if (env.E2E_ALLOW_REMOTE === "1") return;
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    // fall through: an unparseable URL is not local
  }
  if (!LOCAL_HOSTS.has(host))
    throw new Error(
      `Refusing to run the e2e setup against ${url || "(no URL)"}: it is not a local Supabase ` +
        `(127.0.0.1 or localhost). The setup writes users and resets data with the service-role key. ` +
        `Set E2E_ALLOW_REMOTE=1 to run it against a remote project on purpose.`,
    );
}
