@IsTest
private class MobileSupportCaseAPITest {
    @IsTest
    static void createsAndListsOpportunityCase() {
        Contact client = new Contact(LastName = 'Support Client');
        insert client;
        Opportunity opportunity = createOpportunity(client.Id);

        MobileSupportCaseAPI.CaseResponse result = submit(client.Id, opportunity.Id, null);
        System.assertEquals(true, result.success, result.message);
        Case savedCase = [
            SELECT CaseNumber, ContactId, Project__c, Opportunity__c FROM Case WHERE Id = :result.caseId
        ];
        System.assert(String.isNotBlank(result.caseNumber));
        System.assertEquals(savedCase.CaseNumber, result.caseNumber);
        System.assertEquals(client.Id, savedCase.ContactId);
        System.assertEquals(opportunity.Id, savedCase.Opportunity__c);
        System.assertEquals(null, savedCase.Project__c);

        RestContext.request = new RestRequest();
        RestContext.request.addParameter('contactId', String.valueOf(client.Id));
        MobileSupportCaseAPI.CaseListResponse listed = MobileSupportCaseAPI.getCases();
        System.assertEquals(true, listed.success, listed.message);
        System.assertEquals(1, listed.cases.size());
        System.assertEquals(String.valueOf(opportunity.Id), listed.cases[0].opportunityId);
        System.assertEquals(opportunity.Name, listed.cases[0].opportunityName);
    }

    @IsTest
    static void rejectsAnotherContactsOpportunityAndConflictingTargets() {
        Contact owner = new Contact(LastName = 'Opportunity Owner');
        Contact client = new Contact(LastName = 'Support Client');
        insert new List<Contact>{ owner, client };
        Opportunity opportunity = createOpportunity(owner.Id);

        MobileSupportCaseAPI.CaseResponse unauthorized = submit(client.Id, opportunity.Id, null);
        System.assertEquals(false, unauthorized.success);
        System.assertEquals('The selected Opportunity is unavailable for this Contact.', unauthorized.message);

        MobileSupportCaseAPI.CaseResponse conflicting = submit(owner.Id, opportunity.Id, opportunity.Id);
        System.assertEquals(false, conflicting.success);
        System.assertEquals('Select either a Project or an Opportunity.', conflicting.message);
    }

    private static Opportunity createOpportunity(Id contactId) {
        OpportunityStage stage = [
            SELECT MasterLabel FROM OpportunityStage WHERE IsActive = true AND IsClosed = false LIMIT 1
        ];
        Opportunity opportunity = new Opportunity(
            Name = 'Support Test Opportunity',
            StageName = stage.MasterLabel,
            CloseDate = Date.today().addDays(30),
            Primary_Contact__c = contactId
        );
        insert opportunity;
        return opportunity;
    }

    private static MobileSupportCaseAPI.CaseResponse submit(Id contactId, Id opportunityId, Id projectId) {
        RestContext.request = new RestRequest();
        RestContext.request.requestBody = Blob.valueOf(JSON.serialize(new Map<String, Object>{
            'contactId' => contactId,
            'opportunityId' => opportunityId,
            'projectId' => projectId,
            'subject' => 'Support test',
            'description' => 'Question about the selected work'
        }));
        return MobileSupportCaseAPI.createCase();
    }
}
