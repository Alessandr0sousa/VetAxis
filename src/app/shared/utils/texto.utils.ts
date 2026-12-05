/** Verifica se algum dos valores contém o termo (case-insensitive, ignora nulos). */
export function contemTexto(termo: string, ...valores: unknown[]): boolean {
  const t = termo.toLowerCase();
  return valores.some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(t));
}

const digitos = (valor: unknown) => String(valor ?? '').replace(/\D/g, '');

export function formatarCPF(valor: unknown): string {
  const d = digitos(valor);
  return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : String(valor ?? '');
}

export function formatarCNPJ(valor: unknown): string {
  const d = digitos(valor);
  return d.length === 14
    ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
    : String(valor ?? '');
}

export function formatarTelefone(valor: unknown): string {
  const d = digitos(valor);
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  return String(valor ?? '');
}
