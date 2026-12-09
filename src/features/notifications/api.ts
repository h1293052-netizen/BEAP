import { useEffect, useMemo } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthProvider";
import { reportIfAccessDenied } from "../../auth/accessDenied";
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
  if (meError) throw reportIfAccessDenied(meError);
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
  if (error) throw reportIfAccessDenied(error);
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

/** Page size for notification and audit lists. */
export const PAGE_SIZE = 50;

/** Keyset cursor for lists ordered by (created_at desc, id desc). */
export type Cursor = { created_at: string; id: number };

/**
 * PostgREST `or` filter for rows strictly after `c` in (created_at desc, id desc)
 * order. The timestamp is double-quoted so its `:`, `.` and `+` reach the server intact.
 */
export const afterCursor = (c: Cursor) =>
  `created_at.lt."${c.created_at}",and(created_at.eq."${c.created_at}",id.lt.${c.id})`;

type NoticePage = { items: Notice[]; next: Cursor | null };

/** Newest notifications first, PAGE_SIZE at a time ("Load more" fetches the next page). */
export function useNoticeList() {
  const { profile } = useAuth();
  const userId = profile?.id;
  useLiveNotifications(userId);
  const q = useInfiniteQuery({
    queryKey: [KEY, "list", userId],
    enabled: !!userId,
    initialPageParam: null as Cursor | null,
    getNextPageParam: (last: NoticePage) => last.next,
    queryFn: async ({ pageParam }): Promise<NoticePage> => {
      let query = supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(PAGE_SIZE + 1);
      if (pageParam) query = query.or(afterCursor(pageParam));
      const { data, error } = await query;
      if (error) throw reportIfAccessDenied(error);
      const rows = data ?? [];
      const page = rows.slice(0, PAGE_SIZE);
      // Read markers for this page only, not every marker the user has.
      const ids = page.map((n) => n.id);
      let read = new Set<number>();
      if (ids.length) {
        const reads = await supabase
          .from("notification_reads")
          .select("notification_id")
          .eq("user_id", userId!)
          .in("notification_id", ids);
        if (reads.error) throw reportIfAccessDenied(reads.error);
        read = new Set((reads.data ?? []).map((r) => r.notification_id));
      }
      const last = page[page.length - 1];
      return {
        items: page.map((n) => ({ ...n, read: read.has(n.id) })),
        next: rows.length > PAGE_SIZE && last ? { created_at: last.created_at, id: last.id } : null,
      };
    },
  });
  const notifications = useMemo(() => q.data?.pages.flatMap((p) => p.items) ?? [], [q.data]);
  return { ...q, notifications };
}

/** Unread notifications for the signed-in user, counted on the server; updates live. */
export function useUnreadCount(): number {
  const { profile } = useAuth();
  const userId = profile?.id;
  useLiveNotifications(userId);
  const q = useQuery({
    queryKey: [KEY, "unread", userId],
    enabled: !!userId,
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase.rpc("unread_notification_count");
      if (error) throw reportIfAccessDenied(error);
      return data ?? 0;
    },
  });
  return q.data ?? 0;
}

/** Live notifications plus `markRead` / `markAllRead` (both reject on failure). */
export function useNotifications() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const q = useNoticeList();

  const markRead = useMutation({
    mutationFn: async (id: number) => {
      if (!profile) return;
      const { error } = await supabase
        .from("notification_reads")
        .insert({ notification_id: id, user_id: profile.id });
      // 23505: already read (e.g. in another tab), which is the state we want.
      if (error && error.code !== "23505") throw reportIfAccessDenied(error);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [KEY] }),
  });
  // Marks everything unread on the server, not just the loaded page.
  const markAll = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("mark_all_notifications_read");
      if (error) throw reportIfAccessDenied(error);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [KEY] }),
  });

  return {
    ...q,
    markRead: (id: number) => markRead.mutateAsync(id),
    markAllRead: () => markAll.mutateAsync(),
  };
}
