# Pendências legais (fase 5, em espera)

Levantadas em 24/12/2026. Nada aqui foi iniciado: depende de decisões do dono do projeto e, onde indicado, de um advogado.
Este arquivo é uma lista de trabalho, não um parecer. Resolva antes de abrir o app ao público.

## Decidir primeiro
- [ ] Quem responde pelo app: pessoa física ou empresa (com CNPJ). Os Termos, a Política e a Play Store precisam do mesmo nome.
- [ ] Canal público de privacidade (e-mail próprio, não o pessoal) e quem responde por ele.
- [ ] Lançar só a web primeiro, ou web e Android juntos.

## Dados pessoais (LGPD)
- [ ] Registro do que é tratado, para quê, com qual base legal e por quanto tempo.
- [ ] Contrato de tratamento de dados com cada fornecedor: banco, hospedagem, e-mail.
- [ ] Transferência internacional, se algum fornecedor guardar dados fora do Brasil.
- [ ] Plano para vazamento: quem decide, quem avisa a ANPD e as pessoas, e em que prazo.
- [ ] Marco Civil: confirmar com o advogado se o app precisa guardar registros de acesso por 6 meses. Hoje o log não tem IP nem quem pediu.

## Idade
- [ ] A regra de 18+ é só declarada no cadastro. Confirmar se basta diante do ECA Digital e das regras da Play Store.

## Saúde
- [ ] Revisão das posturas por profissional habilitado, com registro de quem revisou e quando.
- [ ] Aviso visível antes da prática (parar com dor, procurar um profissional), além do que está nos Termos.

## Marca e conteúdo
- [ ] Busca e pedido da marca "Maluvya" no INPI.
- [ ] Direitos sobre as ilustrações feitas com IA: termos da ferramenta e o que dá para proteger.
- [ ] Licenças das fontes e bibliotecas, com página de créditos.
- [ ] Regras para professores: autoria, licença de uso, responsabilidade e retirada das sequências.

## Depois de resolver
Atualize `content/src/legal.ts` e a versão em `backend/src/dominio/contas/regras.ts` (todo mundo aceita de novo) e o formulário de dados da Play Console.
