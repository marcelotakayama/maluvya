import type { Idioma } from './idiomas.ts';
import { LEGAL_TRADUZIDO } from './legal-traduzido.ts';

/**
 * Termos de Uso e Política de Privacidade. RASCUNHO: precisa de revisão jurídica antes de publicar.
 * Mudou o texto? Mude a versão aqui e em backend/src/dominio/contas/regras.ts (um teste confere):
 * todo mundo aceita de novo no próximo acesso. `{contato}` vira o e-mail de contato na tela.
 */
export type SecaoLegal = { titulo: string; paragrafos: string[] };
export type DocumentoLegal = { titulo: string; versao: string; secoes: SecaoLegal[]; /** Só na tradução. */ aviso?: string };

export const TERMOS: DocumentoLegal = {
  titulo: 'Termos de Uso',
  versao: '2026-12-26',
  secoes: [
    {
      titulo: 'O que é o Maluvya',
      paragrafos: [
        'O Maluvya é uma biblioteca gratuita de posturas de yoga, alongamento e mobilidade, com passo a passo, músculos trabalhados e cuidados.',
      ],
    },
    {
      titulo: 'Sua saúde vem primeiro',
      paragrafos: [
        'O conteúdo é educativo. Ele não é consulta, diagnóstico nem tratamento, e não substitui a orientação de profissionais de saúde ou de educação física.',
        'Leia os cuidados de cada postura. Se você tem alguma lesão ou condição de saúde, está grávida ou se recupera de cirurgia, converse com um profissional antes de praticar. Pare se sentir dor, tontura ou falta de ar.',
      ],
    },
    {
      titulo: 'Sua conta',
      paragrafos: [
        'No site, dá para ver as posturas sem conta. Para praticar, montar sequências e usar o app do celular, é preciso ter uma conta e 18 anos ou mais. Use um e-mail seu, mantenha a senha em segredo e não use a conta de outra pessoa.',
        'Você pode excluir a conta quando quiser, no próprio app. Podemos suspender contas usadas para atacar o serviço ou prejudicar outras pessoas.',
      ],
    },
    {
      titulo: 'Uso do conteúdo',
      paragrafos: [
        'Você pode usar os textos e as ilustrações para praticar e para dar aulas. Copiar a biblioteca, ou vender o conteúdo ou o personagem, precisa de autorização.',
      ],
    },
    {
      titulo: 'O que você mostra para outras pessoas e atendimento',
      paragrafos: [
        'Você pode criar um perfil público, com nome e apresentação. Não se passe por outra pessoa nem coloque links, contatos, propaganda ou ofensas. O Maluvya pode ocultar perfis que descumpram isso.',
        'Professores podem mandar uma sequência por link. Quem recebe o link e tem conta vê a sequência e pode salvar uma cópia. Desligar o link não apaga as cópias.',
        'Professores podem enviar sequências para aparecer para todos, com o nome deles. O Maluvya aprova cada uma antes, e pode rejeitar ou tirar do ar. Publique só o que é seu. Quem salvar uma cópia continua com ela mesmo que a original saia do ar.',
        'Use o atendimento para falar do Maluvya. Não envie propaganda, ameaças nem arquivos que não tenham relação com o chamado. Quem abusa pode ter o atendimento suspenso por um tempo.',
      ],
    },
    {
      titulo: 'Disponibilidade e mudanças',
      paragrafos: [
        'O serviço é gratuito e pode ficar fora do ar ou mudar. Nada nestes Termos afasta direitos que a lei garante a você.',
        'Se os Termos mudarem, o app mostra a nova versão e pede seu aceite antes de continuar.',
      ],
    },
    { titulo: 'Contato', paragrafos: ['Dúvidas sobre estes Termos: {contato}.'] },
  ],
};

export const PRIVACIDADE: DocumentoLegal = {
  titulo: 'Política de Privacidade',
  versao: '2026-12-26',
  secoes: [
    {
      titulo: 'Quais dados guardamos',
      paragrafos: [
        'Da conta: nome, e-mail e senha. A senha fica guardada só como hash, um código que não permite lê-la de volta.',
        'Dos seus aceites: a confirmação de que você tem 18 anos ou mais e as versões dos Termos e desta Política que você aceitou, com a data. Não pedimos sua data de nascimento.',
        'Do uso: as sequências que você cria (nome, posturas e tempos) e as posturas e sequências que você marca como favoritas.',
        'Do que você procura: as respostas sobre objetivo, lugar e tempo e a sua meta da semana, que são opcionais e só ajustam o que aparece no início. Guardamos também o idioma que você usa, para as telas e os e-mails.',
        'Das posturas: as anotações que você escreve nelas. Só você vê. Não escreva ali dados de saúde nem de outras pessoas.',
        'Das suas práticas: o que praticou, o dia, a duração e quantas posturas fez, para mostrar o seu histórico. Só você vê. Você pode apagar uma prática ou todas, ou desligar o histórico, quando quiser. Se você responder se uma prática ajudou, a resposta fica com a prática, e o Maluvya vê só a soma das respostas de todos.',
        'Do seu perfil público, só se você criar um: o nome e a apresentação que você escrever e o seu papel (aluno, professor ou admin). Quem tem conta e abre o perfil vê esses dados, nunca o seu e-mail.',
        'Do atendimento: os chamados que você abre, com mensagens, arquivos anexados, versão do app e tipo de aparelho. Usamos também esses dados para reconhecer spam. Não envie senhas, dados de saúde nem documentos.',
        'Se você é professor e publica sequências: o conteúdo delas e o seu nome, que aparecem para todas as pessoas com conta. Se manda uma sequência por link, quem tem o link e uma conta vê o conteúdo dela e o seu nome.',
        'De quem administra o Maluvya: o que fez no painel (como abrir um chamado ou aprovar uma sequência) e a chave do aplicativo de verificação em duas etapas.',
        'De segurança: endereço IP, tipo de aparelho ou navegador e horário dos acessos à conta. Para barrar tentativas repetidas de senha, guardamos também um código derivado do e-mail e do IP.',
        'Não pedimos dados de saúde, não mostramos anúncios e não rastreamos você em outros sites ou apps.',
      ],
    },
    {
      titulo: 'Para que usamos',
      paragrafos: [
        'Para responder seus chamados, criar e manter sua conta, mostrar seu histórico de práticas e suas anotações e enviar códigos e avisos de segurança por e-mail (execução do contrato), para proteger as contas contra invasão (legítimo interesse) e para cumprir obrigações legais.',
        'As respostas sobre o que você procura, a meta, a resposta sobre a prática e o perfil público dependem da sua escolha (consentimento). Você pode voltar atrás no app: desmarcar as respostas ou esconder o perfil.',
      ],
    },
    {
      titulo: 'Com quem compartilhamos',
      paragrafos: [
        'Não vendemos seus dados. Eles passam só pelos serviços que fazem o Maluvya funcionar: banco de dados, arquivos e login, hospedagem e envio de e-mails. Esses serviços podem guardar dados fora do Brasil, com as garantias que a lei exige.',
        'Ao criar ou trocar uma senha, conferimos se ela já apareceu em vazamentos usando o serviço Have I Been Pwned. Ele recebe só um pedaço de um código da senha, nunca a senha nem o seu e-mail.',
      ],
    },
    {
      titulo: 'Por quanto tempo',
      paragrafos: [
        'Enquanto a conta existir. Ao excluir a conta, os dados dela saem do banco na hora, e as cópias de segurança são apagadas conforme vencem.',
        'Desligar o histórico para de guardar práticas novas. As que já estão guardadas ficam até você apagar.',
        'Os arquivos anexados aos chamados são apagados logo depois da conta, em geral em minutos. Arquivo enviado e não usado sai em cerca de 1 dia. Chamado parado há 14 dias esperando você, ou já resolvido, é encerrado, mas continua no seu histórico.',
        'Cadastros que não confirmam o e-mail são apagados depois de 7 dias. Os registros de tentativas de acesso são apagados depois de 1 dia. O registro do que os administradores fazem no painel é apagado depois de 1 ano.',
      ],
    },
    {
      titulo: 'Seus direitos',
      paragrafos: [
        'No app, em Sua conta, você pode corrigir seu nome e seu e-mail, baixar uma cópia dos seus dados e excluir a conta. Para outros pedidos previstos na LGPD, como informações sobre o uso dos dados, escreva para {contato}. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).',
      ],
    },
    {
      titulo: 'No seu aparelho',
      paragrafos: [
        'Na web, usamos apenas os cookies necessários para manter você na conta. O navegador também guarda as suas escolhas de aparência, de idioma e de som. No celular, a sessão fica guardada de forma cifrada no aparelho. Uma cópia das suas sequências, dos seus favoritos, das suas anotações e do seu histórico também fica nele, para funcionar sem internet.',
        'Os lembretes de prática ficam só no seu celular. As cópias e os lembretes são apagados quando você sai da conta.',
      ],
    },
    {
      titulo: 'Contato e mudanças',
      paragrafos: [
        'Responsável pelos dados: Maluvya, {contato}. Se esta Política mudar, o app mostra a nova versão e pede seu aceite antes de continuar.',
      ],
    },
  ],
};

/** Os dois documentos no idioma pedido, com a versão do original e o aviso de que ele é o que vale. */
export function legal(idioma: Idioma): { termos: DocumentoLegal; privacidade: DocumentoLegal } {
  if (idioma === 'pt') return { termos: TERMOS, privacidade: PRIVACIDADE };
  const { aviso, termos, privacidade } = LEGAL_TRADUZIDO[idioma];
  return { termos: { ...termos, versao: TERMOS.versao, aviso }, privacidade: { ...privacidade, versao: PRIVACIDADE.versao, aviso } };
}
