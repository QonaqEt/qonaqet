import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { business } from './testing';

/** Test köməkçisi: səhifəni b1 biznesi seçilmiş halda göstərir. */
export async function renderWithBusiness<T>(component: Type<T>) {
  localStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl('')] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(component);
  http.expectOne('/api/v1/business/mine').flush({ businesses: [{ ...business('b1', 'Çayxana'), role: 'Owner' }], applications: [] });
  const root = fixture.nativeElement as HTMLElement;
  const stable = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  return { http, root, stable, fixture };
}

export const buttonNamed = (root: ParentNode, name: string) =>
  [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === name) as HTMLButtonElement;

export const typeInto = (root: HTMLElement, id: string, value: string, blur = false) => {
  const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  if (blur) input.dispatchEvent(new Event('blur'));
};
