import {expect,ownName,press,test} from './fixtures.js';

// The skeleton plan's second piece: every save button, while it saves, shows a spinner and its pending words and keeps its width.
test('Join keeps its width while it saves, shows a spinner with Joining…, and stills the spinner under reduced motion',async({page})=>{
  let release!:()=>void;const held=new Promise<void>(resolve=>release=resolve);
  await page.route('**/api/join',async route=>{await held;await route.continue();});
  await page.goto('/');
  const button=page.locator('footer button[form="join"]');
  await expect(button).toBeVisible();
  // A label longer than the pending words, which is when the button would shrink: React leaves this edited text alone.
  await button.locator('.rz-pending__label').evaluate(label=>{label.textContent='Join the Olympics volunteers today';});
  const cell=button.locator('.rz-pending'),idle=(await cell.boundingBox())!;
  await page.getByLabel('Full name',{exact:true}).fill(ownName('Save pending'));
  await page.getByLabel('Password',{exact:true}).fill(process.env.E2E_OLYMPICS_PASSWORD!);
  await page.getByRole('radiogroup',{name:"What's your job today?"}).getByRole('radio',{name:/^Start line/}).click();
  await press(button);
  await expect(button.getByText('Joining…')).toBeVisible();
  await expect(button.locator('.rz-spinner')).toBeVisible();
  const busy=(await cell.boundingBox())!;
  expect(busy.width).toBe(idle.width);
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.emulateMedia({reducedMotion:'reduce'});
  const duration=await button.locator('.rz-spinner').evaluate(spinner=>getComputedStyle(spinner).animationDuration);
  expect(parseFloat(duration)).toBe(3);
  release();
  await expect(button).toHaveCount(0);
});
