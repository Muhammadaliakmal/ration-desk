"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createRationDesk, ITEMS, type Item, type RationDesk } from "@/lib/ration-desk";
import { PACKAGE_DEFINITIONS } from "@/lib/ration-packages";
import { ITEM_DETAILS } from "@/lib/item-details";
import {
  addStockOnServerClient,
  loadClientDeskData,
  useSecureMode,
} from "@/lib/client-data";
import { saveDeskData } from "@/lib/desk-storage";
import { DeskShell } from "@/components/desk-shell";

const EMPTY_STOCK: Record<Item, number> = {
  flour: 0,
  rice: 0,
  sugar: 0,
  oil: 0,
  daal: 0,
};

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected browser storage error occurred.";
}

export default function StockPage() {
  const secure = useSecureMode();
  const [desk, setDesk] = useState<RationDesk | null>(null);
  const [stock, setStock] = useState<Record<Item, number>>(EMPTY_STOCK);
  const [item, setItem] = useState<Item>("flour");
  const [quantity, setQuantity] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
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
        setStock(loadedDesk.getStock());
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
      setFormError("Desk data is unavailable. Resolve the storage error before adding stock.");
      return;
    }
    if (quantity.trim() === "") {
      setFormError("Enter a stock quantity greater than zero.");
      return;
    }

    const amount = Number(quantity);
    const savedSuffix = secure ? "Saved securely." : "Saved to this browser.";

    if (secure) {
      try {
        const result = await addStockOnServerClient(item, amount);
        if (!result.ok) {
          setFormError(result.error);
          return;
        }
        const refreshed = createRationDesk((await loadClientDeskData(secure)).data);
        setDesk(refreshed);
        setStock(refreshed.getStock());
        setNotice(`${amount.toLocaleString()} ${ITEM_DETAILS[item].unit} of ${ITEM_DETAILS[item].label.toLowerCase()} added. ${savedSuffix}`);
        setQuantity("");
      } catch (error) {
        setFormError(`Stock was not saved: ${describeError(error)}`);
      }
      return;
    }

    const updatedDesk = createRationDesk(desk.getData());
    const result = updatedDesk.addStock(item, amount);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    try {
      saveDeskData(window.localStorage, updatedDesk.getData());
      setDesk(updatedDesk);
      setStock(updatedDesk.getStock());
      setNotice(
        `${amount.toLocaleString()} ${ITEM_DETAILS[item].unit} of ${ITEM_DETAILS[item].label.toLowerCase()} added. ${savedSuffix}`,
      );
      setQuantity("");
    } catch (error) {
      setFormError(`Stock was not saved: ${describeError(error)}`);
    }
  }

  const lowItems = desk?.getLowStockItems() ?? [];
  const stockedItems = ITEMS.filter((stockItem) => stock[stockItem] > 0).length;

  return (
    <DeskShell activeSection="stock">
      <section className="page-heading" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">SUPPLY ROOM <span>•</span> INVENTORY</p>
          <h1 id="page-title">Stock</h1>
          <p className="page-description">
            Track incoming supplies and see the standard ration package quantities.
          </p>
        </div>
        <div className="stock-summary">
          <span className="stock-summary-mark" aria-hidden="true">05</span>
          <span><strong>{stockedItems} of 5 items stocked</strong><small>Current desk inventory</small></span>
        </div>
      </section>

      {storageError && (
        <div className="storage-alert" role="alert">
          <span className="alert-symbol" aria-hidden="true">!</span>
          <div><strong>Saved data unavailable</strong><p>{storageError}</p></div>
        </div>
      )}

      <div className="stock-columns">
        <section className="panel inventory-panel" aria-labelledby="inventory-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">AVAILABLE SUPPLIES</p>
              <h2 id="inventory-title">Current stock</h2>
            </div>
            <span className="panel-index">5 ITEMS</span>
          </div>
          <p className="panel-intro">Quantities are recorded in kilograms, except oil which is measured in litres.</p>

          <div className="stock-table-wrap">
            <table className="stock-table">
              <caption className="visually-hidden">Available stock quantities for all ration items</caption>
              <thead>
                <tr><th scope="col">Item</th><th scope="col">Available</th><th scope="col">Unit</th></tr>
              </thead>
              <tbody>
                {ITEMS.map((stockItem, index) => (
                  <tr key={stockItem}>
                    <th scope="row">
                      <span className={`stock-icon stock-icon-${stockItem}`} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                      {ITEM_DETAILS[stockItem].label}
                    </th>
                    <td className="stock-quantity">{stock[stockItem].toLocaleString()}</td>
                    <td className="stock-unit">{ITEM_DETAILS[stockItem].unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div role="status">
            {lowItems.length > 0 && (
              <div className="threshold-notice">
                <span className="threshold-icon" aria-hidden="true">!</span>
                <p>
                  <strong>Low stock: {lowItems.map((key) => ITEM_DETAILS[key].label).join(", ")}</strong>
                  <br />One large package or less remains for each listed item.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="panel stock-entry-panel" aria-labelledby="stock-entry-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">RECORD DELIVERY</p>
              <h2 id="stock-entry-title">Add incoming stock</h2>
            </div>
            <span className="panel-index">IN</span>
          </div>
          <p className="panel-intro">Record only quantities received by the desk. Additions must be whole numbers greater than zero.</p>

          {notice && <p className="form-notice" role="status">{notice}</p>}
          {formError && <p className="form-error" role="alert">{formError}</p>}

          <form className="stock-form" onSubmit={handleSubmit} noValidate>
            <label className="field">
              <span>Stock item <span className="required-mark">*</span></span>
              <select
                name="item"
                required
                value={item}
                onChange={(event) => {
                  const selectedItem = ITEMS.find((stockItem) => stockItem === event.target.value);
                  if (selectedItem) setItem(selectedItem);
                }}
                disabled={isLoading || Boolean(storageError)}
              >
                {ITEMS.map((stockItem) => (
                  <option key={stockItem} value={stockItem}>{ITEM_DETAILS[stockItem].label} ({ITEM_DETAILS[stockItem].unit})</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Quantity ({ITEM_DETAILS[item].unit}) <span className="required-mark">*</span></span>
              <input
                min="1"
                step="1"
                type="number"
                inputMode="numeric"
                name="quantity"
                required
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                placeholder="e.g. 25"
                disabled={isLoading || Boolean(storageError)}
              />
            </label>

            <button className="submit-button" type="submit" disabled={isLoading || Boolean(storageError)}>
              <span>{isLoading ? "Loading stock…" : "Add to inventory"}</span>
              <span className="button-arrow" aria-hidden="true">→</span>
            </button>
            <p className="form-footnote"><span aria-hidden="true">*</span> Required fields · {secure ? "saved to the shared desk" : "saved in this browser"}</p>
          </form>

          {!secure && (
            <div className="stock-privacy-note">
              <strong>Local preview only</strong>
              <span>Use fictional data. Records stay in this browser.</span>
            </div>
          )}
        </section>
      </div>

      <section className="panel package-panel" aria-labelledby="package-title">
        <div className="panel-heading package-heading">
          <div>
            <p className="eyebrow">STANDARD ALLOCATION</p>
            <h2 id="package-title">Ration packages</h2>
          </div>
          <span className="package-note">By family size</span>
        </div>
        <div className="package-grid">
          {PACKAGE_DEFINITIONS.map((definition) => (
            <article className={`package-card package-${definition.size}`} key={definition.size}>
              <div className="package-card-heading">
                <div>
                  <span className="package-size">{definition.label}</span>
                  <strong>{definition.familySize}</strong>
                </div>
                <span className="package-mark" aria-hidden="true">{definition.size === "small" ? "S" : "L"}</span>
              </div>
              <ul className="package-items">
                {ITEMS.map((stockItem) => (
                  <li key={stockItem}>
                    <span>{ITEM_DETAILS[stockItem].label}</span>
                    <strong>{definition.quantities[stockItem]} <small>{ITEM_DETAILS[stockItem].unit}</small></strong>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </DeskShell>
  );
}
