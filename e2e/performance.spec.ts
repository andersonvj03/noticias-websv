import { expect, test } from "@playwright/test";
import { mockNews } from "./news-fixtures";

// Spec 006: ≥ 50 fps on a mid-range desktop. Measured with the real GPU: headless Chromium
// otherwise renders WebGL in software (SwiftShader), which says nothing about the device.
test.use({
  launchOptions: { args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=vulkan"] },
});

test("sigue fluido con 500 noticias (≥ 50 fps al mover el mapa)", async ({ page }, info) => {
  test.skip(!!process.env.CI || info.project.name !== "desktop", "Medición local en escritorio");
  await mockNews(page, { count: 500 });
  await page.goto("/");
  const map = page.getByTestId("salvador-map");
  await expect(map).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await expect(map).toHaveAttribute("data-news-count", "500");

  const box = (await map.boundingBox())!;
  const fps = page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let frames = 0;
        const start = performance.now();
        const count = (t: number) => {
          frames += 1;
          if (t - start < 2000) requestAnimationFrame(count);
          else resolve((frames * 1000) / (t - start));
        };
        requestAnimationFrame(count);
      }),
  );
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 0; i < 60; i++) {
    await page.mouse.move(box.x + box.width / 2 + Math.sin(i / 5) * 150, box.y + box.height / 2, {
      steps: 2,
    });
  }
  await page.mouse.up();
  const measured = await fps;
  info.annotations.push({ type: "fps", description: measured.toFixed(1) });
  expect(measured).toBeGreaterThanOrEqual(50);
});
