import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LUGARES as APP_LUGARES, OBJETIVOS as APP_OBJETIVOS, TEMPOS_DE_PRATICA as APP_TEMPOS } from '../../../../content/src/inicio.ts';
import { PRIVACIDADE, TERMOS } from '../../../../content/src/legal.ts';
import {
  authIndisponivel,
  deveOcultar,
  DOCUMENTOS_VIGENTES,
  eraAMesmaSenha,
  esquemas,
  faltaAceite,
  LUGARES,
  metadadosDoCadastro,
  OBJETIVOS,
  situacaoDoFator,
  sufixoNaLista,
  TEMPOS,
  traduzirErroAuth,
  validar,
  VERSAO_PRIVACIDADE,
  VERSAO_TERMOS,
} from '../../../src/dominio/contas/regras.ts';
import { dadosCadastro } from '../../support/fabrica.ts';

const camposDe = (esquema: Parameters<typeof validar>[0], dados: unknown) => {
  const r = validar(esquema, dados);
  assert.equal(r.ok, false);
  return r.ok ? {} : r.erro.campos;
};

describe('validar/2 · cadastro', () => {
  it('aceita dados completos, com nome sem espaços nas pontas e e-mail em minúsculas', () => {
    const r = validar(esquemas.cadastro, dadosCadastro({ nome: '  Ana  ', email: ' Ana@Example.COM ' }));
    assert.deepEqual(r, { ok: true, valor: { ...dadosCadastro(), nome: 'Ana', email: 'ana@example.com' } });
  });

  it('sem nome, sem e-mail e sem senha: uma mensagem por campo', () => {
    assert.deepEqual(camposDe(esquemas.cadastro, { maiorDeIdade: true, aceite: true }), {
      nome: 'Informe seu nome.',
      email: 'Informe o e-mail.',
      senha: 'Informe a senha.',
    });
  });

  it('nome só com espaços conta como vazio', () => {
    assert.equal(camposDe(esquemas.cadastro, dadosCadastro({ nome: '   ' }))?.nome, 'Informe seu nome.');
  });

  it('nome acima de 80 caracteres é recusado', () => {
    assert.equal(camposDe(esquemas.cadastro, dadosCadastro({ nome: 'a'.repeat(81) }))?.nome, 'Use até 80 caracteres.');
  });

  it('e-mail sem formato de e-mail é recusado', () => {
    assert.equal(camposDe(esquemas.cadastro, dadosCadastro({ email: 'ana.example.com' }))?.email, 'Esse e-mail não parece válido.');
  });

  it('e-mail acima de 254 caracteres é recusado', () => {
    const longo = `${'a'.repeat(250)}@example.com`;
    assert.equal(camposDe(esquemas.cadastro, dadosCadastro({ email: longo }))?.email, 'E-mail longo demais.');
  });

  it('senha com menos de 8 ou mais de 72 caracteres é recusada', () => {
    assert.equal(camposDe(esquemas.cadastro, dadosCadastro({ senha: '1234567' }))?.senha, 'Use pelo menos 8 caracteres.');
    assert.equal(camposDe(esquemas.cadastro, dadosCadastro({ senha: 'a'.repeat(73) }))?.senha, 'Use até 72 caracteres.');
  });

  it('sem declarar 18+ não há conta', () => {
    assert.equal(
      camposDe(esquemas.cadastro, dadosCadastro({ maiorDeIdade: false }))?.maiorDeIdade,
      'A conta é só para quem tem 18 anos ou mais.',
    );
  });

  it('18+ precisa ser o booleano true, não um texto', () => {
    assert.ok(camposDe(esquemas.cadastro, dadosCadastro({ maiorDeIdade: 'true' }))?.maiorDeIdade);
  });

  it('sem aceitar os Termos não há conta', () => {
    assert.match(camposDe(esquemas.cadastro, dadosCadastro({ aceite: false }))?.aceite ?? '', /aceite os Termos/);
  });

  it('entrada que não é objeto vira dados inválidos sem campos', () => {
    assert.deepEqual(validar(esquemas.cadastro, null), { ok: false, erro: { codigo: 'dados_invalidos', campos: {} } });
  });
});

describe('validar/2 · verificar', () => {
  const base = { email: 'ana@example.com', codigo: '12345678', senha: 'qualquer' };

  it('aceita código de 8 números, com espaços nas pontas', () => {
    const r = validar(esquemas.verificar, { ...base, codigo: ' 12345678 ' });
    assert.ok(r.ok && r.valor.codigo === '12345678');
  });

  it('recusa código que não tem exatamente 8 números', () => {
    for (const codigo of ['12345', '123456787', '12345a']) {
      assert.equal(camposDe(esquemas.verificar, { ...base, codigo })?.codigo, 'O código tem 8 números.', codigo);
    }
  });

  it('o nome é opcional', () => {
    assert.equal(validar(esquemas.verificar, base).ok, true);
  });

  it('a senha de quem confirma não pode faltar', () => {
    assert.equal(camposDe(esquemas.verificar, { ...base, senha: '' })?.senha, 'Informe a senha.');
  });
});

describe('validar/2 · entrar, reenviar e renovar', () => {
  it('entrar exige e-mail e senha', () => {
    assert.deepEqual(Object.keys(camposDe(esquemas.entrar, {}) ?? {}).sort(), ['email', 'senha']);
  });

  it('entrar não exige o tamanho mínimo de senha nova (contas antigas continuam entrando)', () => {
    assert.equal(validar(esquemas.entrar, { email: 'a@example.com', senha: '123' }).ok, true);
  });

  it('reenviar exige e-mail válido', () => {
    assert.ok(camposDe(esquemas.reenviar, { email: 'x' })?.email);
  });

  it('renovar exige o token de renovação', () => {
    assert.ok(camposDe(esquemas.renovar, { renovacao: '' })?.renovacao);
  });
});

describe('traduzirErroAuth/1', () => {
  const casos: [string | undefined, number | undefined, string][] = [
    ['over_request_rate_limit', 429, 'muitas_tentativas'],
    ['over_email_send_rate_limit', 429, 'muitas_tentativas'],
    ['weak_password', 422, 'senha_fraca'],
    ['invalid_credentials', 400, 'credenciais'],
    ['email_not_confirmed', 400, 'email_nao_confirmado'],
    ['otp_expired', 403, 'codigo_invalido'],
    [undefined, 429, 'muitas_tentativas'],
    ['qualquer_outro', 500, 'falha'],
    [undefined, undefined, 'falha'],
  ];
  for (const [codigo, status, esperado] of casos) {
    it(`${codigo ?? 'sem código'} (${status ?? 'sem status'}) -> ${esperado}`, () => {
      assert.equal(traduzirErroAuth({ codigo, status }), esperado);
    });
  }
});

describe('deveOcultar/1', () => {
  it('esconde os erros que só acontecem com e-mail já cadastrado', () => {
    for (const codigo of ['user_already_exists', 'email_exists', 'over_email_send_rate_limit']) {
      assert.equal(deveOcultar({ codigo }), true, codigo);
    }
  });

  it('não esconde os demais', () => {
    assert.equal(deveOcultar({ codigo: 'weak_password' }), false);
    assert.equal(deveOcultar({}), false);
  });
});

describe('eraAMesmaSenha/1', () => {
  it('reconhece a troca pela mesma senha', () => {
    assert.equal(eraAMesmaSenha({ codigo: 'same_password' }), true);
    assert.equal(eraAMesmaSenha({ codigo: 'weak_password' }), false);
  });
});

describe('metadadosDoCadastro/1', () => {
  it('leva o nome, a declaração de 18+ e as versões vigentes dos documentos', () => {
    assert.deepEqual(metadadosDoCadastro('Ana'), {
      nome: 'Ana',
      idioma: 'pt',
      maior_de_idade: true,
      termos_versao: VERSAO_TERMOS,
      privacidade_versao: VERSAO_PRIVACIDADE,
    });
  });

  it('leva o idioma da tela, que é o dos e-mails', () => assert.equal(metadadosDoCadastro('Ana', 'es').idioma, 'es'));

  it('as versões têm o formato AAAA-MM-DD que o banco exige', () => {
    assert.match(VERSAO_TERMOS, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(VERSAO_PRIVACIDADE, /^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('sufixoNaLista/2', () => {
  const resposta =
    '0018A45C4D1DEF81644B54AB7F969B88D65:3\r\n00D4F6E8FA6EECAD2A3AA415EEC418D38EC:0\r\n011053FD0102E94D6AE2F8B83D76FAF94F6:1';

  it('acha o sufixo com contagem positiva, sem diferenciar maiúsculas', () => {
    assert.equal(sufixoNaLista(resposta, '011053fd0102e94d6ae2f8b83d76faf94f6'), true);
  });

  it('linha de enchimento (contagem 0) não conta', () => {
    assert.equal(sufixoNaLista(resposta, '00D4F6E8FA6EECAD2A3AA415EEC418D38EC'), false);
  });

  it('sufixo ausente não está na lista', () => {
    assert.equal(sufixoNaLista(resposta, 'FFFFF'), false);
    assert.equal(sufixoNaLista('', 'FFFFF'), false);
  });
});

describe('authIndisponivel/1', () => {
  it('rede, limite e erro interno não dizem nada sobre a sessão', () => {
    for (const status of [undefined, 0, 429, 500, 503]) assert.equal(authIndisponivel({ status }), true, String(status));
  });
  it('recusa do token é resposta de verdade', () => {
    for (const status of [400, 401, 403]) assert.equal(authIndisponivel({ status }), false, String(status));
  });
});

describe('faltaAceite/1', () => {
  it('com as duas versões vigentes, não falta nada, mesmo com aceites antigos', () => {
    assert.equal(faltaAceite([{ documento: 'termos', versao: '2020-01-01' }, ...DOCUMENTOS_VIGENTES]), false);
  });
  it('falta se só um documento está em dia ou se nenhum foi aceito', () => {
    assert.equal(faltaAceite(DOCUMENTOS_VIGENTES.slice(1)), true);
    assert.equal(faltaAceite([]), true);
  });
  it('as versões vigentes são as dos textos publicados no app', () => {
    assert.deepEqual([VERSAO_TERMOS, VERSAO_PRIVACIDADE], [TERMOS.versao, PRIVACIDADE.versao]);
  });
});

describe('situacaoDoFator/1', () => {
  it('só está confirmado com autenticador na conta e segunda etapa na sessão', () => {
    const u = { id: 'u', email: 'a@example.com' };
    assert.equal(situacaoDoFator({ ...u, fatorId: null, forte: false }), 'nenhum');
    assert.equal(situacaoDoFator({ ...u, fatorId: null, forte: true }), 'nenhum', 'autenticador removido, token antigo');
    assert.equal(situacaoDoFator({ ...u, fatorId: 'f', forte: false }), 'pendente');
    assert.equal(situacaoDoFator({ ...u, fatorId: 'f', forte: true }), 'confirmado');
  });
});

describe('esquemas.preferencias', () => {
  const ler = (d: unknown) => validar(esquemas.preferencias, d);
  it('aceita só o que veio, sem repetir objetivos', () => {
    assert.deepEqual(ler({}), { ok: true, valor: {} });
    const tudo = { objetivos: ['costas', 'costas', 'quadril'], lugar: 'casa', tempo: 10, historico: true, perguntas: true, outra: 1 };
    assert.deepEqual(ler(tudo), {
      ok: true,
      valor: { objetivos: ['costas', 'quadril'], lugar: 'casa', tempo: 10, historico: true, perguntas: true },
    });
    assert.deepEqual(ler({ lugar: null, tempo: null, objetivos: [] }), { ok: true, valor: { lugar: null, tempo: null, objetivos: [] } });
  });
  it('meta de 1 a 7 dias, ou nenhuma, e os três idiomas', () => {
    for (const d of [{ meta: 1 }, { meta: 7 }, { meta: null }, { idioma: 'pt' }, { idioma: 'en' }, { idioma: 'es' }])
      assert.deepEqual(ler(d), { ok: true, valor: d });
  });
  it('recusa opção que não existe', () => {
    for (const d of [
      { objetivos: ['emagrecer'] },
      { objetivos: 'costas' },
      { lugar: 'praia' },
      { tempo: 7 },
      { historico: 'sim' },
      { perguntas: false },
      { meta: 0 },
      { meta: 8 },
      { meta: 2.5 },
      { idioma: 'fr' },
    ]) {
      const r = ler(d);
      assert.deepEqual(!r.ok && Object.values(r.erro.campos ?? {}), ['Escolha uma das opções.'], JSON.stringify(d));
    }
  });
  it('as opções são as mesmas que o app mostra', () => {
    assert.deepEqual(
      [OBJETIVOS, LUGARES, TEMPOS].map((l) => [...l]),
      [Object.keys(APP_OBJETIVOS), Object.keys(APP_LUGARES), [...APP_TEMPOS]],
    );
  });
});
