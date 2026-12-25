import { expect, test } from '@playwright/test';
import { assignMeal, attachErrorCollector, gotoApp, openNav, readStore } from './helpers.js';

async function addManualItem(page, { name, amount = '', unit = '' }) {
  if (name !== undefined) await page.getByTestId('manual-name').fill(name);
  await page.getByTestId('manual-amount').fill(amount);
  await page.getByTestId('manual-unit').selectOption(unit);
  await page.getByTestId('manual-submit').click();
  // Zapis do IndexedDB jest asynchroniczny — czekamy na wyczyszczenie formularza.
  await expect(page.getByTestId('manual-name')).toHaveValue('');
}

const row = (page, name) => page.locator(`.shop-item[data-name="${name}"]`);

test.describe('Lista zakupów', () => {
  test('ręczne dodawanie, walidacja i scalanie pozycji', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '#/zakupy');

    await expect(page.locator('.page-title')).toHaveText('Lista zakupów');
    await expect(page.getByTestId('shopping-empty')).toBeVisible();
    await expect(page.getByTestId('shopping-progress')).toHaveText('0%');
    await expect(page.getByTestId('stats-remaining')).toHaveText('0');
    await expect(page.getByTestId('stats-bought')).toHaveText('0');
    await expect(page.getByTestId('clear-bought')).toBeDisabled();
    await expect(page.getByTestId('shopping-from-plan')).toHaveCount(0);

    // Walidacja: brak nazwy.
    await page.getByTestId('manual-submit').click();
    await expect(page.getByTestId('manual-error')).toHaveText('Wpisz nazwę produktu.');
    await expect(page.getByTestId('manual-name')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('manual-name')).toBeFocused();

    // Wpisanie nazwy czyści błąd.
    await page.getByTestId('manual-name').fill('Masło');
    await expect(page.getByTestId('manual-error')).toHaveCount(0);
    await expect(page.getByTestId('manual-name')).not.toHaveAttribute('aria-invalid', 'true');

    // Walidacja: ujemna ilość.
    await page.getByTestId('manual-amount').fill('-2');
    await page.getByTestId('manual-submit').click();
    await expect(page.getByTestId('manual-error')).toHaveText('Ilość musi być liczbą większą lub równą zero.');
    await expect(page.getByTestId('shopping-empty')).toBeVisible();

    // Poprawna pozycja.
    await page.getByTestId('manual-amount').fill('2');
    await page.getByTestId('manual-unit').selectOption('szt.');
    await page.getByTestId('manual-submit').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano pozycję do listy zakupów');
    await expect(page.getByTestId('shopping-empty')).toHaveCount(0);
    await expect(row(page, 'masło')).toContainText('2 szt.');
    await expect(row(page, 'masło').locator('.source-chip')).toHaveText(['ręcznie']);
    // Formularz czyści się i wraca fokus do nazwy.
    await expect(page.getByTestId('manual-name')).toHaveValue('');
    await expect(page.getByTestId('manual-name')).toBeFocused();
    await expect(page.getByTestId('manual-amount')).toHaveValue('');
    await expect(page.getByTestId('manual-unit')).toHaveValue('');

    // Ta sama nazwa i jednostka → suma ilości (2 + 3 = 5 szt.), bez nowej pozycji.
    await addManualItem(page, { name: 'masło', amount: '3', unit: 'szt.' });
    await expect(page.getByTestId('shopping-item')).toHaveCount(1);
    await expect(row(page, 'masło')).toContainText('5 szt.');

    // Ta sama nazwa, inna jednostka → osobna pozycja.
    await addManualItem(page, { name: 'Masło', amount: '1', unit: 'kg' });
    await expect(page.getByTestId('shopping-item')).toHaveCount(2);
    await expect(page.locator('.shop-item[data-name="masło"]')).toHaveCount(2);

    // Pozycja bez ilości i jednostki.
    await addManualItem(page, { name: 'Chleb', amount: '', unit: '' });
    await addManualItem(page, { name: 'Mleko', amount: '1', unit: 'l' });
    await expect(page.getByTestId('shopping-item')).toHaveCount(4);
    await expect(row(page, 'chleb').locator('.shop-qty')).toHaveCount(0);
    await expect(row(page, 'chleb')).toContainText('chleb');
    await expect(row(page, 'mleko')).toContainText('1 l');
    await expect(page.getByTestId('stats-remaining')).toHaveText('4');
    await expect(page.getByTestId('stats-bought')).toHaveText('0');
    await expect(page.getByTestId('shopping-progress')).toHaveText('0%');
    await expect(page.getByTestId('clear-bought')).toBeDisabled();

    // Zapis w IndexedDB.
    await expect.poll(async () => (await readStore(page, 'shopping')).length).toBe(4);
    const stored = await readStore(page, 'shopping');
    const butter = stored.filter((item) => item.name === 'masło');
    expect(butter).toHaveLength(2);
    expect(butter.find((item) => item.unit === 'szt.')).toMatchObject({ amount: 5, checked: false, sources: ['manual'] });
    expect(butter.find((item) => item.unit === 'kg')).toMatchObject({ amount: 1, checked: false, sources: ['manual'] });
    expect(stored.find((item) => item.name === 'chleb')).toMatchObject({ amount: null, unit: '', sources: ['manual'] });

    // Trwałość po odświeżeniu.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('shopping-item')).toHaveCount(4);
    await expect(page.getByTestId('shopping-empty')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('odhaczanie, postęp, sekcja kupione, czyszczenie i usuwanie pozycji', async ({ page }) => {
    await gotoApp(page, '#/zakupy');
    await addManualItem(page, { name: 'Chleb', amount: '', unit: '' });
    await addManualItem(page, { name: 'Masło', amount: '2', unit: 'szt.' });
    await addManualItem(page, { name: 'Mleko', amount: '1', unit: 'l' });
    await expect(page.getByTestId('shopping-item')).toHaveCount(3);
    await expect(page.getByTestId('shopping-pending')).toBeVisible();
    await expect(page.getByTestId('shopping-bought')).toHaveCount(0);

    // Odhaczenie pierwszej pozycji.
    await row(page, 'chleb').getByTestId('shopping-checkbox').check();
    await expect(page.getByTestId('shopping-bought')).toBeVisible();
    await expect(page.getByTestId('shopping-bought').locator('.shop-item')).toHaveCount(1);
    await expect(page.getByTestId('shopping-bought')).toContainText('chleb');
    await expect(page.getByTestId('shopping-pending').locator('.shop-item')).toHaveCount(2);
    await expect(page.getByTestId('stats-bought')).toHaveText('1');
    await expect(page.getByTestId('stats-remaining')).toHaveText('2');
    await expect(page.getByTestId('shopping-progress')).toHaveText('33%');
    await expect(page.getByTestId('clear-bought')).toBeEnabled();
    await expect(page.locator('.shopping-progress-caption')).toContainText('1 z 3 produktów kupione');
    await expect(row(page, 'chleb')).toHaveClass(/is-checked/);
    await expect(row(page, 'chleb').getByTestId('shopping-checkbox')).toBeChecked();

    // Druga pozycja → 67%.
    await row(page, 'masło').getByTestId('shopping-checkbox').check();
    await expect(page.getByTestId('stats-bought')).toHaveText('2');
    await expect(page.getByTestId('stats-remaining')).toHaveText('1');
    await expect(page.getByTestId('shopping-progress')).toHaveText('67%');

    // Odświeżenie zachowuje stan kupione/do kupienia.
    await expect.poll(async () => (await readStore(page, 'shopping')).filter((item) => item.checked).length).toBe(2);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('shopping-progress')).toHaveText('67%');
    await expect(page.getByTestId('shopping-bought').locator('.shop-item')).toHaveCount(2);
    await expect(page.getByTestId('shopping-pending').locator('.shop-item')).toHaveCount(1);
    await expect(row(page, 'chleb').getByTestId('shopping-checkbox')).toBeChecked();
    await expect(row(page, 'mleko').getByTestId('shopping-checkbox')).not.toBeChecked();

    // Wszystko kupione → 100% i komunikat.
    await row(page, 'mleko').getByTestId('shopping-checkbox').check();
    await expect(page.getByTestId('shopping-progress')).toHaveText('100%');
    await expect(page.getByTestId('stats-bought')).toHaveText('3');
    await expect(page.getByTestId('stats-remaining')).toHaveText('0');
    await expect(page.getByTestId('shopping-done')).toBeVisible();
    await expect(page.getByTestId('shopping-done')).toContainText('Wszystko kupione!');
    await expect(page.getByTestId('shopping-pending')).toHaveCount(0);
    await expect(page.getByTestId('shopping-bought').locator('.shop-item')).toHaveCount(3);
    await expect(page.locator('.shopping-progress [role="progressbar"]')).toHaveAttribute('aria-valuenow', '100');

    // Odznaczenie pozycji wraca do „Do kupienia”.
    await row(page, 'chleb').getByTestId('shopping-checkbox').uncheck();
    await expect(page.getByTestId('shopping-progress')).toHaveText('67%');
    await expect(page.getByTestId('shopping-done')).toHaveCount(0);
    await expect(page.getByTestId('shopping-pending').locator('.shop-item')).toHaveCount(1);
    await expect(page.getByTestId('shopping-pending')).toContainText('chleb');
    await expect(page.getByTestId('shopping-bought').locator('.shop-item')).toHaveCount(2);

    // Usunięcie kupionych zostawia tylko „chleb”.
    await page.getByTestId('clear-bought').click();
    await expect(page.getByTestId('toast')).toContainText('Usunięto kupione pozycje (2)');
    await expect(page.getByTestId('shopping-item')).toHaveCount(1);
    await expect(row(page, 'chleb')).toBeVisible();
    await expect(page.getByTestId('shopping-bought')).toHaveCount(0);
    await expect(page.getByTestId('stats-bought')).toHaveText('0');
    await expect(page.getByTestId('stats-remaining')).toHaveText('1');
    await expect(page.getByTestId('shopping-progress')).toHaveText('0%');
    await expect(page.getByTestId('clear-bought')).toBeDisabled();
    await expect.poll(async () => (await readStore(page, 'shopping')).length).toBe(1);

    // Usunięcie ostatniej pozycji → pusty stan.
    await row(page, 'chleb').getByTestId('remove-item').click();
    await expect(page.getByTestId('shopping-empty')).toBeVisible();
    await expect(page.getByTestId('toast')).toContainText('Usunięto pozycję z listy zakupów');
    await expect(page.getByTestId('shopping-item')).toHaveCount(0);
    await expect(page.getByTestId('shopping-progress')).toHaveText('0%');
    await expect(page.getByTestId('stats-remaining')).toHaveText('0');
    await expect.poll(async () => (await readStore(page, 'shopping')).length).toBe(0);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('shopping-empty')).toBeVisible();
  });

  test('dodawanie z planu tygodnia na stronie zakupów i trwałość listy', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '#/plan');
    await assignMeal(page, 'czw-kolacja', 'pierogi-ruskie', 'pierogi');

    await openNav(page, 'shopping');
    await expect(page.getByTestId('shopping-empty')).toBeVisible();
    await expect(page.getByTestId('shopping-from-plan')).toBeVisible();
    await page.getByTestId('shopping-from-plan').click();

    await expect(page.getByTestId('toast')).toContainText('Dodano z planu: 9 składników z 1 posiłku');
    await expect(page.getByTestId('shopping-empty')).toHaveCount(0);
    await expect(page.getByTestId('shopping-item')).toHaveCount(9);
    await expect(page.getByTestId('stats-remaining')).toHaveText('9');
    await expect(row(page, 'mąka pszenna')).toContainText('500 g');
    await expect(row(page, 'mąka pszenna').locator('.source-chip')).toHaveText(['Pierogi ruskie']);
    await expect(row(page, 'woda')).toContainText('250 ml');
    await expect(row(page, 'twaróg')).toContainText('250 g');

    await expect.poll(async () => (await readStore(page, 'shopping')).length).toBe(9);
    const stored = await readStore(page, 'shopping');
    expect(stored.every((item) => item.sources.includes('pierogi-ruskie'))).toBe(true);

    // Odświeżenie.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('shopping-item')).toHaveCount(9);

    // Usunięcie jednej pozycji i ponowne odświeżenie.
    await row(page, 'pieprz').getByTestId('remove-item').click();
    await expect(page.getByTestId('shopping-item')).toHaveCount(8);
    await expect(row(page, 'pieprz')).toHaveCount(0);
    await expect.poll(async () => (await readStore(page, 'shopping')).length).toBe(8);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('shopping-item')).toHaveCount(8);
    await expect(row(page, 'mąka pszenna')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('ponowne dodanie przepisu scala tylko z pozycjami niekupionymi', async ({ page }) => {
    await gotoApp(page, '#/przepis/pierogi-ruskie');
    await page.getByTestId('add-to-shopping').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano do listy zakupów: 9 składników');

    await openNav(page, 'shopping');
    await expect(page.getByTestId('shopping-item')).toHaveCount(9);
    await row(page, 'mąka pszenna').getByTestId('shopping-checkbox').check();
    await expect(page.getByTestId('stats-bought')).toHaveText('1');
    await expect(page.getByTestId('stats-remaining')).toHaveText('8');
    await expect(row(page, 'mąka pszenna')).toHaveClass(/is-checked/);
    await expect.poll(async () => (await readStore(page, 'shopping')).filter((item) => item.checked).length).toBe(1);

    // Ponowne dodanie tego samego przepisu.
    await gotoApp(page, '#/przepis/pierogi-ruskie');
    await page.getByTestId('add-to-shopping').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano do listy zakupów: 9 składników');

    // Kupiona mąka zostaje osobno, a dla nowych składników powstaje nowa, niekupiona pozycja.
    await expect.poll(async () => (await readStore(page, 'shopping')).length).toBe(10);
    const stored = await readStore(page, 'shopping');
    const flours = stored.filter((item) => item.name === 'mąka pszenna');
    expect(flours).toHaveLength(2);
    expect(flours.find((item) => item.checked)).toMatchObject({ amount: 500, unit: 'g' });
    expect(flours.find((item) => !item.checked)).toMatchObject({ amount: 500, unit: 'g' });
    // Pozostałe pozycje (niekupione) zostały scalone: 2 × 250 ml wody = 500 ml.
    expect(stored.find((item) => item.name === 'woda')).toMatchObject({ amount: 500, unit: 'ml', checked: false });
    expect(stored.find((item) => item.name === 'jajko')).toMatchObject({ amount: 2, unit: 'szt.', checked: false });

    await openNav(page, 'shopping');
    await expect(page.getByTestId('shopping-item')).toHaveCount(10);
    await expect(page.getByTestId('stats-remaining')).toHaveText('9');
    await expect(page.getByTestId('stats-bought')).toHaveText('1');
    await expect(page.getByTestId('shopping-progress')).toHaveText('10%');

    const pendingFlour = page.getByTestId('shopping-pending').locator('.shop-item[data-name="mąka pszenna"]');
    const boughtFlour = page.getByTestId('shopping-bought').locator('.shop-item[data-name="mąka pszenna"]');
    await expect(pendingFlour).toHaveCount(1);
    await expect(pendingFlour).toContainText('500 g');
    await expect(pendingFlour.getByTestId('shopping-checkbox')).not.toBeChecked();
    await expect(boughtFlour).toHaveCount(1);
    await expect(boughtFlour).toContainText('500 g');
    await expect(boughtFlour.getByTestId('shopping-checkbox')).toBeChecked();
    await expect(row(page, 'woda')).toContainText('500 ml');
    await expect(row(page, 'woda').locator('.source-chip')).toHaveText(['Pierogi ruskie']);
  });
});
