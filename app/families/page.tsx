"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AREAS, createRationDesk, maskCnic, type Family, type FamilyInput, type RationDesk } from "@/lib/ration-desk";
import { getFamiliesFromDeskData, saveDeskData } from "@/lib/desk-storage";
import {
  loadClientDeskData,
  registerFamilyOnServerClient,
  setReviewStatusOnServerClient,
  useSecureMode,
} from "@/lib/client-data";
import { canDecideReview, type Role } from "@/lib/auth/roles";
import { DeskShell } from "@/components/desk-shell";

type FamilyForm = {
  name: string;
  cnic: string;
  phone: string;
  area: string;
  members: string;
  income: string;
};

const EMPTY_FORM: FamilyForm = {
  name: "",
  cnic: "",
  phone: "",
  area: "",
  members: "",
  income: "",
};

const STATUS_LABELS: Record<Family["status"], string> = {
  eligible: "Eligible",
  review: "Needs review",
  not_eligible: "Not eligible",
};

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected browser storage error occurred.";
}

export default function FamiliesPage() {
  const secure = useSecureMode();
  const [desk, setDesk] = useState<RationDesk | null>(null);
  const [families, setFamilies] = useState<Family[]>([]);
  const [form, setForm] = useState<FamilyForm>(EMPTY_FORM);
  const [cnicFocused, setCnicFocused] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [storageError, setStorageError] = useState("");
  const [role, setRole] = useState<Role | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: saved, role: loadedRole } = await loadClientDeskData(secure);
        const loadedDesk = createRationDesk(saved);
        if (!active) return;
        setDesk(loadedDesk);
        setFamilies(getFamiliesFromDeskData(loadedDesk.getData()));
        setRole(loadedRole);
      } catch (error) {
        if (active) setStorageError(`Saved desk data could not be loaded: ${describeError(error)}`);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [secure]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setNotice("");

    if (!desk) {
      setFormError("Desk data is unavailable. Resolve the storage error before registering a family.");
      return;
    }
    if (form.income.trim() === "") {
      setFormError("Enter the family's monthly household income.");
      return;
    }
    if (form.members.trim() === "") {
      setFormError("Enter the number of family members.");
      return;
    }

    const input: FamilyInput = {
      ...form,
      members: Number(form.members),
      income: Number(form.income),
    };

    if (secure) {
      try {
        const result = await registerFamilyOnServerClient(input);
        if (!result.ok) {
          setFormError(result.error);
          return;
        }
        const refreshed = createRationDesk((await loadClientDeskData(secure)).data);
        setDesk(refreshed);
        setFamilies(getFamiliesFromDeskData(refreshed.getData()));
        setNotice(`Family registered as ${STATUS_LABELS[result.status].toLowerCase()}. Saved securely.`);
        setForm(EMPTY_FORM);
        setCnicFocused(false);
      } catch (error) {
        setFormError(`Family was not saved: ${describeError(error)}`);
      }
      return;
    }

    const updatedDesk = createRationDesk(desk.getData());
    const result = updatedDesk.registerFamily(input);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    try {
      saveDeskData(window.localStorage, updatedDesk.getData());
      setDesk(updatedDesk);
      setFamilies(getFamiliesFromDeskData(updatedDesk.getData()));
      setNotice(`Family registered as ${STATUS_LABELS[result.status].toLowerCase()}. Saved to this browser.`);
      setForm(EMPTY_FORM);
      setCnicFocused(false);
    } catch (error) {
      setFormError(`Family was not saved: ${describeError(error)}`);
    }
  }

  async function handleReview(cnic: string, status: "eligible" | "not_eligible") {
    setFormError("");
    setNotice("");
    try {
      const result = await setReviewStatusOnServerClient(cnic, status);
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      const refreshed = createRationDesk((await loadClientDeskData(secure)).data);
      setDesk(refreshed);
      setFamilies(getFamiliesFromDeskData(refreshed.getData()));
      setNotice(`Review decision saved: family is now ${STATUS_LABELS[status].toLowerCase()}.`);
    } catch (error) {
      setFormError(`Review decision was not saved: ${describeError(error)}`);
    }
  }

  const eligibleCount = families.filter((family) => family.status === "eligible").length;
  const reviewCount = families.filter((family) => family.status === "review").length;
  const ineligibleCount = families.filter((family) => family.status === "not_eligible").length;

  return (
    <DeskShell activeSection="families">
          <section className="page-heading" aria-labelledby="page-title">
            <div>
              <p className="eyebrow">FAMILY SERVICES <span>•</span> REGISTRY</p>
              <h1 id="page-title">Families</h1>
              <p className="page-description">
                Keep household details organized and understand each family&apos;s eligibility at a glance.
              </p>
            </div>
            <div className="desk-date">
              <span className="date-mark" aria-hidden="true">01</span>
              <span><strong>Registration desk</strong><small>Karachi service areas</small></span>
            </div>
          </section>

          <section className="stat-grid" aria-label="Family registration summary">
            <article className="stat-card stat-card-primary">
              <span className="stat-label">Total families</span>
              <strong className="stat-value">{families.length}</strong>
              <span className="stat-foot">in this desk register</span>
              <span className="stat-decoration" aria-hidden="true">01</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Eligible</span>
              <strong className="stat-value">{eligibleCount}</strong>
              <span className="stat-foot"><span className="status-dot eligible-dot" /> ready for monthly ration</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Needs review</span>
              <strong className="stat-value">{reviewCount}</strong>
              <span className="stat-foot"><span className="status-dot review-dot" /> supervisor decision pending</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Not eligible</span>
              <strong className="stat-value">{ineligibleCount}</strong>
              <span className="stat-foot"><span className="status-dot ineligible-dot" /> above income threshold</span>
            </article>
          </section>

          {storageError && (
            <div className="storage-alert" role="alert">
              <span className="alert-symbol" aria-hidden="true">!</span>
              <div><strong>Saved data unavailable</strong><p>{storageError}</p></div>
            </div>
          )}

          <div className="family-columns">
            <section className="panel registration-panel" aria-labelledby="register-title">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">NEW RECORD</p>
                  <h2 id="register-title">Register a family</h2>
                </div>
                <span className="panel-index">01 / 04</span>
              </div>
              <p className="panel-intro">Add the household head&apos;s details to calculate an initial eligibility status.</p>

              {notice && <p className="form-notice" role="status">{notice}</p>}
              {formError && <p className="form-error" role="alert">{formError}</p>}

              <form className="family-form" onSubmit={handleSubmit} noValidate>
                <label className="field field-wide">
                  <span>Head of family <span className="required-mark">*</span></span>
                  <input
                    autoComplete="name"
                    name="name"
                    required
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    placeholder="e.g. Amina Ahmed"
                    disabled={isLoading || Boolean(storageError)}
                  />
                </label>

                <label className="field field-wide">
                  <span>CNIC <span className="required-mark">*</span></span>
                  <input
                    autoComplete="off"
                    name="cnic"
                    required
                    type={cnicFocused ? "text" : "password"}
                    value={form.cnic}
                    onFocus={() => setCnicFocused(true)}
                    onBlur={() => setCnicFocused(false)}
                    onChange={(event) => setForm({ ...form, cnic: event.target.value })}
                    placeholder="42101-1234567-1"
                    disabled={isLoading || Boolean(storageError)}
                  />
                  <small className="field-hint">Hidden when this field is not active.</small>
                </label>

                <label className="field">
                  <span>Phone number <span className="required-mark">*</span></span>
                  <input
                    autoComplete="tel"
                    inputMode="tel"
                    name="phone"
                    required
                    value={form.phone}
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                    placeholder="03001234567"
                    disabled={isLoading || Boolean(storageError)}
                  />
                </label>

                <label className="field">
                  <span>Service area <span className="required-mark">*</span></span>
                  <select
                    name="area"
                    required
                    value={form.area}
                    onChange={(event) => setForm({ ...form, area: event.target.value })}
                    disabled={isLoading || Boolean(storageError)}
                  >
                    <option value="">Choose area</option>
                    {AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
                  </select>
                </label>

                <label className="field">
                  <span>Family members <span className="required-mark">*</span></span>
                  <input
                    min="1"
                    max="20"
                    step="1"
                    type="number"
                    name="members"
                    required
                    inputMode="numeric"
                    value={form.members}
                    onChange={(event) => setForm({ ...form, members: event.target.value })}
                    placeholder="1–20"
                    disabled={isLoading || Boolean(storageError)}
                  />
                </label>

                <label className="field">
                  <span>Monthly household income <span className="required-mark">*</span></span>
                  <div className="money-input">
                    <span>Rs</span>
                    <input
                      min="0"
                      step="1"
                      type="number"
                      name="income"
                      required
                      inputMode="numeric"
                      value={form.income}
                      onChange={(event) => setForm({ ...form, income: event.target.value })}
                      placeholder="0"
                      disabled={isLoading || Boolean(storageError)}
                    />
                  </div>
                </label>

                <button className="submit-button field-wide" type="submit" disabled={isLoading || Boolean(storageError)}>
                  <span>{isLoading ? "Loading desk…" : "Register family"}</span>
                  <span className="button-arrow" aria-hidden="true">→</span>
                </button>
                <p className="form-footnote field-wide"><span aria-hidden="true">*</span> Required fields · CNIC is masked after registration</p>
              </form>
            </section>

            <section className="panel family-list-panel" aria-labelledby="family-list-title">
              <div className="panel-heading list-heading">
                <div>
                  <p className="eyebrow">DESK REGISTER</p>
                  <h2 id="family-list-title">Recent families</h2>
                </div>
                <span className="record-count">{families.length} {families.length === 1 ? "record" : "records"}</span>
              </div>

              {isLoading ? (
                <div className="empty-state"><span className="loading-mark" aria-hidden="true" /><p>Loading saved families…</p></div>
              ) : families.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-icon" aria-hidden="true">+</span>
                  <strong>No families registered yet</strong>
                  <p>Complete the form to add the first household to this desk.</p>
                </div>
              ) : (
                <ul className="family-list">
                  {families.map((family, index) => (
                    <li className="family-record" key={family.cnic}>
                      <div className="family-avatar" aria-hidden="true">{family.name.trim().charAt(0).toUpperCase()}</div>
                      <div className="family-record-main">
                        <div className="family-record-title">
                          <strong>{family.name}</strong>
                          <span className={`status-badge status-${family.status}`}>{STATUS_LABELS[family.status]}</span>
                        </div>
                        <p className="family-cnic">{maskCnic(family.cnic)}</p>
                        <div className="family-meta">
                          <span>{family.area}</span>
                          <span>{family.members} {family.members === 1 ? "member" : "members"}</span>
                        </div>
                        {family.status === "review" && (
                          canDecideReview(role) ? (
                            <div className="review-actions">
                              <span className="review-note">Supervisor decision required.</span>
                              <button className="review-button" type="button" onClick={() => handleReview(family.cnic, "eligible")}>Mark eligible</button>
                              <button className="review-button review-button-reject" type="button" onClick={() => handleReview(family.cnic, "not_eligible")}>Mark not eligible</button>
                            </div>
                          ) : (
                            <p className="review-note">{secure ? "Awaiting a supervisor decision." : "Review decisions require staff sign-in."}</p>
                          )
                        )}
                      </div>
                      <span className="record-number" aria-label={`Record ${index + 1}`}>{String(index + 1).padStart(2, "0")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

    </DeskShell>
  );
}
