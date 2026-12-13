import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Política de Privacidade (pública, sem login). Link usado na tela de consentimento do Google. */
@Component({
  selector: 'app-privacidade',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  styleUrl: './legal.scss',
  template: `
    <article class="legal">
      <header class="legal-topo">
        <a routerLink="/login"><img src="/assets/img/marca/logo.webp" alt="Vetlume" /></a>
        <a routerLink="/login">Entrar</a>
      </header>

      <h1>Política de Privacidade</h1>
      <p class="legal-data">Última atualização: 13 de dezembro de 2026</p>

      <p>
        Esta política explica como o Vetlume, sistema de gestão para clínicas veterinárias e veterinários autônomos,
        trata os dados pessoais de quem usa o sistema e das pessoas cujos dados são cadastrados nele, conforme a
        Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018, LGPD).
      </p>

      <h2>1. Quem é o responsável</h2>
      <p>
        O Vetlume é mantido por <strong>Alessandro Sousa</strong>. Para qualquer assunto sobre privacidade e dados pessoais,
        inclusive para exercer os seus direitos, escreva para
        <a href="mailto:alessandro.anali@gmail.com">alessandro.anali&#64;gmail.com</a>.
      </p>
      <p>
        Os dados dos clientes (tutores) e dos animais de uma clínica são cadastrados pela própria clínica, que decide como
        usá-los e é a controladora desses dados. Nesse caso, o Vetlume atua como operador: trata os dados apenas para
        prestar o serviço à clínica, seguindo as instruções dela.
      </p>

      <h2>2. Quais dados tratamos</h2>
      <ul>
        <li><strong>Conta da clínica:</strong> nome, CNPJ, telefone, e-mail, endereço e logo.</li>
        <li><strong>Usuários do sistema:</strong> nome, e-mail de login, senha (guardada apenas de forma cifrada, nunca em texto),
          perfil de acesso e as clínicas em que o usuário entra.</li>
        <li><strong>Veterinários:</strong> nome, CPF, CRMV, especialidade, telefone, e-mail, endereço e, no autônomo, a foto.</li>
        <li><strong>Clientes (tutores):</strong> nome, CPF, telefone, e-mail e endereço, cadastrados pela clínica.</li>
        <li><strong>Animais e atendimentos:</strong> dados do animal, consultas, vacinas, exames, cirurgias, internações,
          prescrições, anexos e orçamentos.</li>
        <li><strong>Dados financeiros da clínica:</strong> contas, recebimentos, despesas, comissões e estoque.</li>
        <li><strong>Login com o Google:</strong> quando você escolhe entrar com o Google, recebemos apenas o seu nome, o seu
          e-mail (e a confirmação de que ele é verificado) e um identificador da sua conta Google. Não recebemos a sua senha
          do Google nem acessamos outros dados da sua conta.</li>
        <li><strong>Assinatura:</strong> para cobrar os planos pagos, os dados de cobrança da clínica são enviados ao Asaas,
          empresa que processa os pagamentos. O Vetlume não guarda dados de cartão.</li>
      </ul>

      <h2>3. Para que usamos os dados</h2>
      <ul>
        <li>Criar e manter a conta, identificar quem entra no sistema e controlar o que cada perfil pode fazer.</li>
        <li>Prestar o serviço contratado: agenda, prontuário, internação, estoque, financeiro e demais funções.</li>
        <li>Cobrar a assinatura dos planos pagos.</li>
        <li>Dar suporte, avisar sobre mudanças importantes no serviço e manter a segurança do sistema.</li>
        <li>Cumprir obrigações legais.</li>
      </ul>
      <p>
        As bases legais são a execução do contrato com a clínica ou o veterinário, o cumprimento de obrigação legal, o
        legítimo interesse em manter o serviço seguro e, para os dados dos tutores, as bases definidas pela clínica.
        Não vendemos dados pessoais nem os usamos para publicidade.
      </p>

      <h2>4. Com quem compartilhamos</h2>
      <ul>
        <li><strong>Provedor de hospedagem</strong>, onde ficam o sistema e o banco de dados.</li>
        <li><strong>Asaas</strong>, para a cobrança das assinaturas.</li>
        <li><strong>Google</strong>, apenas para confirmar a sua identidade quando você entra com a conta Google.</li>
        <li>Autoridades, quando houver obrigação legal ou ordem judicial.</li>
      </ul>
      <p>Os dados de uma clínica só são vistos pelos usuários dessa clínica.</p>

      <h2>5. Armazenamento e segurança</h2>
      <p>
        O acesso ao sistema é feito por conexão cifrada (HTTPS), as senhas são guardadas cifradas e cada usuário só acessa
        os dados da clínica aberta na sessão, conforme o seu perfil. A sessão é encerrada depois de alguns minutos sem uso.
        No navegador, o Vetlume guarda apenas os dados da sessão (token de acesso e perfil); não usamos cookies de
        publicidade nem ferramentas de rastreamento.
      </p>

      <h2>6. Por quanto tempo guardamos</h2>
      <p>
        Enquanto a conta estiver ativa. Quando a conta é encerrada, os dados são excluídos ou anonimizados, exceto os que
        precisam ser mantidos por obrigação legal (por exemplo, registros fiscais e prontuários pelo prazo exigido) ou
        para o exercício de direitos.
      </p>

      <h2>7. Seus direitos</h2>
      <p>
        Pela LGPD, você pode pedir a confirmação de que tratamos os seus dados, o acesso a eles, a correção de dados
        incompletos ou errados, a anonimização, o bloqueio ou a exclusão de dados desnecessários, a portabilidade, a
        informação sobre com quem compartilhamos e a revogação do consentimento, quando for o caso. Se você é cliente de
        uma clínica, o pedido pode ser feito à própria clínica ou a nós, e encaminharemos à clínica responsável.
        Escreva para <a href="mailto:alessandro.anali@gmail.com">alessandro.anali&#64;gmail.com</a>.
      </p>

      <h2>8. Mudanças nesta política</h2>
      <p>
        Esta política pode ser atualizada. A data da última atualização aparece no topo, e mudanças importantes serão
        avisadas no sistema.
      </p>

      <footer class="legal-rodape">
        <a routerLink="/termos">Termos de Uso</a>
        <a routerLink="/login">Entrar no Vetlume</a>
      </footer>
    </article>
  `,
})
export class PrivacidadePage {}
