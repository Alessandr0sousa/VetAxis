import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ComponentRef,
  Input,
  Type,
  ViewChild,
  ViewContainerRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { BaseEntity } from '../../models/base-entity';
import { ColumnAction, Columns } from '../../models/columns';
import { Page } from '../../models/page';

/** Contrato mínimo do serviço de CRUD usado pela lista. */
export interface CrudService<T> {
  listar(page: number, size: number): Observable<Page<T>>;
  buscarPorId(id: number): Observable<T>;
  salvar(item: T): Observable<T>;
  atualizar(item: T): Observable<T>;
  excluir?(id: number): Observable<void>;
}

/** Contrato mínimo do formulário exibido pela lista (BaseForm ou equivalente). */
interface ListForm<T> {
  dto?: T;
  salvar: { subscribe(fn: (item: T) => void): unknown };
  cancelar: { subscribe(fn: () => void): unknown };
}

@Component({
  selector: 'app-generic-list',
  imports: [FormsModule],
  templateUrl: './generic-list.html',
  styleUrls: ['./generic-list.scss'],
})
export class GenericList<T extends BaseEntity> implements AfterViewInit {
  @Input({ required: true }) service!: CrudService<T>;
  @Input({ required: true }) formComponent!: Type<ListForm<T>>;
  @Input() filtroFn: (item: T, filtro: string) => boolean = () => true;
  @Input() columns: Columns<T>[] = [];
  @Input() iconAdd = 'fa-solid fa-plus';
  @Input() formInputName = 'dto';
  /** Nome no plural exibido no título (ex.: "Clientes"). */
  @Input() title = 'Registros';
  /** Nome no singular usado no botão de adicionar (ex.: "Cliente"). */
  @Input() itemLabel = 'registro';
  @Input() pageSize = 10;
  /** Exibe o botão "Novo ..." (false para perfis que só consultam). */
  @Input() podeCriar = true;
  /**
   * Mensagem de sucesso personalizada após salvar. Recebe o que foi enviado e a resposta;
   * retornar null usa a mensagem padrão.
   */
  @Input() mensagemAposSalvar?: (enviado: T, resposta: T) => string | null;

  private readonly cdr = inject(ChangeDetectorRef);
  private readonly router = inject(Router);
  private readonly alertService = inject(AlertService);
  private readonly perfil = inject(UserProfileService);

  readonly data = signal<T[]>([]);
  readonly filtro = signal('');
  readonly filtrados = computed(() => {
    const termo = this.filtro().trim().toLowerCase();
    if (!termo) return this.data();
    return this.data().filter((item) => {
      try {
        return this.filtroFn(item, termo);
      } catch {
        return false;
      }
    });
  });

  readonly formVisible = signal(false);
  readonly carregando = signal(false);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly currentPage = signal(0);

  @ViewChild('formContainer', { read: ViewContainerRef }) formContainer?: ViewContainerRef;

  ngAfterViewInit(): void {
    this.listar();
  }

  listar(page = this.currentPage()): void {
    this.carregando.set(true);
    this.service.listar(page, this.pageSize).subscribe({
      next: (dados) => {
        this.data.set(dados.content ?? []);
        this.totalPages.set(dados.totalPages ?? 0);
        this.totalElements.set(dados.totalElements ?? dados.content?.length ?? 0);
        this.currentPage.set(dados.number ?? page);
        this.carregando.set(false);
      },
      error: () => {
        this.carregando.set(false);
        this.alertService.error(`Erro ao carregar ${this.title.toLowerCase()}.`);
      },
    });
  }

  irParaPagina(page: number): void {
    if (page < 0 || page >= this.totalPages() || page === this.currentPage()) return;
    this.listar(page);
  }

  abrirForm(item?: T): void {
    this.formVisible.set(true);
    this.cdr.detectChanges();
    if (!this.formContainer) return;

    this.formContainer.clear();
    const compRef: ComponentRef<ListForm<T>> = this.formContainer.createComponent(this.formComponent);
    compRef.setInput(this.formInputName, item);
    compRef.instance.salvar.subscribe((salvo: T) => this.salvar(salvo));
    compRef.instance.cancelar.subscribe(() => this.fecharForm());
  }

  fecharForm(): void {
    this.formContainer?.clear();
    this.formVisible.set(false);
  }

  executarAcao(acao: ColumnAction<T>, row: T): void {
    if (acao.type === 'edit') {
      this.editar(row.id);
    } else if (acao.type === 'consultar') {
      this.agendarConsulta(row.id);
    } else if (acao.type === 'delete') {
      void this.excluir(acao, row);
    } else if (typeof acao.callback === 'function') {
      acao.callback(row);
    }
  }

  acoesVisiveis(acoes: ColumnAction<T>[]): ColumnAction<T>[] {
    return acoes.filter((a) => (!a.roles?.length || this.perfil.possuiPerfil(a.roles)) && (a.visivel?.() ?? true));
  }

  private async excluir(acao: ColumnAction<T>, row: T): Promise<void> {
    if (!this.service.excluir) return;
    const texto = acao.confirmacao?.(row) ?? `Excluir este ${this.itemLabel}? Esta ação não pode ser desfeita.`;
    if (!(await this.alertService.confirm(texto, acao.title))) return;

    this.service.excluir(row.id).subscribe({
      next: () => {
        const pagina = this.data().length === 1 && this.currentPage() > 0 ? this.currentPage() - 1 : this.currentPage();
        this.listar(pagina);
        this.alertService.success('Removido com sucesso.');
      },
      error: (err) => this.alertService.error(err?.error?.message || 'Erro ao excluir.'),
    });
  }

  editar(id: number): void {
    this.service.buscarPorId(id).subscribe({
      next: (item) => this.abrirForm(item),
      error: () => this.alertService.error('Erro ao buscar dados.'),
    });
  }

  /** Abre a agenda com o formulário de consulta e o pet pré-selecionado. */
  agendarConsulta(id: number): void {
    this.service.buscarPorId(id).subscribe({
      next: (item) => this.router.navigate(['/agenda'], { state: { pet: item } }),
      error: () => this.alertService.error('Erro ao buscar dados.'),
    });
  }

  salvar(item: T): void {
    const atualizando = !!item.id;
    const request$ = atualizando ? this.service.atualizar(item) : this.service.salvar(item);

    request$.subscribe({
      next: (resposta) => {
        this.fecharForm();
        this.listar(atualizando ? this.currentPage() : 0);
        const personalizada = resposta ? this.mensagemAposSalvar?.(item, resposta) : null;
        this.alertService.success(personalizada ?? (atualizando ? 'Atualizado com sucesso.' : 'Salvo com sucesso.'));
      },
      error: (err) => {
        // 409/400 trazem uma mensagem de negócio clara; mostra ela no lugar da genérica.
        this.alertService.error(err?.error?.message || (atualizando ? 'Erro ao atualizar.' : 'Erro ao salvar.'));
      },
    });
  }

  valorCelula(row: T, col: Columns<T>): unknown {
    const field = col.field;
    if (!field) return '';
    if (typeof field === 'function') return field(row);
    return String(field)
      .split('.')
      .reduce<any>((acc, part) => acc?.[part], row);
  }
}
