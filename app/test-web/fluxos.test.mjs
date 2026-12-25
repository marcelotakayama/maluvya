// Os caminhos principais, no navegador, contra a API e o banco locais.
// Rodar: npm run test:web (gera o site de teste antes). Precisa do Chrome e de `npm run db:start`.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { acessivel, cabeNaLargura, codigoDoApp, codigoDoEmail, emailNovo, ligar, pessoa, SENHA } from './apoio.mjs';

let t;
before(async () => (t = await ligar()));
after(() => t?.desligar());

async function cadastrar(p, nome, assunto) {
  const email = emailNovo(nome.toLowerCase());
  await p.abrir('/conta/cadastro');
  await p.escrever('nome', nome);
  await p.escrever('email', email);
  await p.escrever('senha', SENHA);
  await p.clicar('maior-de-idade');
  await p.clicar('aceite');
  await p.clicar('criar-conta');
  await p.escrever('codigo', await codigoDoEmail(email, assunto));
  await p.clicar('confirmar');
  await p.ver('botao-conta');
  return email;
}

async function entrar(p, email) {
  await p.abrir('/conta/entrar');
  await p.escrever('email', email);
  await p.escrever('senha', SENHA);
  await p.clicar('entrar');
  await p.ver('botao-conta');
}

/** Conta com papel: a troca derruba a sessão, então entra de novo. */
async function comPapel(nome, papel) {
  const p = await pessoa(t.navegador);
  const email = await cadastrar(p, nome);
  t.papel(email, papel);
  await entrar(p, email);
  return { ...p, email };
}

async function escolherPosturas(p, quantas) {
  await p.clicar('adicionar-posturas');
  await p.ver('seletor-busca');
  const opcoes = p.pagina.getByTestId(/^opcao-/).filter({ visible: true });
  for (let i = 0; i < quantas; i++) await opcoes.nth(i).click();
  await p.clicar('seletor-adicionar');
  await p.ver('item-0');
}

const semErros = (p) => assert.deepEqual(p.erros, []);

// Cada teste tem as próprias contas e o próprio navegador: rodam juntos, para terminar antes.
describe('fluxos', { concurrency: 3 }, () => {
  describe('aluno', () => {
    it('cria a conta, monta uma sequência, pratica até o fim e abre um chamado', async () => {
      const p = await pessoa(t.navegador);
      await p.abrir('/');
      await p.ver('entrar'); // sem conta, tudo leva ao login
      await acessivel(p, 'login');
      await cadastrar(p, 'Aluna');
      await p.ver('primeiro-acesso');
      await acessivel(p, 'início');
      await p.clicar('objetivo-na-cadeira');
      await p.clicar('pergunta-seguir');
      await p.clicar('lugar-casa');
      await p.clicar('pergunta-seguir');
      await p.clicar('pular-perguntas'); // o que já foi respondido fica
      await p.el('primeiro-acesso').waitFor({ state: 'detached' });
      const primeiro = p.pagina
        .getByTestId(/^quero-/)
        .filter({ visible: true })
        .first();
      assert.equal(await primeiro.getAttribute('data-testid'), 'quero-na-cadeira');
      await primeiro.click();
      await p.ver('para-objetivo');
      await acessivel(p, 'início com objetivo');
      await p.clicar('ver-todas');
      await p.pagina.waitForURL(/\/posturas\?/);

      await p.abrir('/posturas');
      await p.clicar('favorito-aguia');
      await p.pagina.getByRole('button', { name: 'Tirar Águia dos favoritos' }).waitFor();
      await p.abrir('/pose/gato');
      await p.clicar('favorito-gato');
      await p.pagina.getByRole('button', { name: /^Tirar .* dos favoritos$/ }).waitFor();
      await p.pagina.waitForLoadState('networkidle'); // o coração muda antes de a API responder
      await p.abrir('/favoritos');
      await p.ver('tile-aguia');
      await p.ver('tile-gato');
      await acessivel(p, 'favoritos');
      await p.clicar('favorito-gato');
      await p.el('tile-gato').waitFor({ state: 'detached' });
      await p.pagina.route('**/favoritos/salvar', (r) => r.abort());
      await p.clicar('favorito-aguia');
      await p.ver('aviso-favorito');
      await p.ver('tile-aguia'); // não salvou: continua na lista
      await p.pagina.unroute('**/favoritos/salvar');

      await p.abrir('/sequencias');
      await p.clicar('nova-sequencia');
      await p.escrever('nome', 'Minha manhã');
      await escolherPosturas(p, 2);
      await acessivel(p, 'editor');
      await p.clicar('salvar');
      assert.equal(await p.texto('nome-sequencia'), 'Minha manhã');
      await acessivel(p, 'sequência');

      await p.clicar('iniciar');
      await p.ver('comecar');
      await acessivel(p, 'cuidados antes da prática');
      await p.clicar('comecar');
      assert.equal(await p.texto('posicao'), '1 de 2');
      await acessivel(p, 'prática');
      await p.clicar('proxima');
      // A segunda é a águia, que tem dois lados.
      assert.equal(await p.texto('fase'), '1º lado');
      await p.clicar('proxima');
      assert.equal(await p.texto('fase'), '2º lado');
      await p.clicar('proxima');
      assert.equal(await p.texto('resumo-posturas'), '2');
      await acessivel(p, 'resumo');

      await p.abrir('/pose/gato');
      await p.clicar('adicionar-a-sequencia');
      await p.ver('por-na-sequencia');
      await acessivel(p, 'adicionar a uma sequência');
      await p.clicar('por-na-sequencia');
      assert.match(await p.texto('postura-adicionada'), /entrou no fim de "Minha manhã"/);

      await p.abrir('/pose/gato');
      await p.clicar('praticar-postura');
      await p.clicar('tempo-15');
      await acessivel(p, 'praticar uma postura');
      await p.clicar('comecar');
      assert.equal(await p.texto('fase'), 'Prepare-se');
      await p.clicar('proxima');
      assert.match(await p.texto('relogio'), /^0:1[45]$/);
      await p.el('resumo-posturas').waitFor({ timeout: 25_000 });
      assert.equal(await p.texto('semanas-seguidas'), '1 semana com prática');
      const [avaliada] = await Promise.all([
        p.pagina.waitForResponse((r) => r.url().endsWith('/praticas/avaliar') && r.request().method() === 'POST'),
        p.clicar('ajudou-sim'),
      ]);
      assert.equal(avaliada.status(), 200);
      assert.equal(await p.el('ajudou-sim').getAttribute('aria-checked'), 'true');
      await acessivel(p, 'resumo com a pergunta');
      await p.clicar('criar-imagem');
      await p.pagina.locator('[data-testid=cartao-da-pratica][data-pronto=sim]').waitFor();
      await acessivel(p, 'imagem para compartilhar');
      // No Windows e no celular o navegador abre a janela de compartilhar; sem ela, a imagem é baixada.
      await p.pagina.evaluate(() => (navigator.canShare = () => false));
      const [baixada] = await Promise.all([p.pagina.waitForEvent('download'), p.clicar('compartilhar-imagem')]);
      assert.equal(baixada.suggestedFilename(), 'maluvya.png');
      await baixada.path();
      await p.clicar('fechar-imagem');
      await p.pagina.waitForLoadState('networkidle');
      await p.abrir('/historico');
      assert.equal(await p.texto('dias-no-mes'), '1 dia com prática');
      await acessivel(p, 'histórico');
      await p.clicar('excluir-pratica');
      await p.ver('historico-vazio');
      await p.clicar('desligar-historico');
      await p.clicar('ligar-historico');
      await p.ver('historico-vazio');
      assert.equal(await p.texto('dias-no-mes'), '0 dias com prática');

      await p.abrir('/pose/gato');
      await p.clicar('anotar');
      await p.escrever('campo-anotacao', 'Dobrar mais os joelhos.');
      await acessivel(p, 'anotação na postura');
      await p.clicar('salvar-anotacao');
      assert.equal(await p.texto('texto-anotado'), 'Dobrar mais os joelhos.');
      assert.equal(await p.el('relatar-ajuste').count(), 0); // só professor e admin
      await p.clicar('praticar-postura');
      await p.clicar('comecar');
      assert.match(await p.texto('nota-na-pratica'), /Dobrar mais os joelhos/);
      await p.abrir('/pose/gato');
      await p.clicar('anotar');
      await p.clicar('apagar-anotacao');
      await p.el('texto-anotado').waitFor({ state: 'detached' });

      await p.abrir('/conta/preferencias');
      await p.clicar('meta-1');
      await acessivel(p, 'meta da semana');
      await p.pagina.waitForLoadState('networkidle');

      await p.abrir('/suporte/novo');
      await p.clicar('categoria-duvida');
      await p.escrever('assunto', 'Como mudo a ordem?');
      await p.escrever('descricao-chamado', 'Quero trocar a ordem das posturas da minha sequência.');
      await acessivel(p, 'novo chamado');
      await p.clicar('enviar-chamado');
      await p.ver('mensagem');
      await acessivel(p, 'chamado');
      assert.equal(await p.pagina.title(), 'Chamado · Maluvya'); // o assunto pode ser íntimo
      semErros(p);
    });
  });

  describe('professor e admin', () => {
    it('professor publica; o admin passa pelas duas etapas e aprova; todos veem', async () => {
      const [prof, adm] = await Promise.all([comPapel('Professora', 'professor'), comPapel('Admina', 'admin')]);
      const nome = `Costas ${Date.now()}`;
      await prof.abrir('/publicacoes/editar');
      await prof.escrever('nome', nome);
      await prof.escrever('descricao', 'Para soltar as costas depois do trabalho.');
      await escolherPosturas(prof, 1);
      await prof.clicar('salvar');
      assert.match(await prof.texto('publicacao-status'), /análise/i);
      await acessivel(prof, 'minhas publicações');

      await adm.abrir('/admin');
      await adm.clicar('ativar-duas-etapas');
      await adm.escrever('senha', SENHA);
      await adm.clicar('iniciar-duas-etapas');
      await adm.escrever('codigo-email', await codigoDoEmail(adm.email, 'código de acesso'));
      await acessivel(adm, 'código das duas etapas');
      await adm.clicar('confirmar-email');
      const segredo = await adm.texto('chave-fator');
      await acessivel(adm, 'cadastro do autenticador');
      await adm.escrever('codigo-fator', codigoDoApp(segredo));
      await adm.clicar('confirmar-fator');
      await adm.clicar('duas-etapas-pronto');

      await adm.abrir('/admin');
      await adm.ver('ir-publicacoes');
      await acessivel(adm, 'painel');
      await adm.abrir('/admin/atendimento');
      await adm.ver('busca-chamados');
      await acessivel(adm, 'atendimento');
      await adm.abrir('/admin/publicacoes');
      await adm.pagina.getByText(nome).click();
      assert.equal(await adm.texto('revisao-nome'), nome);
      await acessivel(adm, 'revisão');
      await adm.clicar('aprovar');
      await adm.pagina.waitForURL(/\/admin\/publicacoes$/);

      await prof.abrir('/pose/gato');
      await prof.clicar('abrir-ajuste');
      await prof.escrever('texto-do-ajuste', 'O passo 2 fala da mão errada: é a direita.');
      await acessivel(prof, 'relatar um ajuste');
      await prof.clicar('enviar-ajuste');
      await prof.clicar('ver-chamado-do-ajuste');
      await prof.pagina.getByText('Ajuste na postura: Gato').filter({ visible: true }).first().waitFor();

      await prof.abrir('/conta/perfil');
      await prof.escrever('perfil-apresentacao', 'Dou aulas de yoga para iniciantes e gosto de práticas curtas.');
      await prof.clicar('salvar-perfil');
      await prof.ver('ver-meu-perfil');
      await acessivel(prof, 'meu perfil');

      await prof.abrir('/sequencias');
      await prof.clicar('ver-prontas');
      await prof.escrever('busca-prontas', nome);
      await prof.pagina.getByText(nome).filter({ visible: true }).first().click();
      await prof.ver('pronta-resumo');
      await acessivel(prof, 'sequência pronta');
      await prof.clicar('autor');
      assert.equal(await prof.texto('perfil-papel'), 'Professor');
      await prof.pagina.getByText(nome).filter({ visible: true }).first().waitFor();
      await acessivel(prof, 'perfil');
      await prof.pagina.goBack();
      await prof.ver('pronta-resumo');
      await prof.pagina
        .getByRole('button', { name: `Favoritar ${nome}` })
        .filter({ visible: true })
        .last()
        .click();
      await prof.pagina.waitForLoadState('networkidle');
      await prof.abrir('/favoritos');
      await prof.ver('favoritos-prontas');
      await prof.pagina.getByText(nome).filter({ visible: true }).first().waitFor();
      await acessivel(prof, 'favoritos com sequência');

      await adm.abrir('/admin');
      await adm.escrever('admin-busca', prof.email);
      await adm.clicar('admin-buscar');
      await adm.clicar(`papel-${prof.email}-aluno`);
      await adm.clicar('confirmar-papel');
      await adm.pagina.getByText('Professora agora é aluno').waitFor();
      semErros(prof);
      semErros(adm);
    });
  });

  describe('link de sequência', () => {
    it('professor manda por link; quem recebe vê, salva uma cópia e perde o acesso quando ele desliga', async () => {
      const [prof, aluna] = await Promise.all([comPapel('Mestra', 'professor'), pessoa(t.navegador)]);
      await cadastrar(aluna, 'Recebe');
      await prof.abrir('/sequencia/editar?pose=gato');
      await prof.escrever('nome', 'Só para você');
      await prof.clicar('salvar');
      const [resposta] = await Promise.all([prof.pagina.waitForResponse(/\/sequencias\/link$/), prof.clicar('ligar-link')]);
      const { link } = await resposta.json();
      await prof.ver('enviar-link');
      await acessivel(prof, 'sequência com link');

      await aluna.abrir(`/compartilhada?codigo=${link}`);
      await aluna.ver('compartilhada-resumo');
      await acessivel(aluna, 'sequência recebida');
      await aluna.clicar('salvar-copia');
      await aluna.clicar('abrir-copia');
      assert.equal(await aluna.texto('nome-sequencia'), 'Só para você');

      await prof.clicar('desligar-link');
      await prof.ver('ligar-link');
      await aluna.abrir(`/compartilhada?codigo=${link}`);
      await aluna.pagina.getByRole('heading', { name: 'Link sem sequência' }).waitFor();
      semErros(prof);
      semErros(aluna);
    });
  });

  describe('sem conta', () => {
    it('vê as posturas; praticar leva ao login e, depois, de volta para a prática', async () => {
      const [p, outra] = await Promise.all([pessoa(t.navegador), pessoa(t.navegador)]);
      const email = await cadastrar(outra, 'Visita');
      await p.abrir('/posturas');
      await p.ver('tile-gato');
      await p.pagina.getByRole('button', { name: 'Entrar' }).filter({ visible: true }).last().waitFor();
      await acessivel(p, 'posturas sem conta');
      await p.abrir('/pose/gato');
      await acessivel(p, 'postura sem conta');
      await p.clicar('praticar-postura');
      await p.escrever('email', email);
      await p.escrever('senha', SENHA);
      await p.clicar('entrar');
      await p.ver('comecar');
      await p.pagina.waitForURL(/praticar\?pose=gato$/);
      semErros(p);
    });
    it('quem já entrou pode tocar antes de a sessão carregar', async () => {
      const p = await pessoa(t.navegador);
      await cadastrar(p, 'Rapida');
      await p.pagina.route('**/contas/sessao', async (r) => {
        await new Promise((ok) => setTimeout(ok, 2000));
        await r.continue();
      });
      await p.abrir('/pose/gato');
      await p.pagina.waitForLoadState('load');
      await p.clicar('praticar-postura');
      await p.ver('comecar');
      semErros(p);
    });
    it('o HTML já sai com o texto, o título e a imagem, para buscadores e links enviados', async () => {
      const p = await pessoa(t.navegador);
      const html = await (await p.pagina.request.get('/pose/gato')).text();
      assert.match(html, /<title>[^<]*passo a passo \| Maluvya<\/title>/);
      assert.match(html, /property="og:image" content="http:\/\/localhost:8091\/assets\//);
      assert.match(html, /praticar-postura/);
      assert.match(await (await p.pagina.request.get('/sitemap.xml')).text(), /\/pose\/gato</);
    });
    it('o resto continua pedindo conta, e o endereço das posturas não abre outra tela', async () => {
      const p = await pessoa(t.navegador);
      for (const rota of ['/', '/sequencias', '/historico', '/perfil?id=x', '/conta']) {
        await p.abrir(rota);
        await p.ver('entrar');
      }
      semErros(p);
    });
  });

  describe('idiomas', () => {
    it('o HTML de cada endereço já sai no idioma dele', async () => {
      const p = await pessoa(t.navegador);
      for (const [rota, lang, texto] of [
        ['/pose/gato', 'pt-BR', 'Passo a passo'],
        ['/en/pose/gato', 'en-US', 'Step by step'],
        ['/es/pose/gato', 'es', 'Paso a paso'],
        ['/en/posturas', 'en-US', 'Follow Maluvya'],
        ['/es/posturas', 'es', 'Sigue a Maluvya'],
      ]) {
        const html = await (await p.pagina.request.get(rota)).text();
        assert.match(html, new RegExp(`<html lang="${lang}"`), rota);
        assert.ok(html.includes(texto), `${rota}: ${texto}`);
        assert.match(html, /hreflang="en-US"/);
      }
    });
    it('troca pelo rodapé, os links seguem no idioma, e a escolha vale no login e na conta', async () => {
      const p = await pessoa(t.navegador);
      await p.abrir('/pose/gato');
      await acessivel(p, 'postura com rodapé');
      await p.clicar('pagina-en');
      await p.pagina.waitForURL(/\/en\/pose\/gato$/);
      await p.pagina.getByRole('heading', { name: 'Step by step' }).filter({ visible: true }).waitFor();
      await acessivel(p, 'postura em inglês');
      await p.abrir('/en/posturas');
      await p.clicar('tile-gato');
      await p.pagina.waitForURL(/\/en\/pose\/gato$/);
      await p.abrir('/conta/entrar');
      await p.pagina.getByRole('button', { name: 'Create a free account' }).filter({ visible: true }).waitFor();
      await p.clicar('idioma-es');
      await p.pagina.getByRole('button', { name: 'Crear cuenta gratis' }).filter({ visible: true }).waitFor();
      assert.equal(await p.pagina.evaluate(() => document.documentElement.lang), 'es');
      await p.clicar('idioma-pt');
      await p.pagina.getByRole('button', { name: 'Criar conta grátis' }).filter({ visible: true }).waitFor();
      semErros(p);
    });
    it('aparelho em inglês: login, e-mail, erros e conta em inglês, e a escolha vai para outro aparelho', async () => {
      const p = await pessoa(t.navegador, { idioma: 'en-GB' });
      await p.abrir('/conta/entrar');
      await p.pagina.getByRole('button', { name: 'Create a free account' }).filter({ visible: true }).waitFor();
      const email = await cadastrar(p, 'Emily', 'Your Maluvya code');
      for (const rota of [
        '/',
        '/sequencias',
        '/sequencias?ver=prontas',
        '/historico',
        '/conta',
        '/conta/preferencias',
        '/suporte',
        '/termos',
      ]) {
        await p.abrir(rota);
        await p.pagina.getByRole('heading').filter({ visible: true }).first().waitFor();
        await acessivel(p, `${rota} em inglês`);
        const texto = await p.pagina.evaluate(() => document.body.innerText);
        assert.doesNotMatch(texto, /\b(você|não|sequências|posturas|sua|para)\b/i, rota);
      }
      await p.abrir('/conta');
      await p.clicar('idioma-es');
      await p.pagina.waitForLoadState('networkidle');
      const outro = await pessoa(t.navegador);
      await entrar(outro, email);
      await outro.abrir('/conta');
      await outro.pagina.getByText('Cerrar sesión').filter({ visible: true }).first().waitFor();
      semErros(p);
      semErros(outro);
    });
  });

  describe('tema escuro', () => {
    it('segue o aparelho, aceita a escolha da pessoa e mantém o contraste', async () => {
      const p = await pessoa(t.navegador, { tema: 'dark' });
      const fundo = () => p.pagina.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--papel').trim());
      await p.abrir('/conta/entrar');
      await acessivel(p, 'login no escuro');
      await cadastrar(p, 'Noite');
      const escuro = await fundo();
      for (const rota of [
        '/',
        '/posturas',
        '/pose/gato',
        '/sequencias',
        '/sequencias?ver=prontas',
        '/sequencia/editar?pose=gato',
        '/historico',
        '/conta',
        '/conta/preferencias',
        '/conta/perfil',
        '/suporte/novo',
        '/termos',
      ]) {
        await p.abrir(rota);
        await p.pagina.getByRole('heading').filter({ visible: true }).first().waitFor();
        await acessivel(p, `${rota} no escuro`);
      }
      await p.abrir('/conta');
      assert.equal(await p.el('tema-escuro').getAttribute('aria-checked'), 'true'); // o do aparelho
      await p.clicar('tema-claro');
      assert.notEqual(await fundo(), escuro);
      await p.pagina.reload();
      await p.ver('tema-claro');
      assert.notEqual(await fundo(), escuro); // vale também na próxima visita
      semErros(p);
    });
  });

  describe('acessibilidade', () => {
    it('dá para entrar só com o teclado', async () => {
      const p = await pessoa(t.navegador);
      const email = await cadastrar(p, 'Teclado');
      await p.pagina.context().clearCookies();
      await p.abrir('/conta/entrar');
      await p.ver('email');
      await p.pagina.keyboard.press('Tab');
      await p.pagina.keyboard.type(email);
      await p.pagina.keyboard.press('Tab');
      await p.pagina.keyboard.type(SENHA);
      await p.pagina.keyboard.press('Tab');
      await p.pagina.keyboard.press('Enter');
      await p.ver('botao-conta');
      semErros(p);
    });
    it('em 320 px (zoom de 400%), nada sai pela lateral', async () => {
      const p = await pessoa(t.navegador, { largura: 320 });
      for (const rota of ['/conta/entrar', '/conta/cadastro', '/termos', '/privacidade']) {
        await p.abrir(rota);
        await p.pagina.getByRole('heading').first().waitFor();
        await cabeNaLargura(p, rota);
        await acessivel(p, rota);
      }
      await cadastrar(p, 'Zoom');
      for (const rota of [
        '/',
        '/pose/gato',
        '/sequencias',
        '/posturas',
        '/sequencias?ver=prontas',
        '/historico',
        '/conta/preferencias',
        '/conta/perfil',
        '/favoritos',
        '/sequencia/editar',
        '/suporte',
        '/suporte/novo',
        '/conta',
        '/conta/senha',
      ]) {
        await p.abrir(rota);
        await p.pagina.getByRole('heading').first().waitFor();
        await cabeNaLargura(p, rota);
        await acessivel(p, rota);
      }
      semErros(p);
    });
  });
});
