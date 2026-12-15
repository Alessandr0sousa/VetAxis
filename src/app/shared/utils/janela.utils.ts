import { Observable } from 'rxjs';

/**
 * Abre em outra aba o endereço devolvido pela API (ex.: WhatsApp). A aba é aberta já no clique, antes da
 * resposta, para o navegador não bloqueá-la; bloqueada, o endereço abre na aba atual.
 */
export function abrirEmOutraAba(resposta: Observable<{ url: string }>, aoFalhar: (err: { error?: { message?: string } }) => void): void {
  const janela = window.open('', '_blank');
  resposta.subscribe({
    next: ({ url }) => {
      (janela ?? window).location.href = url;
    },
    error: (err) => {
      janela?.close();
      aoFalhar(err);
    },
  });
}
