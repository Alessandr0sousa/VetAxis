import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';

import { Internacao } from './internacao';

describe('Internacao', () => {
  let component: Internacao;
  let fixture: ComponentFixture<Internacao>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Internacao],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideRouter([])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(Internacao);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
