import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as contas from '../../../src/aplicacao/contas/index.ts';
import { falha, ok } from '../../../src/dominio/compartilhado/resultado.ts';
import { novoFator, sessao, usuario } from '../../support/fabrica.ts';
import { authFalso, capturarLog, depsFalsas } from '../../support/fakes.ts';

const metodos = (chamadas: unknown[][]) => chamadas.map((c) => c[0]);
const semFator = usuario({ fatorId: null, forte: false });
const pendente = usuario({ forte: false });
const fator = pendente.fatorId!;
const codigo = (r: { ok: boolean; erro?: { codigo: string } }) => (r.ok ? 'ok' : r.erro?.codigo);

describe('pedirCodigoDuasEtapas/3', () => {
  it('com a senha certa, manda o código para o e-mail da conta e fecha a sessão de conferência', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.pedirCodigoDuasEtapas(deps, semFator, { senha: 's' }), ok(null));
    assert.deepEqual(metodos(deps.auth.chamadas), ['entrarComSenha', 'encerrarSessoes', 'enviarCodigoAcesso']);
    assert.deepEqual(deps.auth.chamadas.at(-1), ['enviarCodigoAcesso', semFator.email]);
  });
  it('sem a senha, com ela errada, já ativada ou acima do limite de envio: nada é mandado', async () => {
    const errada = authFalso({ entrarComSenha: async () => falha({ codigo: 'invalid_credentials' }) });
    const cheia = depsFalsas();
    cheia.limites.contagem.set(`envio:${semFator.email}|10.0.0.1`, 5);
    for (const [deps, u, senha, esperado] of [
      [depsFalsas(), semFator, '', 'dados_invalidos'],
      [depsFalsas({ auth: errada }), semFator, 'x', 'credenciais'],
      [depsFalsas(), pendente, 's', 'desatualizado'],
      [cheia, semFator, 's', 'muitas_tentativas'],
    ] as const) {
      assert.equal(codigo(await contas.pedirCodigoDuasEtapas(deps, u, { senha })), esperado);
      assert.equal(metodos(deps.auth.chamadas).includes('enviarCodigoAcesso'), false);
    }
  });
  it('espera entre envios aparece; o resto é falha, com o motivo no log', async () => {
    for (const [erro, esperado, log] of [
      [{ codigo: 'over_email_send_rate_limit', status: 429 }, 'muitas_tentativas', []],
      [{ codigo: 'x', status: 400 }, 'falha', [['duas etapas: falha ao enviar o código', 'x']]],
      [{ status: 500 }, 'falha', [['duas etapas: falha ao enviar o código', 500]]],
    ] as const) {
      const deps = depsFalsas({ auth: authFalso({ enviarCodigoAcesso: async () => falha(erro) }) });
      const logado = await capturarLog(async () =>
        assert.equal(codigo(await contas.pedirCodigoDuasEtapas(deps, semFator, { senha: 's' })), esperado),
      );
      assert.deepEqual(logado, log);
    }
  });
});

describe('iniciarDuasEtapas/3', () => {
  const pedido = { senha: 's', codigoEmail: '12345678' };
  it('só com a senha, ninguém ativa: falta o código do e-mail', async () => {
    const deps = depsFalsas();
    const r = await contas.iniciarDuasEtapas(deps, semFator, { senha: 's' });
    assert.ok(!r.ok && r.erro.campos?.codigoEmail);
    assert.deepEqual(deps.auth.chamadas, []);
  });
  it('código do e-mail errado, Auth fora do ar ou limite: nada é criado e nenhuma sessão fica', async () => {
    for (const [erro, esperado] of [
      [{ codigo: 'otp_expired', status: 403 }, 'dados_invalidos'],
      [{ status: 429 }, 'muitas_tentativas'],
    ] as const) {
      const deps = depsFalsas({ auth: authFalso({ verificarCodigo: async () => falha(erro) }) });
      assert.equal(codigo(await contas.iniciarDuasEtapas(deps, semFator, pedido)), esperado);
      assert.deepEqual(metodos(deps.auth.chamadas), ['entrarComSenha', 'verificarCodigo', 'encerrarSessoes']);
    }
    const cheia = depsFalsas();
    cheia.limites.contagem.set(`codigo:${semFator.email}|10.0.0.1`, 5);
    assert.equal(codigo(await contas.iniciarDuasEtapas(cheia, semFator, pedido)), 'muitas_tentativas');
    assert.deepEqual(metodos(cheia.auth.chamadas), ['entrarComSenha', 'encerrarSessoes']);
  });
  const comSenha = () => authFalso({ entrarComSenha: async () => ok(sessao({ usuario: semFator })) });
  it('pede a senha e o código do e-mail, cria o autenticador e não deixa sessão extra aberta', async () => {
    const deps = depsFalsas({ auth: comSenha() });
    assert.deepEqual(await contas.iniciarDuasEtapas(deps, semFator, { senha: 's', codigoEmail: '12345678' }), ok(novoFator()));
    assert.deepEqual(metodos(deps.auth.chamadas), [
      'entrarComSenha',
      'verificarCodigo',
      'encerrarSessoes',
      'iniciarFator',
      'encerrarSessoes',
    ]);
  });
  it('sem a senha, ou com a senha errada, nada é criado', async () => {
    assert.equal(codigo(await contas.iniciarDuasEtapas(depsFalsas(), semFator, {})), 'dados_invalidos');
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => falha({ codigo: 'invalid_credentials' }) }) });
    assert.equal(codigo(await contas.iniciarDuasEtapas(deps, semFator, { senha: 'x', codigoEmail: '12345678' })), 'credenciais');
    assert.equal(metodos(deps.auth.chamadas).includes('iniciarFator'), false);
  });
  it('quem já ativou não cria outro', async () => {
    assert.equal(codigo(await contas.iniciarDuasEtapas(depsFalsas(), pendente, { senha: 's', codigoEmail: '12345678' })), 'desatualizado');
  });
  it('falha do Auth vira erro genérico, com o motivo só no log', async () => {
    for (const erro of [{ codigo: 'mfa_totp_enroll_not_enabled', status: 422 }, { status: 500 }]) {
      const deps = depsFalsas({
        auth: authFalso({ entrarComSenha: async () => ok(sessao({ usuario: semFator })), iniciarFator: async () => falha(erro) }),
      });
      const log = await capturarLog(async () =>
        assert.equal(codigo(await contas.iniciarDuasEtapas(deps, semFator, { senha: 's', codigoEmail: '12345678' })), 'falha'),
      );
      assert.deepEqual(log, [['duas etapas: falha ao iniciar', erro.codigo ?? erro.status]]);
    }
  });
});

describe('confirmarDuasEtapas/3', () => {
  it('ao ativar, usa o autenticador recém-criado', async () => {
    const deps = depsFalsas();
    const novo = novoFator().fatorId;
    const r = await contas.confirmarDuasEtapas(deps, { usuario: semFator, acesso: 'at' }, { codigo: '123456', fatorId: novo });
    assert.equal(r.ok && r.valor.sessao.usuario.forte, true);
    assert.deepEqual(deps.auth.chamadas[0], ['verificarFator', 'at', novo, '123456']);
  });
  it('no login, vale o autenticador da conta, e não o que o cliente mandar', async () => {
    const deps = depsFalsas();
    await contas.confirmarDuasEtapas(deps, { usuario: pendente, acesso: 'at' }, { codigo: '123456', fatorId: novoFator().fatorId });
    assert.deepEqual(deps.auth.chamadas[0], ['verificarFator', 'at', fator, '123456']);
  });
  it('código fora do formato, ou sem autenticador nenhum, não chega ao Auth', async () => {
    const deps = depsFalsas();
    assert.equal(codigo(await contas.confirmarDuasEtapas(deps, { usuario: pendente, acesso: 'at' }, { codigo: '12' })), 'dados_invalidos');
    assert.equal(
      codigo(await contas.confirmarDuasEtapas(deps, { usuario: semFator, acesso: 'at' }, { codigo: '123456' })),
      'desatualizado',
    );
    assert.deepEqual(deps.auth.chamadas, []);
  });
  it('código errado diz o campo, e a sexta tentativa é barrada', async () => {
    const deps = depsFalsas({ auth: authFalso({ verificarFator: async () => falha({ codigo: 'mfa_verification_failed', status: 422 }) }) });
    const tentar = (n = 9) => contas.confirmarDuasEtapas(deps, { usuario: pendente, acesso: 'at' }, { codigo: `00000${n}` });
    for (let i = 0; i < 5; i++) {
      const r = await tentar(i);
      assert.ok(!r.ok && r.erro.campos?.codigo);
    }
    assert.equal(codigo(await tentar()), 'muitas_tentativas');
  });
  it('o mesmo código não serve duas vezes', async () => {
    const deps = depsFalsas();
    const usar = () => contas.confirmarDuasEtapas(deps, { usuario: pendente, acesso: 'at' }, { codigo: '123456' });
    assert.equal((await usar()).ok, true);
    const r = await usar();
    assert.match((!r.ok && r.erro.campos?.codigo) || '', /já foi usado/);
    assert.equal(metodos(deps.auth.chamadas).filter((m) => m === 'verificarFator').length, 1);
  });
  it('código certo zera a contagem', async () => {
    const deps = depsFalsas();
    await contas.confirmarDuasEtapas(deps, { usuario: pendente, acesso: 'at' }, { codigo: '123456' });
    assert.deepEqual([...deps.limites.contagem.keys()], [`codigo-fator:${fator}:123456`]);
  });
  it('Auth fora do ar não é código errado', async () => {
    const deps = depsFalsas({ auth: authFalso({ verificarFator: async () => falha({ status: 0 }) }) });
    assert.equal(codigo(await contas.confirmarDuasEtapas(deps, { usuario: pendente, acesso: 'at' }, { codigo: '123456' })), 'falha');
    assert.equal(deps.limites.contagem.has(`codigo-fator:${fator}:123456`), false, 'e o código continua bom');
  });
});

describe('desativarDuasEtapas/3', () => {
  const auth = (sobre = {}) =>
    authFalso({
      entrarComSenha: async () => ok(sessao({ acesso: 'fraca', usuario: pendente })),
      verificarFator: async () => ok(sessao({ acesso: 'forte' })),
      ...sobre,
    });
  it('pede a senha e o código, e remove com a sessão da segunda etapa', async () => {
    const deps = depsFalsas({ auth: auth() });
    assert.deepEqual(await contas.desativarDuasEtapas(deps, usuario(), { senha: 's', codigoFator: '123456' }), ok(null));
    assert.deepEqual(deps.auth.chamadas.slice(1), [
      ['verificarFator', 'fraca', fator, '123456'],
      ['removerFator', 'forte', fator],
      ['encerrarSessoes', 'forte', 'local'],
    ]);
  });
  it('só com a senha não desliga', async () => {
    const deps = depsFalsas({ auth: auth() });
    const r = await contas.desativarDuasEtapas(deps, usuario(), { senha: 's' });
    assert.ok(!r.ok && r.erro.campos?.codigoFator);
    assert.equal(metodos(deps.auth.chamadas).includes('removerFator'), false);
  });
  it('sem a senha: recusa; já desligada: nada a fazer', async () => {
    const deps = depsFalsas();
    assert.equal(codigo(await contas.desativarDuasEtapas(deps, usuario(), {})), 'dados_invalidos');
    assert.deepEqual(await contas.desativarDuasEtapas(deps, semFator, { senha: 's' }), ok(null));
    assert.deepEqual(deps.auth.chamadas, []);
  });
  it('falha do Auth vira erro genérico', async () => {
    for (const erro of [{ codigo: 'x', status: 422 }, { status: 503 }]) {
      const deps = depsFalsas({ auth: auth({ removerFator: async () => falha(erro) }) });
      const log = await capturarLog(async () =>
        assert.equal(codigo(await contas.desativarDuasEtapas(deps, usuario(), { senha: 's', codigoFator: '123456' })), 'falha'),
      );
      assert.deepEqual(log, [['duas etapas: falha ao desativar', erro.codigo ?? erro.status]]);
    }
  });
});
