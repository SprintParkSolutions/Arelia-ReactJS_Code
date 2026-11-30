trigger CaseTrigger on Case (before insert, after insert, after update) {
    if (Trigger.isBefore && Trigger.isInsert) {
        CaseCreationEmailHandler.linkSupervisorUser(Trigger.new);
    }

    if (Trigger.isAfter && Trigger.isInsert && !System.isFuture()) {
        CaseCreationEmailHandler.sendProjectEmails(Trigger.newMap.keySet());
    }

    if (Trigger.isAfter && Trigger.isUpdate && !System.isFuture()) {
        Set<Id> closedCaseIds = new Set<Id>();
        for (Case currentCase : Trigger.new) {
            Case previousCase = Trigger.oldMap.get(currentCase.Id);
            if (currentCase.IsClosed && !previousCase.IsClosed) {
                closedCaseIds.add(currentCase.Id);
            }
        }

        if (!closedCaseIds.isEmpty()) {
            CaseCreationEmailHandler.sendClosureEmails(closedCaseIds);
        }
    }
}
