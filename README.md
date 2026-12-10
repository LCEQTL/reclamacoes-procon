# Reclamações PROCON / MP · Regional Picos

Painel estático (GitHub Pages) para atribuir setor às reclamações e cada setor responder as suas.

## Como funciona
- **main**: o site (`index.html`, `setup.html`, `cripto.js`, `config.js`).
- **dados**: branch só com `dados.json.enc`, a base **cifrada** (AES-256-GCM, chave derivada da palavra-chave com PBKDF2 600 mil iterações).
- O `config.js` guarda o token do GitHub **cifrado** com a mesma palavra-chave. Ao entrar, o navegador decifra o token e a base; ao salvar, cifra de novo e faz o commit no branch `dados`.
- Cada salvamento lê a versão mais nova e aplica só os campos alterados, então duas pessoas editando ao mesmo tempo não se sobrescrevem (exceto se mudarem o mesmo campo da mesma linha: vale o último).
- Todo campo alterado fica no histórico do registro (quem, quando, de → para), além do histórico do Git.

## Uso
- **Login**: e-mail `@equatorialenergia.com.br` + palavra-chave. O nome vem do e-mail (`lucas.cruz` → Lucas Cruz). O setor é pedido só no primeiro acesso; depois, troca-se em "Usuários e listas".
- **Abas**: seu setor (editável) · Meus · Painel · Todas · Gerência (edita tudo) · Outros setores (só visualização) · Usuários e listas. Quem é da Gestão abre direto na Gerência.
- **Setor e responsável**: pode haver setor sem responsável, mas não responsável sem setor. Atribuir alguém (ou "Assumir") leva a reclamação para o setor da pessoa; trocar o setor tira o responsável que é de outro setor.
- **Concluir**: a reclamação só é concluída com o Status = Concluído (botão "Concluir hoje" no detalhe ou o campo Status). A data de conclusão é preenchida sozinha; "Reabrir" volta para Em execução.
- **Evidências em foto**: no detalhe da reclamação. Cada foto é reduzida no navegador (até 1600 px, JPEG, alvo ≤ 450 KB) e cifrada antes de subir para `dados/evidencias/<ID>/`.
- **Exportar esta aba**: ZIP com a planilha das linhas visíveis (respeita filtros) e a pasta `fotos/<ID>/` com as evidências decifradas. Na planilha, colunas azuis = campos de tratativa (com listas suspensas) e a última coluna abre a pasta de fotos da linha.
- **Importar**: aceita o ZIP ou o Excel exportado (respondido) e a planilha original. Casa pelo ID: atualiza só o que mudou, IDs novos viram linhas novas, célula vazia não apaga, aplica as mesmas regras de setor/responsável. Mostra prévia antes de aplicar.

## Atualizar o site
Abra o `update.html` (recebido à parte, não vai para o repositório) no navegador, informe a palavra-chave e clique em "Atualizar repositório". Ele envia os arquivos novos, cria o que faltar (config, branch `dados`, Pages) e nunca mexe em dados ou fotos já existentes.

## Resetar os dados
Abra o `resetar_dados.html` (recebido à parte) no navegador. Ele volta as 79 reclamações ao estado inicial e apaga alterações, histórico e fotos. As pessoas cadastradas são mantidas, a menos que você marque para apagar.

## Primeira configuração
1. Crie o repositório `reclamacoes-procon` com um README e suba estes arquivos no `main` (**sem** o `dados_iniciais.json`).
2. Settings → Pages → Deploy from a branch → `main` / root.
3. Crie um token fine-grained: Resource owner = dono do repo, Repository access = só `reclamacoes-procon`, Permissions → Contents: Read and write. Defina validade.
4. Abra `https://<dono>.github.io/reclamacoes-procon/setup.html`, preencha dono, token, palavra-chave e escolha o `dados_iniciais.json`. O setup cria o branch `dados` e grava o `config.js` no `main`.
5. Aguarde 1 a 2 minutos e abra o `index.html`. Passe a palavra-chave à equipe por canal separado do link.

## Manutenção
- **Trocar palavra-chave ou token**: abra o `setup.html` de novo, sem escolher arquivo, e informe a palavra-chave atual no campo indicado.
- **Restaurar uma versão**: o histórico do branch `dados` guarda cada salvamento.
- **Usuários e listas**: ajuste nome exibido, setor de cada pessoa e as listas suspensas. Cada setor da lista vira uma aba.

## Segurança
- Se o repositório for público, o código é visível, mas a base e o token só abrem com a palavra-chave. Use uma frase longa (4+ palavras): o arquivo cifrado pode ser atacado offline.
- Quem tem a palavra-chave tem o token: troque ambos quando alguém sair da equipe.
- Recomendado: regra de proteção no `main` (Settings → Rules) para o token só conseguir escrever no `dados`. Nesse caso grave o `config.js` à mão com o texto que o setup mostra.
