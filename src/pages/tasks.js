import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import {
  createTask,
  deleteTask,
  getContacts,
  getTasks,
  getToken,
  updateTask,
} from "@/lib/api";

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
];

const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

const STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  in_progress: "bg-blue-50 text-blue-700 ring-blue-200",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

const PRIORITY_STYLES = {
  low: "bg-slate-100 text-slate-700",
  medium: "bg-amber-100 text-amber-800",
  high: "bg-red-100 text-red-700",
};

const EMPTY_FORM = {
  contact_id: "",
  title: "",
  description: "",
  status: "pending",
  priority: "medium",
  due_date: "",
};

export default function TasksPage() {
  const router = useRouter();
  const { user, checking, loggingOut, logout } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [filters, setFilters] = useState({
    contact_id: "",
    status: "",
    priority: "",
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [initializedQuery, setInitializedQuery] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [formGeneralError, setFormGeneralError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  useEffect(() => {
    if (!router.isReady || initializedQuery) return;
    const contactId =
      typeof router.query.contact_id === "string"
        ? router.query.contact_id
        : "";
    const statusParam =
      typeof router.query.status === "string" ? router.query.status : "";
    const priorityParam =
      typeof router.query.priority === "string" ? router.query.priority : "";
    async function syncQuery() {
      await Promise.resolve();
      if (contactId || statusParam || priorityParam) {
        setFilters((prev) => ({
          contact_id: contactId || prev.contact_id,
          status: statusParam || prev.status,
          priority: priorityParam || prev.priority,
        }));
      }
      setInitializedQuery(true);
    }
    syncQuery();
  }, [
    router.isReady,
    router.query.contact_id,
    router.query.status,
    router.query.priority,
    initializedQuery,
  ]);

  const loadTasks = useCallback(async () => {
    const token = getToken();
    if (!token) return;

    setLoading(true);
    try {
      const res = await getTasks(token, { ...filters, page, per_page: 10 });
      setTasks(res.data || []);
      setMeta(res.meta || { current_page: 1, last_page: 1, total: 0 });
    } catch (err) {
      if (err.status === 401) {
        logout();
        return;
      }
      setNotice({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  }, [filters, page, logout]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    async function fetchContacts() {
      const token = getToken();
      if (!token) return;
      try {
        const res = await getContacts(token, { per_page: 100 });
        if (!active) return;
        setContacts(res.data || []);
      } catch (err) {
        if (!active) return;
        if (err.status === 401) {
          logout();
        }
      }
    }

    fetchContacts();

    return () => {
      active = false;
    };
  }, [user, logout]);

  useEffect(() => {
    if (!user || !initializedQuery) return;
    let active = true;

    async function fetchTasks() {
      const token = getToken();
      if (!token) return;
      try {
        const res = await getTasks(token, { ...filters, page, per_page: 10 });
        if (!active) return;
        setTasks(res.data || []);
        setMeta(res.meta || { current_page: 1, last_page: 1, total: 0 });
      } catch (err) {
        if (!active) return;
        if (err.status === 401) {
          logout();
          return;
        }
        setNotice({ type: "error", text: err.message });
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchTasks();

    return () => {
      active = false;
    };
  }, [user, initializedQuery, filters, page, logout]);

  function handleFilterChange(event) {
    const { name, value } = event.target;
    setLoading(true);
    setPage(1);
    setFilters((prev) => ({ ...prev, [name]: value }));
  }

  function handleClearFilters() {
    setLoading(true);
    setPage(1);
    setFilters({ contact_id: "", status: "", priority: "" });
    if (
      router.query.contact_id ||
      router.query.status ||
      router.query.priority
    ) {
      router.replace("/tasks", undefined, { shallow: true });
    }
  }

  function openCreateModal() {
    setEditingTask(null);
    setForm({
      ...EMPTY_FORM,
      contact_id: filters.contact_id || (contacts[0] ? String(contacts[0].id) : ""),
    });
    setFormErrors({});
    setFormGeneralError("");
    setModalOpen(true);
  }

  function openEditModal(task) {
    setEditingTask(task);
    setForm({
      contact_id: String(task.contact_id || ""),
      title: task.title || "",
      description: task.description || "",
      status: task.status || "pending",
      priority: task.priority || "medium",
      due_date: task.due_date || "",
    });
    setFormErrors({});
    setFormGeneralError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingTask(null);
    setFormErrors({});
    setFormGeneralError("");
  }

  function handleFormChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => ({ ...prev, [name]: undefined }));
    setFormGeneralError("");
  }

  async function handleSave(event) {
    event.preventDefault();
    const token = getToken();
    if (!token) {
      logout();
      return;
    }

    setSaving(true);
    setFormErrors({});
    setFormGeneralError("");
    setNotice({ type: "", text: "" });

    try {
      if (editingTask) {
        const res = await updateTask(token, editingTask.id, form);
        setNotice({
          type: "success",
          text: res.message || "Task updated successfully.",
        });
      } else {
        const res = await createTask(token, form);
        setNotice({
          type: "success",
          text: res.message || "Task created successfully.",
        });
      }
      setModalOpen(false);
      setEditingTask(null);
      await loadTasks();
    } catch (err) {
      if (err.status === 401) {
        logout();
        return;
      }
      setFormErrors(err.errors || {});
      setFormGeneralError(
        err.errors && Object.keys(err.errors).length > 0 ? "" : err.message
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatusChange(task, newStatus) {
    const token = getToken();
    if (!token) {
      logout();
      return;
    }

    setUpdatingStatusId(task.id);
    setNotice({ type: "", text: "" });
    try {
      const res = await updateTask(token, task.id, { status: newStatus });
      const updated = res.data;
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? updated : item))
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        return;
      }
      setNotice({ type: "error", text: err.message });
    } finally {
      setUpdatingStatusId(null);
    }
  }

  async function handleDelete(task) {
    const confirmed = window.confirm(
      `Delete task "${task.title}"? This cannot be undone.`
    );
    if (!confirmed) return;

    const token = getToken();
    if (!token) {
      logout();
      return;
    }

    setDeletingId(task.id);
    setNotice({ type: "", text: "" });
    try {
      const res = await deleteTask(token, task.id);
      setNotice({
        type: "success",
        text: res.message || "Task deleted successfully.",
      });
      if (tasks.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        await loadTasks();
      }
    } catch (err) {
      if (err.status === 401) {
        logout();
        return;
      }
      setNotice({ type: "error", text: err.message });
    } finally {
      setDeletingId(null);
    }
  }

  const hasFilters = Boolean(
    filters.contact_id || filters.status || filters.priority
  );

  if (checking || !user) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <p className="text-sm text-slate-500">Verifying session...</p>
      </main>
    );
  }

  return (
    <AppLayout
      title="Tasks | Contact Management"
      user={user}
      loggingOut={loggingOut}
      onLogout={logout}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tasks
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {meta.total} {meta.total === 1 ? "task" : "tasks"} found
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          + New Task
        </button>
      </div>

      {notice.text && (
        <div
          role={notice.type === "error" ? "alert" : "status"}
          className={`mt-4 flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            notice.type === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice({ type: "", text: "" })}
            className="ml-4 font-medium opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        <select
          name="contact_id"
          value={filters.contact_id}
          onChange={handleFilterChange}
          aria-label="Filter by contact"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        >
          <option value="">All contacts</option>
          {contacts.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          name="status"
          value={filters.status}
          onChange={handleFilterChange}
          aria-label="Filter by status"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          name="priority"
          value={filters.priority}
          onChange={handleFilterChange}
          aria-label="Filter by priority"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        >
          <option value="">All priorities</option>
          {PRIORITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {hasFilters ? (
          <button
            type="button"
            onClick={handleClearFilters}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Clear filters
          </button>
        ) : (
          <div />
        )}
      </div>

      <div className="mt-4 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Loading tasks...
                  </td>
                </tr>
              ) : tasks.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    {hasFilters
                      ? "No tasks match your filters."
                      : "No tasks yet. Click + New Task to create one."}
                  </td>
                </tr>
              ) : (
                tasks.map((task) => (
                  <tr key={task.id} className="hover:bg-slate-50">
                    <td className="max-w-xs px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {task.title}
                      </div>
                      {task.description && (
                        <div className="mt-0.5 truncate text-xs text-slate-500">
                          {task.description}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {task.contact?.name || `#${task.contact_id}`}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={task.status}
                        disabled={updatingStatusId === task.id}
                        onChange={(e) =>
                          handleQuickStatusChange(task, e.target.value)
                        }
                        aria-label={`Status for ${task.title}`}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 focus:outline-none disabled:opacity-60 ${
                          STATUS_STYLES[task.status] ||
                          "bg-slate-100 text-slate-700 ring-slate-200"
                        }`}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          PRIORITY_STYLES[task.priority] ||
                          "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {task.priority}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {task.due_date || "—"}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(task)}
                        className="mr-2 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(task)}
                        disabled={deletingId === task.id}
                        className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        {deletingId === task.id ? "Deleting..." : "Delete"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {meta.last_page > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <span>
              Page {meta.current_page} of {meta.last_page}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={meta.current_page <= 1 || loading}
                onClick={() => {
                  setLoading(true);
                  setPage((p) => p - 1);
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={meta.current_page >= meta.last_page || loading}
                onClick={() => {
                  setLoading(true);
                  setPage((p) => p + 1);
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h2
                id="task-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {editingTask ? "Edit Task" : "New Task"}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {formGeneralError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {formGeneralError}
              </div>
            )}

            {contacts.length === 0 ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                You need at least one contact before creating a task.{" "}
                <Link
                  href="/contacts"
                  className="font-semibold underline hover:text-amber-950"
                >
                  Create a contact
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label
                    htmlFor="task-contact"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Contact <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="task-contact"
                    name="contact_id"
                    required
                    value={form.contact_id}
                    onChange={handleFormChange}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  >
                    <option value="">Select a contact</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {formErrors.contact_id && (
                    <p className="mt-1 text-xs text-red-600">
                      {formErrors.contact_id[0]}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="task-title"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="task-title"
                    name="title"
                    type="text"
                    required
                    value={form.title}
                    onChange={handleFormChange}
                    placeholder="Follow up on proposal"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                  {formErrors.title && (
                    <p className="mt-1 text-xs text-red-600">
                      {formErrors.title[0]}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="task-description"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Description
                  </label>
                  <textarea
                    id="task-description"
                    name="description"
                    rows={3}
                    value={form.description}
                    onChange={handleFormChange}
                    placeholder="Optional notes or details..."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                  {formErrors.description && (
                    <p className="mt-1 text-xs text-red-600">
                      {formErrors.description[0]}
                    </p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="task-status"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Status
                    </label>
                    <select
                      id="task-status"
                      name="status"
                      value={form.status}
                      onChange={handleFormChange}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {formErrors.status && (
                      <p className="mt-1 text-xs text-red-600">
                        {formErrors.status[0]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="task-priority"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Priority
                    </label>
                    <select
                      id="task-priority"
                      name="priority"
                      value={form.priority}
                      onChange={handleFormChange}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                    >
                      {PRIORITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {formErrors.priority && (
                      <p className="mt-1 text-xs text-red-600">
                        {formErrors.priority[0]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="task-due-date"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Due Date
                    </label>
                    <input
                      id="task-due-date"
                      name="due_date"
                      type="date"
                      value={form.due_date}
                      onChange={handleFormChange}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                    />
                    {formErrors.due_date && (
                      <p className="mt-1 text-xs text-red-600">
                        {formErrors.due_date[0]}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={saving}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    {saving
                      ? "Saving..."
                      : editingTask
                        ? "Save Changes"
                        : "Create Task"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
