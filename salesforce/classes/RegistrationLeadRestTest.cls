@IsTest
private class RegistrationLeadRestTest {
    private static final String ORIGINAL_PASSWORD = 'Original123!';
    private static final String OTHER_PASSWORD = 'Different456!';

    @IsTest static void duplicateSignupKeepsOriginalCredentials() {
        String email = 'signup@example.com';
        RegistrationLeadRest.LeadResponse original = submit(email, ORIGINAL_PASSWORD, null);
        System.assertEquals(true, original.success, original.message);

        assertAlreadyRegistered(submit('  SIGNUP@example.com  ', OTHER_PASSWORD, null));

        List<Lead> records = [
            SELECT Email, Enter_Password__c FROM Lead WHERE Email = :email
        ];
        System.assertEquals(1, records.size());
        System.assertEquals(ORIGINAL_PASSWORD, records[0].Enter_Password__c);
        System.assertEquals(email, records[0].Email);
    }

    @IsTest static void legacyProspectAndProjectLeadCanShareEmail() {
        String email = 'legacy@example.com';
        Lead original = new Lead(
            LastName = 'Existing', Company = 'Example', Email = email, Phone = '9876543210',
            Enter_Password__c = ORIGINAL_PASSWORD, Confirm_password__c = ORIGINAL_PASSWORD
        );
        insert original;

        assertAlreadyRegistered(submit(email, OTHER_PASSWORD, null));

        RegistrationLeadRest.LeadResponse project = submit(email, null, original.Id);
        System.assertEquals(true, project.success, project.message);
        Lead projectLead = [
            SELECT Email, Enter_Password__c FROM Lead WHERE Id = :project.leadId
        ];
        System.assertEquals(email, projectLead.Email);
        System.assertEquals(ORIGINAL_PASSWORD, projectLead.Enter_Password__c);
    }

    @IsTest static void existingPortalContactBlocksSignup() {
        String email = 'client@example.com';
        insert new Contact(LastName = 'Existing Client', Email = email, Password__c = ORIGINAL_PASSWORD);

        assertAlreadyRegistered(submit(email, OTHER_PASSWORD, null));
        System.assertEquals(0, [SELECT COUNT() FROM Lead WHERE Email = :email]);
    }

    @IsTest static void preflightChecksEmailWithoutCreatingALead() {
        String email = 'preflight@example.com';
        RegistrationLeadRest.LeadResponse available = checkEmail(email);
        System.assertEquals(true, available.success);
        System.assertEquals(null, available.leadId);
        System.assertEquals(0, [SELECT COUNT() FROM Lead WHERE Email = :email]);

        RegistrationLeadRest.LeadResponse original = submit(email, ORIGINAL_PASSWORD, null);
        System.assertEquals(true, original.success, original.message);
        assertAlreadyRegistered(checkEmail(' PREFLIGHT@example.com '));
        System.assertEquals(1, [SELECT COUNT() FROM Lead WHERE Email = :email]);
    }

    private static RegistrationLeadRest.LeadResponse checkEmail(String email) {
        RestContext.request = new RestRequest();
        RestContext.request.requestURI = '/services/apexrest/registration/leads';
        RestContext.request.httpMethod = 'POST';
        RestContext.request.addParameter('checkEmail', 'true');
        RestContext.request.requestBody = Blob.valueOf(JSON.serialize(new Map<String, Object>{ 'email' => email }));
        RestContext.response = new RestResponse();
        return RegistrationLeadRest.registerLead();
    }

    private static void assertAlreadyRegistered(RegistrationLeadRest.LeadResponse response) {
        System.assertEquals(400, RestContext.response.statusCode);
        System.assertEquals(false, response.success);
        System.assertEquals(null, response.leadId);
        System.assertEquals('EMAIL_ALREADY_REGISTERED', response.errorCode);
        System.assertEquals(
            System.Label.Portal_Signup_Email_Already_Registered,
            response.message
        );
    }

    private static RegistrationLeadRest.LeadResponse submit(String email, String password, Id sourceLeadId) {
        RestContext.request = new RestRequest();
        RestContext.request.requestURI = '/services/apexrest/registration/leads';
        RestContext.request.httpMethod = 'POST';
        RestContext.request.requestBody = Blob.valueOf(JSON.serialize(new Map<String, Object>{
            'firstName' => 'Portal',
            'lastName' => 'Signup',
            'email' => email,
            'phone' => '9876543210',
            'password' => password,
            'confirmPassword' => password,
            'sourceLeadId' => sourceLeadId
        }));
        RestContext.response = new RestResponse();
        return RegistrationLeadRest.registerLead();
    }
}
