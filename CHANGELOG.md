# Changelog

Todas as mudanças relevantes do frontend VetAxis. O formato segue o
[Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto usa
[versionamento semântico](https://semver.org/lang/pt-BR/): mudanças incompatíveis (como a
exigência de uma nova versão da API) sobem a versão *major*, novos recursos a *minor* e
correções a *patch*. O frontend e a API VetAxis compartilham a mesma numeração.

## [Não lançado]

## [2.15.0] - 2026-12-07

Compatível com a API VetAxis 2.15.0.

### Adicionado
- **Importar NF-e** no estoque (ADMIN e autônomo): escolha o XML da nota e confira cada produto.
  - Cada produto pode ser ligado a um item existente (com sugestão automática), virar um item novo
    ou ser ignorado. A conversão de unidade é ajustável (ex.: 1 CX = 10 FR) e a tela mostra quanto
    entra no estoque.
  - Mostra fornecedor, número, emissão, total, lotes, validades e parcelas, e avisa quando a nota
    já foi importada.
  - Opção de gerar a despesa no financeiro, uma por parcela, com a categoria editável.

## [2.14.0] - 2026-12-07

Compatível com a API VetAxis 2.14.0.

### Adicionado
- **Internação na tabela de preços:** card "Internação (diária)" com a diária padrão e os planos de
  internação (ex.: Semi-intensiva, UTI), com valores por dia.
- Na admissão, escolha do plano de internação, que mostra o valor da diária.
- No resumo da internação: plano, valor da diária, diárias contadas (até a alta ou até agora) e
  valor estimado.
- **Faturamento:** depois da alta, as internações aparecem em "A faturar" com diárias × valor da
  diária. Cada 24h iniciadas contam uma diária.

## [2.13.1] - 2026-12-07

Compatível com a API VetAxis 2.13.0.

### Alterado
- **Relatório de internamento:** campos no formato pedido pela clínica.
  - Listas de sugestões (datalist): veterinário, tipo de alimentação, forma, mucosa, aspecto da
    urina, aspecto das fezes e prognóstico. Só aceitam as opções da lista (sem diferenciar acento
    e maiúsculas); o texto escolhido é convertido no código da ficha antes do envio.
  - Radio buttons: espécie, estado geral, solicitação de exames, urina, fezes, houve visita e
    indicação de alta.
  - "Exames solicitados / coletados / realizados" só aparece com solicitação de exames = Sim.
  - "Conversa com o responsável" só aparece com visita = Sim.
  - Layout em blocos numerados (Identificação, Alimentação e estado geral, Exames, Parâmetros
    fisiológicos, Visita, Prognóstico), com urina e fezes lado a lado junto do aspecto.

## [2.13.0] - 2026-12-07

Compatível com a API VetAxis 2.13.0.

### Alterado
- **Relatório de internamento:** a evolução da internação foi refeita no formato da ficha de
  monitoramento usada pelas clínicas (paciente, alimentação, estado geral, exames, sinais vitais,
  mucosa, urina e fezes, visita, prognóstico e indicação de alta), com campos obrigatórios e
  regras condicionais iguais às da API.

### Adicionado
- Relatório da evolução para impressão/PDF, a partir do detalhe da internação.
- Lista de exames marcados na evolução.
- Ao abrir um novo relatório, o veterinário já vem preenchido com quem está na escala naquele
  horário (o responsável pela internação, se estiver de plantão). Sem ninguém na escala, fica o
  responsável pela internação.

### Corrigido
- A PA aceita o formato "120/80".

## [2.12.0] - 2026-12-07

Compatível com a API VetAxis 2.12.0.

### Alterado
- **Revisão geral do layout dos formulários:**
  - o título de cada campo fica numa linha só, deixando os campos lado a lado alinhados;
  - linhas desproporcionais reorganizadas no cadastro de pet (Nome/Responsável/Sexo; dados do
    animal; Temperamento e interruptores), serviço, veterinário, funcionário, consulta e estoque;
  - checkboxes não encostam mais no campo vizinho;
  - textos de ajuda e subtítulos encurtados (estoque, planos, comissões, tabela de preços,
    usuários, clínicas, vacina, internação).
- **Tabela de preços › Vacina** passa a escolher a vacina entre as do estoque (em vez de digitar
  o nome). Sem valor informado, sugere o preço de venda do item. Vacina que não está mais no
  estoque aparece como "(fora do estoque)".

## [2.11.0] - 2026-12-07

Compatível com a API VetAxis 2.11.0.

### Adicionado
- Quadro **Insumos da aplicação** no agendamento e na aplicação da vacina: adiciona produtos e
  medicamentos do estoque (agulha, seringa, algodão, álcool...) com a quantidade, enviados no
  campo `itens`.
- Aviso de item indisponível (inativo, vencido ou sem saldo) na vacina e nos insumos.

### Alterado
- **A vacina tem de ser escolhida no estoque** no agendamento e na aplicação: a opção
  "informar manualmente" foi removida. Vacinas vencidas ou sem saldo aparecem marcadas e não
  podem ser escolhidas.

## [2.10.0] - 2026-12-07

Compatível com a API VetAxis 2.10.0.

### Adicionado
- **Protocolo das vacinas** no cadastro do Estoque (medicamento da categoria Vacina): doses da
  série inicial, intervalo entre as doses e reforço (ex.: V10 = 3 doses a cada 21 dias e reforço
  anual).
- Na aplicação da vacina, a seção **Protocolo e próxima dose**:
  - já vem com a dose da série (pelo histórico do pet) e a data da próxima dose ou do reforço;
  - o veterinário pode ajustar o protocolo e a data para aquele pet.
- Card **Vacinas a vencer** no Dashboard:
  - vacinas que vencem dentro da antecedência da clínica (padrão 15 dias) e as atrasadas, em
    vermelho, com o tutor e o telefone (ex.: "V10 de Tygra · 2ª dose de 3 · vence em 3 dias");
  - **Agendar** a próxima dose com um clique (dia, horário e veterinário);
  - dispensar o alerta;
  - o ADMIN muda a antecedência na engrenagem do card.

## [2.9.0] - 2026-12-07

Compatível com a API VetAxis 2.9.0.

### Adicionado
- **Financeiro › Comissões** (clínicas; não aparece para o autônomo):
  - apuração do período por veterinário, por atendimento: valor cheio dos itens do atendimento
    (sem medicamentos e produtos, sem efeito do desconto), na data do atendimento, pago ou não;
    o detalhe mostra os itens que entraram na base e a situação da conta;
  - percentuais por veterinário: um padrão e, se preciso, um valor por tipo de atendimento;
  - fechamento do período, que lança a despesa "Comissões" com vencimento;
  - desfazer o fechamento enquanto a despesa não foi paga;
  - o veterinário vê o menu Financeiro só com as próprias comissões.
- No editor da conta, a coluna **Comissão** marca os itens que entram na base. Medicamentos e
  produtos já vêm desmarcados.

### Alterado
- Contas que já entraram numa comissão fechada mostram um cadeado e não podem ser editadas
  nem canceladas.

## [2.8.0] - 2026-12-07

Compatível com a API VetAxis 2.8.0.

### Adicionado
- Menu **Financeiro** (fora do Freemium):
  - **Faturamento**: atendimentos a faturar com o valor da tabela, que pode ser ajustado; contas
    a receber com itens, desconto e acréscimo; recebimentos em partes (PIX, dinheiro, cartões,
    boleto) e estorno.
  - **Despesas**: contas a pagar com categoria, vencimento e pagamento.
  - **Relatório de caixa**: entradas, saídas, saldo, faturado, a receber e a pagar, com
    distribuição por forma, por categoria e por dia.
  - **Tabela de preços**.
  - O atendente vê só o Faturamento, para receber.
- Meu plano e Planos mostram o financeiro entre o que cada plano inclui.

## [2.7.0] - 2026-12-07

Compatível com a API VetAxis 2.7.0.

### Adicionado
- Tela **Meu plano** (menu e botão "Mudar de plano" no aviso do Dashboard), para o veterinário
  autônomo e o ADMIN da clínica. Ela compara o plano atual com os outros: preço, limites e telas
  incluídas. O cliente muda de plano pagando a fatura no Asaas (PIX, boleto ou cartão), e o plano
  passa a valer quando o pagamento é confirmado. O autônomo pode voltar ao Freemium cancelando a assinatura.

### Alterado
- Plano Freemium: some do menu e da Visão do dia a agenda de Exames e Vacinas, e somem os links
  do histórico do pet. Quem abre esses endereços volta para o Dashboard.
- Aviso do plano no Dashboard: mostra o uso de clientes, serviços, medicamentos, produtos,
  agendamentos do mês e dias de escala quando o plano os limita, e avisa perto do limite.
- Configurações › Planos: os cards do catálogo listam os limites e as telas fora de cada plano.

## [2.6.0] - 2026-12-07

Compatível com a API VetAxis 2.6.0.

### Alterado
- Configurações › Usuários virou **Perfis de acesso** (o endereço antigo redireciona): o
  administrador do sistema cadastra os usuários, escolhe o perfil e a clínica (ou nenhuma, para o
  veterinário autônomo). Usuário além dos incluídos no plano da clínica pede confirmação da
  cobrança extra de R$ 25,00/mês.
- Configurações › Planos: preço de cada plano, cobrança mensal de cada conta (mensalidade +
  usuários extras) e o total mensal das contas ativas. O Dashboard mostra os usuários extras.

### Corrigido
- Teste do Dashboard sem o serviço de planos (falhava desde a 2.5.0).

## [2.5.0] - 2026-12-07

Compatível com a API VetAxis 2.5.0.

### Alterado
- Exames: o card só sai da tela depois de laudado (ou cancelado), mesmo dias depois. Agora o
  quadro "Exames de outros dias ainda sem laudo" também traz os exames que ficaram só agendados.

### Adicionado
- Planos de assinatura (Freemium, Autônomo, Clínica Essencial e Clínica Profissional):
  - Configurações › Planos (administrador do sistema): plano e vencimento de cada conta, com o
    uso de usuários e pets;
  - Dashboard: plano da conta com o uso, em destaque quando vence em até 10 dias, já venceu ou
    o uso chegou a 80% do limite.

## [2.4.0] - 2026-12-07

Compatível com a API VetAxis 2.4.0.

### Alterado
- Exames: o exame fica disponível na tela até ser laudado. Os de outros dias que ainda estão em
  atendimento ou aguardando laudo aparecem no topo da tela de Exames, com a data, prontos para
  continuar ou laudar.

## [2.3.0] - 2026-12-06

Compatível com a API VetAxis 2.3.0.

### Adicionado
- Histórico do pet (Cadastros › Pets › botão "Histórico"): linha do tempo com consultas, exames,
  cirurgias, vacinas, serviços e internações (com evoluções), dados clínicos, insumos e anexos,
  com totais por tipo que também filtram a lista. O cabeçalho do pet nos atendimentos ganhou o
  link "Ver histórico" (abre em nova aba).
- Versão da aplicação ao lado de "VetAxis" no rodapé do menu lateral (lida do `package.json`).
- App instalável (PWA): manifesto, ícones e service worker. No celular aparece "Instalar app" na
  barra superior e na tela de login (no iPhone, mostra como adicionar à Tela de Início). O app não
  guarda dados offline: sem internet, mostra uma página de "sem conexão".

### Alterado
- Cadastro de clientes: CPF e e-mail passam a ser opcionais (se preenchidos, continuam validados).

### Corrigido
- No celular, os botões no fim dos formulários (ex.: Cadastrar/Salvar) ficavam escondidos sob as
  barras do navegador e os botões do aparelho: a área de conteúdo passou a usar a altura visível
  da tela (`dvh`) e a respeitar a área segura.

## [2.2.0] - 2026-12-06

Compatível com a API VetAxis 2.2.0.

### Adicionado
- Build estático para a hospedagem da HostGator (`npm run build:hostgator`): sem SSR, com
  `.htaccess` que força HTTPS e envia as rotas para o Angular. A API de produção é
  `https://vetaxis.api.amscorp.com.br`.

### Alterado
- Anexos mais discretos: lista compacta, com ações em ícones e botão "Anexar" pequeno.

### Removido
- Campo "Achados" do laudo do exame; fica só o laudo.

### Corrigido
- O build de produção usava `http://localhost:8080` como API: `environment.prod.ts` não era
  aplicado.

## [2.1.0] - 2026-12-06

Compatível com a API VetAxis 2.1.0.

### Adicionado
- Tela de cadastro de serviços (Cadastros › Serviços), com preço. Quem não é
  administrador só consulta a lista.
  - Categoria escolhida numa lista das já usadas ou digitada (nova).
  - Botão para adicionar itens do estoque; o custo do serviço é somado e a margem é exibida.
- Agenda › Serviços: agendar um serviço do catálogo para o pet, iniciar e concluir o atendimento
  com observações. Os serviços também aparecem na visão do dia da Agenda.
  Concluir o serviço dá baixa no estoque dos itens que o compõem; sem saldo, a mensagem do
  servidor é exibida e o serviço não é concluído.

### Alterado
- Agenda › Exames em dois momentos: primeiro a coleta (tipo, material coletado e descrição), que
  deixa o exame "Aguardando laudo" com o botão "Laudar" na lista do dia; depois o laudo (achados,
  laudo e o resultado em anexo). "Concluir exame" só é liberado com o laudo e ao menos um anexo.
- Os anexos do exame saíram do formulário de agendamento e ficam na etapa do laudo.

## [0.1.0] - 2026-12-05

Primeira versão numerada. Compatível com a API VetAxis 0.1.0.

### Adicionado
- Nova identidade visual: logo, favicon, ícone para iOS e tela de login com imagem institucional.
- Perfis de acesso:
  - `ADMIN_SISTEMA` e guards por perfil;
  - menu filtrado conforme o perfil.
- Veterinário autônomo:
  - menu e rotas restritos;
  - foto de perfil na barra superior;
  - o veterinário fica fixo no agendamento.
- Configurações: telas de clínicas (logo, máscaras de CNPJ/telefone/CEP, busca de CEP) e de usuários (filtros, dados profissionais).
- Estoque de medicamentos e produtos:
  - embalagens e movimentações por motivo;
  - histórico e relatório de saídas e perdas.
- Atendimentos:
  - vacina escolhida do estoque, com baixa ao aplicar;
  - bloco "Medicamentos usados" na consulta.
- Escala de veterinários como item do menu principal.

### Alterado
- Formulário de agendamento único para consulta, exame, cirurgia e vacina.
- Telas de exames, cirurgias e vacinas mostram os agendamentos do dia.
- Só são oferecidos horários futuros; dias passados ficam bloqueados.
- O aviso de campos obrigatórios lista o que falta preencher.
- As mensagens de erro do backend são mostradas ao usuário.

### Corrigido
- Vacinas eram criadas como "aplicadas" já no agendamento.
- Dados de exame, cirurgia e vacina digitados no agendamento não chegavam ao backend.

### Removido
- Formulários de agendamento duplicados por tipo e telas sem uso (cadastro, card de cliente, configurações antigas).
