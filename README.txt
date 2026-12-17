SISTEMA DE CONTROLE DE VISITAS ACS - V12 RELATÓRIOS E IMPRESSÃO

Projeto Firebase configurado:
gestaoacs-f4bdd

Administrador principal:
carmoeliel99@gmail.com

ARQUIVOS PARA SUBIR NO GITHUB PAGES
Suba todos estes arquivos na raiz do repositório:

index.html
style.css
app.js
manifest.json
firebase-rules.txt
service-worker.js
icon-192.png
icon-512.png
README.txt

O QUE MUDOU NA V8
1. Interface totalmente repaginada.
   - Layout profissional com menu lateral.
   - Cards de indicadores no topo.
   - Área de ACS mais limpa.
   - Área de lançamento mensal em formato mais claro e intuitivo.

2. Lançamento mensal melhorado.
   Cada mês mostra:
   - Cidadãos cadastrados
   - Visitas realizadas
   - Cobertura automática

3. Painel administrativo reorganizado.
   - Cards de resumo.
   - Cadastro de novos administradores.
   - Relatório com filtros.
   - Exportação CSV.

4. Versionamento atualizado.
   - app.js?v=20260713-v8-acs
   - style.css?v=20260713-v8-acs
   - service-worker v8.0.0-20260713

5. Atualização automática mantida.
   O service worker busca HTML, CSS e JS novos primeiro.
   O botão Atualizar sistema continua limpando cache antigo.

PASSO A PASSO PARA ATUALIZAR NO GITHUB PAGES
1. Apague os arquivos antigos do repositório ou substitua todos.
2. Suba todos os arquivos desta pasta na raiz do repositório.
3. Aguarde o GitHub Pages publicar.
4. Abra o sistema no navegador.
5. Confira no topo se aparece v8.0.0-20260713.
6. Toque em Atualizar sistema uma vez no celular que estava com versão antiga.

FIREBASE
As regras continuam no arquivo firebase-rules.txt.
Se aparecer erro de permissão, copie todo o conteúdo de firebase-rules.txt e cole em:
Firebase > Firestore Database > Rules > Publish

OBSERVAÇÃO
Não cadastre dados de pacientes. O sistema deve guardar apenas ACS, posto, mês, total de cidadãos cadastrados no mês e total de visitas.


VERSÃO v9.0.0-20260713
- Nova aba Relatórios para enfermeiras e administradores.
- Relatório mensal de todos os ACS.
- Relatório por período de todos os ACS.
- Relatório de 2, 3 ou mais meses de um ACS específico.
- Relatório anual de ACS específico.
- Ranking de cobertura.
- Consolidado por posto/enfermeira.
- Exportação CSV e impressão do relatório atual.
- Enfermeira visualiza apenas seus próprios ACS e lançamentos.
- Admin visualiza todos os postos, enfermeiras e ACS.


VERSÃO v11.0.0-20260713
- Nova opção Editar nos relatórios e no relatório geral do admin.
- Enfermeira pode abrir um lançamento salvo, corrigir cidadãos/visitas e salvar novamente.
- Admin também pode melhorar filtros dos relatórios de qualquer posto pelo relatório geral.
- Ao clicar em Editar, o sistema abre automaticamente o ACS, o ano e destaca o mês escolhido.
- Botão atualizado para Salvar/atualizar visitas do ano.
- Versionamento atualizado para limpar cache antigo no GitHub Pages/PWA.


NOVIDADES DA V11
- Aba Relatórios reorganizada em passos.
- Modelos rápidos de relatório: mês, período, ACS específico, ano, ranking e consolidado.
- Atalhos de período: mês atual, últimos 3 meses, ano inteiro e limpar pesquisa.
- Resumo do filtro antes de gerar o relatório.
- Campos escondidos automaticamente quando não são necessários.



VERSÃO v12.0.0-20260713
- Aba Relatórios simplificada para ficar menos confusa.
- Tipos de relatório organizados em cartões claros: mensal, período, ACS específico, ano completo, ranking e consolidado.
- Filtros em uma área única e mais objetiva.
- Resumo do filtro com etiquetas: tipo, período, ACS e pesquisa.
- Botão Imprimir relatório agora gera um documento limpo, somente com os dados filtrados, indicadores e tabela, sem imprimir a tela inteira.
- Impressão inclui cabeçalho, período, usuário, perfil, aviso do Eliel e versão do sistema.
- Versionamento atualizado para v12.0.0-20260713.


v13 (v13.0.0-20261105) — RELATÓRIOS ACUMULATIVOS
Na aba Relatórios existem quatro modelos: equipe, seleção personalizada, ranking e consolidado.
No personalizado, selecione ACS, ano e intervalo de meses e clique em Adicionar ao relatório. Repita para combinar vários ACS ou meses; cada ACS+ano+mês entra apenas uma vez. Retire individualmente no × ou use Limpar seleção.
O CSV e a impressão incluem somente os lançamentos da seleção. A soma de cidadãos por competência não representa cidadãos únicos ao acumular meses.


V14 • NOVA EXPERIÊNCIA MODULAR (v14.0.0-20261105)
Agora o aplicativo possui telas independentes: Início, Agentes ACS, Lançamentos, Relatórios, Visão da rede e Administradores (as últimas somente para administradores).
Em Lançamentos, escolha o ACS no seletor superior. Clicar em Abrir lançamento a partir da lista de ACS também abre a tela correta.
Em Relatórios há etapas visuais: escolha o modelo, ajuste filtros e adicione ACS/meses personalizados, então clique em Gerar e visualizar. O resultado, exportação e impressão/PDF ficam em uma segunda visualização com botão Voltar aos filtros.
A navegação mobile fica acessível na barra inferior. O Firestore, os IDs e as regras continuam compatíveis.

V14.1 — Lançamentos: seleção de mês, opção de ver o ano inteiro, status por competência e salvamento apenas dos meses alterados (não gera documentos vazios nos demais meses). Campos cidadãos e visitas continuam obrigatórios para qualquer mês alterado.

Build PWA v14.1.0-20261105: atualização de cache e assets CSS/JS para publicação do novo seletor mensal.


V14.2 (v14.2.0-20261119) - Férias no lançamento mensal
Checkbox em cada mês: "Teve férias neste mês?". Quando marcado, exibe dias de férias (inteiro 1..dias do mês, considerando ano bissexto). Salva por ACS/ano/mês em teveFerias e diasFerias no Firestore. Desmarcado salva false/0. Edição recupera os valores; relatórios, consolidados, CSV, impressão e visão do administrador mostram férias. Registros antigos sem campo são exibidos como "Não informado" no relatório (sem migração). O percentual permanece calculado pelas visitas/cidadãos, sem mudar o denominador por férias. As regras Firestore atuais aceitam os campos extras, nenhuma mudança exigida.


V14.3 (v14.3.0-20261217) — Atestado e cores de cobertura
Cada competência do ACS permite marcar "Teve atestado médico neste mês?" e informar dias de atestado (1 até dias do mês). Esses dados são independentes das férias. Ao desmarcar, salva false/0. Alterar férias ou atestado marca somente o mês como modificado. O relatório normal, ranking/consolidado, CSV, visão de admin e impressão mostram atestado e dias. Registros antigos sem os campos exibem "Não informado" sem migração, sem reescrever dados históricos.
Cobertura: 0% vermelho; 1-49% baixo, 50-79% amarelo e 80% ou mais verde. A regra foi alterada no mesmo helper que pinta lançamentos e relatórios. Não modifica fórmula de cobertura ou regras do Firestore.


V14.3.1 (v14.3.1-20261217) — Indicadores dos meses corrigidos:
O ✓ verde na navegação mensal agora aparece somente quando há visitas efetivamente lançadas (quantidade > 0 e cidadãos > 0).
Um mês salvo apenas com população, férias ou atestado, mas 0 visitas, recebe • amarelo; um mês totalmente zerado recebe – neutro, mesmo quando existe um documento antigo zerado no Firebase.
Alterações ainda não salvas recebem ● laranja, inclusive correções de meses antes verdes.
O destaque azul indica apenas o mês atualmente selecionado.
Nenhum dado histórico é apagado ou migrado. O botão Salvar atualiza o status depois do sucesso do Firestore.


V14.4 (v14.4.0-20261217) — Avisos de visitas pendentes para enfermeiras:
Na tela Início de cada enfermeira há um aviso personalizado por ACS, com cada mês do ano atual já encerrado sem visitas registradas, excluindo o mês atual e os futuros. A lista mostra ACS, microárea, meses, quantitativo e botões que abrem direto o ACS/mês para correção; badge no menu Início no desktop e indicador no celular.
Critério: considera em dia um mês com visitas > 0 e cidadãos > 0; ou com férias/atestado informados. Registros somente zerados, inclusive documentos antigos criados automaticamente, são cobrados como pendentes. Meses com cidadãos mas 0 visitas e sem afastamento também são pendentes. A atualização dos avisos acontece em tempo real via Firestore onSnapshot filtrado pelo enfermeiraId e pela lista de ACS ativos pertencentes à enfermeira. Administradores não recebem avisos de enfermeiras. Não exige novas regras Firestore e não muda documentos existentes.
