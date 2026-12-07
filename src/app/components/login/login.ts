import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { InstalacaoAppService } from '@shared/services';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-login',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrls: ['./login.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  readonly instalacao = inject(InstalacaoAppService);

  form = input.required<FormGroup>();
  loading = input<boolean>(false);
  errorMessage = input<string | null>(null);

  submit = output<void>();
}
