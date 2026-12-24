import { useState } from 'react';
import { AceiteDocumentos } from '@/components/conta/AceiteDocumentos';
import { Aviso, Botao, Link, TelaConta } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';

/** Os Termos ou a Política mudaram: pede o aceite da versão nova antes de seguir. */
export function NovoAceite() {
  const { aceitarDocumentos, sair } = useConta();
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState<string | undefined>();
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function enviar() {
    setErro(undefined);
    setAviso(null);
    setOcupado(true);
    const r = await aceitarDocumentos(aceite);
    setOcupado(false);
    if (r.ok) return;
    if (r.campos?.aceite) return setErro(r.campos.aceite);
    setAviso(MENSAGEM_ERRO[r.erro]);
  }

  return (
    <TelaConta
      semVoltar
      titulo="Atualizamos os documentos"
      apoio="Os Termos de Uso ou a Política de Privacidade mudaram. Leia e aceite para continuar."
    >
      {aviso ? <Aviso texto={aviso} /> : null}
      <AceiteDocumentos marcada={aceite} onAlternar={() => setAceite((a) => !a)} erro={erro} />
      <Botao testID="aceitar" rotulo="Continuar" onPress={enviar} ocupado={ocupado} />
      <Link rotulo="Sair da conta" onPress={() => void sair()} />
    </TelaConta>
  );
}
