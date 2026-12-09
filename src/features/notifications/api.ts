import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthProvider";
import type { AppRole, View } from "../../app/access";
import type { Database } from "../../lib/database.types";
import { supabase } from "../../lib/supabase";

export type NoticeRow = Database["public"]["Tables"]["notifications"]["Row"];
export type Notice = NoticeRow & { read: boolean };

const KEY = "notifications";
let channelSeq = 0;

/** Creates a notification for the workspace (or for everyone holding `recipientRole`). */
export async function notify(n: {
  source: string;
  object: string;
  issue: string;
  view: View;
  recipientRole?: AppRole;
}): Promise<void> {
  const { data: sess } = await supabase.auth.getSession();
  const uid = sess.session?.user.id;
  if (!uid) throw new Error("Not signed in");
  const { data: me, error: meError } = await supabase
    .from("profiles")
    .select("workspace")
    .eq("id", uid)
    .maybeSingle();
  if (meError) throw meError;
  if (!me) throw new Error("No profile");
  // No .select() here: the read policy may hide the new row from its sender.
  const { error } = await supabase.from("notifications").insert({
    workspace: me.workspace,
    recipient_role: n.recipientRole ?? null,
    source: n.source,
    object: n.object,
    issue: n.issue,
    view: n.view,
  });
  if (error) throw error;
}

/** Refreshes the notification queries whenever a notice or a read marker changes. */
function useLiveNotifications(userId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const refresh = () => void qc.invalidateQueries({ queryKey: [KEY] });
    const channel = supabase
      .channel(`notifications-${userId}-${++channelSeq}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, refresh)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notification_reads", filter: `user_id=eq.${userId}` },
        refresh,
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, qc]);
}

export function useNoticeList() {
  const { profile } = useAuth();
  const userId = profile?.id;
  useLiveNotifications(userId);
  return useQuery({
    queryKey: [KEY, userId],
    enabled: !!userId,
    queryFn: async (): Promise<Notice[]> => {
      const [notices, reads] = await Promise.all([
        supabase
          .from("notifications")
          .select("*")
          .order("created_at", { ascending: false })
          .order("id", { ascending: false }),
        supabase.from("notification_reads").select("notification_id").eq("user_id", userId!),
      ]);
      if (notices.error) throw notices.error;
      if (reads.error) throw reads.error;
      const read = new Set((reads.data ?? []).map((r) => r.notification_id));
      return (notices.data ?? []).map((n) => ({ ...n, read: read.has(n.id) }));
    },
  });
}

/** Live notifications plus `markRead` / `markAllRead`. */
export function useNotifications() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const q = useNoticeList();
  const qRef = useRef(q.data);
  qRef.current = q.data;

  const insertReads = async (ids: number[]) => {
    if (!ids.length || !profile) return;
    const { error } = await supabase
      .from("notification_reads")
      .insert(ids.map((notification_id) => ({ notification_id, user_id: profile.id })));
    // 23505: already read (e.g. in another tab), which is the state we want.
    if (error && error.code !== "23505") throw error;
    await qc.invalidateQueries({ queryKey: [KEY] });
  };

  const markRead = useMutation({ mutationFn: (id: number) => insertReads([id]) });
  const markAll = useMutation({
    mutationFn: () => insertReads((qRef.current ?? []).filter((n) => !n.read).map((n) => n.id)),
  });

  return {
    ...q,
    notifications: q.data ?? [],
    markRead: (id: number) => markRead.mutateAsync(id),
    markAllRead: () => markAll.mutateAsync(),
  };
}
