import { expect, test } from '@playwright/test';
import {
  CUSTOM_RECIPE,
  assignMeal,
  attachErrorCollector,
  createCustomRecipeUI,
  gotoApp,
  openNav,
  readStore,
} from './helpers.js';

async function fillBasics(page, overrides = {}) {
  const data = { ...CUSTOM_RECIPE, ...overrides };
  await page.getByTestId('recipe-title').fill(data.title);
  await page.getByTestId('recipe-category').selectOption(data.category);
  await page.getByTestId('recipe-time').fill(data.prepTime);
  await page.getByTestId('recipe-difficulty').selectOption(data.difficulty);
  await page.getByTestId('recipe-servings').fill(data.servings);
  await page.getByTestId('recipe-kcal').fill(data.kcal);
  await page.getByTestId('recipe-description').fill(data.description);
  await page.getByTestId('recipe-ingredients').fill(data.ingredients);
  await page.getByTestId('recipe-steps').fill(data.steps);
  if (data.tip) await page.getByTestId('recipe-tip').fill(data.tip);
}

test.describe('Własne przepisy', () => {
  test('walidacja formularza: puste pola, nierozpoznane składniki i zbyt krótki krok', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '#/nowy-przepis');
    await expect(page.locator('.page-title')).toHaveText('Dodaj własny przepis');
    await expect(page.getByTestId('recipe-time')).toHaveValue('30');
    await expect(page.getByTestId('recipe-servings')).toHaveValue('2');
    await expect(page.getByTestId('recipe-difficulty')).toHaveValue('Łatwy');
    await expect(page.getByTestId('recipe-category')).toHaveValue('obiad');

    // Wysyłka pustego formularza pokazuje błędy przy polach i podsumowanie.
    await page.getByTestId('recipe-submit').click();
    const summary = page.getByTestId('form-errors');
    await expect(summary).toBeVisible();
    await expect(summary.locator('li')).toHaveCount(3);
    await expect(summary).toContainText('Podaj nazwę przepisu (co najmniej 3 znaki).');
    await expect(summary).toContainText('Dodaj przynajmniej jeden składnik');
    await expect(summary).toContainText('Dodaj przynajmniej jeden krok przygotowania.');
    await expect(page.getByTestId('recipe-title')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('recipe-ingredients')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('recipe-steps')).toHaveAttribute('aria-invalid', 'true');

    // Poprawienie pola usuwa jego błąd.
    await page.getByTestId('recipe-title').fill('Kluski śląskie babci Halinki');
    await expect(page.getByTestId('recipe-title')).not.toHaveAttribute('aria-invalid', 'true');
    await expect(summary.locator('li')).toHaveCount(2);

    // Podgląd parsowania: linia „123” jest nierozpoznana, poprawna trafia do listy.
    await page.getByTestId('recipe-ingredients').fill('123\n500 g mąki pszennej\nsól do smaku');
    const preview = page.getByTestId('ingredients-preview');
    await expect(preview).toContainText('Rozpoznane składniki (2)');
    await expect(preview.locator('.parsed-item')).toHaveText(['500 g mąki pszennej', 'sól do smaku']);
    await expect(preview.locator('.parsed-bad')).toContainText('Nie rozpoznano: „123”');

    await page.getByTestId('recipe-steps').fill('Krok');
    await expect(page.getByTestId('steps-count')).toHaveText('Liczba kroków: 1');

    await page.getByTestId('recipe-submit').click();
    await expect(summary.locator('li')).toHaveCount(2);
    await expect(summary).toContainText('Nie rozpoznano: „123”');
    await expect(summary).toContainText('Każdy krok przygotowania powinien mieć co najmniej 5 znaków.');
    await expect(page.getByTestId('recipe-ingredients')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('recipe-steps')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('recipe-time')).not.toHaveAttribute('aria-invalid', 'true');

    // Nic nie zostało zapisane.
    expect((await readStore(page, 'recipes')).length).toBe(12);

    // Poprawa danych czyści błędy.
    await page.getByTestId('recipe-ingredients').fill('500 g mąki pszennej\nsól do smaku');
    await page.getByTestId('recipe-steps').fill('Ziemniaki ugotuj i przeciśnij przez praskę.');
    await expect(summary).toHaveCount(0);

    // Walidacja zakresów: czas 0 i porcje 0.
    await page.getByTestId('recipe-time').fill('0');
    await page.getByTestId('recipe-servings').fill('0');
    await page.getByTestId('recipe-submit').click();
    await expect(summary.locator('li')).toHaveCount(2);
    await expect(summary).toContainText('Czas przygotowania musi mieścić się między 1 a 600 minutami.');
    await expect(summary).toContainText('Liczba porcji musi mieścić się między 1 a 50.');
    expect((await readStore(page, 'recipes')).length).toBe(12);
    expect(errors).toEqual([]);
  });

  test('podgląd karty, wybór wyglądu i zapis nowego przepisu', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '#/nowy-przepis');

    // Podgląd karty reaguje na wpisywane dane.
    const previewCard = page.getByTestId('recipe-preview-card');
    await expect(previewCard).toContainText('Twój nowy przepis');
    await expect(previewCard).toContainText('Własny');

    await page.getByTestId('recipe-title').fill(CUSTOM_RECIPE.title);
    await expect(previewCard.locator('.recipe-card-title')).toHaveText(CUSTOM_RECIPE.title);
    await expect(previewCard).toContainText('Własny przepis z mojej kolekcji.');

    await page.getByTestId('recipe-description').fill(CUSTOM_RECIPE.description);
    await expect(previewCard).toContainText(CUSTOM_RECIPE.description);

    await page.getByTestId('recipe-time').fill('45');
    await page.getByTestId('recipe-kcal').fill('320');
    await expect(previewCard).toContainText('45 min');
    await expect(previewCard).toContainText('320 kcal');

    // Parsowanie składników w podglądzie.
    await page.getByTestId('recipe-ingredients').fill(CUSTOM_RECIPE.ingredients);
    const preview = page.getByTestId('ingredients-preview');
    await expect(preview).toContainText('Rozpoznane składniki (5)');
    await expect(preview.locator('.parsed-item')).toHaveText([
      '500 g mąki pszennej',
      '250 ml mleka',
      '2 jajka',
      '1 łyżeczka soli',
      'sól do smaku',
    ]);

    await page.getByTestId('recipe-steps').fill(CUSTOM_RECIPE.steps);
    await expect(page.getByTestId('steps-count')).toHaveText('Liczba kroków: 3');

    await page.getByTestId('recipe-category').selectOption('obiad');
    await page.getByTestId('recipe-difficulty').selectOption('Średni');
    await page.getByTestId('recipe-servings').fill('4');
    await page.getByTestId('recipe-tip').fill(CUSTOM_RECIPE.tip);
    await expect(previewCard).toContainText('Obiad');
    await expect(previewCard).toContainText('45 min');

    // Wygląd karty: ilustracja i kolor.
    await page.getByTestId('art-pierogi').click();
    await expect(page.getByTestId('art-pierogi')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('art-custom').click();
    await expect(page.getByTestId('art-custom')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('art-nalesniki').click();
    await expect(page.getByTestId('art-nalesniki')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('art-pierogi')).toHaveAttribute('aria-pressed', 'false');

    await page.getByTestId('accent-7E9F58').click();
    await expect(page.getByTestId('accent-7E9F58')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('accent-C4552F')).toHaveAttribute('aria-pressed', 'false');

    await page.getByTestId('recipe-submit').click();

    // Po zapisie otwiera się karta nowego przepisu.
    const detail = page.getByTestId('recipe-detail');
    await expect(detail).toBeVisible();
    const recipeId = await detail.getAttribute('data-recipe-id');
    expect(recipeId).toMatch(/^custom-/);
    await expect(page).toHaveURL(new RegExp(`#/przepis/${recipeId}$`));
    await expect(page.getByTestId('toast')).toContainText('Dodano nowy przepis do Twojej kolekcji');

    await expect(page.locator('.detail-title')).toHaveText(CUSTOM_RECIPE.title);
    await expect(page.locator('.detail-desc')).toHaveText(CUSTOM_RECIPE.description);
    await expect(page.locator('.detail-hero-badges')).toContainText('Obiad');
    await expect(page.locator('.detail-hero-badges')).toContainText('Własny przepis');
    await expect(page.locator('.detail-tags .tag')).toHaveText(['#własny']);
    const meta = page.getByTestId('detail-meta');
    await expect(meta).toContainText('45 min');
    await expect(meta).toContainText('Średni');
    await expect(meta).toContainText('320 kcal');
    await expect(meta).toContainText('Nowość');
    await expect(page.getByTestId('ingredient-item')).toHaveCount(5);
    await expect(page.getByTestId('ingredient-item').nth(0)).toHaveText('500 g mąki pszennej');
    await expect(page.getByTestId('ingredient-item').nth(3)).toHaveText('1 łyżeczka soli');
    await expect(page.getByTestId('ingredient-item').nth(4)).toHaveText('sól do smaku');
    await expect(page.getByTestId('step-item')).toHaveCount(3);
    await expect(page.locator('.tip-box')).toContainText(CUSTOM_RECIPE.tip);
    await expect(page.getByTestId('delete-recipe')).toBeVisible();

    // Zapis w IndexedDB.
    await expect.poll(async () => (await readStore(page, 'recipes')).length).toBe(13);
    const stored = (await readStore(page, 'recipes')).find((recipe) => recipe.id === recipeId);
    expect(stored).toMatchObject({
      id: recipeId,
      title: CUSTOM_RECIPE.title,
      category: 'obiad',
      description: CUSTOM_RECIPE.description,
      prepTime: 45,
      difficulty: 'Średni',
      servings: 4,
      kcal: 320,
      art: 'nalesniki',
      accent: '#7E9F58',
      isCustom: true,
      rating: 0,
      reviews: 0,
      tags: ['własny'],
      tip: CUSTOM_RECIPE.tip,
    });
    expect(stored.ingredients).toEqual([
      { amount: 500, unit: 'g', name: 'mąki pszennej', key: 'mąki pszennej' },
      { amount: 250, unit: 'ml', name: 'mleka', key: 'mleka' },
      { amount: 2, unit: '', name: 'jajka', key: 'jajka' },
      { amount: 1, unit: 'łyżeczka', name: 'soli', key: 'soli' },
      { amount: null, unit: '', name: 'sól do smaku', key: 'sól do smaku' },
    ]);
    expect(stored.steps).toEqual(CUSTOM_RECIPE.steps.split('\n'));
    expect(Number.isNaN(Date.parse(stored.createdAt))).toBe(false);

    // Przepis pojawia się w katalogu obok wbudowanych.
    await openNav(page, 'recipes');
    await expect(page.getByTestId('recipe-card')).toHaveCount(13);
    await expect(page.getByTestId('results-count')).toHaveText('13 przepisów');
    const customCard = page.locator(`[data-recipe-id="${recipeId}"]`);
    await expect(customCard).toBeVisible();
    await expect(customCard.locator('.recipe-card-title')).toHaveText(CUSTOM_RECIPE.title);
    await expect(customCard.locator('.badge-custom')).toHaveText('Własny');
    await expect(customCard).toContainText('Twój przepis');
    await expect(customCard).toContainText('45 min');

    // Trwałość po odświeżeniu.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('recipe-card')).toHaveCount(13);
    await expect(page.locator(`[data-recipe-id="${recipeId}"] .recipe-card-title`)).toHaveText(
      CUSTOM_RECIPE.title,
    );
    expect(errors).toEqual([]);
  });

  test('pełny cykl: ulubione, plan, zakupy i kaskadowe usunięcie przepisu', async ({ page }) => {
    const errors = attachErrorCollector(page);
    // Najpierw dodajemy wbudowany przepis do ulubionych i listy, żeby sprawdzić, że usunięcie
    // własnego przepisu nie narusza pozostałych danych.
    await gotoApp(page, '#/przepis/avocado-toast');
    await page.getByTestId('detail-favorite').click();
    await page.getByTestId('add-to-shopping').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano do listy zakupów: 10 składników');

    const customId = await createCustomRecipeUI(page);
    expect(customId).toMatch(/^custom-/);

    await page.getByTestId('detail-favorite').click();
    await expect(page.getByTestId('detail-favorite')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('add-to-shopping').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano do listy zakupów: 5 składników');
    await expect(page.getByTestId('go-to-shopping')).toBeVisible();

    await gotoApp(page, '#/plan');
    await assignMeal(page, 'pon-obiad', customId, 'kluski');
    await expect(page.getByTestId('slot-pon-obiad')).toContainText(CUSTOM_RECIPE.title);
    await expect(page.getByTestId('planned-count')).toHaveText('1 z 21 posiłków');
    await expect(page.getByTestId('toast')).toContainText('Zaplanowano: Poniedziałek · Obiad');

    // Stan w bazie po dodaniu własnego przepisu.
    await expect.poll(async () => (await readStore(page, 'recipes')).length).toBe(13);
    expect((await readStore(page, 'favorites')).map((row) => row.recipeId).sort()).toEqual([
      'avocado-toast',
      customId,
    ]);
    const shoppingBefore = await readStore(page, 'shopping');
    expect(shoppingBefore.length).toBe(15);
    const customItems = shoppingBefore.filter((item) => item.sources.includes(customId));
    expect(customItems.map((item) => item.name).sort()).toEqual(
      ['jajka', 'mleka', 'mąki pszennej', 'sól do smaku', 'soli'].sort(),
    );
    const plannerBefore = await readStore(page, 'planner');
    expect(plannerBefore.find((row) => row.id === 'week').slots['pon-obiad'].recipeId).toBe(customId);

    // Wszystko widać w interfejsie i przetrwa odświeżenie.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('slot-pon-obiad')).toContainText(CUSTOM_RECIPE.title);

    await openNav(page, 'shopping');
    await expect(page.getByTestId('shopping-item')).toHaveCount(15);
    const customFlour = page.locator('.shop-item[data-name="mąki pszennej"]');
    await expect(customFlour).toContainText('500 g');
    await expect(customFlour).toContainText(CUSTOM_RECIPE.title);

    await openNav(page, 'favorites');
    await expect(page.getByTestId('favorites-grid').getByTestId('recipe-card')).toHaveCount(2);

    await gotoApp(page, `#/przepis/${customId}`);
    await expect(page.getByTestId('detail-favorite')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.detail-title')).toHaveText(CUSTOM_RECIPE.title);

    // Usuwanie: najpierw anulowanie i Escape, potem potwierdzenie.
    await page.getByTestId('delete-recipe').click();
    const dialog = page.getByTestId('delete-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Usunąć ten przepis?');
    await expect(dialog).toContainText(CUSTOM_RECIPE.title);
    await expect(page.getByTestId('cancel-dialog')).toBeFocused();
    await page.getByTestId('cancel-dialog').click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('recipe-detail')).toBeVisible();

    await page.getByTestId('delete-recipe').click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('recipe-detail')).toBeVisible();

    await page.getByTestId('delete-recipe').click();
    await expect(dialog).toBeVisible();
    await page.getByTestId('confirm-action').click();

    await expect(page).toHaveURL(/#\/przepisy$/);
    await expect(page.getByTestId('toast')).toContainText('Usunięto przepis');
    await expect(page.getByTestId('toast')).toContainText(CUSTOM_RECIPE.title);
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);
    await expect(page.getByTestId('results-count')).toHaveText('12 przepisów');
    await expect(page.locator('.badge-custom')).toHaveCount(0);
    await expect(page.locator(`[data-recipe-id="${customId}"]`)).toHaveCount(0);

    // Kaskada w IndexedDB: przepis, ulubione, plan i pozycje listy zakupów powiązane z przepisem.
    await expect.poll(async () => (await readStore(page, 'recipes')).length).toBe(12);
    const recipesAfter = await readStore(page, 'recipes');
    expect(recipesAfter.some((recipe) => recipe.id === customId)).toBe(false);
    expect(recipesAfter.some((recipe) => recipe.isCustom)).toBe(false);
    expect(new Set(recipesAfter.map((recipe) => recipe.id)).size).toBe(12);

    const favoritesAfter = await readStore(page, 'favorites');
    expect(favoritesAfter.map((row) => row.recipeId)).toEqual(['avocado-toast']);

    const plannerAfter = await readStore(page, 'planner');
    expect(plannerAfter.find((row) => row.id === 'week').slots).toEqual({});

    const shoppingAfter = await readStore(page, 'shopping');
    expect(shoppingAfter.length).toBe(10);
    expect(shoppingAfter.every((item) => !item.sources.includes(customId))).toBe(true);
    expect(shoppingAfter.some((item) => item.sources.includes('avocado-toast'))).toBe(true);

    // Interfejs po odświeżeniu pokazuje spójny stan.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    await openNav(page, 'favorites');
    await expect(page.getByTestId('favorites-grid').getByTestId('recipe-card')).toHaveCount(1);
    await expect(page.locator('[data-recipe-id="avocado-toast"]')).toBeVisible();

    await openNav(page, 'planner');
    await expect(page.getByTestId('planned-count')).toHaveText('0 z 21 posiłków');
    await expect(page.getByTestId('slot-pon-obiad')).toHaveClass(/slot-empty/);

    await openNav(page, 'shopping');
    await expect(page.getByTestId('shopping-item')).toHaveCount(10);
    await expect(page.locator('.shop-item[data-name="mąki pszennej"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('anulowanie formularza wraca do katalogu bez zapisywania', async ({ page }) => {
    await gotoApp(page, '#/nowy-przepis');
    await page.getByTestId('recipe-title').fill('Przepis, którego nie zapisuję');
    await page.locator('.form-actions').getByRole('link', { name: 'Anuluj' }).click();
    await expect(page).toHaveURL(/#\/przepisy$/);
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);
    expect((await readStore(page, 'recipes')).length).toBe(12);
  });
});
