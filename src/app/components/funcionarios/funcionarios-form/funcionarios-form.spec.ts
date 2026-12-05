import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FuncionariosForm } from './funcionarios-form';

describe('FuncionariosForm', () => {
  let component: FuncionariosForm;
  let fixture: ComponentFixture<FuncionariosForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FuncionariosForm],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(FuncionariosForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
