public with sharing class AgentforceCreateOpportunityAction {
    private static final String ALLOWED_TYPES =
        'Amostra, Bonificacao, Industria, Venda ou Venda com remessa';
    private static final Set<String> ALLOWED_KEYS = new Set<String>{
        'amostra', 'bonificacao', 'industria', 'venda', 'vendacomremessa'
    };

    public class Request {
        @InvocableVariable(label='ID do cliente' required=true
            description='ID da Account ja identificada. Nao informar nome no lugar do ID.')
        public Id accountId;

        @InvocableVariable(label='Tipo de oportunidade' required=true
            description='Pergunte ao usuario: Amostra, Bonificacao, Industria, Venda ou Venda com remessa. Nao escolha pelo usuario.')
        public String recordTypeLabel;

        @InvocableVariable(label='Itens em JSON'
            description='Opcional somente para oportunidade sem produtos. Array JSON de objetos com pricebookEntryId, quantity e unitPrice opcional. O agente monta este JSON; nao solicite JSON ao vendedor. Exemplo: [{"pricebookEntryId":"01u...","quantity":2,"unitPrice":10}]. Todos os itens devem usar o mesmo catalogo e moeda. Sem unitPrice, usa o preco do catalogo.')
        public String itemsJson;
    }

    public class Response {
        @InvocableVariable(label='Sucesso') public Boolean success;
        @InvocableVariable(label='Mensagem') public String message;
        @InvocableVariable(label='ID da oportunidade') public Id opportunityId;
        @InvocableVariable(label='Nome da oportunidade') public String opportunityName;
        @InvocableVariable(label='Fase inicial') public String stageName;
        @InvocableVariable(label='Data de fechamento') public Date closeDate;
        @InvocableVariable(label='Itens criados') public Integer itemsCreated;
        @InvocableVariable(label='Link da oportunidade') public String recordUrl;
    }

    public class ItemInput {
        public Id pricebookEntryId;
        public Decimal quantity;
        public Decimal unitPrice;
    }

    private class ActionException extends Exception {}

    // Dublos de metadados, acessiveis apenas a testes; nao alteram producao.
    @TestVisible private static Map<String, Id> recordTypesForTest;
    @TestVisible private static Map<String, List<String>> allowedStagesForTest;

    @InvocableMethod(label='Criar oportunidade com itens'
        description='Cria Opportunity e seus OpportunityLineItems de forma atomica. Nome = cliente + data atual; CloseDate = hoje + 1; primeira fase valida do tipo de registro escolhido. Usa as permissoes do usuario conectado.')
    public static List<Response> createOpportunities(List<Request> requests) {
        List<Response> responses = new List<Response>();
        if (requests == null || requests.isEmpty()) {
            return responses;
        }
        for (Integer i = 0; i < requests.size(); i++) {
            Response response = new Response();
            response.success = false;
            response.itemsCreated = 0;
            responses.add(response);
        }

        Savepoint savepoint;
        try {
            Set<Id> accountIds = new Set<Id>();
            Set<Id> entryIds = new Set<Id>();
            List<Id> recordTypeIds = new List<Id>();
            List<List<ItemInput>> itemsByRequest = new List<List<ItemInput>>();
            Integer totalItems = 0;

            for (Integer i = 0; i < requests.size(); i++) {
                Request request = requests[i];
                require(request != null, 'Solicitacao ' + (i + 1) + ': entrada ausente.');
                require(request.accountId != null, 'Informe o cliente da oportunidade.');
                require(request.accountId.getSObjectType() == Account.SObjectType,
                    'O cliente deve ser um registro de Account.');
                accountIds.add(request.accountId);
                recordTypeIds.add(resolveRecordType(request.recordTypeLabel));
                List<ItemInput> items = parseItems(request.itemsJson);
                itemsByRequest.add(items);
                totalItems += items.size();
                for (ItemInput item : items) {
                    entryIds.add(item.pricebookEntryId);
                }
            }
            require(requests.size() + totalItems <= Limits.getLimitDmlRows() - Limits.getDmlRows(),
                'A quantidade de oportunidades e itens excede o limite disponivel da transacao.');

            Map<Id, Account> accounts = new Map<Id, Account>([
                SELECT Id, Name FROM Account WHERE Id IN :accountIds WITH USER_MODE
            ]);
            require(accounts.size() == accountIds.size(),
                'Um ou mais clientes nao foram encontrados ou nao estao acessiveis ao usuario.');

            // OpportunityStage e metadado. A lista por RT vem da API RecordUi,
            // respeitando o processo comercial; nao usamos apenas o describe global.
            List<String> orderedStages = new List<String>();
            for (OpportunityStage stage : [
                SELECT ApiName FROM OpportunityStage
                WHERE IsActive = true ORDER BY SortOrder ASC, ApiName ASC
            ]) {
                orderedStages.add(stage.ApiName);
            }
            Map<String, String> stageCache = new Map<String, String>();

            Boolean multiCurrency = Opportunity.SObjectType.getDescribe()
                .fields.getMap().containsKey('CurrencyIsoCode');
            Map<Id, PricebookEntry> entries = loadEntries(entryIds, multiCurrency);
            List<Opportunity> opportunities = new List<Opportunity>();
            Date today = Date.today();

            for (Integer i = 0; i < requests.size(); i++) {
                Request request = requests[i];
                Id recordTypeId = recordTypeIds[i];
                String stageKey = metadataKey(recordTypeId);
                if (!stageCache.containsKey(stageKey)) {
                    stageCache.put(stageKey, firstAllowedStage(
                        orderedStages, allowedStageValues(recordTypeId)
                    ));
                }
                Opportunity opportunity = new Opportunity(
                    AccountId = request.accountId,
                    Name = buildName(accounts.get(request.accountId).Name, today),
                    StageName = stageCache.get(stageKey),
                    CloseDate = today.addDays(1)
                );
                if (recordTypeId != null) {
                    opportunity.RecordTypeId = recordTypeId;
                }

                Id pricebookId;
                String currencyCode;
                for (ItemInput item : itemsByRequest[i]) {
                    PricebookEntry entry = entries.get(item.pricebookEntryId);
                    require(entry != null,
                        'Entrada de catalogo nao encontrada ou sem acesso: ' + item.pricebookEntryId);
                    require(entry.IsActive && entry.Pricebook2.IsActive && entry.Product2.IsActive,
                        'O produto, o catalogo e a entrada de catalogo devem estar ativos.');
                    if (pricebookId == null) {
                        pricebookId = entry.Pricebook2Id;
                    }
                    require(pricebookId == entry.Pricebook2Id,
                        'Todos os itens da mesma oportunidade devem usar o mesmo catalogo de precos.');
                    if (multiCurrency) {
                        String entryCurrency = (String) entry.get('CurrencyIsoCode');
                        if (currencyCode == null) currencyCode = entryCurrency;
                        require(currencyCode == entryCurrency,
                            'Todos os itens da mesma oportunidade devem usar a mesma moeda.');
                    }
                }
                if (pricebookId != null) opportunity.Pricebook2Id = pricebookId;
                if (multiCurrency && currencyCode != null) {
                    opportunity.put('CurrencyIsoCode', currencyCode);
                }
                opportunities.add(opportunity);
            }

            savepoint = Database.setSavepoint();
            // USER_MODE aplica CRUD, FLS e acesso do usuario na gravacao.
            insert as user opportunities;

            List<OpportunityLineItem> lineItems = new List<OpportunityLineItem>();
            for (Integer i = 0; i < opportunities.size(); i++) {
                for (ItemInput item : itemsByRequest[i]) {
                    PricebookEntry entry = entries.get(item.pricebookEntryId);
                    lineItems.add(new OpportunityLineItem(
                        OpportunityId = opportunities[i].Id,
                        PricebookEntryId = item.pricebookEntryId,
                        Quantity = item.quantity,
                        UnitPrice = item.unitPrice == null ? entry.UnitPrice : item.unitPrice
                    ));
                }
            }
            if (!lineItems.isEmpty()) insert as user lineItems;

            for (Integer i = 0; i < opportunities.size(); i++) {
                Response response = responses[i];
                Opportunity opportunity = opportunities[i];
                response.success = true;
                response.opportunityId = opportunity.Id;
                response.opportunityName = opportunity.Name;
                response.stageName = opportunity.StageName;
                response.closeDate = opportunity.CloseDate;
                response.itemsCreated = itemsByRequest[i].size();
                response.recordUrl = URL.getOrgDomainUrl().toExternalForm()
                    + '/lightning/r/Opportunity/' + opportunity.Id + '/view';
                response.message = 'Oportunidade criada com sucesso. Itens criados: '
                    + response.itemsCreated + '.';
            }
        } catch (Exception e) {
            if (savepoint != null) Database.rollback(savepoint);
            for (Response response : responses) {
                response.success = false;
                response.opportunityId = null;
                response.opportunityName = null;
                response.stageName = null;
                response.closeDate = null;
                response.recordUrl = null;
                response.itemsCreated = 0;
                response.message = 'Operacao nao concluida; nenhuma oportunidade ou item desta chamada foi mantido. '
                    + e.getMessage();
            }
        }
        return responses;
    }

    private static Id resolveRecordType(String userChoice) {
        String key = normalize(userChoice);
        require(ALLOWED_KEYS.contains(key), 'Informe o tipo de oportunidade: ' + ALLOWED_TYPES + '.');
        if (Test.isRunningTest() && recordTypesForTest != null) {
            require(recordTypesForTest.containsKey(key), 'Tipo de registro nao configurado para o teste.');
            return recordTypesForTest.get(key);
        }
        Set<Id> matches = new Set<Id>();
        for (Schema.RecordTypeInfo info : Opportunity.SObjectType.getDescribe().getRecordTypeInfos()) {
            if (!info.isMaster() && info.isActive() && info.isAvailable()
                && (normalize(info.getName()) == key || normalize(info.getDeveloperName()) == key)) {
                matches.add(info.getRecordTypeId());
            }
        }
        require(matches.size() == 1,
            'Nao foi encontrado um unico tipo de registro ativo e disponivel para "' + userChoice
            + '". Confira o rotulo/API name do RecordType e o acesso do usuario.');
        return new List<Id>(matches)[0];
    }

    private static List<String> allowedStageValues(Id recordTypeId) {
        String key = metadataKey(recordTypeId);
        if (Test.isRunningTest() && allowedStagesForTest != null) {
            require(allowedStagesForTest.containsKey(key), 'Fases nao configuradas para o teste.');
            return allowedStagesForTest.get(key);
        }
        Object picklists;
        try {
            picklists = ConnectApi.RecordUi.getPicklistValuesByRecordType(
                'Opportunity', String.valueOf(recordTypeId)
            );
        } catch (Exception e) {
            throw new ActionException('Nao foi possivel obter as fases permitidas para o tipo de registro. '
                + 'Confira o processo comercial e a disponibilidade de RecordUi para o usuario. ' + e.getMessage());
        }
        return stageValuesFromPayload(JSON.serialize(picklists));
    }

    @TestVisible private static List<String> stageValuesFromPayload(String payload) {
        Map<String, Object> root = (Map<String, Object>) JSON.deserializeUntyped(payload);
        require(root != null && root.containsKey('picklistFieldValues'), 'A API nao retornou os campos de picklist.');
        Map<String, Object> fields = (Map<String, Object>) root.get('picklistFieldValues');
        require(fields != null && fields.containsKey('StageName'), 'A API nao retornou as fases da oportunidade.');
        Map<String, Object> stage = (Map<String, Object>) fields.get('StageName');
        require(stage != null && stage.get('values') != null, 'O tipo de registro nao retornou fases permitidas.');
        List<String> values = new List<String>();
        for (Object raw : (List<Object>) stage.get('values')) {
            String value = (String) ((Map<String, Object>) raw).get('value');
            if (!String.isBlank(value)) values.add(value);
        }
        return values;
    }

    @TestVisible private static String firstAllowedStage(List<String> ordered, List<String> allowed) {
        require(allowed != null && !allowed.isEmpty(), 'O tipo de registro nao possui fases permitidas.');
        Set<String> allowedSet = new Set<String>(allowed);
        for (String stage : ordered) {
            if (allowedSet.contains(stage)) return stage;
        }
        throw new ActionException('Nenhuma fase ativa corresponde ao processo comercial do tipo de registro.');
    }

    private static Map<Id, PricebookEntry> loadEntries(Set<Id> entryIds, Boolean multiCurrency) {
        Map<Id, PricebookEntry> result = new Map<Id, PricebookEntry>();
        if (entryIds.isEmpty()) return result;
        String query = 'SELECT Id, Pricebook2Id, UnitPrice, IsActive, '
            + 'Pricebook2.IsActive, Product2.IsActive'
            + (multiCurrency ? ', CurrencyIsoCode' : '')
            + ' FROM PricebookEntry WHERE Id IN :entryIds';
        for (SObject row : Database.queryWithBinds(query,
            new Map<String, Object>{'entryIds' => entryIds}, AccessLevel.USER_MODE)) {
            PricebookEntry entry = (PricebookEntry) row;
            result.put(entry.Id, entry);
        }
        return result;
    }

    @TestVisible private static List<ItemInput> parseItems(String payload) {
        if (String.isBlank(payload)) return new List<ItemInput>();
        List<ItemInput> items;
        try {
            items = (List<ItemInput>) JSON.deserializeStrict(payload, List<ItemInput>.class);
        } catch (Exception e) {
            throw new ActionException('Itens invalidos. Use um array JSON com pricebookEntryId, quantity e unitPrice opcional.');
        }
        require(items != null, 'Itens invalidos: use [] para uma oportunidade sem produtos.');
        for (Integer i = 0; i < items.size(); i++) {
            ItemInput item = items[i];
            String prefix = 'Item ' + (i + 1) + ': ';
            require(item != null && item.pricebookEntryId != null, prefix + 'entrada de catalogo obrigatoria.');
            require(item.pricebookEntryId.getSObjectType() == PricebookEntry.SObjectType,
                prefix + 'o ID deve ser de PricebookEntry.');
            require(item.quantity != null && item.quantity > 0, prefix + 'quantidade deve ser maior que zero.');
            require(item.unitPrice == null || item.unitPrice >= 0, prefix + 'preco nao pode ser negativo.');
        }
        return items;
    }

    @TestVisible private static String buildName(String accountName, Date referenceDate) {
        String day = referenceDate.day() < 10 ? '0' + referenceDate.day() : String.valueOf(referenceDate.day());
        String month = referenceDate.month() < 10 ? '0' + referenceDate.month() : String.valueOf(referenceDate.month());
        String suffix = ' - ' + day + '/' + month + '/' + referenceDate.year();
        Integer available = Opportunity.Name.getDescribe().getLength() - suffix.length();
        String clientName = accountName.length() > available ? accountName.substring(0, available) : accountName;
        return clientName + suffix;
    }

    @TestVisible private static String normalize(String value) {
        if (String.isBlank(value)) return '';
        return value.toLowerCase().trim()
            .replaceAll('[a\u00e1\u00e0\u00e2\u00e3\u00e4]', 'a')
            .replaceAll('[e\u00e9\u00e8\u00ea\u00eb]', 'e')
            .replaceAll('[i\u00ed\u00ec\u00ee\u00ef]', 'i')
            .replaceAll('[o\u00f3\u00f2\u00f4\u00f5\u00f6]', 'o')
            .replaceAll('[u\u00fa\u00f9\u00fb\u00fc]', 'u')
            .replace('\u00e7', 'c').replaceAll('[^a-z0-9]', '');
    }

    private static String metadataKey(Id recordTypeId) {
        return recordTypeId == null ? 'MASTER' : String.valueOf(recordTypeId);
    }

    private static void require(Boolean condition, String message) {
        if (!condition) throw new ActionException(message);
    }
}