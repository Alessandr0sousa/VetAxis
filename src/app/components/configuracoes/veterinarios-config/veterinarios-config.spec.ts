import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VeterinariosConfig } from './veterinarios-config';

describe('VeterinariosConfig', () => {
  let component: VeterinariosConfig;
  let fixture: ComponentFixture<VeterinariosConfig>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VeterinariosConfig],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(VeterinariosConfig);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
