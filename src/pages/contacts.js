import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import {
  createContact,
  deleteContact,
  getContacts,
  getToken,
  updateContact,
} from "@/lib/api";

const EMPTY_FORM = {
  name: "",
  email: "",
  phone: "",
  company: "",
  job_title: "",
};

export default function ContactsPage() {
  const { user, checking, loggingOut, logout } = useAuth();

  const [contacts, setContacts] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState({ type: "", text: "" });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [formGeneralError, setFormGeneralError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const loadContacts = useCallback(async () => {
    const token = getToken();
    if (!token) return;

    setLoading(true);
    try {
      const res = await getContacts(token, { search, page, per_page: 10 });
      setContacts(res.data || []);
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
  }, [search, page, logout]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    async function fetchList() {
      const token = getToken();
      if (!token) return;
      try {
        const res = await getContacts(token, { search, page, per_page: 10 });
        if (!active) return;
        setContacts(res.data || []);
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

    fetchList();

    return () => {
      active = false;
    };
  }, [user, search, page, logout]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setSearch(searchInput.trim());
  }

  function handleClearSearch() {
    setSearchInput("");
    setLoading(true);
    setPage(1);
    setSearch("");
  }

  function openCreateModal() {
    setEditingContact(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setFormGeneralError("");
    setModalOpen(true);
  }

  function openEditModal(contact) {
    setEditingContact(contact);
    setForm({
      name: contact.name || "",
      email: contact.email || "",
      phone: contact.phone || "",
      company: contact.company || "",
      job_title: contact.job_title || "",
    });
    setFormErrors({});
    setFormGeneralError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingContact(null);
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
      if (editingContact) {
        const res = await updateContact(token, editingContact.id, form);
        setNotice({
          type: "success",
          text: res.message || "Contact updated successfully.",
        });
      } else {
        const res = await createContact(token, form);
        setNotice({
          type: "success",
          text: res.message || "Contact created successfully.",
        });
      }
      setModalOpen(false);
      setEditingContact(null);
      await loadContacts();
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

  async function handleDelete(contact) {
    const confirmed = window.confirm(
      `Delete contact "${contact.name}"? This cannot be undone.`
    );
    if (!confirmed) return;

    const token = getToken();
    if (!token) {
      logout();
      return;
    }

    setDeletingId(contact.id);
    setNotice({ type: "", text: "" });
    try {
      const res = await deleteContact(token, contact.id);
      setNotice({
        type: "success",
        text: res.message || "Contact deleted successfully.",
      });
      if (contacts.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        await loadContacts();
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

  if (checking || !user) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <p className="text-sm text-slate-500">Verifying session...</p>
      </main>
    );
  }

  return (
    <AppLayout
      title="Contacts | Contact Management"
      user={user}
      loggingOut={loggingOut}
      onLogout={logout}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Contacts
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {meta.total} {meta.total === 1 ? "contact" : "contacts"} found
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          + New Contact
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

      <form
        onSubmit={handleSearchSubmit}
        className="mt-6 flex flex-col gap-2 sm:flex-row"
      >
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by name, email, phone, or company..."
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
        <div className="flex gap-2">
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            Search
          </button>
          {search && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Clear
            </button>
          )}
        </div>
      </form>

      <div className="mt-4 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Job Title</th>
                <th className="px-4 py-3 text-center">Tasks</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Loading contacts...
                  </td>
                </tr>
              ) : contacts.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    {search
                      ? "No contacts match your search."
                      : "No contacts yet. Click + New Contact to add one."}
                  </td>
                </tr>
              ) : (
                contacts.map((contact) => (
                  <tr key={contact.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {contact.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {contact.email || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {contact.phone || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {contact.company || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {contact.job_title || "—"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Link
                        href={`/tasks?contact_id=${contact.id}`}
                        className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
                      >
                        {contact.tasks_count ?? 0}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(contact)}
                        className="mr-2 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(contact)}
                        disabled={deletingId === contact.id}
                        className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        {deletingId === contact.id ? "Deleting..." : "Delete"}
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
          aria-labelledby="contact-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h2
                id="contact-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {editingContact ? "Edit Contact" : "New Contact"}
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

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label
                  htmlFor="contact-name"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  required
                  value={form.name}
                  onChange={handleFormChange}
                  placeholder="John Doe"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
                {formErrors.name && (
                  <p className="mt-1 text-xs text-red-600">
                    {formErrors.name[0]}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-email"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Email
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleFormChange}
                    placeholder="john@example.com"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                  {formErrors.email && (
                    <p className="mt-1 text-xs text-red-600">
                      {formErrors.email[0]}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-phone"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Phone
                  </label>
                  <input
                    id="contact-phone"
                    name="phone"
                    type="text"
                    value={form.phone}
                    onChange={handleFormChange}
                    placeholder="+1 555 0100"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                  {formErrors.phone && (
                    <p className="mt-1 text-xs text-red-600">
                      {formErrors.phone[0]}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-company"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Company
                  </label>
                  <input
                    id="contact-company"
                    name="company"
                    type="text"
                    value={form.company}
                    onChange={handleFormChange}
                    placeholder="Acme Inc."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                  {formErrors.company && (
                    <p className="mt-1 text-xs text-red-600">
                      {formErrors.company[0]}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-job-title"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Job Title
                  </label>
                  <input
                    id="contact-job-title"
                    name="job_title"
                    type="text"
                    value={form.job_title}
                    onChange={handleFormChange}
                    placeholder="Product Manager"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                  {formErrors.job_title && (
                    <p className="mt-1 text-xs text-red-600">
                      {formErrors.job_title[0]}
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
                    : editingContact
                      ? "Save Changes"
                      : "Create Contact"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
