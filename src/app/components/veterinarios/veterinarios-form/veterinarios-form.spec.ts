import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VeterinariosForm } from './veterinarios-form';

describe('VeterinariosForm', () => {
  let component: VeterinariosForm;
  let fixture: ComponentFixture<VeterinariosForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VeterinariosForm],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(VeterinariosForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
