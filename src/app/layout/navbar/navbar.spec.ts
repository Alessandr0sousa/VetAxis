import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UserProfileService } from '@infrastructure/storage';
import { Navbar } from './navbar';

describe('Navbar', () => {
  let component: Navbar;
  let fixture: ComponentFixture<Navbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Navbar);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('mostra Alterar senha só para quem entra com senha', () => {
    const perfil = TestBed.inject(UserProfileService);
    const dados = { nome: 'Ana', login: 'a@x.com', role: 'ADMIN', clinicaId: 1, clinicaNome: 'C', clinicaLogo: null };
    const item = () => (fixture.nativeElement as HTMLElement).querySelector('a[href="/alterar-senha"]');

    perfil.setUserProfile(dados);
    component.menuUsuarioAberto.set(true);
    fixture.detectChanges();
    expect(item()).not.toBeNull();

    perfil.setUserProfile({ ...dados, google: true });
    fixture.detectChanges();
    expect(item()).toBeNull();
    perfil.clearUserProfile();
  });
});
