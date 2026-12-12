"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  createRationDesk,
  ITEMS,
  maskCnic,
  type Family,
  type Item,
  type RationDesk,
  type Status,
} from "@/lib/ration-desk";
import { packageForMembers } from "@/lib/ration-packages";
import { ITEM_DETAILS } from "@/lib/item-details";
import { karachiToday } from "@/lib/desk-date";
import {
  distributeOnServerClient,
  loadClientDeskData,
  saveLocalDeskData,
  usesServerData,
} from "@/lib/client-data";
import { DeskShell } from "@/components/desk-shell";

const STATUS_LABELS: Record<Status, string> = {
  eligible: "Eligible",
  review: "Needs review",
  not_eligible: "Not eligible",
};

type RationSlip = {
  slip: string;
  family: Family;
  date: string;
  size: string;
  quantities: Record<Item, number>;
};

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected browser storage error occurred.";
}

export default function DistributionPage() {
  const [desk, setDesk] = useState<RationDesk | null>(null);
  const [cnic, setCnic] = useState("");
  const [cnicFocused, setCnicFocused] = useState(false);
  const [date, setDate] = useState("");
  const [formError, setFormError] = useState("");
  const [slip, setSlip] = useState<RationSlip | null>(null);
  const [storageError, setStorageError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const loadedDesk = createRationDesk(await loadClientDeskData());
        if (!active) return;
        setDesk(loadedDesk);
        setDate(karachiToday());
      } catch (error) {
        if (active) setStorageError(`Saved desk data could not be loaded: ${describeError(error)}`);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setSlip(null);

    if (!desk) {
      setFormError("Desk data is unavailable. Resolve the storage error before distributing ration.");
      return;
    }

    const enteredCnic = cnic.trim();
    if (enteredCnic === "") {
      setFormError("Enter the family's CNIC to look them up.");
      return;
    }
    if (date === "") {
      setFormError("Choose the distribution date.");
      return;
    }

    if (usesServerData()) {
      try {
        const result = await distributeOnServerClient(enteredCnic, date);
        if (!result.ok) {
          setFormError(result.error);
          return;
        }
        const refreshed = createRationDesk(await loadClientDeskData());
        const family = refreshed.getFamily(enteredCnic);
        if (!family) {
          setFormError("The family record could not be found after distribution.");
          return;
        }
        setDesk(refreshed);
        setSlip({
          slip: result.slip,
          family,
          date,
          size: packageForMembers(family.members).size === "small" ? "Small" : "Large",
          quantities: result.package,
        });
        setCnic("");
        setCnicFocused(false);
      } catch (error) {
        setFormError(`Ration was not recorded: ${describeError(error)}`);
      }
      return;
    }

    const updatedDesk = createRationDesk(desk.getData());
    const result = updatedDesk.distribute(enteredCnic, date);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    const family = updatedDesk.getFamily(enteredCnic);
    if (!family) {
      setFormError("The family record could not be found after distribution.");
      return;
    }

    try {
      saveLocalDeskData(updatedDesk.getData());
      setDesk(updatedDesk);
      setSlip({
        slip: result.slip,
        family,
        date,
        size: packageForMembers(family.members).size === "small" ? "Small" : "Large",
        quantities: result.package,
      });
      setCnic("");
      setCnicFocused(false);
    } catch (error) {
      setFormError(`Ration was not recorded: ${describeError(error)}`);
    }
  }

  const lookedUp = desk && cnic.trim() !== "" ? desk.getFamily(cnic.trim()) : undefined;

  return (
    <DeskShell activeSection="distribution">
      <section className="page-heading" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">DISTRIBUTION DESK <span>•</span> MONTHLY RATION</p>
          <h1 id="page-title">Distribution</h1>
          <p className="page-description">
            Look up a registered family, give them the package for their size and record a ration slip.
          </p>
        </div>
        <div className="stock-summary">
          <span className="stock-summary-mark" aria-hidden="true">03</span>
          <span><strong>Eligible families only</strong><small>One package per calendar month</small></span>
        </div>
      </section>

      {storageError && (
        <div className="storage-alert" role="alert">
          <span className="alert-symbol" aria-hidden="true">!</span>
          <div><strong>Saved data unavailable</strong><p>{storageError}</p></div>
        </div>
      )}

      <div className="distribution-columns">
        <section className="panel lookup-panel" aria-labelledby="lookup-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">FAMILY LOOKUP</p>
              <h2 id="lookup-title">Give monthly ration</h2>
            </div>
            <span className="panel-index">03 / 04</span>
          </div>
          <p className="panel-intro">
            Enter the CNIC of the family collecting today. Refusals are shown with the exact reason and change nothing.
          </p>

          {formError && <p className="form-error" role="alert">{formError}</p>}

          <form className="stock-form" onSubmit={handleSubmit} noValidate>
            <label className="field">
              <span>Family CNIC <span className="required-mark">*</span></span>
              <input
                autoComplete="off"
                inputMode="numeric"
                name="cnic"
                required
                type={cnicFocused ? "text" : "password"}
                value={cnic}
                onFocus={() => setCnicFocused(true)}
                onBlur={() => setCnicFocused(false)}
                onChange={(event) => setCnic(event.target.value)}
                placeholder="42101-1234567-1"
                disabled={isLoading || Boolean(storageError)}
              />
              <small className="field-hint">Hidden when this field is not active.</small>
            </label>

            <label className="field">
              <span>Distribution date <span className="required-mark">*</span></span>
              <input
                type="date"
                name="date"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
                disabled={isLoading || Boolean(storageError)}
              />
              <small className="field-hint">Defaults to today in Karachi.</small>
            </label>

            <button className="submit-button" type="submit" disabled={isLoading || Boolean(storageError)}>
              <span>{isLoading ? "Loading desk…" : "Record distribution"}</span>
              <span className="button-arrow" aria-hidden="true">→</span>
            </button>
            <p className="form-footnote"><span aria-hidden="true">*</span> Required fields · saved in this browser</p>
          </form>

          {lookedUp && (
            <div className="lookup-preview" role="status">
              <div className="lookup-preview-head">
                <strong>{lookedUp.name}</strong>
                <span className={`status-badge status-${lookedUp.status}`}>{STATUS_LABELS[lookedUp.status]}</span>
              </div>
              <span className="lookup-preview-meta">
                {maskCnic(lookedUp.cnic)} <span aria-hidden="true">·</span> {lookedUp.area} <span aria-hidden="true">·</span> {lookedUp.members} members
              </span>
            </div>
          )}

          <div className="stock-privacy-note">
            <strong>Local preview only</strong>
            <span>Use fictional data. Supervisor review decisions and secure sign-in are deferred until Step 6.</span>
          </div>
        </section>

        <section className="panel slip-panel" aria-labelledby="slip-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">SUCCESSFUL RATION</p>
              <h2 id="slip-title">Ration slip</h2>
            </div>
            <span className="panel-index">RECEIPT</span>
          </div>

          {slip ? (
            <article className="slip-card" aria-live="polite">
              <div className="slip-card-head">
                <div>
                  <span className="slip-label">SLIP NUMBER</span>
                  <strong className="slip-number">{slip.slip}</strong>
                </div>
                <span className="slip-stamp" aria-hidden="true">RD</span>
              </div>

              <dl className="slip-details">
                <div><dt>Family</dt><dd>{slip.family.name}</dd></div>
                <div><dt>CNIC</dt><dd>{maskCnic(slip.family.cnic)}</dd></div>
                <div><dt>Area</dt><dd>{slip.family.area}</dd></div>
                <div><dt>Date</dt><dd>{slip.date}</dd></div>
                <div><dt>Package</dt><dd>{slip.size} ({slip.family.members} members)</dd></div>
              </dl>

              <h3 className="slip-items-title">Package contents</h3>
              <ul className="slip-items">
                {ITEMS.map((item) => (
                  <li key={item}>
                    <span>{ITEM_DETAILS[item].label}</span>
                    <strong>{slip.quantities[item]} <small>{ITEM_DETAILS[item].unit}</small></strong>
                  </li>
                ))}
              </ul>
              <p className="slip-foot">Stock has been reduced by these amounts and saved in this browser.</p>
            </article>
          ) : (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden="true">#</span>
              <strong>No slip yet</strong>
              <p>A successful distribution will show its slip number, family details and package here.</p>
            </div>
          )}
        </section>
      </div>
    </DeskShell>
  );
}
