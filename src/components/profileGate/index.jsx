import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import useMe from "hooks/useMe";
import { needsProfileUpdate } from "utils/profile";

const promptKey = (me) => `profilePrompted:${me.email}`;

/**
 * Sends a runner with an incomplete profile to the profile form once per browser session,
 * right after they log in (or open the site already logged in). The form says why and, once
 * saved, returns them to where they were heading. Until the profile is complete, every new
 * session asks again.
 */
export default function ProfileGate() {
  const { data: me } = useMe({ retry: 0 });
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    // Never pull someone out of a registration or payment in progress.
    if (!needsProfileUpdate(me) || pathname === "/setting" || pathname.startsWith("/registration")) return;
    if (sessionStorage.getItem(promptKey(me))) return;
    sessionStorage.setItem(promptKey(me), "1");
    navigate("/setting", { state: { completeProfile: true, returnTo: pathname + search } });
  }, [me, pathname, search, navigate]);

  return null;
}
