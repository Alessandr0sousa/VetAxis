import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UserProfileService } from '@infrastructure/storage';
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

  it('só pede os funcionários quando a conta não é de autônomo (a API recusa com 403)', () => {
    const http = TestBed.inject(HttpTestingController);
    const perfil = TestBed.inject(UserProfileService);
    const pedidos = () => http.match((r) => r.url.includes('funcionarios')).length;
    expect(pedidos()).toBe(1);

    perfil.setUserProfile({
      nome: 'X', login: 'x@x.com', role: 'VETERINARIO', clinicaId: 2, clinicaNome: 'C', clinicaLogo: null, autonomo: true,
    });
    TestBed.createComponent(VeterinariosConfig).detectChanges();
    expect(pedidos()).toBe(0);
    perfil.clearUserProfile();
  });
});
