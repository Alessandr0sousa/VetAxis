import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Termos de Uso (públicos, sem login). Link usado na tela de consentimento do Google. */
@Component({
  selector: 'app-termos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  styleUrl: './legal.scss',
  template: `
    <article class="legal">
      <header class="legal-topo">
        <a routerLink="/login"><img src="/assets/img/marca/logo.webp" alt="Vetlume" /></a>
        <a routerLink="/login">Entrar</a>
      </header>

      <h1>Termos de Uso</h1>
      <p class="legal-data">Última atualização: 13 de dezembro de 2026</p>

      <p>
        Estes termos regem o uso do Vetlume, sistema on-line de gestão para clínicas veterinárias e veterinários
        autônomos, mantido por <strong>Alessandro Sousa</strong>
        (<a href="mailto:alessandro.anali@gmail.com">alessandro.anali&#64;gmail.com</a>). Ao criar uma conta ou usar o
        sistema, você concorda com estes termos e com a <a routerLink="/privacidade">Política de Privacidade</a>.
      </p>

      <h2>1. O serviço</h2>
      <p>
        O Vetlume oferece agenda, prontuário, vacinas, exames, cirurgias, internação, estoque, orçamentos, financeiro e
        outras funções, conforme o plano contratado. As funções podem ser melhoradas, alteradas ou descontinuadas ao longo
        do tempo, com aviso quando a mudança for relevante.
      </p>

      <h2>2. Conta e acesso</h2>
      <ul>
        <li>Quem cria a conta da clínica declara ter poderes para representá-la e se responsabiliza pelos usuários que cadastra.</li>
        <li>Cada usuário deve ter o próprio login. Login e senha são pessoais e não devem ser compartilhados.</li>
        <li>Avise-nos imediatamente se suspeitar de uso indevido da sua conta.</li>
        <li>As informações cadastradas devem ser verdadeiras e mantidas atualizadas.</li>
      </ul>

      <h2>3. Planos e pagamento</h2>
      <ul>
        <li>Os planos, limites e preços aparecem no próprio sistema. A conta de clínica começa com um período de teste;
          a conta de veterinário autônomo pode usar o plano gratuito, com limites.</li>
        <li>Os planos pagos são cobrados por assinatura mensal, processada pelo Asaas. Usuários além dos incluídos no plano
          são cobrados à parte, sempre com confirmação antes.</li>
        <li>Sem pagamento, o acesso pode ser limitado às funções do plano gratuito ou suspenso, preservando os dados pelo
          prazo informado no sistema.</li>
        <li>A assinatura pode ser cancelada a qualquer momento pelo próprio sistema; o cancelamento vale para as próximas cobranças.</li>
      </ul>

      <h2>4. Uso adequado</h2>
      <p>Não é permitido usar o Vetlume para:</p>
      <ul>
        <li>cadastrar dados de terceiros sem base legal ou de forma ilícita;</li>
        <li>tentar acessar dados de outras clínicas, burlar limites dos planos ou a segurança do sistema;</li>
        <li>sobrecarregar, copiar ou fazer engenharia reversa do sistema;</li>
        <li>qualquer finalidade contrária à lei.</li>
      </ul>
      <p>O descumprimento pode levar à suspensão ou ao encerramento da conta.</p>

      <h2>5. Dados da clínica e responsabilidade profissional</h2>
      <ul>
        <li>Os dados cadastrados pela clínica (clientes, animais, atendimentos e financeiro) pertencem à clínica, que é
          responsável por coletá-los e usá-los de acordo com a LGPD. O Vetlume trata esses dados apenas para prestar o serviço.</li>
        <li>O Vetlume é uma ferramenta de apoio: diagnósticos, prescrições, doses e demais decisões clínicas são de
          responsabilidade exclusiva do médico-veterinário.</li>
        <li>A clínica é responsável pelas obrigações fiscais e legais da sua atividade, mesmo quando usa funções do sistema
          para cumpri-las.</li>
      </ul>

      <h2>6. Disponibilidade</h2>
      <p>
        Trabalhamos para manter o sistema disponível e os dados protegidos, mas o serviço pode ter interrupções para
        manutenção ou por falhas de terceiros (hospedagem, internet, serviços de pagamento). Na medida permitida pela lei,
        o Vetlume não responde por danos indiretos, lucros cessantes ou perdas decorrentes dessas interrupções ou do uso
        indevido da conta pelo próprio usuário.
      </p>

      <h2>7. Encerramento</h2>
      <p>
        A clínica ou o veterinário pode encerrar a conta quando quiser, pedindo pelo e-mail de contato. Os dados serão
        tratados conforme a <a routerLink="/privacidade">Política de Privacidade</a>.
      </p>

      <h2>8. Mudanças nos termos</h2>
      <p>
        Estes termos podem ser atualizados. A data da última atualização aparece no topo, e mudanças importantes serão
        avisadas no sistema. Continuar usando o Vetlume depois do aviso significa concordar com a nova versão.
      </p>

      <h2>9. Lei aplicável</h2>
      <p>Estes termos seguem as leis do Brasil.</p>

      <footer class="legal-rodape">
        <a routerLink="/privacidade">Política de Privacidade</a>
        <a routerLink="/login">Entrar no Vetlume</a>
      </footer>
    </article>
  `,
})
export class TermosPage {}
