import { createContext, useContext } from "react";
import { useAuth } from "../auth/AuthProvider";

/**
 * Provided by RequireAuth: signs out and sends the user to plain `/login`
 * (no `?next=`), so the next person does not resume this user's page.
 */
export const ExplicitSignOutContext = createContext<(() => Promise<void>) | null>(null);

export function useExplicitSignOut(): () => Promise<void> {
  const { signOut } = useAuth();
  return useContext(ExplicitSignOutContext) ?? signOut;
}
