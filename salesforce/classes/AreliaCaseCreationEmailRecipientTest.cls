@IsTest
private class AreliaCaseCreationEmailRecipientTest {
    @IsTest
    static void selectsCreationTemplateByCaseStage() {
        Case supportCase = new Case();
        System.assertEquals('Client_Case_Template',
            CaseCreationEmailHandler.getCreationClientTemplateName(supportCase));

        supportCase.Opportunity__c = '006000000000001';
        System.assertEquals('Opportunity_Client_Case_Template',
            CaseCreationEmailHandler.getCreationClientTemplateName(supportCase));

        String projectPrefix = Project__c.SObjectType.getDescribe().getKeyPrefix();
        supportCase.Project__c = Id.valueOf(projectPrefix + '000000000001');
        System.assertEquals('Client_Case_Template',
            CaseCreationEmailHandler.getCreationClientTemplateName(supportCase));

        supportCase.Opportunity__c = null;
        System.assertEquals('Client_Case_Template',
            CaseCreationEmailHandler.getCreationClientTemplateName(supportCase));
    }

    @IsTest
    static void selectsSupervisorCreationTemplateByCaseStage() {
        Case supportCase = new Case(Opportunity__c = '006000000000001');
        System.assertEquals('Opportunity_Supervisor_Case_Template',
            CaseCreationEmailHandler.getCreationSupervisorTemplateName(supportCase));

        String projectPrefix = Project__c.SObjectType.getDescribe().getKeyPrefix();
        supportCase.Project__c = Id.valueOf(projectPrefix + '000000000001');
        System.assertEquals('Supervisor_Case_Template',
            CaseCreationEmailHandler.getCreationSupervisorTemplateName(supportCase));

        supportCase.Opportunity__c = null;
        System.assertEquals('Supervisor_Case_Template',
            CaseCreationEmailHandler.getCreationSupervisorTemplateName(supportCase));
    }

    @IsTest
    static void selectsClientClosureTemplateByCaseStage() {
        Case supportCase = new Case(Opportunity__c = '006000000000001');
        System.assertEquals('Opportunity_Case_Closure_Client_Template',
            CaseCreationEmailHandler.getClosureClientTemplateName(supportCase));

        String projectPrefix = Project__c.SObjectType.getDescribe().getKeyPrefix();
        supportCase.Project__c = Id.valueOf(projectPrefix + '000000000001');
        System.assertEquals('Case_Closure_Client_Template',
            CaseCreationEmailHandler.getClosureClientTemplateName(supportCase));

        supportCase.Opportunity__c = null;
        System.assertEquals('Case_Closure_Client_Template',
            CaseCreationEmailHandler.getClosureClientTemplateName(supportCase));
    }

    @IsTest
    static void selectsSupervisorClosureTemplateByCaseStage() {
        Case supportCase = new Case(Opportunity__c = '006000000000001');
        System.assertEquals('Opportunity_Case_Closure_Supervisor_Template',
            CaseCreationEmailHandler.getClosureSupervisorTemplateName(supportCase));

        String projectPrefix = Project__c.SObjectType.getDescribe().getKeyPrefix();
        supportCase.Project__c = Id.valueOf(projectPrefix + '000000000001');
        System.assertEquals('Case_Closure_Supervisor_Template',
            CaseCreationEmailHandler.getClosureSupervisorTemplateName(supportCase));

        supportCase.Opportunity__c = null;
        System.assertEquals('Case_Closure_Supervisor_Template',
            CaseCreationEmailHandler.getClosureSupervisorTemplateName(supportCase));
    }
}
