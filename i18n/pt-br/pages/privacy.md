# Privacidade

{{stats_status}}

Esta página descreve as estatísticas anônimas e opcionais que este site pode coletar e tudo o que o site armazena no seu navegador. O site não define cookies, não carrega nada de outros sites e não usa análises de terceiros.

## Desativar as estatísticas

{{stats_toggle}}

Os sinais Global Privacy Control e Do Not Track do seu navegador são respeitados automaticamente: quando um deles está ativado, nada é enviado. Configuração atual dos avisos: {{consent_mode}}.

## O que é coletado

Quando as estatísticas estão ativadas, cada visualização de página ou clique em um elemento listado envia um pequeno registro ao coletor do próprio projeto. Um registro contém apenas estes campos:

| Campo | Conteúdo |
|---|---|
| v | Número da versão do formato do registro |
| n | Nome do evento: visualização de página, seleção de idioma, botão do calendário, clique em um link oficial ou de fonte, seção visualizada |
| sid | Um número de sessão aleatório criado nesta aba do navegador e excluído quando a aba é fechada |
| seq | A posição do evento dentro dessa sessão (0, 1, 2 e assim por diante) |
| lang | O idioma da página |
| bl | O idioma principal definido no seu navegador, como "zh" ou "es" |
| dc | Faixa de tamanho de tela: pequena, média ou grande |
| ref | O domínio do site que levou até aqui, sem o endereço da página, ou "internal" |
| p | O tipo de página, o código da jurisdição, o código da seção, o botão do calendário ou o tipo de link selecionado; para um link a uma fonte citada, o código dessa fonte na página (como "el-s4"); para uma troca de idioma, o idioma anterior, o novo idioma e como ele foi escolhido (o menu de idiomas, a configuração de idioma do navegador ou uma escolha salva anteriormente) |

O coletor também registra o país, o estado e a cidade que o seu provedor de rede associa à solicitação, e o horário arredondado para baixo até a hora.

## O que não é coletado

- Endereços IP, códigos postais ou localização exata
- Nomes, endereços de e-mail ou qualquer coisa que você digite, incluindo o texto na caixa de filtro da página de locais
- Os endereços das páginas que você acessa
- Qualquer identificador que dure mais que uma aba do navegador ou que ligue uma visita a outra
- Cookies de qualquer tipo

## Por quê

As estatísticas ajudam a manter o site funcionando e mostram quais informações os leitores usam, para que ele possa ser melhorado. Resultados agregados e sem identificação também podem ser usados em pesquisas acadêmicas.

## Por quanto tempo os dados são mantidos

Os registros são excluídos após {{retention_months}} meses.

## Quem pode ver os dados

Os mantenedores do site e os pesquisadores cujo trabalho tenha sido aprovado por um comitê de ética em pesquisa (institutional review board) podem ver a tabela de registros. A Cloudflare processa as solicitações como provedora de infraestrutura. Qualquer tabela publicada deixa vazias todas as células com menos de {{min_cell}} sessões, e os números de sessão são removidos ou substituídos antes de os dados serem compartilhados com colaboradores.

## O que este site armazena no seu navegador

- **lang_pref** (armazenamento local): o idioma que você escolheu no menu de idiomas
- **stats_optout** (armazenamento local): definido quando você desativa as estatísticas
- **stats_optin** (armazenamento local): definido quando você permite as estatísticas, se o site perguntar antes
- **stats_notice_seen** (armazenamento local): definido quando você fecha o aviso sobre estatísticas
- **sid** e **seq** (armazenamento de sessão): o número da sessão e o contador de eventos descritos acima, removidos quando a aba é fechada

## Hospedagem

O site é hospedado no GitHub Pages. O GitHub processa os registros do servidor para seus próprios fins, conforme a [Declaração Geral de Privacidade do GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Os mantenedores deste site não têm acesso a esses registros.

As assinaturas do calendário buscam um arquivo no mesmo servidor. O endereço do feed é o mesmo para todos e não contém informações pessoais. Os links para outros sites são abertos sem enviar o endereço da página de onde você veio.
