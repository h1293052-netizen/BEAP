import { useNoticeList } from "./api";

/** Unread notifications for the signed-in user; updates live. */
export function useUnreadCount(): number {
  const { data } = useNoticeList();
  return data ? data.filter((n) => !n.read).length : 0;
}
