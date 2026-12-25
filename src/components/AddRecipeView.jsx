import { useMemo, useState } from 'react';
import { AlertCircle, Check, ChevronLeft, PlusCircle, Sparkles } from 'lucide-react';
import { CATEGORIES } from '../data/seedRecipes.js';
import { formatIngredient, parseIngredientLine } from '../lib/format.js';
import { getLastCatalogHash, navigate } from '../lib/router.js';
import { RecipeArt } from './RecipeArt.jsx';
import { RecipeCard } from './RecipeCard.jsx';

const ART_OPTIONS = [
  { id: 'custom', label: 'Talerz szefa' },
  { id: 'pierogi', label: 'Pierogi' },
  { id: 'zurek', label: 'Żurek' },
  { id: 'bigos', label: 'Bigos' },
  { id: 'nalesniki', label: 'Naleśniki' },
  { id: 'toast', label: 'Tost' },
  { id: 'krem', label: 'Krem' },
  { id: 'curry', label: 'Curry' },
  { id: 'salatka', label: 'Sałatka' },
  { id: 'owsianka', label: 'Owsianka' },
  { id: 'losos', label: 'Łosoś' },
  { id: 'sernik', label: 'Sernik' },
  { id: 'hummus', label: 'Hummus' },
];

const ACCENT_OPTIONS = [
  { value: '#C4552F', label: 'Terakota' },
  { value: '#D9A24A', label: 'Miód' },
  { value: '#7E9F58', label: 'Oliwka' },
  { value: '#D98B8B', label: 'Malina' },
  { value: '#5B8A67', label: 'Szałwia' },
  { value: '#8E6C88', label: 'Śliwka' },
  { value: '#D69A35', label: 'Kurkuma' },
  { value: '#4E7A8C', label: 'Jezioro' },
];

const DIFFICULTIES = ['Łatwy', 'Średni', 'Wymagający'];

const INITIAL = {
  title: '',
  category: 'obiad',
  description: '',
  prepTime: '30',
  difficulty: 'Łatwy',
  servings: '2',
  kcal: '',
  art: 'custom',
  accent: '#C4552F',
  ingredientsText: '',
  stepsText: '',
  tip: '',
};

export function AddRecipeView({ onCreate }) {
  const [form, setForm] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const setField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    // Pola tekstowe list mają inne nazwy niż klucze błędów walidacji.
    const errorKey = key === 'ingredientsText' ? 'ingredients' : key === 'stepsText' ? 'steps' : key;
    setErrors((current) => {
      if (!current[errorKey] && !current.general) return current;
      const next = { ...current };
      delete next[errorKey];
      delete next.general;
      return next;
    });
  };

  const parsed = useMemo(() => {
    const lines = form.ingredientsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const items = [];
    const bad = [];
    for (const line of lines) {
      const ingredient = parseIngredientLine(line);
      if (!ingredient || ingredient.name.length < 2) bad.push(line);
      else items.push(ingredient);
    }
    return { items, bad, linesCount: lines.length };
  }, [form.ingredientsText]);

  const stepLines = useMemo(
    () =>
      form.stepsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    [form.stepsText],
  );

  const previewRecipe = useMemo(
    () => ({
      id: 'preview',
      title: form.title.trim() || 'Twój nowy przepis',
      category: form.category,
      description: form.description.trim() || 'Własny przepis z mojej kolekcji.',
      prepTime: Number(form.prepTime) || 0,
      difficulty: form.difficulty,
      servings: Number(form.servings) || 1,
      kcal: Number(form.kcal) || 0,
      rating: 0,
      reviews: 0,
      art: form.art,
      accent: form.accent,
      isCustom: true,
      tags: ['własny'],
      ingredients: parsed.items,
      steps: stepLines,
    }),
    [form, parsed.items, stepLines],
  );

  const validate = () => {
    const next = {};
    const title = form.title.trim();
    if (title.length < 3) next.title = 'Podaj nazwę przepisu (co najmniej 3 znaki).';

    const time = Number(form.prepTime);
    if (!Number.isFinite(time) || time < 1 || time > 600) {
      next.prepTime = 'Czas przygotowania musi mieścić się między 1 a 600 minutami.';
    }

    const servings = Number(form.servings);
    if (!Number.isFinite(servings) || servings < 1 || servings > 50) {
      next.servings = 'Liczba porcji musi mieścić się między 1 a 50.';
    }

    if (form.kcal !== '') {
      const kcal = Number(form.kcal);
      if (!Number.isFinite(kcal) || kcal < 0 || kcal > 5000) {
        next.kcal = 'Kalorie muszą być liczbą od 0 do 5000.';
      }
    }

    if (parsed.bad.length > 0) {
      next.ingredients = `Nie rozpoznano: „${parsed.bad.join('”, „')}”. Użyj formatu np. „500 g mąki pszennej” lub „sól do smaku”.`;
    } else if (parsed.items.length === 0) {
      next.ingredients = 'Dodaj przynajmniej jeden składnik (każdy w osobnej linii).';
    }

    if (stepLines.length === 0) {
      next.steps = 'Dodaj przynajmniej jeden krok przygotowania.';
    } else if (stepLines.some((step) => step.length < 5)) {
      next.steps = 'Każdy krok przygotowania powinien mieć co najmniej 5 znaków.';
    }

    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const found = validate();
    if (Object.keys(found).length > 0) {
      setErrors(found);
      window.requestAnimationFrame(() => {
        const first = document.querySelector('.add-form [aria-invalid="true"]');
        if (first) {
          first.focus({ preventScroll: true });
          first.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        document.querySelector('[data-testid="form-errors"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    setErrors({});
    setSubmitting(true);
    const created = await onCreate({
      title: form.title.trim(),
      category: form.category,
      description: form.description.trim() || 'Własny przepis z mojej kolekcji.',
      prepTime: Number(form.prepTime),
      difficulty: form.difficulty,
      servings: Number(form.servings),
      kcal: form.kcal === '' ? 0 : Number(form.kcal),
      art: form.art,
      accent: form.accent,
      ingredients: parsed.items,
      steps: stepLines,
      tip: form.tip.trim() || 'Dopraw do smaku i podawaj z tym, co lubisz najbardziej.',
    });
    setSubmitting(false);
    if (created) navigate(`/przepis/${encodeURIComponent(created.id)}`);
  };

  const errorMessages = Object.values(errors);

  return (
    <div className="page add-page">
      <a href={getLastCatalogHash()} className="back-link">
        <ChevronLeft size={18} aria-hidden="true" />
        Wróć do przepisów
      </a>

      <header className="page-head">
        <div>
          <span className="eyebrow">
            <Sparkles size={14} aria-hidden="true" />
            Twoja książka kucharska
          </span>
          <h1 className="page-title">Dodaj własny przepis</h1>
          <p className="page-lead">
            Zapisz rodzinny klasyk albo swój eksperyment. Przepis zostanie na Twoim urządzeniu,
            a składniki od razu dodasz do listy zakupów.
          </p>
        </div>
      </header>

      <div className="add-layout">
        <form className="add-form card" onSubmit={handleSubmit} noValidate data-testid="recipe-form">
          {errorMessages.length > 0 && (
            <div className="form-errors" role="alert" data-testid="form-errors">
              <span className="form-errors-icon" aria-hidden="true">
                <AlertCircle size={20} />
              </span>
              <div>
                <strong>Popraw poniższe pola:</strong>
                <ul>
                  {errorMessages.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <section className="form-section" aria-labelledby="form-basics">
            <h2 id="form-basics" className="form-section-title">
              Podstawy
            </h2>
            <label className="field">
              <span className="field-label">
                Nazwa przepisu <span className="req">*</span>
              </span>
              <input
                type="text"
                value={form.title}
                onChange={(event) => setField('title', event.target.value)}
                placeholder="np. Kluski śląskie babci Halinki"
                autoComplete="off"
                aria-required="true"
                aria-invalid={errors.title ? 'true' : undefined}
                data-testid="recipe-title"
              />
            </label>

            <div className="field-grid-3">
              <label className="field">
                <span className="field-label">Kategoria</span>
                <select
                  value={form.category}
                  onChange={(event) => setField('category', event.target.value)}
                  data-testid="recipe-category"
                >
                  {CATEGORIES.filter((category) => category.id !== 'wszystkie').map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">
                  Czas (min) <span className="req">*</span>
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="600"
                  value={form.prepTime}
                  onChange={(event) => setField('prepTime', event.target.value)}
                  aria-required="true"
                  aria-invalid={errors.prepTime ? 'true' : undefined}
                  data-testid="recipe-time"
                />
              </label>
              <label className="field">
                <span className="field-label">Trudność</span>
                <select
                  value={form.difficulty}
                  onChange={(event) => setField('difficulty', event.target.value)}
                  data-testid="recipe-difficulty"
                >
                  {DIFFICULTIES.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="field-grid-3">
              <label className="field">
                <span className="field-label">
                  Porcje <span className="req">*</span>
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="50"
                  value={form.servings}
                  onChange={(event) => setField('servings', event.target.value)}
                  aria-required="true"
                  aria-invalid={errors.servings ? 'true' : undefined}
                  data-testid="recipe-servings"
                />
              </label>
              <label className="field">
                <span className="field-label">Kalorie na porcję</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="5000"
                  value={form.kcal}
                  onChange={(event) => setField('kcal', event.target.value)}
                  placeholder="opcjonalnie"
                  aria-invalid={errors.kcal ? 'true' : undefined}
                  data-testid="recipe-kcal"
                />
              </label>
            </div>

            <label className="field">
              <span className="field-label">Krótki opis</span>
              <textarea
                rows={2}
                value={form.description}
                onChange={(event) => setField('description', event.target.value)}
                placeholder="np. Miękkie kluski z dziurką, podawane z okrasą z cebulki i skwarkami."
                data-testid="recipe-description"
              />
            </label>
          </section>

          <section className="form-section" aria-labelledby="form-ingredients">
            <h2 id="form-ingredients" className="form-section-title">
              Składniki
            </h2>
            <label className="field">
              <span className="field-label">
                Składniki — jeden w linii <span className="req">*</span>
              </span>
              <textarea
                rows={7}
                value={form.ingredientsText}
                onChange={(event) => setField('ingredientsText', event.target.value)}
                placeholder={'500 g mąki pszennej\n250 ml mleka\n2 jajka\n1 łyżeczka soli\nsól do smaku'}
                aria-required="true"
                aria-invalid={errors.ingredients ? 'true' : undefined}
                data-testid="recipe-ingredients"
              />
              <span className="field-hint">
                Zacznij od ilości i jednostki (g, kg, ml, l, szt., łyżka, łyżeczka, szczypta…). Ilości
                z różnych przepisów sumują się na liście zakupów.
              </span>
            </label>

            {(parsed.items.length > 0 || parsed.bad.length > 0) && (
              <div className="parsed-preview" data-testid="ingredients-preview">
                {parsed.items.length > 0 && (
                  <>
                    <span className="parsed-title">
                      Rozpoznane składniki ({parsed.items.length})
                    </span>
                    <ul className="parsed-list">
                      {parsed.items.map((ingredient, index) => (
                        <li key={`${ingredient.name}-${index}`} className="parsed-item">
                          <Check size={14} aria-hidden="true" />
                          {formatIngredient(ingredient)}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {parsed.bad.length > 0 && (
                  <p className="parsed-bad" role="alert">
                    Nie rozpoznano: {parsed.bad.map((line) => `„${line}”`).join(', ')}
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="form-section" aria-labelledby="form-steps">
            <h2 id="form-steps" className="form-section-title">
              Przygotowanie
            </h2>
            <label className="field">
              <span className="field-label">
                Kroki — jeden w linii <span className="req">*</span>
              </span>
              <textarea
                rows={6}
                value={form.stepsText}
                onChange={(event) => setField('stepsText', event.target.value)}
                placeholder={
                  'Ziemniaki ugotuj i przeciśnij przez praskę.\nWymieszaj z mąką ziemniaczaną i jajkiem.\nFormuj kluski i gotuj 2 minuty od wypłynięcia.'
                }
                aria-required="true"
                aria-invalid={errors.steps ? 'true' : undefined}
                data-testid="recipe-steps"
              />
              <span className="field-hint" data-testid="steps-count">
                {stepLines.length > 0
                  ? `Liczba kroków: ${stepLines.length}`
                  : 'Każdy krok zapisz w osobnej linii.'}
              </span>
            </label>

            <label className="field">
              <span className="field-label">Wskazówka kucharza</span>
              <textarea
                rows={2}
                value={form.tip}
                onChange={(event) => setField('tip', event.target.value)}
                placeholder="opcjonalnie — np. sekret udanego ciasta"
                data-testid="recipe-tip"
              />
            </label>
          </section>

          <section className="form-section" aria-labelledby="form-look">
            <h2 id="form-look" className="form-section-title">
              Wygląd karty przepisu
            </h2>
            <div className="field">
              <span className="field-label" id="art-label">
                Ilustracja
              </span>
              <div className="art-picker" role="group" aria-labelledby="art-label">
                {ART_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`art-option${form.art === option.id ? ' is-active' : ''}`}
                    aria-pressed={form.art === option.id}
                    onClick={() => setField('art', option.id)}
                    data-testid={`art-${option.id}`}
                  >
                    <span className="art-option-thumb" aria-hidden="true">
                      <RecipeArt kind={option.id === 'custom' ? 'custom' : option.id} accent={form.accent} />
                    </span>
                    <span className="art-option-label">{option.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span className="field-label" id="accent-label">
                Kolor karty
              </span>
              <div className="accent-picker" role="group" aria-labelledby="accent-label">
                {ACCENT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`accent-option${form.accent === option.value ? ' is-active' : ''}`}
                    style={{ '--swatch': option.value }}
                    aria-label={option.label}
                    aria-pressed={form.accent === option.value}
                    onClick={() => setField('accent', option.value)}
                    data-testid={`accent-${option.value.replace('#', '')}`}
                  >
                    {form.accent === option.value && <Check size={16} aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <div className="form-actions">
            <a href={getLastCatalogHash()} className="btn btn-ghost">
              Anuluj
            </a>
            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting} data-testid="recipe-submit">
              <PlusCircle size={19} aria-hidden="true" />
              {submitting ? 'Zapisywanie…' : 'Zapisz przepis'}
            </button>
          </div>
        </form>

        <aside className="add-aside" aria-label="Podgląd przepisu">
          <div className="add-aside-sticky">
            <div className="add-aside-head">
              <span className="add-aside-eyebrow">Podgląd karty</span>
              <p>Tak będzie wyglądał Twój przepis w kolekcji. Ilustrację i kolor możesz zmienić w każdej chwili.</p>
            </div>
            <div className="add-preview">
              <RecipeCard recipe={previewRecipe} preview />
            </div>
            <div className="add-aside-note">
              <Sparkles size={16} aria-hidden="true" />
              <span>Wszystko zapisuje się lokalnie w IndexedDB — bez wysyłania danych do chmury.</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
