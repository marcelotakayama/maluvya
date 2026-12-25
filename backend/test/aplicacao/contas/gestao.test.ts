// Casos de uso das contas, com dublês nas portas (rodam em paralelo, sem banco nem rede).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as contas from '../../../src/aplicacao/contas/index.ts';
import { falha, ok } from '../../../src/dominio/compartilhado/resultado.ts';
import { DOCUMENTOS_VIGENTES } from '../../../src/dominio/contas/regras.ts';
import { perfil, sessao, usuario } from '../../support/fabrica.ts';
import { authFalso, capturarLog, depsFalsas, perfisFalsos, senhasFalsas } from '../../support/fakes.ts';

const metodos = (chamadas: unknown[][]) => chamadas.map((c) => c[0]);

describe('trocarSenha/3', () => {
  const entrada = { senhaAtual: 'a de agora', senhaNova: 'uma senha nova' };

  it('confere a atual, troca numa sessão nova e derruba as outras', async () => {
    const s = sessao();
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => ok(s) }) });
    assert.deepEqual(await contas.trocarSenha(deps, usuario(), entrada), ok({ sessao: s, perfil: perfil(), aceitePendente: false }));
    assert.deepEqual(deps.auth.chamadas, [
      ['entrarComSenha', usuario().email, 'a de agora'],
      ['definirSenha', s.acesso, 'uma senha nova', 'a de agora'],
      ['encerrarSessoes', s.acesso, 'others'],
    ]);
  });
  it('senha atual errada: mensagem no campo, e conta como tentativa', async () => {
    const deps = depsFalsas({
      limiteEmail: 1,
      auth: authFalso({ entrarComSenha: async () => falha({ codigo: 'invalid_credentials', status: 400 }) }),
    });
    assert.deepEqual(
      await contas.trocarSenha(deps, usuario(), entrada),
      falha({ codigo: 'credenciais', campos: { senhaAtual: 'Senha incorreta.' } }),
    );
    assert.deepEqual(await contas.trocarSenha(deps, usuario(), entrada), falha({ codigo: 'muitas_tentativas' }));
  });
  it('outro erro ao conferir a senha não culpa o campo', async () => {
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => falha({ status: 500 }) }) });
    assert.deepEqual(await contas.trocarSenha(deps, usuario(), entrada), falha({ codigo: 'falha' }));
  });
  it('senha nova curta ou vazada nem chega ao Auth', async () => {
    const deps = depsFalsas({ senhas: senhasFalsas(['uma senha nova']) });
    const curta = await contas.trocarSenha(deps, usuario(), { ...entrada, senhaNova: '1' });
    const vazada = await contas.trocarSenha(deps, usuario(), entrada);
    assert.ok(!curta.ok && curta.erro.campos?.senhaNova);
    assert.ok(!vazada.ok && vazada.erro.codigo === 'senha_vazada' && vazada.erro.campos?.senhaNova);
    assert.deepEqual(deps.auth.chamadas, []);
  });
  it('senha igual à atual: mensagem no campo, e a sessão de conferência é encerrada', async () => {
    const deps = depsFalsas({ auth: authFalso({ definirSenha: async () => falha({ codigo: 'same_password', status: 422 }) }) });
    const r = await contas.trocarSenha(deps, usuario(), entrada);
    assert.ok(!r.ok && r.erro.campos?.senhaNova);
    assert.equal(deps.auth.chamadas.at(-1)?.[2], 'local');
  });
  it('erro do Auth ao trocar vai para o log, pelo código ou pelo status', async () => {
    for (const [erro, codigo, logado] of [
      [{ codigo: 'weak_password', status: 422 }, 'senha_fraca', 'weak_password'],
      [{ status: 500 }, 'falha', 500],
    ] as const) {
      const deps = depsFalsas({ auth: authFalso({ definirSenha: async () => falha(erro) }) });
      let r: unknown;
      const log = await capturarLog(async () => (r = await contas.trocarSenha(deps, usuario(), entrada)));
      assert.deepEqual([r, log], [falha({ codigo }), [['trocar senha: falha', logado]]]);
    }
  });
});

describe('trocarEmail/3', () => {
  const entrada = { novoEmail: 'Nova@Example.com', senha: 'a de agora' };

  it('confere a senha, pede a troca e fecha a sessão de conferência', async () => {
    const s = sessao();
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => ok(s) }) });
    assert.deepEqual(await contas.trocarEmail(deps, usuario(), entrada), ok(null));
    assert.deepEqual(deps.auth.chamadas.slice(1), [
      ['pedirTrocaEmail', s.acesso, 'nova@example.com'],
      ['encerrarSessoes', s.acesso, 'local'],
    ]);
  });
  it('e-mail de outra conta: mesma resposta, e o endereço atual recebe um código sem uso', async () => {
    const deps = depsFalsas({ auth: authFalso({ pedirTrocaEmail: async () => falha({ codigo: 'email_exists', status: 422 }) }) });
    assert.deepEqual(await contas.trocarEmail(deps, usuario(), entrada), ok(null));
    assert.ok(metodos(deps.auth.chamadas).includes('enviarCodigoIsca'));
  });
  it('pedir de novo em seguida dá a mesma resposta para e-mail livre ou ocupado', async () => {
    for (const pedirTrocaEmail of [async () => ok(null), async () => falha({ codigo: 'email_exists', status: 422 })]) {
      const deps = depsFalsas({ auth: authFalso({ pedirTrocaEmail }) });
      await contas.trocarEmail(deps, usuario(), entrada);
      const antes = deps.auth.chamadas.length;
      const r = await contas.trocarEmail(deps, usuario(), { ...entrada, novoEmail: 'outro@example.com' });
      assert.deepEqual(r, falha({ codigo: 'muitas_tentativas' }));
      assert.deepEqual(metodos(deps.auth.chamadas.slice(antes)), ['entrarComSenha', 'encerrarSessoes']);
    }
  });
  it('acertar a senha não devolve tentativas do código', async () => {
    const deps = depsFalsas();
    const chave = `codigo:${usuario().email}|10.0.0.1`;
    deps.limites.contagem.set(chave, 4);
    await contas.trocarEmail(deps, usuario(), entrada);
    assert.equal(deps.limites.contagem.get(chave), 4);
  });
  it('o próprio e-mail ou um inválido são recusados no campo, sem gastar tentativa', async () => {
    const deps = depsFalsas();
    for (const novoEmail of [usuario().email.toUpperCase(), 'x']) {
      const r = await contas.trocarEmail(deps, usuario(), { ...entrada, novoEmail });
      assert.ok(!r.ok && r.erro.campos?.novoEmail);
    }
    assert.deepEqual(deps.limites.chamadas, []);
  });
  it('senha errada: mensagem no campo, sem pedir a troca', async () => {
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => falha({ codigo: 'invalid_credentials' }) }) });
    const r = await contas.trocarEmail(deps, usuario(), entrada);
    assert.ok(!r.ok && r.erro.campos?.senha);
    assert.deepEqual(metodos(deps.auth.chamadas), ['entrarComSenha']);
  });
  it('limite de envio aparece; erro desconhecido vira falha e vai para o log', async () => {
    const com = (e: { codigo?: string; status?: number }) => depsFalsas({ auth: authFalso({ pedirTrocaEmail: async () => falha(e) }) });
    assert.deepEqual(
      await contas.trocarEmail(com({ codigo: 'over_email_send_rate_limit' }), usuario(), entrada),
      falha({ codigo: 'muitas_tentativas' }),
    );
    for (const [e, logado] of [
      [{ status: 500 }, 500],
      [{ codigo: 'x', status: 400 }, 'x'],
    ] as const) {
      let r: unknown;
      const log = await capturarLog(async () => (r = await contas.trocarEmail(com(e), usuario(), entrada)));
      assert.deepEqual([r, log], [falha({ codigo: 'falha' }), [['trocar e-mail: falha', logado]]]);
    }
  });
});

describe('confirmarEmail/3', () => {
  const entrada = { novoEmail: 'nova@example.com', codigoAtual: '11111111', codigoNovo: '22222222' };
  const errado = async () => falha({ codigo: 'otp_expired', status: 403 });
  const com = (atual: ReturnType<typeof authFalso>['confirmarTrocaEmail'], novo: ReturnType<typeof authFalso>['confirmarTrocaEmail']) =>
    depsFalsas({ auth: authFalso({ confirmarTrocaEmail: (email, codigo) => (email === usuario().email ? atual : novo)(email, codigo) }) });

  it('confere os dois códigos, derruba as outras sessões e devolve a nova', async () => {
    const s = sessao();
    const deps = com(
      async () => ok(null),
      async () => ok(s),
    );
    assert.deepEqual(await contas.confirmarEmail(deps, usuario(), entrada), ok({ sessao: s, perfil: perfil(), aceitePendente: false }));
    assert.deepEqual(deps.auth.chamadas, [
      ['confirmarTrocaEmail', usuario().email, '11111111'],
      ['confirmarTrocaEmail', 'nova@example.com', '22222222'],
      ['encerrarSessoes', s.acesso, 'others'],
    ]);
    assert.equal(deps.limites.contagem.size, 0);
  });
  it('corrigir só o código que estava errado conclui a troca, de qualquer lado', async () => {
    assert.equal(
      (
        await contas.confirmarEmail(
          com(errado, async () => ok(sessao())),
          usuario(),
          entrada,
        )
      ).ok,
      true,
    );
    assert.equal(
      (
        await contas.confirmarEmail(
          com(async () => ok(sessao()), errado),
          usuario(),
          entrada,
        )
      ).ok,
      true,
    );
  });
  it('um código errado, os dois errados ou nenhum lado concluído: código inválido', async () => {
    const nulo = async () => ok(null);
    for (const [a, n] of [
      [nulo, errado],
      [errado, nulo],
      [errado, errado],
      [nulo, nulo],
    ] as const) {
      const deps = com(a, n);
      assert.deepEqual(await contas.confirmarEmail(deps, usuario(), entrada), falha({ codigo: 'codigo_invalido' }));
      assert.equal(deps.limites.contagem.get(`codigo:${usuario().email}|10.0.0.1`), 1);
    }
  });
  it('códigos da troca de outra conta não valem', async () => {
    const outra = sessao({ usuario: usuario({ id: 'outra' }) });
    const deps = com(
      async () => ok(null),
      async () => ok(outra),
    );
    assert.deepEqual(await contas.confirmarEmail(deps, usuario(), entrada), falha({ codigo: 'codigo_invalido' }));
    assert.deepEqual(deps.auth.chamadas.at(-1), ['encerrarSessoes', outra.acesso, 'local']);
  });
  it('acima do limite ou com dados inválidos, nem chega ao Auth', async () => {
    const deps = depsFalsas({ limiteEmail: 0 });
    assert.deepEqual(await contas.confirmarEmail(deps, usuario(), entrada), falha({ codigo: 'muitas_tentativas' }));
    const r = await contas.confirmarEmail(deps, usuario(), { ...entrada, codigoNovo: '1' });
    assert.ok(!r.ok && r.erro.campos?.codigoNovo);
    assert.deepEqual(deps.auth.chamadas, []);
  });
});

describe('atualizarPerfil/3 e aceitarDocumentos/3', () => {
  it('grava o nome limpo e devolve os dados novos', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.atualizarPerfil(deps, usuario(), { nome: ' Bia ' }), ok({ perfil: perfil(), aceitePendente: false }));
    assert.deepEqual(deps.perfis.chamadas[0], ['atualizarNome', usuario().id, 'Bia']);
  });
  it('nome vazio é recusado', async () => {
    const r = await contas.atualizarPerfil(depsFalsas(), usuario(), { nome: ' ' });
    assert.ok(!r.ok && r.erro.campos?.nome);
  });
  it('as preferências mudam só o que veio; opção inválida é recusada', async () => {
    const deps = depsFalsas();
    assert.equal((await contas.mudarPreferencias(deps, usuario(), { historico: true })).ok, true);
    assert.deepEqual(deps.perfis.chamadas[0], ['mudarPreferencias', usuario().id, { historico: true }]);
    const r = await contas.mudarPreferencias(deps, usuario(), { tempo: 7 });
    assert.ok(!r.ok && r.erro.campos?.tempo);
  });
  it('o aceite grava as versões vigentes, nunca uma versão do pedido', async () => {
    const deps = depsFalsas();
    assert.equal((await contas.aceitarDocumentos(deps, usuario(), { aceite: true, versao: '1999-01-01' })).ok, true);
    assert.deepEqual(deps.perfis.chamadas[0], ['registrarAceite', usuario().id, DOCUMENTOS_VIGENTES]);
  });
  it('sem marcar o aceite, nada é gravado', async () => {
    const deps = depsFalsas();
    assert.equal((await contas.aceitarDocumentos(deps, usuario(), { aceite: false })).ok, false);
    assert.deepEqual(deps.perfis.chamadas, []);
  });
});

describe('exportarDados/2', () => {
  it('devolve a cópia dos dados', async () => {
    assert.deepEqual(await contas.exportarDados(depsFalsas(), usuario()), ok({ conta: { email: 'ana@example.com' } }));
  });
  it('conta que não existe mais: usuario_inexistente', async () => {
    const deps = depsFalsas({ perfis: perfisFalsos({ exportar: async () => null }) });
    assert.deepEqual(await contas.exportarDados(deps, usuario()), falha({ codigo: 'usuario_inexistente' }));
  });
});

describe('excluirConta/3', () => {
  it('com a senha certa, exclui; se já não existia, também dá certo', async () => {
    for (const r of ['excluida', 'inexistente'] as const) {
      const deps = depsFalsas({ perfis: perfisFalsos({ excluir: async () => r }) });
      assert.deepEqual(await contas.excluirConta(deps, usuario(), { senha: 'x' }), ok(null));
      assert.deepEqual(deps.perfis.chamadas, [['excluir', usuario().id]]);
    }
  });
  it('sem senha ou com a senha errada, nada é excluído', async () => {
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => falha({ codigo: 'invalid_credentials' }) }) });
    for (const senha of ['', 'errada']) {
      const r = await contas.excluirConta(deps, usuario(), { senha });
      assert.ok(!r.ok && r.erro.campos?.senha);
    }
    assert.deepEqual(deps.perfis.chamadas, []);
  });
  it('o último admin não exclui, e a sessão de conferência é encerrada', async () => {
    const deps = depsFalsas({ perfis: perfisFalsos({ excluir: async () => 'ultimo_admin' }) });
    assert.deepEqual(await contas.excluirConta(deps, usuario(), { senha: 'x' }), falha({ codigo: 'ultimo_admin' }));
    assert.equal(deps.auth.chamadas.at(-1)?.[2], 'local');
  });
});

describe('ações sensíveis de quem tem duas etapas', () => {
  const pendente = usuario({ forte: false });
  const auth = () =>
    authFalso({
      entrarComSenha: async () => ok(sessao({ acesso: 'fraca', usuario: pendente })),
      verificarFator: async () => ok(sessao({ acesso: 'forte' })),
    });
  it('a senha sozinha não exclui a conta, e a sessão aberta para conferir cai', async () => {
    const deps = depsFalsas({ auth: auth() });
    const r = await contas.excluirConta(deps, pendente, { senha: 's' });
    assert.ok(!r.ok && r.erro.campos?.codigoFator);
    assert.deepEqual(deps.auth.chamadas.at(-1), ['encerrarSessoes', 'fraca', 'local']);
    assert.deepEqual(deps.perfis.chamadas, []);
  });
  it('com o código, a troca de senha usa a sessão da segunda etapa', async () => {
    const deps = depsFalsas({ auth: auth() });
    const r = await contas.trocarSenha(deps, pendente, { senhaAtual: 's', senhaNova: 'outra frase longa', codigoFator: '123456' });
    assert.equal(r.ok, true);
    assert.deepEqual(
      deps.auth.chamadas.find(([m]) => m === 'definirSenha'),
      ['definirSenha', 'forte', 'outra frase longa', 's'],
    );
  });
});
