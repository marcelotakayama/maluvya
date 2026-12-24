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

describe('iniciarDuasEtapas/3', () => {
  const comSenha = () => authFalso({ entrarComSenha: async () => ok(sessao({ usuario: semFator })) });
  it('pede a senha, cria o autenticador e não deixa a sessão extra aberta', async () => {
    const deps = depsFalsas({ auth: comSenha() });
    assert.deepEqual(await contas.iniciarDuasEtapas(deps, semFator, { senha: 's' }), ok(novoFator()));
    assert.deepEqual(metodos(deps.auth.chamadas), ['entrarComSenha', 'iniciarFator', 'encerrarSessoes']);
  });
  it('sem a senha, ou com a senha errada, nada é criado', async () => {
    assert.equal(codigo(await contas.iniciarDuasEtapas(depsFalsas(), semFator, {})), 'dados_invalidos');
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => falha({ codigo: 'invalid_credentials' }) }) });
    assert.equal(codigo(await contas.iniciarDuasEtapas(deps, semFator, { senha: 'x' })), 'credenciais');
    assert.equal(metodos(deps.auth.chamadas).includes('iniciarFator'), false);
  });
  it('quem já ativou não cria outro', async () => {
    assert.equal(codigo(await contas.iniciarDuasEtapas(depsFalsas(), pendente, { senha: 's' })), 'desatualizado');
  });
  it('falha do Auth vira erro genérico, com o motivo só no log', async () => {
    for (const erro of [{ codigo: 'mfa_totp_enroll_not_enabled', status: 422 }, { status: 500 }]) {
      const deps = depsFalsas({
        auth: authFalso({ entrarComSenha: async () => ok(sessao({ usuario: semFator })), iniciarFator: async () => falha(erro) }),
      });
      const log = await capturarLog(async () =>
        assert.equal(codigo(await contas.iniciarDuasEtapas(deps, semFator, { senha: 's' })), 'falha'),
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
    const tentar = () => contas.confirmarDuasEtapas(deps, { usuario: pendente, acesso: 'at' }, { codigo: '000000' });
    for (let i = 0; i < 5; i++) {
      const r = await tentar();
      assert.ok(!r.ok && r.erro.campos?.codigo);
    }
    assert.equal(codigo(await tentar()), 'muitas_tentativas');
  });
  it('código certo zera a contagem', async () => {
    const deps = depsFalsas();
    await contas.confirmarDuasEtapas(deps, { usuario: pendente, acesso: 'at' }, { codigo: '123456' });
    assert.equal(deps.limites.contagem.size, 0);
  });
  it('Auth fora do ar não é código errado', async () => {
    const deps = depsFalsas({ auth: authFalso({ verificarFator: async () => falha({ status: 0 }) }) });
    assert.equal(codigo(await contas.confirmarDuasEtapas(deps, { usuario: pendente, acesso: 'at' }, { codigo: '123456' })), 'falha');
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
