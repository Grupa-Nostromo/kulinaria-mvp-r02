import { useMemo, useRef, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  ListChecks,
  Plus,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { KNOWN_UNITS, formatQuantity, pluralPl } from '../lib/format.js';
import { shoppingSort, shoppingStats } from '../lib/shopping.js';
import { EmptyState } from './EmptyState.jsx';

export function ShoppingView({
  shopping,
  recipeById,
  plan,
  onToggleItem,
  onRemoveItem,
  onClearBought,
  onAddManual,
  onAddPlannedToShopping,
}) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const nameRef = useRef(null);

  const stats = shoppingStats(shopping);
  const sorted = useMemo(() => shoppingSort(shopping), [shopping]);
  const pending = sorted.filter((item) => !item.checked);
  const bought = sorted.filter((item) => item.checked);
  const allDone = stats.total > 0 && stats.remaining === 0;

  const plannedCount = Object.values(plan?.slots || {}).filter(
    (entry) => entry?.recipeId && recipeById.has(entry.recipeId),
  ).length;

  const submitManual = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setError('Wpisz nazwę produktu.');
      nameRef.current?.focus();
      return;
    }
    if (amount !== '' && (Number.isNaN(Number(amount)) || Number(amount) < 0)) {
      setError('Ilość musi być liczbą większą lub równą zero.');
      return;
    }
    setError('');
    setBusy(true);
    const ok = await onAddManual({
      name,
      amount: amount === '' ? null : Number(amount),
      unit,
    });
    setBusy(false);
    if (ok) {
      setName('');
      setAmount('');
      setUnit('');
      nameRef.current?.focus();
    }
  };

  const handleAddFromPlan = async () => {
    if (sending) return;
    setSending(true);
    await onAddPlannedToShopping();
    setSending(false);
  };

  const renderItem = (item) => {
    const labels = [];
    for (const source of item.sources || []) {
      if (source === 'manual') labels.push({ id: 'manual', label: 'ręcznie' });
      else {
        const recipe = recipeById.get(source);
        if (recipe) labels.push({ id: source, label: recipe.title });
      }
    }
    const shown = labels.slice(0, 2);
    const hiddenCount = labels.length - shown.length;
    const quantity = formatQuantity(item);

    return (
      <li
        key={item.id}
        className={`shop-item${item.checked ? ' is-checked' : ''}`}
        data-testid="shopping-item"
        data-name={item.name}
      >
        <input
          type="checkbox"
          className="shop-checkbox"
          checked={Boolean(item.checked)}
          onChange={() => onToggleItem(item.id)}
          aria-label={`Oznacz „${item.name}” jako ${item.checked ? 'niekupione' : 'kupione'}`}
          data-testid="shopping-checkbox"
        />
        <div className="shop-info">
          <div className="shop-line">
            <span className="shop-name">{item.name}</span>
            {quantity && <span className="shop-qty">{quantity}</span>}
          </div>
          {shown.length > 0 && (
            <div className="shop-sources">
              {shown.map((source) => (
                <span key={source.id} className="source-chip">
                  {source.label}
                </span>
              ))}
              {hiddenCount > 0 && <span className="source-chip source-more">+{hiddenCount}</span>}
            </div>
          )}
        </div>
        <button
          type="button"
          className="icon-btn icon-btn-danger"
          onClick={() => onRemoveItem(item.id)}
          aria-label={`Usuń „${item.name}” z listy zakupów`}
          title="Usuń pozycję"
          data-testid="remove-item"
        >
          <Trash2 size={17} aria-hidden="true" />
        </button>
      </li>
    );
  };

  return (
    <div className="page shopping-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">
            <ShoppingBasket size={14} aria-hidden="true" />
            Zakupy bez stresu
          </span>
          <h1 className="page-title">Lista zakupów</h1>
          <p className="page-lead">
            Wszystkie składniki z przepisów i planu w jednej liście. Odhaczaj kupione — resztę
            zabierz ze sobą do sklepu.
          </p>
        </div>
        <div className="page-actions">
          {plannedCount > 0 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleAddFromPlan}
              disabled={sending}
              data-testid="shopping-from-plan"
            >
              <CalendarPlus size={18} aria-hidden="true" />
              {sending ? 'Dodawanie…' : 'Dodaj z planu tygodnia'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => onClearBought()}
            disabled={stats.bought === 0}
            data-testid="clear-bought"
          >
            <Trash2 size={17} aria-hidden="true" />
            Usuń kupione
          </button>
        </div>
      </header>

      <div className="shopping-layout">
        <section className="shopping-progress card" aria-label="Postęp zakupów">
          <div className="shopping-progress-top">
            <div>
              <strong className="shopping-percent" data-testid="shopping-progress">
                {stats.progress}%
              </strong>
              <span className="shopping-progress-caption">
                {stats.total === 0
                  ? 'Lista jest jeszcze pusta'
                  : `${stats.bought} z ${stats.total} ${pluralPl(stats.total, 'produktu', 'produktów', 'produktów')} kupione`}
              </span>
            </div>
            <div className="shopping-stats" data-testid="shopping-stats">
              <span className="stat-pill">
                <ShoppingBasket size={15} aria-hidden="true" />
                Do kupienia: <strong data-testid="stats-remaining">{stats.remaining}</strong>
              </span>
              <span className="stat-pill stat-pill-done">
                <CheckCircle2 size={15} aria-hidden="true" />
                Kupione: <strong data-testid="stats-bought">{stats.bought}</strong>
              </span>
            </div>
          </div>
          <div
            className="progress progress-lg"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={stats.progress}
            aria-label="Postęp zakupów"
          >
            <span className="progress-fill progress-fill-olive" style={{ width: `${stats.progress}%` }} />
          </div>
          {allDone && (
            <div className="shopping-done" role="status" data-testid="shopping-done">
              <CheckCircle2 size={19} aria-hidden="true" />
              Wszystko kupione! Możesz usunąć kupione pozycje i zacząć od nowa.
            </div>
          )}
        </section>

        <aside className="shopping-aside">
          <form className="manual-card card" onSubmit={submitManual} noValidate data-testid="manual-form">
            <div className="manual-head">
              <span className="card-title-icon-wrap" aria-hidden="true">
                <ListChecks size={20} />
              </span>
              <div>
                <h2 className="card-title">Dodaj produkt</h2>
                <p className="card-sub">Dopisz coś, czego nie ma w przepisach.</p>
              </div>
            </div>

            <label className="field">
              <span className="field-label">Nazwa produktu</span>
              <input
                ref={nameRef}
                type="text"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (error) setError('');
                }}
                placeholder="np. Masło"
                autoComplete="off"
                aria-invalid={error ? 'true' : undefined}
                data-testid="manual-name"
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span className="field-label">Ilość</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="np. 2"
                  data-testid="manual-amount"
                />
              </label>
              <label className="field">
                <span className="field-label">Jednostka</span>
                <select
                  value={unit}
                  onChange={(event) => setUnit(event.target.value)}
                  data-testid="manual-unit"
                >
                  <option value="">—</option>
                  {KNOWN_UNITS.map((known) => (
                    <option key={known} value={known}>
                      {known}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {error && (
              <p className="field-error" role="alert" data-testid="manual-error">
                {error}
              </p>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={busy} data-testid="manual-submit">
              <Plus size={18} aria-hidden="true" />
              Dodaj do listy
            </button>
            <p className="manual-hint">
              Pozycja z tą samą nazwą i jednostką zostanie zsumowana z istniejącą.
            </p>
          </form>
        </aside>

        <div className="shopping-lists">
          {stats.total === 0 ? (
            <EmptyState
              icon={ShoppingBasket}
              title="Twoja lista zakupów jest pusta"
              description="Dodaj produkty ręcznie, sięgnij po przepis albo przenieś składniki z całego planu tygodnia."
              testId="shopping-empty"
              action={
                <a href="#/przepisy" className="btn btn-primary">
                  Przejdź do przepisów
                </a>
              }
              secondaryAction={
                plannedCount > 0 ? (
                  <button type="button" className="btn btn-secondary" onClick={handleAddFromPlan}>
                    <CalendarPlus size={16} aria-hidden="true" />
                    Dodaj z planu tygodnia
                  </button>
                ) : undefined
              }
            />
          ) : (
            <>
              {pending.length > 0 && (
                <section className="shop-group" aria-labelledby="pending-heading" data-testid="shopping-pending">
                  <h2 id="pending-heading" className="shop-group-title">
                    Do kupienia
                    <span className="count-badge">{pending.length}</span>
                  </h2>
                  <ul className="shop-list">{pending.map(renderItem)}</ul>
                </section>
              )}
              {bought.length > 0 && (
                <section className="shop-group" aria-labelledby="bought-heading" data-testid="shopping-bought">
                  <h2 id="bought-heading" className="shop-group-title shop-group-title-muted">
                    Kupione
                    <span className="count-badge count-badge-muted">{bought.length}</span>
                  </h2>
                  <ul className="shop-list">{bought.map(renderItem)}</ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
