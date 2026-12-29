"use client";

import { useEffect, useState } from "react";
import {
  AREAS,
  createRationDesk,
  ITEMS,
  maskCnic,
  type Family,
  type Item,
  type MonthlyReport,
  type RationDesk,
} from "@/lib/ration-desk";
import { buildReportCsv } from "@/lib/report-csv";
import { ITEM_DETAILS } from "@/lib/item-details";
import { karachiMonth } from "@/lib/desk-date";
import { getFamiliesFromDeskData } from "@/lib/desk-storage";
import { loadClientDeskData, useSecureMode } from "@/lib/client-data";
import { DeskShell } from "@/components/desk-shell";

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected browser storage error occurred.";
}

export default function ReportPage() {
  const secure = useSecureMode();
  const [desk, setDesk] = useState<RationDesk | null>(null);
  const [families, setFamilies] = useState<Family[]>([]);
  const [month, setMonth] = useState("");
  const [serverReport, setServerReport] = useState<MonthlyReport | null>(null);
  const [storageError, setStorageError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: saved } = await loadClientDeskData(secure);
        const loadedDesk = createRationDesk(saved);
        if (!active) return;
        setDesk(loadedDesk);
        setFamilies(getFamiliesFromDeskData(loadedDesk.getData()));
        setMonth(karachiMonth());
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

  useEffect(() => {
    if (!secure || month === "") {
      return;
    }
    let active = true;
    (async () => {
      try {
        const response = await fetch(`/api/desk/report?month=${encodeURIComponent(month)}`, { cache: "no-store" });
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : "The monthly report could not be loaded.");
        }
        if (active) setServerReport(payload as MonthlyReport);
      } catch (error) {
        if (active) setStorageError(describeError(error));
      }
    })();
    return () => {
      active = false;
    };
  }, [month, secure]);

  const report: MonthlyReport | null = secure
    ? serverReport
    : desk && month !== ""
      ? desk.getMonthlyReport(month)
      : null;
  const areasCovered = report ? AREAS.filter((area) => report.byArea[area] > 0).length : 0;
  const itemsUsed = report ? ITEMS.filter((item) => report.stockUsed[item] > 0).length : 0;

  function handleDownload() {
    if (!report || month === "") {
      return;
    }

    const csv = buildReportCsv(month, report, families);
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ration-desk-report-${month}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <DeskShell activeSection="report">
      <section className="page-heading" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">MONTHLY REPORT <span>•</span> DESK SUMMARY</p>
          <h1 id="page-title">Monthly report</h1>
          <p className="page-description">
            See who was served, where, how much stock was used and which eligible families still need ration.
          </p>
        </div>
        <label className="field month-field">
          <span>Report month</span>
          <input
            type="month"
            name="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            disabled={isLoading || Boolean(storageError)}
          />
        </label>
      </section>

      {storageError && (
        <div className="storage-alert" role="alert">
          <span className="alert-symbol" aria-hidden="true">!</span>
          <div><strong>Saved data unavailable</strong><p>{storageError}</p></div>
        </div>
      )}

      {isLoading ? (
        <div className="empty-state"><span className="loading-mark" aria-hidden="true" /><p>Loading saved report data…</p></div>
      ) : !report ? (
        <div className="empty-state"><strong>Choose a report month</strong><p>Select a month to see its desk summary.</p></div>
      ) : (
        <>
          <section className="stat-grid" aria-label="Monthly report summary">
            <article className="stat-card stat-card-primary">
              <span className="stat-label">Families served</span>
              <strong className="stat-value">{report.familiesServed}</strong>
              <span className="stat-foot">in {month}</span>
              <span className="stat-decoration" aria-hidden="true">R</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Areas covered</span>
              <strong className="stat-value">{areasCovered}</strong>
              <span className="stat-foot">of {AREAS.length} service areas</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Items used</span>
              <strong className="stat-value">{itemsUsed}</strong>
              <span className="stat-foot">of {ITEMS.length} stock items</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Eligible not served</span>
              <strong className="stat-value">{report.notServed.length}</strong>
              <span className="stat-foot">still waiting for ration</span>
            </article>
          </section>

          <div className="report-columns">
            <section className="panel" aria-labelledby="areas-title">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">SERVICE COVERAGE</p>
                  <h2 id="areas-title">Families served by area</h2>
                </div>
                <span className="panel-index">R23</span>
              </div>
              <ul className="report-list">
                {AREAS.map((area) => (
                  <li key={area}>
                    <span>{area}</span>
                    <strong>{report.byArea[area]}</strong>
                  </li>
                ))}
              </ul>
            </section>

            <section className="panel" aria-labelledby="stock-title">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">STOCK USAGE</p>
                  <h2 id="stock-title">Ration used this month</h2>
                </div>
                <span className="panel-index">R24</span>
              </div>
              <ul className="report-list">
                {ITEMS.map((item: Item) => (
                  <li key={item}>
                    <span>{ITEM_DETAILS[item].label}</span>
                    <strong>{report.stockUsed[item]} <small>{ITEM_DETAILS[item].unit}</small></strong>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="panel not-served-panel" aria-labelledby="not-served-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">FOLLOW UP</p>
                <h2 id="not-served-title">Eligible families not served</h2>
              </div>
              <span className="panel-index">R25</span>
            </div>
            {report.notServed.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon" aria-hidden="true">✓</span>
                <strong>All eligible families were served</strong>
                <p>No eligible family is waiting for ration in {month}.</p>
              </div>
            ) : (
              <ul className="not-served-list">
                {report.notServed.map((cnic) => {
                  const family = desk?.getFamily(cnic);
                  return (
                    <li key={cnic}>
                      <span className="family-avatar" aria-hidden="true">{(family?.name ?? "?").charAt(0).toUpperCase()}</span>
                      <span className="not-served-main">
                        <strong>{family?.name ?? "Registered family"}</strong>
                        <small>{maskCnic(cnic)} <span aria-hidden="true">·</span> {family?.area ?? "—"}</small>
                      </span>
                      <span className="not-served-tag">Awaiting ration</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="report-actions">
            <p>Export the selected month as a CSV file that opens in Excel. CNICs stay masked.</p>
            <button className="submit-button" type="button" onClick={handleDownload} disabled={!report}>
              <span>Download CSV</span>
              <span className="button-arrow" aria-hidden="true">↓</span>
            </button>
          </div>
        </>
      )}
    </DeskShell>
  );
}
