import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import {
  TOKEN_KEY,
  clearAuth,
  getCurrentUser,
  getStoredUser,
  getToken,
  logoutUser,
  saveAuth,
} from "@/lib/api";

export function useAuth({ redirectTo = "/login" } = {}) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  const performLocalLogout = useCallback(() => {
    clearAuth();
    setUser(null);
    setChecking(false);
    router.replace(redirectTo);
  }, [redirectTo, router]);

  useEffect(() => {
    let active = true;
    let redirected = false;

    const autoLogout = () => {
      if (!active || redirected) return;
      redirected = true;
      performLocalLogout();
    };

    const verifyTokenExists = () => {
      if (!getToken()) {
        autoLogout();
        return false;
      }
      return true;
    };

    async function checkSession() {
      const token = getToken();
      if (!token) {
        await Promise.resolve();
        autoLogout();
        return;
      }

      const stored = getStoredUser();
      if (stored && active) {
        await Promise.resolve();
        if (!active) return;
        setUser(stored);
      }

      try {
        const res = await getCurrentUser(token);
        if (!active) return;

        // Re-check in case the token was removed while the request was in flight.
        if (!verifyTokenExists()) return;

        const freshUser = res.data || res;
        setUser(freshUser);
        saveAuth({ token, user: freshUser });
      } catch (err) {
        if (!active) return;
        if (err.status === 401 || !getToken()) {
          autoLogout();
          return;
        }
      } finally {
        if (active && !redirected) {
          setChecking(false);
        }
      }
    }

    function handleStorage(event) {
      if (event.key === null || event.key === TOKEN_KEY) {
        if (!event.newValue) {
          autoLogout();
        }
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        verifyTokenExists();
      }
    }

    checkSession();

    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", verifyTokenExists);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    const intervalId = window.setInterval(verifyTokenExists, 2000);

    return () => {
      active = false;
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", verifyTokenExists);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, [performLocalLogout]);

  const logout = useCallback(async () => {
    const token = getToken();
    setLoggingOut(true);
    try {
      if (token) {
        await logoutUser(token);
      }
    } catch {
      // Clear local session even if the token is already revoked or server is unreachable.
    } finally {
      setLoggingOut(false);
      performLocalLogout();
    }
  }, [performLocalLogout]);

  return { user, checking, loggingOut, logout };
}
