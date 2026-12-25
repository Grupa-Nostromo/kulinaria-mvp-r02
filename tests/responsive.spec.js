import { expect, test } from '@playwright/test';
import { attachErrorCollector, gotoApp, openNav } from './helpers.js';

// Macierz szerokości uruchamiamy raz (w projekcie desktop-chromium), zmieniając viewport w locie.
test.skip(({ isMobile }) => Boolean(isMobile), 'Macierz responsywności obejmuje wszystkie szerokości w jednym przebiegu');

const WIDTHS = [320, 360, 390, 640, 641, 768, 1024, 1279, 1280, 1440, 1920];

function heightFor(width) {
  if (width <= 390) return 760;
  if (width <= 768) return 1024;
  return 900;
}

async function goHash(page, hash) {
  await page.evaluate((nextHash) => {
    window.location.hash = nextHash;
  }, hash);
}

async function expectNoOverflow(page) {
  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    return {
      docScroll: doc.scrollWidth,
      docClient: doc.clientWidth,
      bodyScroll: body.scrollWidth,
      innerWidth: window.innerWidth,
    };
  });
  expect(metrics.docScroll, `poziomy scroll dokumentu (${metrics.docScroll} > ${metrics.docClient})`).toBeLessThanOrEqual(
    metrics.docClient + 1,
  );
  expect(metrics.innerWidth).toBe(metrics.docClient);
}

async function gridColumnCount(page, selector) {
  return page.locator(selector).first().evaluate((element) => {
    const columns = getComputedStyle(element).gridTemplateColumns;
    return columns.split(' ').filter((part) => part.trim() !== '').length;
  });
}

test.describe('Responsywność i układ', () => {
  test('brak poziomego przewijania na wszystkich szerokościach i widokach', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = attachErrorCollector(page);
    await gotoApp(page, '#/przepisy');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    for (const width of WIDTHS) {
      await test.step(`szerokość ${width}px`, async () => {
        await page.setViewportSize({ width, height: heightFor(width) });
        await expectNoOverflow(page);

        for (const [hash, ready] of [
          ['#/przepis/pierogi-ruskie', 'recipe-detail'],
          ['#/plan', 'planner-board'],
          ['#/zakupy', 'shopping-empty'],
          ['#/nowy-przepis', 'recipe-form'],
          ['#/przepisy', 'recipe-grid'],
        ]) {
          await goHash(page, hash);
          await expect(page.getByTestId(ready)).toBeVisible();
          await expectNoOverflow(page);
        }
      });
    }
    expect(errors).toEqual([]);
  });

  test('nawigacja: sidebar od 1024 px, nagłówek i dolny pasek poniżej 1024 px', async ({ page }) => {
    await gotoApp(page, '#/przepisy');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    for (const width of [320, 360, 390, 768, 1023]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(page.locator('.sidebar'), `${width}: sidebar ukryty`).toBeHidden();
      await expect(page.locator('.mobile-header'), `${width}: nagłówek mobilny`).toBeVisible();
      await expect(page.locator('.bottom-nav'), `${width}: dolna nawigacja`).toBeVisible();
      await expect(page.getByTestId('nav-recipes'), `${width}: sidebar niedostępny`).toBeHidden();
      await expect(page.getByTestId('bottom-nav-recipes'), `${width}: Przepisy w dolnym pasku`).toBeVisible();
      await expect(page.getByTestId('bottom-nav-favorites')).toBeVisible();
      await expect(page.getByTestId('bottom-nav-planner')).toBeVisible();
      await expect(page.getByTestId('bottom-nav-shopping')).toBeVisible();
      await expect(page.getByTestId('mobile-add-recipe')).toBeVisible();

      const layout = await page.evaluate(() => {
        const header = document.querySelector('.mobile-header').getBoundingClientRect();
        const bottomNav = document.querySelector('.bottom-nav').getBoundingClientRect();
        const main = document.getElementById('main-content').getBoundingClientRect();
        return {
          headerTop: header.top,
          headerBottom: header.bottom,
          headerLeft: header.left,
          headerRight: header.right,
          bottomNavBottom: bottomNav.bottom,
          bottomNavTop: bottomNav.top,
          bottomNavLeft: bottomNav.left,
          bottomNavRight: bottomNav.right,
          mainTop: main.top,
          viewport: { width: window.innerWidth, height: window.innerHeight },
        };
      });
      expect(layout.headerTop).toBe(0);
      expect(layout.headerLeft).toBe(0);
      expect(Math.round(layout.headerRight)).toBe(layout.viewport.width);
      expect(Math.round(layout.bottomNavBottom)).toBe(layout.viewport.height);
      expect(Math.round(layout.bottomNavLeft)).toBe(0);
      expect(Math.round(layout.bottomNavRight)).toBe(layout.viewport.width);
      expect(layout.mainTop, `${width}: treść nie schowana pod nagłówkiem`).toBeGreaterThanOrEqual(64);

      // Po przewinięciu do stopki dolny pasek nie zasłania jej treści.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const footerGap = await page.evaluate(() => {
        const footer = document.querySelector('.site-footer').getBoundingClientRect();
        const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
        return { footerBottom: footer.bottom, navTop: nav.top };
      });
      expect(footerGap.footerBottom, `${width}: stopka nad dolnym paskiem`).toBeLessThanOrEqual(footerGap.navTop + 1);
      await page.evaluate(() => window.scrollTo(0, 0));
    }

    for (const width of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.locator('.sidebar'), `${width}: sidebar widoczny`).toBeVisible();
      await expect(page.getByTestId('nav-recipes'), `${width}: Przepisy w sidebarze`).toBeVisible();
      await expect(page.locator('.mobile-header'), `${width}: brak nagłówka mobilnego`).toBeHidden();
      await expect(page.locator('.bottom-nav'), `${width}: brak dolnego paska`).toBeHidden();

      const box = await page.locator('.sidebar').boundingBox();
      expect(Math.round(box.x)).toBe(0);
      expect(Math.round(box.width)).toBe(276);
      // Sidebar jest przyklejony podczas przewijania.
      await page.evaluate(() => window.scrollTo(0, 600));
      const navBox = await page.getByTestId('nav-recipes').boundingBox();
      expect(navBox.y).toBeGreaterThanOrEqual(0);
      expect(navBox.y).toBeLessThan(900);
      await page.evaluate(() => window.scrollTo(0, 0));
    }
  });

  test('siatka katalogu zmienia liczbę kolumn wraz z szerokością ekranu', async ({ page }) => {
    await gotoApp(page, '#/przepisy');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    const expected = new Map([
      [320, 1],
      [360, 1],
      [390, 1],
      [640, 1],
      [641, 2],
      [768, 2],
      [1024, 2],
      [1279, 3],
      [1280, 3],
      [1440, 4],
      [1920, 4],
    ]);

    for (const [width, columns] of expected) {
      await page.setViewportSize({ width, height: heightFor(width) });
      const actual = await gridColumnCount(page, '.recipe-grid');
      expect(actual, `katalog @ ${width}px`).toBe(columns);
      const cardBox = await page.getByTestId('recipe-card').first().boundingBox();
      const gridBox = await page.locator('.recipe-grid').boundingBox();
      expect(cardBox.width).toBeGreaterThan(200);
      expect(cardBox.x).toBeGreaterThanOrEqual(gridBox.x);
      expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(gridBox.x + gridBox.width + 1);
    }
  });

  test('układ detalu, planu, zakupów i formularza na desktopie, tablecie i telefonie', async ({ page }) => {
    // Desktop 1440 px: dwie kolumny tam, gdzie mają sens, sticky panel składników.
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoApp(page, '#/przepis/pierogi-ruskie');
    await expect(page.getByTestId('recipe-detail')).toBeVisible();
    expect(await gridColumnCount(page, '.detail-grid')).toBe(2);
    expect(await page.locator('.ingredients-card').evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
    expect(await page.locator('.detail-hero').evaluate((el) => Math.round(el.getBoundingClientRect().width))).toBeGreaterThan(
      600,
    );
    const desktopIngredients = await page.locator('.ingredients-card').boundingBox();
    const desktopSteps = await page.locator('.steps-card').boundingBox();
    expect(desktopIngredients.x).toBeGreaterThan(desktopSteps.x);

    await goHash(page, '#/przepisy');
    await expect(page.getByTestId('recipe-grid')).toBeVisible();
    await expect(page.locator('.hero-art')).toBeVisible();

    await goHash(page, '#/plan');
    await expect(page.getByTestId('planner-board')).toBeVisible();
    const desktopBoard = await page.locator('.planner-board').evaluate((el) => {
      const style = getComputedStyle(el);
      return { display: style.display, direction: style.flexDirection };
    });
    expect(desktopBoard).toEqual({ display: 'flex', direction: 'column' });
    await expect(page.locator('.planner-header-row')).toBeVisible();

    await goHash(page, '#/zakupy');
    await expect(page.getByTestId('shopping-empty')).toBeVisible();
    expect(await gridColumnCount(page, '.shopping-layout')).toBe(2);
    expect(await page.locator('.manual-card').evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
    const progressBox = await page.getByTestId('shopping-progress').boundingBox();
    const manualBox = await page.locator('.manual-card').boundingBox();
    expect(manualBox.x).toBeGreaterThan(progressBox.x);

    await goHash(page, '#/nowy-przepis');
    await expect(page.getByTestId('recipe-form')).toBeVisible();
    expect(await gridColumnCount(page, '.add-layout')).toBe(2);
    await expect(page.locator('.add-aside')).toBeVisible();

    // Tablet / mały desktop 1024 px: sidebar zostaje, układy się upraszczają.
    await page.setViewportSize({ width: 1024, height: 900 });
    await goHash(page, '#/przepis/pierogi-ruskie');
    await expect(page.getByTestId('recipe-detail')).toBeVisible();
    expect(await gridColumnCount(page, '.detail-grid')).toBe(1);
    expect(await page.locator('.ingredients-card').evaluate((el) => getComputedStyle(el).position)).toBe('static');
    const tabletIngredients = await page.locator('.ingredients-card').boundingBox();
    const tabletSteps = await page.locator('.steps-card').boundingBox();
    expect(tabletIngredients.x).toBeCloseTo(tabletSteps.x, 0);
    expect(tabletIngredients.y).toBeLessThan(tabletSteps.y);

    await goHash(page, '#/przepisy');
    await expect(page.getByTestId('recipe-grid')).toBeVisible();
    await expect(page.locator('.hero-art')).toBeHidden();

    await goHash(page, '#/plan');
    await expect(page.getByTestId('planner-board')).toBeVisible();
    await expect(page.locator('.planner-header-row')).toBeHidden();
    expect(await page.locator('.planner-board').evaluate((el) => getComputedStyle(el).display)).toBe('grid');
    expect(await gridColumnCount(page, '.planner-board')).toBe(2);

    await goHash(page, '#/zakupy');
    await expect(page.getByTestId('shopping-empty')).toBeVisible();
    expect(await gridColumnCount(page, '.shopping-layout')).toBe(1);
    expect(await page.locator('.manual-card').evaluate((el) => getComputedStyle(el).position)).toBe('static');
    const tabletProgress = await page.getByTestId('shopping-progress').boundingBox();
    const tabletManual = await page.locator('.manual-card').boundingBox();
    expect(tabletManual.y).toBeGreaterThan(tabletProgress.y);

    await goHash(page, '#/nowy-przepis');
    await expect(page.getByTestId('recipe-form')).toBeVisible();
    expect(await gridColumnCount(page, '.add-layout')).toBe(1);
    await expect(page.locator('.add-aside')).toBeHidden();

    // Telefon 390 px: wszystko w jednej kolumnie, wygodne odstępy.
    await page.setViewportSize({ width: 390, height: 844 });
    await goHash(page, '#/przepis/pierogi-ruskie');
    await expect(page.getByTestId('recipe-detail')).toBeVisible();
    expect(await gridColumnCount(page, '.detail-grid')).toBe(1);
    expect(await gridColumnCount(page, '.detail-meta')).toBe(2);
    const mobileArt = await page.locator('.detail-hero').boundingBox();
    expect(mobileArt.width).toBeLessThanOrEqual(390 - 28);
    expect(Math.round(mobileArt.width / mobileArt.height * 10) / 10).toBeCloseTo(4 / 3, 1);

    await goHash(page, '#/plan');
    await expect(page.getByTestId('planner-board')).toBeVisible();
    expect(await gridColumnCount(page, '.planner-board')).toBe(1);
    const dayBox = await page.getByTestId('day-pon').boundingBox();
    expect(dayBox.x).toBeGreaterThanOrEqual(14);
    expect(dayBox.x + dayBox.width).toBeLessThanOrEqual(390 - 14);

    await goHash(page, '#/zakupy');
    await expect(page.getByTestId('shopping-empty')).toBeVisible();
    expect(await gridColumnCount(page, '.shopping-layout')).toBe(1);

    await goHash(page, '#/nowy-przepis');
    await expect(page.getByTestId('recipe-form')).toBeVisible();
    const formBox = await page.getByTestId('recipe-form').boundingBox();
    expect(formBox.x).toBeGreaterThanOrEqual(14);
    expect(formBox.x + formBox.width).toBeLessThanOrEqual(390 - 14);
  });

  test('mobile 390 i 320 px: dolna nawigacja, modal wyboru, dotyk i czytelność', async ({ browser }) => {
    test.setTimeout(90_000);

    for (const viewport of [
      { width: 390, height: 844 },
      { width: 320, height: 640 },
    ]) {
      // Każda szerokość dostaje świeży kontekst (czysty IndexedDB i Service Worker).
      const context = await browser.newContext({
        viewport,
        locale: 'pl-PL',
        baseURL: 'http://127.0.0.1:4173',
      });
      const page = await context.newPage();
      const errors = attachErrorCollector(page);
      await gotoApp(page, '#/przepisy');
      await expect(page.getByTestId('recipe-card')).toHaveCount(12);

      await test.step(`${viewport.width}px: dolna nawigacja`, async () => {
        const navBoxes = await page.locator('.bottom-nav-link').evaluateAll((links) =>
          links.map((link) => {
            const rect = link.getBoundingClientRect();
            return { width: rect.width, height: rect.height, left: rect.left, right: rect.right };
          }),
        );
        expect(navBoxes).toHaveLength(4);
        for (const box of navBoxes) {
          expect(box.height).toBeGreaterThanOrEqual(48);
          expect(box.width).toBeGreaterThanOrEqual(70);
          expect(box.left).toBeGreaterThanOrEqual(0);
          expect(box.right).toBeLessThanOrEqual(viewport.width);
        }

        const addBox = await page.getByTestId('mobile-add-recipe').boundingBox();
        expect(addBox.height).toBeGreaterThanOrEqual(36);
        expect(addBox.x + addBox.width).toBeLessThanOrEqual(viewport.width);

        // Wszystkie klikalne elementy w widocznym obszarze mieszczą się w ekranie.
        const clipped = await page.evaluate(() => {
          const vw = window.innerWidth;
          const nodes = [...document.querySelectorAll('button, a, input, select, textarea')];
          return nodes
            .filter((node) => {
              const rect = node.getBoundingClientRect();
              const style = getComputedStyle(node);
              if (rect.width === 0 || rect.height === 0) return false;
              if (style.visibility === 'hidden' || style.display === 'none') return false;
              if (node.closest('.sr-only') || node.classList.contains('skip-link')) return false;
              if (node.closest('.hero-art')) return false;
              // Pasek kategorii to świadomy poziomy scroller — sprawdzamy go osobno niżej.
              if (node.closest('.category-row')) return false;
              return rect.left < -1 || rect.right > vw + 1;
            })
            .map((node) => `${node.tagName}:${node.getAttribute('data-testid') || node.textContent.trim().slice(0, 24)}`);
        });
        expect(clipped).toEqual([]);

        // Poziomy pasek kategorii przewija się wewnątrz siebie, bez przewijania całej strony.
        const categories = await page.locator('.category-row').evaluate((row) => {
          const rect = row.getBoundingClientRect();
          return {
            overflowX: getComputedStyle(row).overflowX,
            scrollWidth: row.scrollWidth,
            clientWidth: row.clientWidth,
            left: rect.left,
            right: rect.right,
          };
        });
        expect(categories.overflowX).toBe('auto');
        expect(categories.right).toBeLessThanOrEqual(viewport.width);
        await page.getByTestId('category-wege').scrollIntoViewIfNeeded();
        await expect(page.getByTestId('category-wege')).toBeVisible();
        await page.getByTestId('category-wszystkie').scrollIntoViewIfNeeded();
      });

      await test.step(`${viewport.width}px: modal wyboru przepisu w planie`, async () => {
        await page.getByTestId('bottom-nav-planner').click();
        await expect(page.getByTestId('planner-board')).toBeVisible();
        await expect(page.getByTestId('bottom-nav-planner')).toHaveAttribute('aria-current', 'page');

        const slot = page.getByTestId('slot-pon-obiad');
        await slot.scrollIntoViewIfNeeded();
        await slot.click();
        const picker = page.getByTestId('recipe-picker');
        await expect(picker).toBeVisible();
        await expect(page.getByTestId('picker-search')).toBeFocused();

        const box = await picker.boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        const closeBox = await picker.getByRole('button', { name: 'Zamknij okno' }).boundingBox();
        expect(closeBox.width).toBeGreaterThanOrEqual(36);
        expect(closeBox.height).toBeGreaterThanOrEqual(36);
        const searchBox = await page.getByTestId('picker-search').boundingBox();
        expect(searchBox.height).toBeGreaterThanOrEqual(40);
        const firstPick = await picker.locator('[data-testid^="pick-"]').first().boundingBox();
        expect(firstPick.height).toBeGreaterThanOrEqual(48);

        await page.getByTestId('picker-search').fill('pierogi');
        await page.getByTestId('pick-pierogi-ruskie').click();
        await expect(picker).toBeHidden();
        await expect(slot).toContainText('Pierogi ruskie');

        // Pasek dolny pokazuje licznik zaplanowanych posiłków.
        await expect(page.locator('.bottom-nav-badge').first()).toHaveText('1/21');
      });

      await test.step(`${viewport.width}px: detal przepisu i akcje`, async () => {
        await page.getByTestId('bottom-nav-recipes').click();
        await expect(page.getByTestId('recipe-grid')).toBeVisible();
        await page.locator('[data-recipe-id="pierogi-ruskie"] .recipe-card-link').click();
        await expect(page.getByTestId('recipe-detail')).toBeVisible();
        await expect(page.getByTestId('bottom-nav-recipes')).toHaveAttribute('aria-current', 'page');

        const stepperBox = await page.getByTestId('servings-plus').boundingBox();
        expect(stepperBox.width).toBeGreaterThanOrEqual(38);
        expect(stepperBox.height).toBeGreaterThanOrEqual(38);
        const addBox = await page.getByTestId('add-to-shopping').boundingBox();
        expect(addBox.height).toBeGreaterThanOrEqual(44);
        expect(addBox.x).toBeGreaterThanOrEqual(0);
        expect(addBox.x + addBox.width).toBeLessThanOrEqual(viewport.width);

        await page.getByTestId('servings-minus').click();
        await expect(page.getByTestId('servings-value')).toHaveText('3');
        await page.getByTestId('add-to-shopping').click();
        await expect(page.getByTestId('go-to-shopping')).toBeVisible();
        await expect(page.locator('.bottom-nav-badge').last()).toHaveText('9');
      });

      await test.step(`${viewport.width}px: lista zakupów`, async () => {
        await page.getByTestId('bottom-nav-shopping').click();
        await expect(page.getByTestId('shopping-item')).toHaveCount(9);
        const checkboxBox = await page.getByTestId('shopping-checkbox').first().boundingBox();
        expect(checkboxBox.width).toBeGreaterThanOrEqual(22);
        expect(checkboxBox.height).toBeGreaterThanOrEqual(22);
        const removeBox = await page.getByTestId('remove-item').first().boundingBox();
        expect(removeBox.width).toBeGreaterThanOrEqual(36);
        expect(removeBox.height).toBeGreaterThanOrEqual(36);
        const manualSubmit = await page.getByTestId('manual-submit').boundingBox();
        expect(manualSubmit.height).toBeGreaterThanOrEqual(44);
        await page.getByTestId('shopping-checkbox').first().check();
        await expect(page.getByTestId('shopping-bought')).toBeVisible();
      });

      await test.step(`${viewport.width}px: formularz nowego przepisu`, async () => {
        await page.getByTestId('mobile-add-recipe').click();
        await expect(page.getByTestId('recipe-form')).toBeVisible();
        await expect(page.locator('.page-title')).toHaveText('Dodaj własny przepis');
        const inputs = await page.locator('.recipe-form input, .recipe-form select, .recipe-form textarea').evaluateAll((nodes) =>
          nodes.map((node) => {
            const rect = node.getBoundingClientRect();
            return { testId: node.getAttribute('data-testid'), width: rect.width, height: rect.height };
          }),
        );
        for (const input of inputs) {
          expect(input.width, input.testId).toBeGreaterThan(100);
          expect(input.height, input.testId).toBeGreaterThanOrEqual(40);
        }
        await page.getByTestId('recipe-submit').click();
        await expect(page.getByTestId('form-errors')).toBeVisible();
      });

      expect(errors).toEqual([]);
      await context.close();
    }
  });

  test('respektuje prefers-reduced-motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoApp(page, '#/przepisy');
    await expect(page.getByTestId('recipe-grid')).toBeVisible();
    const durations = await page.locator('.page').evaluate((el) => {
      const style = getComputedStyle(el);
      return { animationDuration: style.animationDuration, animationIterations: style.animationIterationCount };
    });
    expect(['1e-05s', '0s']).toContain(durations.animationDuration);
    expect(durations.animationIterations).toBe('1');

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('recipe-grid')).toBeVisible();
    const normalDuration = await page.locator('.page').evaluate((el) => getComputedStyle(el).animationDuration);
    expect(normalDuration).not.toBe('0.00001s');
  });
});
