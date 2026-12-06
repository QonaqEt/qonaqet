import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideApiBaseUrl } from '@qonaqet/api-client';

/** Test köməkçisi: səhifəni saxta HTTP ilə göstərir (yalnız spec fayllarında). */
export async function render<T>(component: Type<T>, inputs: Record<string, unknown> = {}) {
  localStorage.clear();
  document.querySelectorAll('.cdk-overlay-container').forEach((e) => e.remove());
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl(''), provideRouter([])] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(component);
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  const root = fixture.nativeElement as HTMLElement;
  const stable = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  await stable();
  return { http, root, stable, fixture };
}

export const buttonNamed = (root: ParentNode, name: string) =>
  [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === name) as HTMLButtonElement;

export const typeInto = (root: ParentNode, id: string, value: string, blur = false) => {
  const input = root.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`#${id}`)!;
  input.value = value;
  input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input'));
  if (blur) input.dispatchEvent(new Event('blur'));
};

export const check = (root: ParentNode, id: string, value: boolean) => {
  const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
  input.checked = value;
  input.dispatchEvent(new Event('change'));
};

/** Dialoqun səbəb sahəsini doldurub təsdiq düyməsini basır. */
export async function answerPrompt(stable: () => Promise<void>, reason: string, confirmLabel: string) {
  await stable();
  const dialog = document.querySelector('[role="alertdialog"]')!;
  const textarea = dialog.querySelector('textarea');
  if (textarea) {
    textarea.value = reason;
    textarea.dispatchEvent(new Event('input'));
    await stable();
  }
  buttonNamed(dialog, confirmLabel).click();
  await stable();
}
