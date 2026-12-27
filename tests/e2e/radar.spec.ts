import { expect, test } from '@playwright/test';

test.describe('Radar Vivienda BCN E2E', () => {
  test('renders bilingual UI (CA/ES), accessible controls and loads neighborhood radiografia', async ({
    page
  }) => {
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('lang', 'ca');
    await expect(page.getByRole('heading', { name: 'Radar Vivienda BCN' })).toBeVisible();
    await expect(page.locator('#map')).toBeVisible();
    await expect(page.locator('label[for="address-search"]')).toBeAttached();

    await expect(page.getByRole('heading', { name: 'Pròximament · Roadmap obert' })).toBeVisible();

    await page.getByRole('button', { name: 'ES', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByRole('heading', { name: 'Radiografía antes de firmar' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Próximamente · Roadmap abierto' })).toBeVisible();
    await expect(page.locator('.empty-pillars')).toContainText('Incasòl');
    await expect(page.locator('.empty-pillars .badge-new')).toHaveCount(2);
    await expect(page.locator('.empty-pillars .badge-new').first()).toHaveText('Novedad');
    await expect(page.locator('.empty-roadmap')).not.toContainText('Incasòl');

    await page.locator('[data-preset="eixample"]').click();
    await expect(page.locator('#empty-state')).toBeHidden();
    await expect(page.locator('#report-content')).toBeVisible();
    await expect(page.locator('#map-legend')).toBeVisible();
    await expect(page.locator('#map-legend').getByText('Piso turístico (HUT)')).toBeVisible();
    await expect(page.locator('#map .radar-pin-home')).toHaveCount(1);
    await expect(page.locator('#map .radar-pin-hut').first()).toBeVisible();
    await expect(page.locator('#map .radar-pin-obra').first()).toBeVisible();
    await expect(page.locator('#map .radar-pin-bicing').first()).toBeVisible();
    await expect(page.locator('#map .radar-pin-terrace').first()).toBeVisible();
    await expect(page.locator('#map .radar-pin-transport')).toHaveCount(0);
    await expect(page.locator('#map .radar-pin-health')).toHaveCount(0);
    await expect(page.locator('#map .radar-pin-park')).toHaveCount(0);
    const transportToggle = page.locator('.legend-toggle[data-layer="transport"]');
    const healthToggle = page.locator('.legend-toggle[data-layer="health"]');
    const parksToggle = page.locator('.legend-toggle[data-layer="parks"]');
    await expect(transportToggle).toHaveAttribute('aria-pressed', 'false');
    await expect(healthToggle).toHaveAttribute('aria-pressed', 'false');
    await expect(parksToggle).toHaveAttribute('aria-pressed', 'false');

    await page.locator('[data-toggle-services]').click();
    await expect(transportToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(healthToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(parksToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-toggle-services]')).toHaveText('Ocultar del mapa');
    await expect(page.locator('#map .radar-pin-transport').first()).toBeVisible();
    await expect(page.locator('#map .radar-pin-health').first()).toBeVisible();
    await expect(page.locator('#map .radar-pin-park').first()).toBeVisible();

    await healthToggle.click();
    await expect(healthToggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#map .radar-pin-health')).toHaveCount(0);
    await expect(page.locator('#map .radar-pin-transport').first()).toBeVisible();

    const hutsLegendToggle = page.locator('.legend-toggle[data-layer="huts"]');
    await hutsLegendToggle.click();
    await expect(hutsLegendToggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#map .radar-pin-hut')).toHaveCount(0);
    await hutsLegendToggle.click();
    await expect(hutsLegendToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#map .radar-pin-hut').first()).toBeVisible();
    await expect(page.locator('#report-content article.info-card')).toHaveCount(10);
    await expect(page.locator('#report-content article.info-card.is-new-feature')).toHaveCount(2);
    await expect(page.locator('#report-content .badge-new').first()).toHaveText('Novedad');
    await expect(page.getByRole('heading', { name: 'Precio medio del alquiler (Incasòl)' })).toBeVisible();
    await expect(page.getByText(/1\.?365,40 €\/mes/)).toBeVisible();
    await expect(page.getByText('18,85 €/m²')).toBeVisible();
    await expect(page.getByText('312')).toBeVisible();
    await expect(page.getByText(/2T 2026/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Eficiencia energética (ICAEN)' })).toBeVisible();
    await expect(page.getByText('Certificado de edificio completo', { exact: true })).toBeVisible();
    await expect(page.getByText('176.4 kWh/m²·a')).toBeVisible();
    await expect(page.getByText('1.69 (ref. CTE 0.49)')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Consumo primario no renovable: E' })).toBeVisible();
    await expect(page.getByText(/Distribución en la parcela/)).toBeVisible();
    await expect(page.locator('.energy-dist-chip', { hasText: /^E ×2$/ })).toBeVisible();
    await expect(page.locator('.energy-dist-chip', { hasText: /^F ×1$/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Servicios esenciales a pie' })).toBeVisible();
    await expect(page.getByText('Transporte público más cercano')).toBeVisible();
    await expect(page.getByText('CAP / CUAP más cercano')).toBeVisible();
    await expect(page.getByText(/FGC - Provença/).first()).toBeVisible();
    await expect(page.getByText(/CAP Manso/).first()).toBeVisible();
    await expect(page.getByText(/CUAP Ciutat Vella - Peracamps/).first()).toBeVisible();
    await expect(page.getByText(/Jardins de Montserrat/).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ficha del edificio (Catastro)' })).toBeVisible();
    await expect(page.getByText('9828208DF2892H')).toBeVisible();
    await expect(page.getByText('1924')).toBeVisible();
    await expect(page.getByText('Año de construcción / reforma')).toBeVisible();
    await expect(page.getByText('ITE obligatoria (≥ 45 años)')).toBeVisible();
    await expect(page.getByText('Sede Electrónica del Catastro').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Terrazas a pie de calle (≤ 75 m)' })).toBeVisible();
    await expect(page.getByText('En ejecución')).toBeVisible();
    await expect(page.getByText('En execució')).toHaveCount(0);
    await expect(page.getByText('Ayuntamiento de Barcelona').first()).toBeVisible();
    await expect(page.locator('.footer-disclaimer')).toBeVisible();
    await expect(page.locator('.footer-disclaimer')).toContainText('no edita ni actualiza manualmente');
    await expect(page.locator('.report-disclaimer')).toBeVisible();
    await expect(page.locator('.report-disclaimer')).toContainText('Ayuntamiento de Barcelona');
    await expect(page.getByText('HUTB-004120')).toBeVisible();
    await expect(page.getByText(/HUTB-004120 · 4 plazas/)).toBeVisible();
    await expect(page.getByText('Barcelona - Eixample')).toBeVisible();
    await expect(page.getByText('C. BALMES, 108')).toBeVisible();
    await expect(page.getByRole('button', { name: /Exportar \/ Imprimir PDF/i })).toBeVisible();
  });

  test('supports address search autocomplete and accessible sources modal at 720p', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');

    const input = page.locator('#address-search');
    await input.fill('Balmes');
    const option = page.locator('#search-suggestions li').first();
    await expect(option).toBeVisible();
    await option.click();
    await expect(page.locator('#search-suggestions')).toBeHidden();

    await expect(page.locator('#report-content')).toBeVisible();
    await expect(
      page.locator('#report-content').getByRole('heading', { name: 'Carrer de Balmes 98-100, Barcelona' })
    ).toBeVisible();
    await expect(page.locator('#print-header')).toBeHidden();

    await page.locator('#btn-sources').click();
    const modal = page.locator('#sources-modal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.disclaimer-box')).toBeVisible();
    await expect(modal.locator('a[href*="dataset/transports"]')).toBeVisible();
    await expect(modal.locator('a[href*="sanitat-hospitals-atencio-primaria"]')).toBeVisible();
    await expect(modal.locator('a[href*="culturailleure-parcsjardins"]')).toBeVisible();
    await expect(modal.locator('a[href*="j6ii-t3w2"]')).toBeVisible();
    await expect(modal.locator('a[href*="estadistiques/b37xv8wcjh"]')).toBeVisible();
    const closeBtn = page.locator('#btn-close-modal');
    await expect(closeBtn).toBeInViewport();
    await closeBtn.click();
    await expect(modal).toBeHidden();
  });

  test('returns proper HTTP errors on invalid API coordinates and unknown routes', async ({
    request
  }) => {
    const badApi = await request.get('/api/radiografia?lat=0&lng=0');
    expect(badApi.status()).toBe(400);

    const missingPage = await request.get('/ruta-que-no-existe');
    expect(missingPage.status()).toBe(404);
  });

  test('loads radiografia directly from shareable URL, copies link, and ignores invalid coords', async ({
    page
  }) => {
    await page.goto('/?lat=41.39207&lng=2.15916&q=Carrer+de+Balmes+100&lang=es');

    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.locator('#report-content')).toBeVisible();
    await expect(
      page.locator('#report-content').getByRole('heading', { name: 'Carrer de Balmes 100' })
    ).toBeVisible();
    await expect(page.locator('#address-search')).toHaveValue('Carrer de Balmes 100');

    const copyBtn = page.locator('#btn-copy-link');
    await expect(copyBtn).toBeVisible();
    await expect(copyBtn).toHaveText('Copiar enlace');
    await copyBtn.click();
    await expect(copyBtn).toHaveText('Enlace copiado ✓');
    await expect(copyBtn).toHaveAttribute('data-copied', 'true');

    await page.goto('/?lat=0&lng=0&lang=es');
    await expect(page.locator('#empty-state')).toBeVisible();
    await expect(page.locator('#report-content')).toBeHidden();
  });
});
