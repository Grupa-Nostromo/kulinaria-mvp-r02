import { expect, test } from '@playwright/test';
import { assignMeal, attachErrorCollector, gotoApp, openNav, readStore } from './helpers.js';

test.describe('Plan tygodnia', () => {
  test('przypisywanie, zmiana i usuwanie posiłku', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '#/plan');

    await expect(page.locator('.page-title')).toHaveText('Plan tygodnia');
    await expect(page.getByTestId('planned-count')).toHaveText('0 z 21 posiłków');
    await expect(page.getByTestId('plan-to-shopping')).toBeDisabled();
    await expect(page.getByTestId('clear-plan')).toBeDisabled();
    await expect(page.locator('.planner-board [data-testid^="slot-"]')).toHaveCount(21);
    await expect(page.locator('.planner-day')).toHaveCount(7);
    await expect(page.locator('.planner-day.is-today')).toHaveCount(1);
    await expect(page.locator('.planner-percent')).toHaveText('0%');

    // Dodanie posiłku przez modal wyboru.
    await page.getByTestId('slot-pon-obiad').click();
    const picker = page.getByTestId('recipe-picker');
    await expect(picker).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Wybierz przepis' })).toBeVisible();
    await expect(picker).toContainText('Poniedziałek · Obiad');
    await expect(page.getByTestId('picker-search')).toBeFocused();
    await expect(picker.locator('[data-testid^="pick-"]')).toHaveCount(12);

    await page.getByTestId('picker-search').fill('pierogi');
    await expect(picker.locator('[data-testid^="pick-"]')).toHaveCount(1);
    await page.getByTestId('pick-pierogi-ruskie').click();
    await expect(picker).toBeHidden();

    const slot = page.getByTestId('slot-pon-obiad');
    await expect(slot).toHaveClass(/slot-filled/);
    await expect(slot.locator('.slot-title')).toHaveText('Pierogi ruskie');
    await expect(slot.locator('.slot-title')).toHaveAttribute('href', '#/przepis/pierogi-ruskie');
    await expect(slot).toContainText('1 godz. 15 min');
    await expect(page.getByTestId('planned-count')).toHaveText('1 z 21 posiłków');
    await expect(page.locator('.planner-percent')).toHaveText('5%');
    await expect(page.locator('.planner-summary [role="progressbar"]')).toHaveAttribute('aria-valuenow', '1');
    await expect(page.getByTestId('toast')).toContainText('Zaplanowano: Poniedziałek · Obiad');
    await expect(page.getByTestId('plan-to-shopping')).toBeEnabled();
    await expect(page.getByTestId('clear-plan')).toBeEnabled();

    // Zmiana przepisu w istniejącym slocie.
    await page.getByTestId('change-pon-obiad').click();
    await expect(picker).toBeVisible();
    await expect(picker).toContainText('Poniedziałek · Obiad');
    await expect(page.getByTestId('picker-search')).toHaveValue('');
    await page.getByTestId('picker-search').fill('krem');
    await page.getByTestId('pick-krem-pomidorowy').click();
    await expect(picker).toBeHidden();
    await expect(slot.locator('.slot-title')).toHaveText('Krem pomidorowy z bazylią');
    await expect(page.getByTestId('planned-count')).toHaveText('1 z 21 posiłków');

    // Drugi posiłek w innym dniu.
    await assignMeal(page, 'wt-sniadanie', 'owsianka-z-owocami', 'owsianka');
    await expect(page.getByTestId('slot-wt-sniadanie').locator('.slot-title')).toHaveText('Owsianka z owocami');
    await expect(page.getByTestId('planned-count')).toHaveText('2 z 21 posiłków');
    await expect(page.locator('.planner-percent')).toHaveText('10%');

    // Usunięcie posiłku.
    await page.getByTestId('remove-pon-obiad').click();
    await expect(page.getByTestId('slot-pon-obiad')).toHaveClass(/slot-empty/);
    await expect(page.getByTestId('slot-pon-obiad')).toContainText('Dodaj obiad');
    await expect(page.getByTestId('planned-count')).toHaveText('1 z 21 posiłków');
    await expect(page.getByTestId('toast')).toContainText('Usunięto posiłek z planu');
    await expect(page.locator('[data-recipe-id]')).toHaveCount(0);

    await page.getByTestId('remove-wt-sniadanie').click();
    await expect(page.getByTestId('planned-count')).toHaveText('0 z 21 posiłków');
    await expect(page.getByTestId('plan-to-shopping')).toBeDisabled();
    await expect(page.getByTestId('clear-plan')).toBeDisabled();

    await expect.poll(async () => {
      const rows = await readStore(page, 'planner');
      return rows.find((row) => row.id === 'week')?.slots ?? null;
    }).toEqual({});
    expect(errors).toEqual([]);
  });

  test('modal wyboru: wyszukiwanie, pusty wynik, Escape i przywracanie listy', async ({ page }) => {
    await gotoApp(page, '#/plan');
    await page.getByTestId('slot-wt-kolacja').click();
    const picker = page.getByTestId('recipe-picker');
    await expect(picker).toBeVisible();
    await expect(picker).toContainText('Wtorek · Kolacja');

    await page.getByTestId('picker-search').fill('kawior');
    await expect(page.getByTestId('picker-empty')).toBeVisible();
    await expect(page.getByTestId('picker-empty')).toContainText('kawior');
    await expect(page.getByTestId('picker-list')).toHaveCount(0);
    await expect(picker.locator('[data-testid^="pick-"]')).toHaveCount(0);

    // Wyszukiwanie w pickerze uwzględnia składniki i tagi.
    await page.getByTestId('picker-search').fill('twaróg');
    await expect(picker.locator('[data-testid^="pick-"]')).toHaveCount(3);
    await expect(page.getByTestId('pick-pierogi-ruskie')).toBeVisible();
    await expect(page.getByTestId('pick-nalesniki-z-twarogiem')).toBeVisible();
    await expect(page.getByTestId('pick-sernik-babci')).toBeVisible();

    // Escape zamyka modal bez przypisywania przepisu.
    await page.keyboard.press('Escape');
    await expect(picker).toBeHidden();
    await expect(page.getByTestId('slot-wt-kolacja')).toHaveClass(/slot-empty/);
    await expect(page.getByTestId('planned-count')).toHaveText('0 z 21 posiłków');

    // Ponowne otwarcie ma pustą frazę i pełną listę; zamykanie przyciskiem X.
    await page.getByTestId('slot-wt-kolacja').click();
    await expect(picker).toBeVisible();
    await expect(page.getByTestId('picker-search')).toHaveValue('');
    await expect(picker.locator('[data-testid^="pick-"]')).toHaveCount(12);
    await picker.getByRole('button', { name: 'Zamknij okno' }).click();
    await expect(picker).toBeHidden();
    await expect(page.getByTestId('slot-wt-kolacja')).toHaveClass(/slot-empty/);
  });

  test('plan trafia na listę zakupów i scala składniki z dwóch przepisów', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '#/plan');
    await assignMeal(page, 'pon-obiad', 'pierogi-ruskie', 'pierogi');
    await assignMeal(page, 'wt-obiad', 'nalesniki-z-twarogiem', 'naleśniki');
    await expect(page.getByTestId('planned-count')).toHaveText('2 z 21 posiłków');

    // Przepisy na liście są w kolejności planu (poniedziałek → wtorek).
    await page.getByTestId('plan-to-shopping').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano z planu: 20 składników z 2 posiłków');

    await expect.poll(async () => (await readStore(page, 'shopping')).length).toBe(16);
    const stored = await readStore(page, 'shopping');
    const byName = Object.fromEntries(stored.map((item) => [item.name, item]));
    expect(byName['mąka pszenna']).toMatchObject({ amount: 700, unit: 'g', checked: false });
    expect(byName['mąka pszenna'].sources).toEqual(['pierogi-ruskie', 'nalesniki-z-twarogiem']);
    expect(byName['jajko']).toMatchObject({ amount: 3, unit: 'szt.' });
    // Masło z pierogów (łyżka) i masło do smażenia z naleśników (g) mają różne jednostki.
    const butterItems = stored.filter((item) => item.name === 'masło');
    expect(butterItems).toHaveLength(2);
    expect(butterItems.find((item) => item.unit === 'łyżka')).toMatchObject({ amount: 3 });
    expect(butterItems.find((item) => item.unit === 'g')).toMatchObject({ amount: 50 });
    expect(butterItems.find((item) => item.unit === 'łyżka').sources).toEqual([
      'pierogi-ruskie',
      'nalesniki-z-twarogiem',
    ]);
    expect(byName['twaróg']).toMatchObject({ amount: 550, unit: 'g' });
    expect(byName['mleko']).toMatchObject({ amount: 250, unit: 'ml' });
    expect(byName['pieprz']).toMatchObject({ amount: 1, unit: 'szczypta' });
    // Sól z obu przepisów ma różne jednostki (łyżeczka vs szczypta), więc nie jest scalana.
    const saltItems = stored.filter((item) => item.name === 'sól');
    expect(saltItems).toHaveLength(2);
    expect(saltItems.find((item) => item.unit === 'łyżeczka')).toMatchObject({ amount: 1 });
    expect(saltItems.find((item) => item.unit === 'szczypta')).toMatchObject({ amount: 1 });

    await openNav(page, 'shopping');
    await expect(page.getByTestId('shopping-item')).toHaveCount(16);
    await expect(page.getByTestId('stats-remaining')).toHaveText('16');
    await expect(page.getByTestId('shopping-progress')).toHaveText('0%');
    const flour = page.locator('.shop-item[data-name="mąka pszenna"]');
    await expect(flour).toContainText('700 g');
    await expect(flour.locator('.source-chip')).toHaveText(['Pierogi ruskie', 'Naleśniki z twarogiem']);
    await expect(page.locator('.shop-item[data-name="jajko"]')).toContainText('3 szt.');
    await expect(page.locator('.shop-item[data-name="masło"]')).toHaveCount(2);
    await expect(page.locator('.shop-item[data-name="masło"]').filter({ hasText: 'łyżki' })).toContainText('3 łyżki');
    await expect(page.locator('.shop-item[data-name="masło"]').filter({ hasText: '50 g' })).toBeVisible();
    await expect(page.locator('.shop-item[data-name="twaróg"]')).toContainText('550 g');
    await expect(page.locator('.shop-item[data-name="mleko"]')).toContainText('250 ml');

    // Przycisk na stronie zakupów dodaje plan ponownie i podwaja ilości (nadal 16 pozycji).
    await page.getByTestId('shopping-from-plan').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano z planu: 20 składników z 2 posiłków');
    await expect(page.getByTestId('shopping-item')).toHaveCount(16);
    await expect(page.locator('.shop-item[data-name="mąka pszenna"]')).toContainText('1400 g');
    await expect(page.locator('.shop-item[data-name="jajko"]')).toContainText('6 szt.');
    await expect(page.locator('.shop-item[data-name="masło"]').filter({ hasText: 'łyżek' })).toContainText('6 łyżek');
    await expect(page.locator('.shop-item[data-name="masło"]').filter({ hasText: '100 g' })).toBeVisible();
    await expect(page.locator('.shop-item[data-name="twaróg"]')).toContainText('1100 g');

    // Trwałość planu i listy po odświeżeniu.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('shopping-item')).toHaveCount(16);
    await expect(page.locator('.shop-item[data-name="mąka pszenna"]')).toContainText('1400 g');

    await openNav(page, 'planner');
    await expect(page.getByTestId('planned-count')).toHaveText('2 z 21 posiłków');
    await expect(page.getByTestId('slot-pon-obiad')).toContainText('Pierogi ruskie');
    await expect(page.getByTestId('slot-wt-obiad')).toContainText('Naleśniki z twarogiem');
    expect(errors).toEqual([]);
  });

  test('czyszczenie planu wymaga potwierdzenia i nie rusza listy zakupów', async ({ page }) => {
    await gotoApp(page, '#/plan');
    await assignMeal(page, 'sr-obiad', 'krem-pomidorowy', 'krem');
    await page.getByTestId('plan-to-shopping').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano z planu: 11 składników z 1 posiłku');
    await expect.poll(async () => (await readStore(page, 'shopping')).length).toBe(11);

    // Anulowanie nie zmienia planu.
    await page.getByTestId('clear-plan').click();
    const dialog = page.getByTestId('clear-plan-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Wyczyścić cały plan?');
    await expect(page.getByTestId('cancel-dialog')).toBeFocused();
    await page.getByTestId('cancel-dialog').click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('planned-count')).toHaveText('1 z 21 posiłków');
    await expect(page.getByTestId('slot-sr-obiad')).toContainText('Krem pomidorowy z bazylią');

    // Plan przetrwał odświeżenie.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('planned-count')).toHaveText('1 z 21 posiłków');
    await expect(page.getByTestId('slot-sr-obiad')).toContainText('Krem pomidorowy z bazylią');

    // Potwierdzenie czyści plan; lista zakupów zostaje.
    await page.getByTestId('clear-plan').click();
    await expect(dialog).toBeVisible();
    await page.getByTestId('confirm-action').click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('planned-count')).toHaveText('0 z 21 posiłków');
    await expect(page.getByTestId('slot-sr-obiad')).toHaveClass(/slot-empty/);
    await expect(page.getByTestId('toast')).toContainText('Wyczyszczono plan tygodnia');
    await expect(page.getByTestId('clear-plan')).toBeDisabled();
    await expect(page.getByTestId('plan-to-shopping')).toBeDisabled();

    await expect.poll(async () => {
      const rows = await readStore(page, 'planner');
      return rows.find((row) => row.id === 'week')?.slots ?? null;
    }).toEqual({});
    expect((await readStore(page, 'shopping')).length).toBe(11);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('planned-count')).toHaveText('0 z 21 posiłków');
    await expect(page.locator('.slot-filled')).toHaveCount(0);

    await openNav(page, 'shopping');
    await expect(page.getByTestId('shopping-item')).toHaveCount(11);
  });
});
