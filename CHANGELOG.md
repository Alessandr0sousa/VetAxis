# Changelog

Todas as mudanças relevantes do frontend Vetlume. O formato segue o
[Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto usa
[versionamento semântico](https://semver.org/lang/pt-BR/): mudanças incompatíveis (como a
exigência de uma nova versão da API) sobem a versão *major*, novos recursos a *minor* e
correções a *patch*. O frontend e a API Vetlume compartilham a mesma numeração.

## [Não lançado]

## [2.30.1] - 2026-12-23

Compatível com a API Vetlume 2.30.1.

### Alterado
- Só a numeração, para acompanhar a API: a correção das notificações no iPhone está nela.

## [2.30.0] - 2026-12-17

Compatível com a API Vetlume 2.30.0.

### Alterado
- WhatsApp no computador: os botões de Orçamentos, Faturamento e Notas fiscais abrem direto o WhatsApp Desktop, com a mensagem pronta, sem passar pela página do WhatsApp no navegador. Sem o aplicativo instalado, abre o WhatsApp Web (se o navegador bloquear a aba, pergunta antes). No celular nada muda.

## [2.29.1] - 2026-12-17

Compatível com a API Vetlume 2.29.1.

### Adicionado
- Notificações no celular: com as notificações ativadas, o Dashboard do autônomo tem **Enviar teste**, que manda uma notificação na hora e, se o serviço de push recusar, mostra o motivo. Se as chaves do push forem trocadas no servidor, o aparelho refaz a inscrição sozinho ao abrir o Dashboard.

## [2.29.0] - 2026-12-17

Compatível com a API Vetlume 2.29.0.

### Adicionado
- Notificações no celular para o veterinário autônomo: no Dashboard, o quadro **Ativar notificações** inscreve o aparelho para receber o lembrete de cada agendamento 48h e 24h antes e, a partir de 10 dias antes do vencimento do plano, um aviso por dia até renovar. Tocar na notificação abre a Agenda ou **Meu plano**. No iPhone, só com o Vetlume instalado na Tela de Início. A inscrição continua depois de sair do sistema; **Desativar** desliga o aparelho. Clínicas não recebem.

## [2.28.1] - 2026-12-16

Compatível com a API Vetlume 2.28.1.

### Corrigido
- Plano vencido: o Dashboard, **Meu plano** e o Gerencial mostram **Freemium**, que é o que vale, com o plano que venceu e a data, no lugar de só o nome do plano contratado.
- Alerta de vencimento: o botão **Atualizar plano** aparece também para o administrador do sistema e abre **Configurações › Planos**. O quadro do plano no topo do Dashboard segue a mesma regra.

## [2.28.0] - 2026-12-16

Compatível com a API Vetlume 2.28.0.

### Adicionado
- Alerta na tela inicial a partir de 10 dias antes do vencimento do plano, com os dias que faltam e o botão **Atualizar plano** (para os demais perfis da clínica, a orientação de falar com o administrador). Depois de vencido, o alerta continua e, em conta que nunca pagou, lista o que ficou bloqueado: financeiro, histórico do pet e agenda de exames e vacinas.

### Alterado
- Cadastro pelo Google: o veterinário autônomo é avisado dos 30 dias grátis do plano Autônomo (sem nota fiscal). Nele e na clínica, o cartão diz que, sem assinar, depois valem os limites do plano gratuito e algumas telas ficam bloqueadas.

## [2.27.1] - 2026-12-16

Compatível com a API Vetlume 2.27.1.

### Alterado
- Só a numeração, para acompanhar a API: a correção do envio da NFS-e por e-mail está nela.

## [2.27.0] - 2026-12-15

Compatível com a API Vetlume 2.27.0.

### Adicionado
- Escolha de horário a partir da agenda do veterinário, agrupada em manhã, tarde e noite, no formulário de agendamento, na aprovação de orçamento e em Vacinas a vencer. Horário ocupado aparece marcado e só é agendado como **encaixe**, com confirmação; a Agenda e a lista do dia indicam o encaixe e quem confirmou. Também dá para digitar outro horário ou liberar dias fora da escala, com aviso.
- Duração dos atendimentos: padrão da clínica por tipo (tela Escala, botão **Duração dos atendimentos**, para ADMIN e autônomo), duração opcional em cada serviço do catálogo e ajuste em cada agendamento.

## [2.26.2] - 2026-12-15

Compatível com a API Vetlume 2.26.2.

### Alterado
- Despesas: a situação (A pagar, Vencidas, Pagas, Todas) é escolhida por botões com a contagem de cada uma, como em Faturamento e Notas fiscais.
- Orçamentos: o mesmo filtro em botões (Aguardando resposta, Abertos, Enviados, Aprovados, Recusados, Expirados, Todos).

## [2.26.1] - 2026-12-15

Compatível com a API Vetlume 2.26.1.

### Alterado
- Notas fiscais: a situação (Todas, Autorizadas, Processando, Com erro, Canceladas) é escolhida por botões com a contagem de cada uma, como em Faturamento. Em telas de notebook, os botões da lista não ficam mais cortados na borda.

## [2.26.0] - 2026-12-15

Compatível com a API Vetlume 2.26.0.

### Adicionado
- Tela Alterar senha (menu do usuário): pede a senha atual e mostra os requisitos da nova (8 caracteres ou mais, maiúscula, minúscula, número e símbolo). Não aparece para quem entra pelo Google.
- Troca obrigatória: quem entra com uma senha criada ou redefinida por outra pessoa (e, uma vez, todos os usuários atuais) vai direto para a tela Alterar senha e só usa o sistema depois de criar a nova. Os formulários de usuário e de clínica avisam que a senha é provisória.

### Corrigido
- Login: "E-mail ou senha inválidos" só aparece quando a API recusa o login. Sem conexão, com muitas tentativas ou com erro no servidor, o aviso diz qual é o problema.

## [2.25.0] - 2026-12-15

Compatível com a API Vetlume 2.25.0.

### Adicionado
- Nota fiscal de serviço (NFS-e pela Focus NFe) no detalhe da conta em Faturamento: emissão com valor e discriminação ajustáveis, situação (processando, autorizada, com erro, cancelada), PDF, atualização, envio por e-mail ou pelo WhatsApp e cancelamento com motivo (só ADMIN). Na lista de contas, a marca da NFS-e aparece ao lado da situação.
- Tela Financeiro › Notas fiscais (ADMIN e atendente): lista com filtros, detalhe com os erros da prefeitura, PDF, XML e envio por e-mail ou pelo WhatsApp (mensagem pronta com o link do PDF).
- Configuração fiscal (só ADMIN): ambiente, padrão (Nacional ou da prefeitura), dados do prestador, tributação (regime, LC 116, códigos, ISS), texto padrão, emissão automática ao quitar a conta e envio do certificado A1 para a Focus NFe. Também aceita os tokens de uma conta própria da clínica na Focus. Contato e endereço do prestador são preenchidos ali mesmo (com busca pelo CEP), inclusive pelo autônomo, e o envio do certificado salva os dados antes.
- Módulo Fiscal (R$ 79/mês, planos pagos): em Meu plano e em Configurações › Planos, como o da Internação. Sem ele, somem a emissão de NFS-e no Faturamento e o item Notas fiscais; as notas já emitidas continuam aparecendo na conta, com o PDF.

### Alterado
- Agendamento de consulta não pede mais a anamnese: ela é preenchida pelo veterinário no atendimento.
- O atendente não vê mais os botões de iniciar, laudar e editar em consultas, exames, cirurgias e vacinas: o atendimento fica com o veterinário e o administrador da clínica. Os serviços continuam com ele.
- Faturamento › Contas: a situação (A receber, Pagas, Canceladas, Todas) é escolhida por botões com a contagem de cada uma, no lugar da lista suspensa. A contagem segue a busca e o período.
- Notas fiscais: as ações da lista usam o botão quadrado padrão e o motivo da recusa ocupa até duas linhas (texto completo ao passar o mouse e no detalhe da nota).

### Corrigido
- Escala do autônomo não mostra mais o aviso "Sem permissão" ao abrir.
- Campo de texto das janelas de confirmação (ex.: e-mail da nota) não passa mais da borda, e os botões quadrados das listas mantêm a borda depois do clique.
- Emitir NFS-e pelo detalhe da conta: a janela de emissão abria escondida atrás do detalhe.

## [2.24.0] - 2026-12-15

Compatível com a API Vetlume 2.24.0.

### Adicionado
- Histórico do pet: botão **Editar** em cada atendimento da linha do tempo (consulta, exame, cirurgia, vacina e serviço), só para ADMIN e veterinário. Ele fecha o histórico e abre a tela do tipo já na edição: o atendimento concluído no formulário do atendimento (como o "Editar" do cartão do dia) e o ainda não realizado no formulário de agendamento (como o "Editar" da Agenda). Internações e agendamentos cancelados não têm o botão.
- Módulo Internação (R$ 79/mês, só no Clínica Essencial; incluso no Profissional): em Meu plano, contratar e cancelar à parte com a assinatura em dia ou marcar junto com o plano; em Configurações › Planos, o ADMIN_SISTEMA liga e desliga (cortesia ou cobrado). Menu, rotas, dashboard e telas de internação seguem o módulo: sem ele, as internações ficam só para consulta, alta e óbito.

## [2.23.1] - 2026-12-14

### Alterado
- Ícone temporário de Natal: o cachorro do ícone do Vetlume ganhou um gorro vermelho de Papai Noel (favicon, ícone da barra, ícone do app e do iPhone) e no logo da tela de login. Para voltar ao normal, reverter este commit.
- Área gerencial: contas que pagam o plano pelo Asaas e estão em dia mostram "Assinante" no lugar de **Conceder plano**, e a API recusa conceder plano a elas. Freemium, plano vencido e plano concedido continuam podendo receber.

## [2.23.0] - 2026-12-14

### Adicionado

- Menu **Gerencial** (somente administrador do sistema):
  - **Visão geral**: contas, cadastros, logins, pagamentos, gráfico dos últimos 6 meses e contas por plano;
  - **Conexões**: situação do Google Cloud e do Asaas, com o botão "Testar conexões";
  - **Acessos**: quem entrou, quando, de onde e as tentativas que falharam;
  - **Cadastros**: contas com responsável, plano, uso e último acesso, e o botão **Conceder plano** (plano pago por alguns dias, sem cobrança);
  - **Pagamentos**: cobranças das assinaturas, com o botão "Atualizar do Asaas".

## [2.22.0] - 2026-12-14

### Adicionado

- Ficha do paciente: aba **Documentos** com termos padrão (autorização para internação, anestesia, procedimento cirúrgico, alta a pedido/evasão, eutanásia, destinação do corpo e transfusão) e os modelos da clínica. **Gerar** abre o documento já preenchido com os dados do paciente, do tutor e da clínica, para revisar, **imprimir sem salvar** ou **salvar** (fica em Anexos). Toda a equipe gera termos, inclusive a atendente. O veterinário e a data escolhidos no documento saem no PDF (no texto e na assinatura), mesmo se forem trocados depois. O ADMIN e o veterinário autônomo criam modelos e editam os existentes, com botões para inserir os dados automáticos; um termo padrão editado pode voltar ao texto original.
- Internação: **Relatório de óbito**. Ao escolher **Óbito** em Alterar status, abre o formulário (veterinário, data e hora, causa, circunstâncias, reanimação, eutanásia, necropsia, destino do corpo, tutor comunicado e observações); ao salvar, a internação é encerrada por óbito. Na internação encerrada por óbito, o botão **Relatório de óbito** permite ver, corrigir e abrir o PDF.
- Relatório de internamento (evolução): campos **Peso atual**, **Qual alimento** (ex.: Recovery, AIG, ração gastrointestinal), **Quantas vezes** na urina e nas fezes e **Vômito** (se Sim: conteúdo, quantas vezes e aspecto). Aparecem também no detalhe e no relatório da internação.
- Consulta: botões **Receituário** (já vem com a prescrição digitada) e **Solicitação** (preenchida pelo veterinário), com o veterinário da consulta; os documentos feitos na consulta aparecem nela e em Anexos.
- Receituário: opção **Comum** ou **Controlada** (controle especial, em duas vias). Na controlada aparecem a **sequência** (automática), o **MAPA** (já vem com o último usado) e o **ano**.
- Histórico do pet: botão **Imprimir ficha**, que abre em PDF a ficha completa do paciente (dados do paciente e do tutor, atendimentos, internações, receituários e solicitações) com o timbre da clínica.
- Ficha do paciente: bloco **Receituários e solicitações** (a solicitação serve para exames e outros procedimentos), feitos com ou sem atendimento, com PDF no timbre da clínica (logo, dados, tutor, paciente e assinatura do veterinário com CRMV). Eles ficam em **Anexos** no histórico do pet: o chip Anexos agora abre a lista de todos os anexos do paciente (arquivos dos atendimentos, receituários e solicitações), com editar e excluir nos documentos. É obrigatório escolher o veterinário que assina (no autônomo, é ele mesmo). A atendente vê e imprime; ADMIN e veterinário criam, editam e excluem.
- Menu do usuário: **Logo da clínica** para o ADMIN da clínica (antes só o administrador do sistema trocava). A logo vai no topo do sistema e nos PDFs (orçamento, receituário e solicitação). O autônomo continua com "Minha foto".

### Alterado

- Faturamento: o modal **Receber** não oferece mais **Boleto** (as despesas continuam aceitando). Recebimentos antigos em boleto continuam aparecendo normalmente.
- A sessão passa a encerrar após **15 minutos** sem atividade (antes, 5).
- O orçamento em PDF usa o mesmo timbre do receituário e da solicitação (no autônomo: nome, CPF e CRMV do veterinário).

### Corrigido

- Editar consulta ou cirurgia já realizada volta a trazer o que foi preenchido (anamnese, exame físico, diagnóstico, tratamento, prescrição; tipo, descrição, anestesia e relato da cirurgia). Os dados vinham da API agrupados no atendimento e o formulário não os lia.
- Escala da equipe: o limite de 4 horários por dia passa a contar só a pessoa escolhida (antes somava toda a equipe e travava no 4º card).
- Meu plano: o botão **Já paguei** passa a conferir o pagamento no Asaas e muda o plano na hora, em vez de só recarregar a tela.
- Meu plano: com pagamento aguardando, a tela confere sozinha no Asaas a cada 20 s (por até 15 min) e ao voltar para a aba, e avisa quando o plano muda.
- Tela de entrada: o botão "Continuar com o Google" não aparecia na primeira carga com SSR (a hidratação descartava o botão desenhado); agora ele é desenhado de novo se sumir.

## [2.21.1] - 2026-12-13

### Corrigido

- Telas de entrada, criação de conta, Privacidade e Termos ganham rolagem própria: em telas baixas ou com zoom, o fim do formulário (e do texto) ficava cortado sem barra de rolagem.

## [2.21.0] - 2026-12-13

### Adicionado

- Páginas públicas de Política de Privacidade (`/privacidade`) e Termos de Uso (`/termos`), sem login, com links na tela de entrada e o aviso de concordância na criação de conta. São os links exigidos pelo Google para publicar o login com Google.
- Tabela de preços: botão **Tipo de consulta** no cartão Consulta, para cadastrar tipos (ex.: Domiciliar, Emergência) com o preço de cada um. No agendamento da consulta, o campo "Tipo de consulta" aparece quando a clínica tem tipos cadastrados.
- Tabela de preços: os serviços cadastrados aparecem num cartão "Serviços", com o preço do catálogo editável ali mesmo.

### Alterado

- A "Escala de veterinários" passa a se chamar **Escala da equipe** e aceita também os funcionários ativos, cada pessoa com a sua cor. O Dashboard e a Internação continuam olhando só os plantões de veterinários.
- Espécies do pet: **Canino** e **Felino** no lugar de Cachorro e Gato (como na ficha de internação). Digitar "gato" ou "cachorro" ainda mostra as raças certas.

## [2.20.1] - 2026-12-13

Compatível com a API Vetlume 2.20.1.

### Alterado
- Sessão por inatividade: enquanto o sistema é usado, a sessão não vence mais (o token é renovado antes de expirar); depois de 5 minutos sem nenhuma atividade (em nenhuma aba aberta), ela é encerrada e todas as abas voltam para o login, com aviso. Antes a sessão acabava 60 minutos após o login, mesmo em uso.

## [2.20.0] - 2026-12-13

Compatível com a API Vetlume 2.20.0.

### Adicionado
- Botão "Continuar com o Google" na tela de login (aparece quando `googleClientId` está configurado). Quem já tem usuário com o mesmo e-mail entra direto.
- Tela de cadastro para quem ainda não tem conta: escolhe entre clínica (nome e CNPJ; 30 dias de Clínica Essencial) e veterinário autônomo (CPF, CRMV e telefone; plano gratuito) e já entra no sistema.
- Um login, várias clínicas: quem tem acesso a mais de uma clínica (ex.: veterinário autônomo que também trabalha numa clínica) troca de clínica pelo menu do usuário, em "Trocar de clínica". O sistema recarrega na clínica escolhida, que passa a abrir nos próximos logins; cada aba pode ficar numa clínica.
- Veterinários: botão "Acesso ao Vetlume" (ícone da chave, ADMIN) mostra se o veterinário já tem conta e libera, suspende ou retira o acesso dele a esta clínica, sem criar conta nova. Passando dos usuários do plano, pede a confirmação da cobrança extra.
- Usuários (Configurações): seção "Outras clínicas" no cadastro para dar acesso a outras clínicas com o perfil de cada uma, suspender ou retirar; a lista mostra quantas outras clínicas o usuário tem.
- Escala de veterinários: os plantões já cadastrados podem ser editados (início e fim) e excluídos (ADMIN) no painel do dia, em cards. Dia com 4 horários também abre, só para editar.
- Cada pessoa da escala tem a sua cor nos plantões do calendário e no painel do dia, com legenda de quem tem plantão no mês.

### Corrigido
- Cadastro do pet: o campo Raça mostra as opções da espécie assim que ela é escolhida (antes a lista abria vazia no primeiro clique). Sem espécie, mostra todas as raças.

## [2.19.0] - 2026-12-11

Compatível com a API Vetlume 2.19.0.

### Adicionado
- Histórico do cliente (botão "Histórico" na lista de clientes, em modal): atendimentos de todos os pets com data, pet, veterinário, status, valor e situação do pagamento (pago, pago em parte, pendente, não faturado). Mostra os totais faturado, recebido e a receber e filtra por pet, tipo de atendimento e situação. Clicar num pet abre o histórico clínico dele no mesmo modal, com volta para o cliente.
- Atendimentos concluídos (consultas, vacinas, exames, cirurgias e serviços) podem ser editados: o cartão do dia ganha o botão "Editar", que abre o formulário sem mudar o status. O exame concluído abre no laudo e não exige novo anexo; a consulta editada não pergunta pelo retorno.

### Alterado
- O produto passa a se chamar **Vetlume** (antes VetAxis): título da página, app instalável (manifesto), tela de login, menu, tela sem conexão e relatórios. Logo, logo monocromático e arte institucional refeitos com o novo nome, mantendo o símbolo e as cores.
- Nomes técnicos também passam para Vetlume: projeto Angular e pacote `vetlume` (o build sai em `dist/vetlume`), API de produção em https://vetlume.api.amscorp.com.br, cache do app instalável, canal de sessão entre abas e eventos de instalação.
- O histórico do pet abre num modal sobre a tela atual (no "Ver histórico" do atendimento e na lista de pets), sem sair do atendimento nem abrir outra aba.

### Corrigido
- Abas novas do Vetlume abriam na tela de login. Agora a aba nova herda o login de uma aba já aberta, e sair numa aba sai de todas. Fechadas todas as abas, a sessão acaba, como antes.

## [2.18.0] - 2026-12-09

Compatível com a API VetAxis 2.18.0.

### Adicionado
- Tela de Orçamentos (menu Orçamentos) para toda a equipe: cliente do cadastro ou sem cadastro, inclusão de serviços e itens do estoque com preço, desconto, acréscimo e validade; PDF (ver, baixar, compartilhar), envio por e-mail e pelo WhatsApp; aprovação que agenda o atendimento e cria a conta a receber (nos planos com financeiro); recusar, reabrir, duplicar e excluir.
- Limite de orçamentos por mês do Freemium em Meu plano, Planos e no aviso de plano do Dashboard.

## [2.17.1] - 2026-12-08

Compatível com a API VetAxis 2.17.1.

### Corrigido
- **Layout em smartphones** (revisado em 390 px de largura, tela a tela):
  - Agenda do dia: hora e paciente na primeira linha e status com as ações embaixo. Antes o nome
    do pet quebrava letra a letra e o veterinário aparecia cortado.
  - Tabelas largas: a mensagem de lista vazia ou "Carregando..." começa na borda visível em vez
    de ficar cortada no meio da tabela.
  - Banner das telas: mais compacto, e com duas ou mais ações os botões ficam do mesmo tamanho,
    dois por linha (Estoque, Mapa de execução, Internações).
  - Filtros do Financeiro e de Perfis de acesso: rótulo em cima do campo, De/Até lado a lado, as
    setas de mês junto ao título "Período" e o botão de buscar ou apurar no fim.
  - Dashboard: indicadores em duas colunas e cabeçalhos dos cartões sem a contagem quebrada.
  - Escala de veterinários: calendário compacto, com cada plantão como uma barrinha (o detalhe
    fica no painel do dia), e o rótulo do banner volta a ter contraste.
  - Cadastros de cliente, funcionário e veterinário: CEP na linha inteira, Município ao lado da
    UF e campo Nº legível.
  - Conta do Faturamento: a tabela de itens rola na horizontal com a descrição legível, e as
    observações ficam acima dos totais.
  - Relatório de caixa: indicadores em duas colunas.

## [2.17.0] - 2026-12-08

Compatível com a API VetAxis 2.17.0.

Requer a API com o mapa de execução da internação (migration `2026_12_08_000028`).

### Adicionado
- **Mapa de execução da internação** (menu *Mapa de execução* e botão na tela de Internações):
  pacientes internados × horários do turno (madrugada, manhã, tarde, noite ou 24 horas), com a
  hora atual destacada, a situação de cada dose (realizada, prevista, atrasada após 15 min, adiada
  ou não realizada), indicadores do turno, faixa para fluidos contínuos e impressão. Atualiza sozinho
  a cada minuto.
- **Registrar dose:** ao clicar num horário, registra aplicada (hora exata), adiada (novo horário e
  motivo) ou não realizada (motivo), com quem registrou; permite desfazer o registro.
- **Passagem de plantão:** painel com atrasadas, adiadas, não realizadas e as próximas 2 horas, e
  registro da passagem (quem recebe e observações) com as pendências do momento.
- **Aba Prescrição** no detalhe da internação: condutas com horários (medicação do estoque ou livre,
  fluido, parâmetros, alimentação e cuidados), a cada X horas, contínua ou dose única, com duração e
  prévia dos horários; alterar e suspender com motivo.

## [2.16.0] - 2026-12-08

Compatível com a API VetAxis 2.16.0.

### Alterado
- **Campos de valor (R$):** preenchidos da direita para a esquerda, sem digitar a vírgula
  (1 → 0,01 · 1250 → 12,50), com separador de milhar e alinhados à direita. Vale para preço de custo e
  de venda do estoque, preço do serviço, valor da despesa, valor unitário, desconto, acréscimo e
  recebimento no faturamento e a tabela de preços.
- **Configurações (Clínicas, Planos e Perfis de acesso):** novo layout no padrão painel.
  - Faixa escura no topo ("Configurações") com o título, o resumo e a ação principal (Nova clínica, Novo usuário, Atualizar).
  - Listas num card com título, busca e tabela com cabeçalhos em caixa alta; ações em botões quadrados e paginação com Anterior/Próxima.
  - Perfis de acesso: login abaixo do nome e filtros de clínica, perfil e situação numa faixa própria.
  - Formulários em cards lado a lado (dados e endereço da clínica; acesso e senha do usuário), com dados profissionais, administrador ou logo em card próprio.
  - Interruptor "Ativo" e botões Cancelar/Salvar no rodapé do formulário.
  - Planos: cards do catálogo com o preço em destaque e os recursos de cada plano; total mensal em destaque, contagem de alterações não salvas e aviso de usuários extras na conta.
- **Importação de NF-e:** novo layout da janela.
  - Cabeçalho "Nota fiscal N" com a situação ("Pronta para importar" ou "Nota já importada").
  - Faixa com fornecedor, série, emissão e total.
  - Produtos à esquerda, cada um com o bloco do item do estoque (vínculo, conversão e entrada).
  - Card da despesa à direita, com categoria, vencimentos e valores.
  - A nota já importada abre em modo consulta, com a data da importação e as despesas geradas.
  - Depois de importar, a janela mostra a nota no modo consulta e permite importar outra.
- **Estoque (medicamentos e produtos):** novo layout da listagem.
  - Faixa escura no topo ("Gestão de estoque") com Saídas e perdas, Importar NF-e e Novo item.
  - Indicadores com o número em destaque; "Com estoque baixo" fica em laranja quando há itens.
  - Card "Lista de medicamentos/produtos" com a contagem, filtros e tabela com cabeçalhos em caixa alta.
  - Saldo em laranja quando o estoque está baixo.
  - A primeira coluna da tabela mostra "Medicamento" ou "Produto".
- **Agendamento (consulta, cirurgia, exame, vacina e serviço):** novo layout do cadastro.
  - Faixa escura no topo ("Agenda clínica") com o título, a orientação e o botão Voltar.
  - Card "Dados da consulta" (ou do exame, da cirurgia...) com a indicação de campos obrigatórios.
  - Dia (com ícone de calendário) ao lado do horário; a orientação dos horários aparece num quadro verde.
  - Peso e retorno abaixo de uma divisória; anexos num quadro próprio.
  - Card do calendário com título; mês centralizado, setas redondas e dia escolhido em verde.
  - Veterinário e Pet com seta de lista; rodapé branco com Descartar e Agendar à direita.
  - Agenda do dia com título, abas em pílula e "Nenhum agendamento" num quadro.
- **Anexos:** quadro cinza com título e orientação à esquerda e o botão "Anexar" à direita
  (também nos formulários de consulta e de laudo de exame).
- **Escala de veterinários:** novo layout.
  - Faixa escura no topo; filtros de veterinário, ano e mês num card.
  - Calendário com título do mês, legenda "Plantão registrado", fins de semana em cinza e semanas completas.
  - Plantões em etiquetas verdes (nome e horário); o dia escolhido fica destacado como "Em edição".
  - Painel "Editar horários" à direita: dia por extenso, início/fim de cada horário,
    "Remover horário" e "Adicionar horário". A tela abre com o dia de hoje em edição.
  - Horários deixados em branco são ignorados ao salvar; um horário com só o início ou só o fim avisa.
  - Botão "Salvar escala" logo abaixo do painel de edição.
- **Agenda do dia (Consultas, Cirurgias, Exames, Vacinas e Serviços):** novo layout.
  - Faixa escura com o título, o dia por extenso, a navegação (‹ Hoje ›) e o botão "Agendar".
  - Seção "Consultas do dia" (ou Cirurgias, Exames...) com a contagem.
  - Cartões com o horário em destaque no topo, o status, o pet, a espécie e o tutor, o veterinário
    e o botão "Iniciar consulta" (ou "Continuar", "Laudar") no rodapé.
  - Faixa e lista num único painel, com a área da lista em cinza-claro.
- **Agenda › Visão do dia:** novo layout no mesmo painel.
  - Faixa escura com "Agenda", o dia por extenso e a navegação (‹ Hoje ›).
  - À esquerda, um card por tipo ("Consultas do dia" com ícone e contagem); cada agendamento tem o
    horário num quadro, o pet, o veterinário, o status e as ações Confirmar, Editar e Cancelar.
  - À direita, o card "Novo agendamento" com a lista de tipos (ícone, quantos no dia e "+").
- **Dashboard:** novo layout.
  - Faixa escura ("Gestão da clínica") com o quadro do plano (nome, usuários e pets); os alertas de
    vencimento e de limite aparecem no próprio quadro, que leva a "Meu plano" para quem pode mudar.
  - Indicadores com o número ao lado do ícone e o rótulo embaixo.
  - Agendamentos do dia e veterinários disponíveis lado a lado, com contagem em pílula e linhas em
    quadros cinza; os horários do veterinário ficam empilhados à direita.
  - Vacinas a vencer embaixo, na largura toda, com botões de configuração e atualização em quadro.
  - Sai o botão "Atualizar" do topo (os dados carregam ao abrir a tela).
- **Internações:** novo layout no painel com faixa escura ("Gestão clínica") e "+ Nova internação".
  - À esquerda, um card "Pacientes internados" com busca, status, contagem, pacientes (o escolhido
    em verde) e paginação no rodapé.
  - À direita, um card com o pet, a internação, o veterinário e o status; abas Resumo, Evolução e
    Alta; "Dados da internação" com valores em destaque e o motivo num quadro.
  - Peso sem valor aparece como "Não informado"; rodapé com "Remover" à esquerda e
    "Alterar status" à direita.
  - Aba Evolução: título "Relatórios de evolução" com "Imprimir relatório" e "+ Novo relatório";
    cada relatório num quadro com a data, o veterinário, o resumo e o aviso de reavaliação pendente.
  - Aba Alta: título "Alta médica" com o botão "Dar alta", resumo (admissão, situação ou data de
    encerramento, diárias e valor) e um quadro explicando o efeito da alta (ou que a internação já
    foi encerrada).
- **Cadastro de cliente:** novo layout no painel com faixa escura ("Cadastros", "Cadastrar cliente"
  ou "Editar cliente") e o botão Voltar.
  - Card "Dados do cliente" (nome, CPF, telefone e e-mail) e card "Endereço" (CEP, município, UF,
    logradouro, bairro e número) lado a lado.
  - Rodapé com Cancelar e Cadastrar (ou Salvar alterações).
- **Cadastro de pet:** novo layout no painel com faixa escura ("Cadastrar pet" ou "Editar pet") e Voltar.
  - Card único: nome, responsável e sexo; nascimento, espécie, raça e pelagem; temperamento e o
    quadro "Opções do cadastro" (esterilizado, microchip e ativo). Campos de lista com seta.
  - Rodapé com Cancelar e Cadastrar (ou Salvar alterações).
- **Cadastros de veterinário e de funcionário:** novo layout no painel com faixa escura e Voltar.
  - Card "Dados do veterinário" (nome, CPF, telefone, e-mail, CRMV e especialidade) ou "Dados do
    funcionário" (nome, CPF, telefone, e-mail e cargo), ao lado do card "Endereço".
  - Rodapé com o interruptor "Ativo" à esquerda e Cancelar/Cadastrar à direita.
- **Cadastro de serviço:** card "Dados do serviço" (nome, categoria, preço e descrição) e card
  "Itens do estoque" (itens em quadro, "Adicionar item do estoque" e o resumo de custo, preço e
  margem); "Ativo" no rodapé.
- **Financeiro (Faturamento, Despesas e Relatório de caixa):** novo layout no painel com faixa escura.
  - Faturamento: abas em pílula (A faturar com a contagem / Contas), filtros num card, "Previsto"
    em destaque, tabela com cabeçalho em caixa alta, status em etiqueta e valor sem preço em laranja.
  - Diálogos "Nova conta" e "Nova despesa" com cabeçalho escuro; a conta mostra "Itens da conta"
    com "+ Adicionar item", observações ao lado do quadro de totais (total em destaque).
  - Despesas: botão "Pagar" em destaque e editar/excluir em botões quadrados; "Já está paga" em quadro.
  - Relatório de caixa: período num card com "Gerar" à direita e o saldo do período destacado.
  - Comissões: faixa escura com "Percentuais"; período com "Apurar" à direita; "Em aberto no período"
    com o total em verde, veterinário em caixa alta, "Detalhar/Ocultar" e "Fechar"; detalhe dos
    atendimentos num quadro; diálogos com cabeçalho escuro.
  - Tabela de preços: faixa escura com "Salvar"; cada tipo num card com o preço padrão em destaque
    (R$ à esquerda, valor grande à direita, "/dia" na internação) e "+ Preço por item" em botão.
- **Estoque (Medicamentos e Produtos):**
  - Cadastro do item com faixa escura ("Cadastros", "Novo medicamento" ou "Novo produto") e Voltar;
    seções com título em verde e rodapé com Cancelar e Cadastrar.
  - Diálogo "Saídas e perdas" com cabeçalho escuro; totais por motivo em card verde com o número
    num quadrado; tabela com cabeçalho em caixa alta num quadro.
- **Listas de cadastro (Clientes, Pets, Veterinários, Funcionários e Serviços):** novo layout no painel.
  - Faixa escura ("Cadastros") com o título, a contagem ("1 cliente cadastrado") e "+ Novo cliente".
  - Card "Lista de clientes" com o filtro à direita, cabeçalhos em caixa alta e o nome em negrito.
  - Ação "Editar" com texto; as demais em botões quadrados (excluir/remover em vermelho ao passar o mouse).
- Novos estilos globais para formulários em painel: `painel-form-grid`, `painel-card` e `painel-rodape`.
- Cabeçalho escuro (`page-banner`), painel da agenda (`agenda-painel`) e seta de lista (`campo-select`) agora são estilos globais.

### Corrigido
- **Escala:** ao trocar o mês ou o ano, os dias em edição do mês anterior são descartados
  (antes eram salvos no mês novo).
- **Estoque:** o diálogo "Saídas e perdas" abria só depois de o resumo carregar; agora abre sempre.
- **Campos de seleção:** a seta dos selects (`.form-select`) voltou a aparecer em todas as telas.
- **Configurações:** espaço entre as linhas dos formulários igual ao das outras telas; botão "Enviar logo"
  na cor da marca; no celular as tabelas rolam na horizontal e os botões do rodapé e da paginação não quebram.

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
