import { useEffect, useState } from "react";
import Link from "next/link";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { getContacts, getTasks, getToken } from "@/lib/api";

export default function HomePage() {
  const { user, checking, loggingOut, logout } = useAuth();
  const [counts, setCounts] = useState({
    contacts: null,
    tasks: null,
    pending: null,
    completed: null,
  });

  useEffect(() => {
    if (!user) return;
    let active = true;

    async function fetchCounts() {
      const token = getToken();
      if (!token) return;
      try {
        const [contactsRes, tasksRes, pendingRes, completedRes] =
          await Promise.all([
            getContacts(token, { per_page: 1 }),
            getTasks(token, { per_page: 1 }),
            getTasks(token, { status: "pending", per_page: 1 }),
            getTasks(token, { status: "completed", per_page: 1 }),
          ]);
        if (!active) return;
        setCounts({
          contacts: contactsRes.meta?.total ?? 0,
          tasks: tasksRes.meta?.total ?? 0,
          pending: pendingRes.meta?.total ?? 0,
          completed: completedRes.meta?.total ?? 0,
        });
      } catch (err) {
        if (!active) return;
        if (err.status === 401) {
          logout();
        }
      }
    }

    fetchCounts();

    return () => {
      active = false;
    };
  }, [user, logout]);

  if (checking || !user) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <p className="text-sm text-slate-500">Verifying session...</p>
      </main>
    );
  }

  return (
    <AppLayout
      title="Dashboard | Contact Management"
      user={user}
      loggingOut={loggingOut}
      onLogout={logout}
    >
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Welcome back, {user.name}
        </h1>
        <p className="mt-1 text-sm text-slate-600">{user.email}</p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/contacts"
          className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:ring-slate-400"
        >
          <p className="text-sm font-medium text-slate-500">Contacts</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {counts.contacts === null ? "—" : counts.contacts}
          </p>
          <p className="mt-3 text-sm font-semibold text-slate-900">
            Manage contacts →
          </p>
        </Link>

        <Link
          href="/tasks"
          className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:ring-slate-400"
        >
          <p className="text-sm font-medium text-slate-500">Total Tasks</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {counts.tasks === null ? "—" : counts.tasks}
          </p>
          <p className="mt-3 text-sm font-semibold text-slate-900">
            Manage tasks →
          </p>
        </Link>

        <Link
          href="/tasks?status=pending"
          className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-amber-200 transition hover:ring-amber-400"
        >
          <p className="text-sm font-medium text-amber-700">Pending Tasks</p>
          <p className="mt-2 text-3xl font-bold text-amber-800">
            {counts.pending === null ? "—" : counts.pending}
          </p>
          <p className="mt-3 text-sm font-semibold text-amber-700">
            View pending →
          </p>
        </Link>

        <Link
          href="/tasks?status=completed"
          className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-emerald-200 transition hover:ring-emerald-400"
        >
          <p className="text-sm font-medium text-emerald-700">
            Completed Tasks
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-800">
            {counts.completed === null ? "—" : counts.completed}
          </p>
          <p className="mt-3 text-sm font-semibold text-emerald-700">
            View completed →
          </p>
        </Link>
      </div>
    </AppLayout>
  );
}
