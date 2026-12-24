// Casos de uso das contas, com dublês nas portas (rodam em paralelo, sem banco nem rede).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as contas from '../../../src/aplicacao/contas/index.ts';
import { falha, ok } from '../../../src/dominio/compartilhado/resultado.ts';
import { DOCUMENTOS_VIGENTES } from '../../../src/dominio/contas/regras.ts';
import { dadosCadastro, perfil, sessao, usuario } from '../../support/fabrica.ts';
import { authFalso, capturarLog, depsFalsas, perfisFalsos, senhasFalsas } from '../../support/fakes.ts';

const metodos = (chamadas: unknown[][]) => chamadas.map((c) => c[0]);

describe('cadastrar/2', () => {
  it('cadastra no Auth com os metadados que o banco exige', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.cadastrar(deps, dadosCadastro({ nome: ' Ana ' })), ok(null));
    const [metodo, email, senha, meta] = deps.auth.chamadas[0]!;
    assert.deepEqual([metodo, email, senha], ['cadastrar', 'ana@example.com', 'uma frase bem longa']);
    assert.equal((meta as { nome: string }).nome, 'Ana');
  });

  it('dados inválidos não chegam ao Auth', async () => {
    const deps = depsFalsas();
    const r = await contas.cadastrar(deps, dadosCadastro({ aceite: false }));
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
    assert.deepEqual(deps.auth.chamadas, []);
  });

  it('senha vazada é recusada antes do Auth, com mensagem no campo', async () => {
    const deps = depsFalsas({ senhas: senhasFalsas(['uma frase bem longa']) });
    const r = await contas.cadastrar(deps, dadosCadastro());
    assert.ok(!r.ok && r.erro.codigo === 'senha_vazada' && r.erro.campos?.senha);
    assert.deepEqual(deps.auth.chamadas, []);
  });

  it('e-mail já cadastrado recebe a mesma resposta do sucesso', async () => {
    const deps = depsFalsas({ auth: authFalso({ cadastrar: async () => falha({ codigo: 'user_already_exists', status: 422 }) }) });
    assert.deepEqual(await contas.cadastrar(deps, dadosCadastro()), ok(null));
  });

  it('erro conhecido do Auth vira o código correspondente', async () => {
    const deps = depsFalsas({ auth: authFalso({ cadastrar: async () => falha({ codigo: 'weak_password', status: 422 }) }) });
    assert.deepEqual(await contas.cadastrar(deps, dadosCadastro()), falha({ codigo: 'senha_fraca' }));
  });

  it('erro desconhecido vira falha genérica e vai para o log', async () => {
    const deps = depsFalsas({ auth: authFalso({ cadastrar: async () => falha({ status: 500 }) }) });
    let r: unknown;
    const log = await capturarLog(async () => (r = await contas.cadastrar(deps, dadosCadastro())));
    assert.deepEqual(r, falha({ codigo: 'falha' }));
    assert.deepEqual(log, [['cadastro: falha', 500]]);
  });
});

describe('reenviar/2', () => {
  it('pede um código novo ao Auth', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.reenviar(deps, { email: 'Ana@Example.com' }), ok(null));
    assert.deepEqual(deps.auth.chamadas, [['reenviarCodigo', 'ana@example.com']]);
  });

  it('e-mail inválido é recusado', async () => {
    const r = await contas.reenviar(depsFalsas(), { email: 'x' });
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
  });

  it('limite geral de envio aparece como muitas tentativas', async () => {
    const deps = depsFalsas({ auth: authFalso({ reenviarCodigo: async () => falha({ status: 429 }) }) });
    assert.deepEqual(await contas.reenviar(deps, { email: 'a@example.com' }), falha({ codigo: 'muitas_tentativas' }));
  });

  it('limite por endereço não aparece (só existe para e-mail cadastrado)', async () => {
    const deps = depsFalsas({
      auth: authFalso({ reenviarCodigo: async () => falha({ codigo: 'over_email_send_rate_limit', status: 429 }) }),
    });
    assert.deepEqual(await contas.reenviar(deps, { email: 'a@example.com' }), ok(null));
  });

  it('outros erros do Auth não aparecem', async () => {
    const deps = depsFalsas({ auth: authFalso({ reenviarCodigo: async () => falha({ status: 500 }) }) });
    assert.deepEqual(await contas.reenviar(deps, { email: 'a@example.com' }), ok(null));
  });
});

describe('verificar/2', () => {
  const entrada = { email: 'ana@example.com', codigo: '123456', senha: 'senha de quem confirma', nome: 'Ana' };

  it('confirma, define a senha de quem confirmou, derruba outras sessões e grava o nome', async () => {
    const s = sessao();
    const deps = depsFalsas({ auth: authFalso({ verificarCodigo: async () => ok(s) }) });
    const r = await contas.verificar(deps, entrada);
    assert.deepEqual(r, ok({ sessao: s, perfil: perfil(), aceitePendente: false }));
    assert.deepEqual(deps.auth.chamadas, [
      ['verificarCodigo', 'ana@example.com', '123456'],
      ['definirSenha', s.acesso, 'senha de quem confirma'],
      ['encerrarSessoes', s.acesso, 'others'],
    ]);
    assert.deepEqual(deps.perfis.chamadas, [
      ['atualizarNome', s.usuario.id, 'Ana'],
      ['ler', s.usuario.id],
      ['consentimentos', s.usuario.id],
    ]);
  });

  it('sem nome, não mexe no perfil', async () => {
    const deps = depsFalsas();
    await contas.verificar(deps, { ...entrada, nome: undefined });
    assert.deepEqual(metodos(deps.perfis.chamadas), ['ler', 'consentimentos']);
  });

  it('dados inválidos não gastam tentativa', async () => {
    const deps = depsFalsas();
    const r = await contas.verificar(deps, { ...entrada, codigo: '12' });
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
    assert.deepEqual(deps.limites.chamadas, []);
  });

  it('acima do limite por e-mail, nem chega ao Auth', async () => {
    const deps = depsFalsas({ limiteEmail: 0 });
    assert.deepEqual(await contas.verificar(deps, entrada), falha({ codigo: 'muitas_tentativas' }));
    assert.deepEqual(deps.auth.chamadas, []);
  });

  it('código errado conta como tentativa e vira codigo_invalido', async () => {
    const deps = depsFalsas({ auth: authFalso({ verificarCodigo: async () => falha({ codigo: 'otp_expired', status: 403 }) }) });
    assert.deepEqual(await contas.verificar(deps, entrada), falha({ codigo: 'codigo_invalido' }));
    assert.equal(deps.limites.contagem.get('email:ana@example.com'), 1);
  });

  it('qualquer outro erro do Auth também vira codigo_invalido', async () => {
    const deps = depsFalsas({ auth: authFalso({ verificarCodigo: async () => falha({ status: 500 }) }) });
    assert.deepEqual(await contas.verificar(deps, entrada), falha({ codigo: 'codigo_invalido' }));
  });

  it('limite do próprio Auth aparece como muitas tentativas', async () => {
    const deps = depsFalsas({ auth: authFalso({ verificarCodigo: async () => falha({ status: 429 }) }) });
    assert.deepEqual(await contas.verificar(deps, entrada), falha({ codigo: 'muitas_tentativas' }));
  });

  it('código certo zera a contagem do e-mail', async () => {
    const deps = depsFalsas();
    deps.limites.contagem.set('email:ana@example.com', 3);
    await contas.verificar(deps, entrada);
    assert.equal(deps.limites.contagem.has('email:ana@example.com'), false);
  });

  it('a mesma senha de antes não é erro (quem veio pelo login)', async () => {
    const deps = depsFalsas({ auth: authFalso({ definirSenha: async () => falha({ codigo: 'same_password', status: 422 }) }) });
    assert.equal((await contas.verificar(deps, entrada)).ok, true);
  });

  it('se não conseguir definir a senha, derruba todas as sessões e falha', async () => {
    const s = sessao();
    const deps = depsFalsas({
      auth: authFalso({ verificarCodigo: async () => ok(s), definirSenha: async () => falha({ status: 500 }) }),
    });
    let r: unknown;
    await capturarLog(async () => (r = await contas.verificar(deps, entrada)));
    assert.deepEqual(r, falha({ codigo: 'falha' }));
    assert.deepEqual(deps.auth.chamadas.at(-1), ['encerrarSessoes', s.acesso, 'global']);
  });

  it('falha ao encerrar outras sessões só vai para o log', async () => {
    const deps = depsFalsas({ auth: authFalso({ encerrarSessoes: async () => falha({ status: 500 }) }) });
    let r: { ok: boolean } | undefined;
    const log = await capturarLog(async () => (r = await contas.verificar(deps, entrada)));
    assert.equal(r?.ok, true);
    assert.deepEqual(log, [['verificar: falha ao encerrar outras sessões', 500]]);
  });

  it('falha ao gravar o nome não impede a entrada', async () => {
    const deps = depsFalsas({ perfis: perfisFalsos({ atualizarNome: async () => Promise.reject(new Error('x')) }) });
    let r: { ok: boolean } | undefined;
    const log = await capturarLog(async () => (r = await contas.verificar(deps, entrada)));
    assert.equal(r?.ok, true);
    assert.deepEqual(log, [['verificar: falha ao gravar o nome', 'Error']]);
  });
});

describe('entrar/2', () => {
  const entrada = { email: 'Ana@Example.com', senha: 'senha' };

  it('entra e traz o perfil', async () => {
    const s = sessao();
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => ok(s) }) });
    assert.deepEqual(await contas.entrar(deps, entrada), ok({ sessao: s, perfil: perfil(), aceitePendente: false }));
    assert.deepEqual(deps.auth.chamadas, [['entrarComSenha', 'ana@example.com', 'senha']]);
  });

  it('dados inválidos são recusados', async () => {
    const r = await contas.entrar(depsFalsas(), { email: '' });
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
  });

  it('acima do limite por e-mail, nem a senha certa entra', async () => {
    const deps = depsFalsas({ limiteEmail: 0 });
    assert.deepEqual(await contas.entrar(deps, entrada), falha({ codigo: 'muitas_tentativas' }));
    assert.deepEqual(deps.auth.chamadas, []);
  });

  it('senha errada conta como tentativa', async () => {
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => falha({ codigo: 'invalid_credentials' }) }) });
    assert.deepEqual(await contas.entrar(deps, entrada), falha({ codigo: 'credenciais' }));
    assert.equal(deps.limites.contagem.get('email:ana@example.com'), 1);
  });

  it('senha certa de conta não confirmada não conta como tentativa', async () => {
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => falha({ codigo: 'email_not_confirmed' }) }) });
    assert.deepEqual(await contas.entrar(deps, entrada), falha({ codigo: 'email_nao_confirmado' }));
    assert.equal(deps.limites.contagem.has('email:ana@example.com'), false);
  });

  it('login certo zera a contagem', async () => {
    const deps = depsFalsas();
    deps.limites.contagem.set('email:ana@example.com', 4);
    await contas.entrar(deps, entrada);
    assert.equal(deps.limites.contagem.has('email:ana@example.com'), false);
  });

  it('erro ao ler o perfil não impede a entrada', async () => {
    const deps = depsFalsas({ perfis: perfisFalsos({ ler: async () => Promise.reject(Object.assign(new Error(), { code: '57014' })) }) });
    let r: unknown;
    const log = await capturarLog(async () => (r = await contas.entrar(deps, entrada)));
    assert.equal((r as { ok: boolean; valor: { perfil: unknown } }).valor.perfil, null);
    assert.deepEqual(log, [['perfil: falha ao ler', '57014']]);
  });
});

describe('sessaoAtual/2', () => {
  it('token de acesso válido: devolve o usuário, sem renovar', async () => {
    const deps = depsFalsas();
    assert.deepEqual(
      await contas.sessaoAtual(deps, { acesso: 'a', renovacao: 'r' }),
      ok({ usuario: usuario(), acesso: 'a', renovada: null }),
    );
    assert.deepEqual(metodos(deps.auth.chamadas), ['usuarioDoToken']);
  });

  it('token de acesso vencido: renova com o de renovação', async () => {
    const s = sessao();
    const deps = depsFalsas({
      auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => ok(s) }),
    });
    assert.deepEqual(
      await contas.sessaoAtual(deps, { acesso: 'velho', renovacao: 'r' }),
      ok({ usuario: s.usuario, acesso: s.acesso, renovada: s }),
    );
  });

  it('só com o token de renovação, renova direto', async () => {
    const deps = depsFalsas();
    await contas.sessaoAtual(deps, { renovacao: 'r' });
    assert.deepEqual(metodos(deps.auth.chamadas), ['renovar']);
  });

  it('nenhum token válido: não autenticado', async () => {
    const deps = depsFalsas({
      auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => falha({ status: 400 }) }),
    });
    assert.deepEqual(await contas.sessaoAtual(deps, { acesso: 'a', renovacao: 'r' }), falha({ codigo: 'nao_autenticado' }));
  });

  it('Auth fora do ar é falha, não sessão perdida', async () => {
    for (const status of [undefined, 0, 429, 500]) {
      const semUsuario = depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status }) }) });
      assert.deepEqual(await contas.sessaoAtual(semUsuario, { acesso: 'a', renovacao: 'r' }), falha({ codigo: 'falha' }));
      assert.deepEqual(metodos(semUsuario.auth.chamadas), ['usuarioDoToken'], 'não gasta o token de renovação');
      const semRenovar = depsFalsas({ auth: authFalso({ renovar: async () => falha({ status }) }) });
      assert.deepEqual(await contas.sessaoAtual(semRenovar, { renovacao: 'r' }), falha({ codigo: 'falha' }));
    }
  });

  it('sem tokens: não autenticado, sem chamar o Auth', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.sessaoAtual(deps, {}), falha({ codigo: 'nao_autenticado' }));
    assert.deepEqual(deps.auth.chamadas, []);
  });
});

describe('renovar/2', () => {
  it('troca o token de renovação por uma sessão nova', async () => {
    const s = sessao();
    const deps = depsFalsas({ auth: authFalso({ renovar: async () => ok(s) }) });
    assert.deepEqual(await contas.renovar(deps, { renovacao: 'r' }), ok(s));
  });

  it('token recusado: não autenticado', async () => {
    const deps = depsFalsas({ auth: authFalso({ renovar: async () => falha({ status: 400 }) }) });
    assert.deepEqual(await contas.renovar(deps, { renovacao: 'r' }), falha({ codigo: 'nao_autenticado' }));
  });

  it('Auth fora do ar: falha, para o app não apagar a sessão', async () => {
    const deps = depsFalsas({ auth: authFalso({ renovar: async () => falha({ status: 503 }) }) });
    assert.deepEqual(await contas.renovar(deps, { renovacao: 'r' }), falha({ codigo: 'falha' }));
  });

  it('sem token: dados inválidos', async () => {
    const r = await contas.renovar(depsFalsas(), {});
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
  });
});

describe('sair/2', () => {
  it('encerra só esta sessão', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.sair(deps, 'a'), ok(null));
    assert.deepEqual(deps.auth.chamadas, [['encerrarSessoes', 'a', 'local']]);
  });

  it('sem token, não há o que encerrar', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.sair(deps, null), ok(null));
    assert.deepEqual(deps.auth.chamadas, []);
  });

  it('sessão que já não valia (401/403) sai sem log', async () => {
    for (const status of [401, 403]) {
      const deps = depsFalsas({ auth: authFalso({ encerrarSessoes: async () => falha({ status }) }) });
      const log = await capturarLog(() => contas.sair(deps, 'a'));
      assert.deepEqual(log, []);
    }
  });

  it('falha ao revogar vai para o log, mas a saída dá certo', async () => {
    const deps = depsFalsas({ auth: authFalso({ encerrarSessoes: async () => falha({ status: 500 }) }) });
    let r: unknown;
    const log = await capturarLog(async () => (r = await contas.sair(deps, 'a')));
    assert.deepEqual(r, ok(null));
    assert.deepEqual(log, [['sair: falha ao revogar', 500]]);
  });
});

describe('dadosDaConta/2', () => {
  it('sem o aceite da versão vigente, o aceite fica pendente', async () => {
    const deps = depsFalsas({ perfis: perfisFalsos({ consentimentos: async () => [{ documento: 'termos', versao: '2020-01-01' }] }) });
    assert.deepEqual(await contas.dadosDaConta(deps, 'u'), { perfil: perfil(), aceitePendente: true });
  });
});

describe('recuperar/2', () => {
  const pedir = (r: { codigo?: string; status?: number }) =>
    contas.recuperar(depsFalsas({ auth: authFalso({ recuperarSenha: async () => falha(r) }) }), { email: 'a@example.com' });

  it('pede o código ao Auth', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.recuperar(deps, { email: ' Ana@Example.com ' }), ok(null));
    assert.deepEqual(deps.auth.chamadas, [['recuperarSenha', 'ana@example.com']]);
  });
  it('e-mail inválido é recusado', async () => {
    const r = await contas.recuperar(depsFalsas(), { email: 'x' });
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
  });
  it('limite por endereço não aparece (só existe para e-mail cadastrado)', async () => {
    assert.deepEqual(await pedir({ codigo: 'over_email_send_rate_limit', status: 429 }), ok(null));
  });
  it('limite geral aparece', async () => {
    assert.deepEqual(await pedir({ status: 429 }), falha({ codigo: 'muitas_tentativas' }));
  });
  it('outro erro só vai para o log', async () => {
    let r: unknown;
    const log = await capturarLog(async () => (r = await pedir({ status: 500 })));
    assert.deepEqual(r, ok(null));
    assert.deepEqual(log, [['recuperar: falha', 500]]);
  });
});

describe('redefinir/2', () => {
  const entrada = { email: 'ana@example.com', codigo: '123456', senha: 'uma senha nova' };

  it('define a senha, derruba as outras sessões, destrava o login e entra', async () => {
    const s = sessao();
    const deps = depsFalsas({ auth: authFalso({ verificarRecuperacao: async () => ok(s) }) });
    deps.limites.contagem.set('email:ana@example.com', 5);
    assert.deepEqual(await contas.redefinir(deps, entrada), ok({ sessao: s, perfil: perfil(), aceitePendente: false }));
    assert.deepEqual(deps.auth.chamadas, [
      ['verificarRecuperacao', 'ana@example.com', '123456'],
      ['definirSenha', s.acesso, 'uma senha nova'],
      ['encerrarSessoes', s.acesso, 'others'],
    ]);
    assert.equal(deps.limites.contagem.size, 0);
  });
  it('senha curta ou vazada não gasta o código', async () => {
    const deps = depsFalsas({ senhas: senhasFalsas(['uma senha nova']) });
    const curta = await contas.redefinir(deps, { ...entrada, senha: '123' });
    const vazada = await contas.redefinir(deps, entrada);
    assert.deepEqual([curta.ok ? '' : curta.erro.codigo, vazada.ok ? '' : vazada.erro.codigo], ['dados_invalidos', 'senha_vazada']);
    assert.deepEqual(deps.auth.chamadas, []);
  });
  it('código errado conta no limite da recuperação, não no do login', async () => {
    const deps = depsFalsas({ limiteEmail: 1, auth: authFalso({ verificarRecuperacao: async () => falha({ codigo: 'otp_expired', status: 403 }) }) });
    assert.deepEqual(await contas.redefinir(deps, entrada), falha({ codigo: 'codigo_invalido' }));
    assert.deepEqual([...deps.limites.contagem.keys()], ['recuperacao:ana@example.com']);
    assert.deepEqual(await contas.redefinir(deps, entrada), falha({ codigo: 'muitas_tentativas' }));
  });
  it('se não conseguir definir a senha, ninguém fica logado', async () => {
    const deps = depsFalsas({ auth: authFalso({ definirSenha: async () => falha({ status: 500 }) }) });
    let r: unknown;
    await capturarLog(async () => (r = await contas.redefinir(deps, entrada)));
    assert.deepEqual(r, falha({ codigo: 'falha' }));
    assert.equal(deps.auth.chamadas.at(-1)?.[2], 'global');
  });
});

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
    const deps = depsFalsas({ limiteEmail: 1, auth: authFalso({ entrarComSenha: async () => falha({ codigo: 'invalid_credentials', status: 400 }) }) });
    assert.deepEqual(await contas.trocarSenha(deps, usuario(), entrada), falha({ codigo: 'credenciais', campos: { senhaAtual: 'Senha incorreta.' } }));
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
    assert.deepEqual(await contas.trocarEmail(com({ codigo: 'over_email_send_rate_limit' }), usuario(), entrada), falha({ codigo: 'muitas_tentativas' }));
    for (const [e, logado] of [[{ status: 500 }, 500], [{ codigo: 'x', status: 400 }, 'x']] as const) {
      let r: unknown;
      const log = await capturarLog(async () => (r = await contas.trocarEmail(com(e), usuario(), entrada)));
      assert.deepEqual([r, log], [falha({ codigo: 'falha' }), [['trocar e-mail: falha', logado]]]);
    }
  });
});

describe('confirmarEmail/3', () => {
  const entrada = { novoEmail: 'nova@example.com', codigoAtual: '111111', codigoNovo: '222222' };
  const errado = async () => falha({ codigo: 'otp_expired', status: 403 });
  const com = (atual: ReturnType<typeof authFalso>['confirmarTrocaEmail'], novo: ReturnType<typeof authFalso>['confirmarTrocaEmail']) =>
    depsFalsas({ auth: authFalso({ confirmarTrocaEmail: (email, codigo) => (email === usuario().email ? atual : novo)(email, codigo) }) });

  it('confere os dois códigos, derruba as outras sessões e devolve a nova', async () => {
    const s = sessao();
    const deps = com(async () => ok(null), async () => ok(s));
    assert.deepEqual(await contas.confirmarEmail(deps, usuario(), entrada), ok({ sessao: s, perfil: perfil(), aceitePendente: false }));
    assert.deepEqual(deps.auth.chamadas, [
      ['confirmarTrocaEmail', usuario().email, '111111'],
      ['confirmarTrocaEmail', 'nova@example.com', '222222'],
      ['encerrarSessoes', s.acesso, 'others'],
    ]);
    assert.equal(deps.limites.contagem.size, 0);
  });
  it('corrigir só o código que estava errado conclui a troca, de qualquer lado', async () => {
    assert.equal((await contas.confirmarEmail(com(errado, async () => ok(sessao())), usuario(), entrada)).ok, true);
    assert.equal((await contas.confirmarEmail(com(async () => ok(sessao()), errado), usuario(), entrada)).ok, true);
  });
  it('um código errado, os dois errados ou nenhum lado concluído: código inválido', async () => {
    const nulo = async () => ok(null);
    for (const [a, n] of [[nulo, errado], [errado, nulo], [errado, errado], [nulo, nulo]] as const) {
      const deps = com(a, n);
      assert.deepEqual(await contas.confirmarEmail(deps, usuario(), entrada), falha({ codigo: 'codigo_invalido' }));
      assert.equal(deps.limites.contagem.get(`email:${usuario().email}`), 1);
    }
  });
  it('códigos da troca de outra conta não valem', async () => {
    const outra = sessao({ usuario: usuario({ id: 'outra' }) });
    const deps = com(async () => ok(null), async () => ok(outra));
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
