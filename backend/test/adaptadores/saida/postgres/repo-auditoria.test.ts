import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoAuditoria } from '../../../../src/adaptadores/saida/postgres/repo-auditoria.ts';
import { itComBanco } from '../../../support/banco.ts';
import { criarUsuario } from '../../../support/fabrica.ts';

describe('criarRepoAuditoria/1 · registrar', () => {
  itComBanco('grava quem fez, o quê, em quem e o detalhe', async (tx) => {
    const adm = await criarUsuario(tx);
    const alvo = crypto.randomUUID();
    const repo = criarRepoAuditoria(tx);
    await repo.registrar(adm.id, 'chamado_aberto', alvo, { anexos: 2 });
    await repo.registrar(adm.id, 'pessoa_suspensa', alvo);
    const linhas = await tx`select acao, alvo_id, detalhe from public.acoes_admin where admin_id = ${adm.id} order by id`;
    assert.deepEqual(
      linhas.map((l) => ({ ...l })),
      [
        { acao: 'chamado_aberto', alvo_id: alvo, detalhe: { anexos: 2 } },
        { acao: 'pessoa_suspensa', alvo_id: alvo, detalhe: {} },
      ],
    );
  });
});
