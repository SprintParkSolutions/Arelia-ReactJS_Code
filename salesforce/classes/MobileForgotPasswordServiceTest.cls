@IsTest
private class MobileForgotPasswordServiceTest {
    private static final String OLD_PASSWORD = 'Example123!';
    private static final String NEW_PASSWORD = 'Updated456!';

    private class MailFailureException extends Exception {}
    private class CaptureMailer extends MobileForgotPasswordService.VerificationMailer {
        String otp;
        String email;
        Integer count = 0;
        Boolean fail = false;
        public override void send(String target, String code) {
            if (fail) throw new MailFailureException('Delivery failed');
            email = target;
            otp = code;
            count++;
        }
    }
    private static CaptureMailer useMailer() {
        CaptureMailer sender = new CaptureMailer();
        MobileForgotPasswordService.mailer = sender;
        return sender;
    }
    private static Lead lead(String email, Id root) {
        Lead record = new Lead(FirstName = 'Reset', LastName = 'Client', Company = 'self',
            Email = email, Phone = '9876543210', Enter_Password__c = OLD_PASSWORD,
            Confirm_password__c = OLD_PASSWORD,
            Portal_Account_Key__c = root == null ? null : String.valueOf(root));
        Database.DMLOptions options = new Database.DMLOptions();
        options.DuplicateRuleHeader.allowSave = true;
        System.assert(Database.insert(record, options).isSuccess());
        return record;
    }
    private static Contact convert(Lead record, Id existingContact) {
        update new Lead(Id = record.Id, Project_Request_Submitted__c = true,
            Site_Visit_Manager_Approval__c = true, Approval_Status__c = 'Approved');
        Database.LeadConvert conversion = new Database.LeadConvert();
        conversion.setLeadId(record.Id);
        conversion.setOwnerId(UserInfo.getUserId());
        conversion.setConvertedStatus([SELECT MasterLabel FROM LeadStatus WHERE IsConverted = true LIMIT 1].MasterLabel);
        conversion.setOpportunityName('Password reset regression ' + record.Id);
        // Explicit targets avoid the sandbox's duplicate Account/Contact rules when several projects share an email.
        if (existingContact == null) {
            Account targetAccount = new Account(Name = 'Reset fixture ' + record.Id);
            insert targetAccount;
            Contact targetContact = new Contact(AccountId = targetAccount.Id,
                LastName = 'Reset fixture ' + record.Id, Email = record.Email);
            Database.DMLOptions options = new Database.DMLOptions();
            options.DuplicateRuleHeader.allowSave = true;
            System.assert(Database.insert(targetContact, options).isSuccess());
            existingContact = targetContact.Id;
        }
        Contact existing = [SELECT AccountId FROM Contact WHERE Id = :existingContact];
        conversion.setAccountId(existing.AccountId);
        conversion.setContactId(existingContact);
        Database.LeadConvertResult converted = Database.convertLead(conversion);
        System.assert(converted.isSuccess());
        Contact client = [SELECT Id, Email, AccountId FROM Contact WHERE Id = :converted.getContactId()];
        update new Contact(Id = client.Id, Password__c = OLD_PASSWORD);
        return client;
    }
    private static MobileForgotPasswordService.ResponseDTO call(String action, Map<String, Object> input) {
        RestContext.request = new RestRequest();
        RestContext.request.requestURI = '/services/apexrest/mobileForgotPassword/' + action;
        RestContext.request.httpMethod = 'POST';
        RestContext.request.requestBody = Blob.valueOf(JSON.serialize(input));
        RestContext.response = new RestResponse();
        return MobileForgotPasswordService.handleRequest();
    }
    private static MobileForgotPasswordService.ResponseDTO send(String email) {
        return call('sendOtp', new Map<String, Object>{ 'email' => email });
    }
    private static Map<String, Object> payload(String email, String requestId, String otp) {
        return new Map<String, Object>{ 'email' => email, 'requestId' => requestId, 'otp' => otp,
            'newPassword' => NEW_PASSWORD };
    }
    private static Boolean login(String email, String password) {
        RestContext.request = new RestRequest();
        RestContext.request.requestURI = '/services/apexrest/registration/lead/login';
        RestContext.request.httpMethod = 'POST';
        RestContext.request.requestBody = Blob.valueOf(JSON.serialize(
            new Map<String, Object>{ 'email' => email, 'password' => password }));
        RestContext.response = new RestResponse();
        return ProspectLeadLoginRestController.loginProspect().success;
    }

    @IsTest static void singleUnconvertedProjectCanReset() {
        Lead original = lead('single-lead-reset@example.com', null);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(original.Email);
        System.assertEquals(1, sender.count);
        Map<String, Object> input = payload(original.Email, sent.requestId, sender.otp);
        System.assert(call('verifyOtp', input).success);
        System.assert(call('reset', input).success);
        System.assert(login(original.Email, NEW_PASSWORD));
        System.assertEquals(false, login(original.Email, OLD_PASSWORD));
        Test.stopTest();
    }

    @IsTest static void unconvertedAccountAndProjectsResetTogether() {
        Lead original = lead('lead-reset@example.com', null);
        Lead additional = lead(original.Email, original.Id);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(' LEAD-RESET@example.com ');
        System.assert(sent.success);
        System.assertEquals(64, sent.requestId.length());
        System.assertEquals(original.Email, sender.email);
        System.assert(Pattern.matches('^[0-9]{6}$', sender.otp));
        Map<String, Object> input = payload(original.Email, sent.requestId, sender.otp);
        System.assert(call('verifyOtp', input).success);
        System.assert(call('reset', input).success);
        System.assertEquals(false, call('reset', input).success, 'A consumed code cannot be reused.');
        for (Lead record : [SELECT Enter_Password__c, Confirm_password__c FROM Lead WHERE Id IN :new Set<Id>{original.Id, additional.Id}]) {
            System.assertEquals(NEW_PASSWORD, record.Enter_Password__c);
            System.assertEquals(NEW_PASSWORD, record.Confirm_password__c);
        }
        System.assert(login(original.Email, NEW_PASSWORD));
        System.assertEquals(false, login(original.Email, OLD_PASSWORD));
        Test.stopTest();
    }

    @IsTest static void convertedAccountUsesCurrentContactEmail() {
        Lead original = lead('before-reset@example.com', null);
        Contact client = convert(original, null);
        update new Contact(Id = client.Id, Email = 'after-reset@example.com');
        CaptureMailer sender = useMailer();
        Test.startTest();
        System.assert(send(original.Email).success);
        System.assertEquals(0, sender.count, 'Converted Lead email is not a reset alias.');
        MobileForgotPasswordService.ResponseDTO sent = send('after-reset@example.com');
        System.assert(call('reset', payload('after-reset@example.com', sent.requestId, sender.otp)).success);
        System.assertEquals(NEW_PASSWORD, [SELECT Password__c FROM Contact WHERE Id = :client.Id].Password__c);
        System.assert(login('after-reset@example.com', NEW_PASSWORD));
        System.assertEquals(false, login('after-reset@example.com', OLD_PASSWORD));
        Test.stopTest();
    }

    @IsTest static void mixedProjectsAndMultipleContactsResetTogether() {
        Lead original = lead('mixed-reset@example.com', null);
        Lead convertedProject = lead(original.Email, original.Id);
        Lead openProject = lead(original.Email, original.Id);
        Contact first = convert(original, null);
        Contact second = convert(convertedProject, null);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(original.Email);
        System.assertEquals(1, sender.count);
        System.assert(call('reset', payload(original.Email, sent.requestId, sender.otp)).success);
        for (Contact record : [SELECT Password__c FROM Contact WHERE Id IN :new Set<Id>{first.Id, second.Id}]) {
            System.assertEquals(NEW_PASSWORD, record.Password__c);
        }
        System.assertEquals(NEW_PASSWORD, [SELECT Enter_Password__c FROM Lead WHERE Id = :openProject.Id].Enter_Password__c);
        System.assert(login(original.Email, NEW_PASSWORD));
        System.assertEquals(false, login(original.Email, OLD_PASSWORD), 'An additional Lead must not accept the old password.');
        Test.stopTest();
    }

    @IsTest static void oneConvertedAndOneUnconvertedProjectResetTogether() {
        Lead original = lead('two-stage-reset@example.com', null);
        Lead openProject = lead(original.Email, original.Id);
        Contact client = convert(original, null);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(original.Email);
        System.assertEquals(1, sender.count);
        System.assert(call('reset', payload(original.Email, sent.requestId, sender.otp)).success);
        System.assertEquals(NEW_PASSWORD, [SELECT Password__c FROM Contact WHERE Id = :client.Id].Password__c);
        System.assertEquals(NEW_PASSWORD, [SELECT Enter_Password__c FROM Lead WHERE Id = :openProject.Id].Enter_Password__c);
        Test.stopTest();
    }

    @IsTest static void twoConvertedProjectsWithSeparateContactsResetTogether() {
        Lead original = lead('two-converted-reset@example.com', null);
        Lead additional = lead(original.Email, original.Id);
        Contact first = convert(original, null);
        Contact second = convert(additional, null);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(original.Email);
        System.assertEquals(1, sender.count);
        System.assert(call('reset', payload(original.Email, sent.requestId, sender.otp)).success);
        for (Contact record : [SELECT Password__c FROM Contact WHERE Id IN :new Set<Id>{first.Id, second.Id}]) {
            System.assertEquals(NEW_PASSWORD, record.Password__c);
        }
        Test.stopTest();
    }

    @IsTest static void projectsSharingAContactAreOneCredentialScope() {
        Lead first = lead('shared-contact@example.com', null);
        Lead second = lead(first.Email, first.Id);
        Contact client = convert(first, null);
        convert(second, client.Id);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(first.Email);
        System.assertEquals(1, sender.count);
        System.assert(call('reset', payload(first.Email, sent.requestId, sender.otp)).success);
        System.assertEquals(NEW_PASSWORD, [SELECT Password__c FROM Contact WHERE Id = :client.Id].Password__c);
        Test.stopTest();
    }

    @IsTest static void standaloneContactCanReset() {
        Contact client = new Contact(LastName = 'Client', Email = 'contact-reset@example.com', Password__c = OLD_PASSWORD);
        insert client;
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(client.Email);
        System.assert(call('reset', payload(client.Email, sent.requestId, sender.otp)).success);
        System.assertEquals(NEW_PASSWORD, [SELECT Password__c FROM Contact WHERE Id = :client.Id].Password__c);
        Test.stopTest();
    }

    @IsTest static void unrelatedAccountsAreNotCombinedByEmail() {
        lead('ambiguous-reset@example.com', null);
        lead('ambiguous-reset@example.com', null);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO ambiguous = send('ambiguous-reset@example.com');
        MobileForgotPasswordService.ResponseDTO missing = send('missing-reset@example.com');
        System.assertEquals(true, ambiguous.success);
        System.assertEquals(missing.message, ambiguous.message);
        System.assertEquals(64, ambiguous.requestId.length());
        System.assertEquals(0, sender.count);
        System.assertEquals(0, [SELECT count() FROM Portal_Password_Reset__c]);
        System.assertEquals(false, call('reset', payload('ambiguous-reset@example.com', ambiguous.requestId, '123456')).success);
        Test.stopTest();
    }

    @IsTest static void unrelatedContactDoesNotJoinLeadByEmail() {
        lead('unrelated-reset@example.com', null);
        insert new Contact(LastName = 'Unrelated', Email = 'unrelated-reset@example.com', Password__c = OLD_PASSWORD);
        CaptureMailer sender = useMailer();
        Test.startTest();
        System.assert(send('unrelated-reset@example.com').success);
        System.assertEquals(0, sender.count);
        System.assertEquals(0, [SELECT count() FROM Portal_Password_Reset__c]);
        Test.stopTest();
    }

    @IsTest static void incorrectCodesLockAfterFiveAttempts() {
        Lead original = lead('attempts-reset@example.com', null);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(original.Email);
        String wrong = sender.otp == '123456' ? '654321' : '123456';
        for (Integer attempt = 0; attempt < 5; attempt++) {
            System.assertEquals(false, call('verifyOtp', payload(original.Email, sent.requestId, wrong)).success);
        }
        System.assertEquals(false, call('reset', payload(original.Email, sent.requestId, sender.otp)).success);
        System.assertEquals(5, [SELECT Attempts__c FROM Portal_Password_Reset__c LIMIT 1].Attempts__c);
        System.assertEquals(OLD_PASSWORD, [SELECT Enter_Password__c FROM Lead WHERE Id = :original.Id].Enter_Password__c);
        Test.stopTest();
    }

    @IsTest static void expiredCodeCannotVerifyOrReset() {
        Lead original = lead('expired-reset@example.com', null);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(original.Email);
        Portal_Password_Reset__c state = [SELECT Id FROM Portal_Password_Reset__c LIMIT 1];
        state.Expires_At__c = Datetime.now().addSeconds(-1);
        update state;
        Map<String, Object> input = payload(original.Email, sent.requestId, sender.otp);
        System.assertEquals(false, call('verifyOtp', input).success);
        System.assertEquals(false, call('reset', input).success);
        Test.stopTest();
    }

    @IsTest static void resendReplacesRequestAndHonorsCooldown() {
        Lead original = lead('resend-reset@example.com', null);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO first = send(original.Email);
        String oldCode = sender.otp;
        send(original.Email);
        System.assertEquals(1, sender.count);
        Portal_Password_Reset__c state = [SELECT Id FROM Portal_Password_Reset__c LIMIT 1];
        state.Sent_At__c = Datetime.now().addSeconds(-61);
        update state;
        MobileForgotPasswordService.ResponseDTO second = send(original.Email);
        System.assertEquals(2, sender.count);
        System.assertNotEquals(first.requestId, second.requestId);
        System.assertEquals(false, call('reset', payload(original.Email, first.requestId, oldCode)).success);
        System.assert(call('reset', payload(original.Email, second.requestId, sender.otp)).success);
        Test.stopTest();
    }

    @IsTest static void requestCannotBeUsedForAnotherEmailOrChangedAccount() {
        Lead original = lead('bound-reset@example.com', null);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(original.Email);
        System.assertEquals(false, call('reset', payload('different@example.com', sent.requestId, sender.otp)).success);
        lead(original.Email, original.Id);
        System.assertEquals(false, call('reset', payload(original.Email, sent.requestId, sender.otp)).success,
            'New project membership requires a fresh code.');
        System.assertEquals(OLD_PASSWORD, [SELECT Enter_Password__c FROM Lead WHERE Id = :original.Id].Enter_Password__c);
        Test.stopTest();
    }

    @IsTest static void invalidPasswordDoesNotConsumeValidCode() {
        Lead original = lead('validation-reset@example.com', null);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(original.Email);
        Map<String, Object> input = payload(original.Email, sent.requestId, sender.otp);
        input.put('newPassword', 'short');
        System.assertEquals(false, call('reset', input).success);
        input.put('newPassword', ' ' + NEW_PASSWORD);
        System.assertEquals(false, call('reset', input).success);
        input.put('newPassword', NEW_PASSWORD);
        System.assert(call('reset', input).success);
        Test.stopTest();
    }

    @IsTest static void deliveryFailureRollsBackResetState() {
        Lead original = lead('mail-failure@example.com', null);
        CaptureMailer sender = useMailer();
        sender.fail = true;
        Test.startTest();
        System.assertEquals(false, send(original.Email).success);
        System.assertEquals(0, [SELECT count() FROM Portal_Password_Reset__c]);
        Test.stopTest();
    }

    @IsTest static void malformedRequestsFailClosed() {
        Test.startTest();
        System.assertEquals(false, send('invalid-email').success);
        System.assertEquals(false, call('unknown', new Map<String, Object>()).success);
        System.assertEquals(false, call('reset', payload('valid@example.com', '', '123456')).success);
        RestContext.request.requestBody = Blob.valueOf('not-json');
        System.assertEquals(false, MobileForgotPasswordService.handleRequest().success);
        Test.stopTest();
    }

    private static Boolean clientLogin(String email, String password) {
        RestContext.request = new RestRequest();
        RestContext.request.requestURI = '/services/apexrest/mobileLogin';
        RestContext.request.httpMethod = 'POST';
        RestContext.request.requestBody = Blob.valueOf(JSON.serialize(
            new Map<String, Object>{ 'username' => email, 'password' => password }));
        RestContext.response = new RestResponse();
        return MobileLoginService.login().success;
    }

    @IsTest static void caseOnlyResetInvalidatesOldPasswordOnBothLoginPaths() {
        Lead original = lead('case-reset@example.com', null);
        lead(original.Email, original.Id);
        convert(original, null);
        CaptureMailer sender = useMailer();
        Test.startTest();
        MobileForgotPasswordService.ResponseDTO sent = send(original.Email);
        Map<String, Object> input = payload(original.Email, sent.requestId, sender.otp);
        String replacement = 'eXample123!';
        input.put('newPassword', replacement);
        System.assert(call('reset', input).success);
        System.assert(login(original.Email, replacement));
        System.assertEquals(false, login(original.Email, OLD_PASSWORD));
        System.assert(clientLogin(original.Email, replacement));
        System.assertEquals(false, clientLogin(original.Email, OLD_PASSWORD));
        Test.stopTest();
    }

    @IsTest static void conversionDuringResetRequiresAnotherCode() {
        Lead original = lead('conversion-reset@example.com', null);
        CaptureMailer sender = useMailer();
        MobileForgotPasswordService.ResponseDTO sent = send(original.Email);
        convert(original, null);
        Test.startTest();
        System.assertEquals(false, call('reset', payload(original.Email, sent.requestId, sender.otp)).success);
        Test.stopTest();
    }

}
