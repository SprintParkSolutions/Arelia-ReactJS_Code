import { buildSupportCaseOptions, findCaseProject, findSupportCaseOption, type SupportCaseOption } from "../utils/supportCaseProjects";
import { ProjectCompletionConfetti } from "../components/ProjectCompletionConfetti";
import { claimProjectCompletion, projectCompletionMessage, normalizeProjectCompletionNotification } from "../utils/projectCompletion";
import { getPaymentReminder, paymentReminderDate } from "../utils/paymentReminders";
import { PaymentTermsPanel } from "../components/payment/PaymentTermsPanel";
import { PendingApprovals } from "../components/approvals/PendingApprovals";
import { buildPendingApprovals, type PendingItem } from "../components/approvals/pendingApprovalItems";
import { ProjectStagePath } from "../components/ProjectStagePath";
import { getProjectStage } from "../components/projectStages";
import { ProjectJourney } from "../components/ProjectJourney";
import { buildProjectJourneys } from "../components/projectJourneyData";
import { ProjectTrackingNavigation } from "../components/ProjectTrackingNavigation";
import { useAgreementNotifications } from "../components/approvals/useAgreementNotifications";
import { ProjectPaymentTermsApprovals } from "../components/approvals/ProjectPaymentTermsApprovals";
import { usePaymentReview } from "../components/approvals/usePaymentReview";
import { PAYMENT_APPROVAL_CONFIRMATION_PREFIX, usePaymentNotifications } from "../components/approvals/usePaymentNotifications";
import { ProjectBudgetReviewApprovals } from "../components/approvals/ProjectBudgetReviewApprovals";
import { useBudgetReview } from "../components/approvals/useBudgetReview";
import { useBudgetNotifications } from "../components/approvals/useBudgetNotifications";
import { ProjectProformaApprovals } from "../components/approvals/ProjectProformaApprovals";
import { useProformaApprovals } from "../components/approvals/useProformaApprovals";
import { useProformaNotifications } from "../components/approvals/useProformaNotifications";
import { ProjectDesignApprovals } from "../components/approvals/ProjectDesignApprovals";
import { useDesignApprovals } from "../components/approvals/useDesignApprovals";
import { useDesignNotifications } from "../components/approvals/useDesignNotifications";
import { ApprovalNavigation } from "../components/approvals/ApprovalNavigation";
import type { ApprovalCategory } from "../components/approvals/approvalCategories";
import { ReviewApprovals } from "../components/approvals/ReviewApprovals";
import { ProjectSiteVisitCarousel } from "../components/siteVisit/ProjectSiteVisitCarousel";
import { useProjectSiteVisits } from "../components/siteVisit/useProjectSiteVisits";
import { useProjectSiteVisitNotifications } from "../components/siteVisit/useSiteVisitNotifications";
import { AnimatePresence, motion } from "framer-motion";
import {
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  useMemo,
  type ReactNode,
  type SubmitEvent,
} from "react";
import {
  FiArrowRight,
  FiBell,
  FiBriefcase,
  FiCalendar,
  FiCheckCircle,
  FiChevronDown,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiCheck,
  FiCreditCard,
  FiDownload,
  FiDroplet,
  FiEdit3,
  FiFileText,
  FiGrid,
  FiHeadphones,
  FiHome,
  FiImage,
  FiInfo,
  FiLayers,
  FiLogOut,
  FiMail,
  FiMenu,
  FiPhone,
  FiSearch,
  FiTool,
  FiTrash2,
  FiUserCheck,
  FiX,
  FiZap,
} from "react-icons/fi";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { dashboardSectionPath, readDashboardSection } from "../utils/dashboardSection";
import { LogoutModal } from "../components/auth/LogoutModal";
import { ProjectDetailsPanel } from "../components/projectDetails/ProjectDetailsPanel";
import { useSupervisorNotifications } from "../components/projectDetails/useSupervisorNotifications";
import { useSupervisor } from "../components/projectDetails/useSupervisor";
import { ProjectSupervisorsPanel } from "../components/projectDetails/ProjectSupervisorsPanel";
import { useApprovalProjects } from "../components/projectDetails/useApprovalStatus";
import { useProjectReminder, useProjectApprovalNotifications, useProjectConversionNotifications } from "../components/projectDetails/useProjectReminder";
import { useProjectDetails } from "../components/projectDetails/useProjectDetails";
import { dashboardTabs, isProjectTrackingTab, type DashboardTabId } from "../constants/dashboardTabs";
import { useAuth } from "../context/AuthContext";
import {
  createSupportCase,
  getClientPortalDetails,
  getPaymentTerms,
  getProjectByContact,
  getProjectFiles,
  getProjectStatus,
  getSupportCases,
  getVendorTasks,
  type ClientPortalResponse,
  type ContactProjectLookup,
  type PaymentTerm,
  type ProjectFile,
  type ProjectImage,
  type ProjectStatusRecord,
  type ProjectVendor,
  type ProjectVendorTask,
  type ProjectVendorTasksResponse,
  type SupportCaseRecord,
} from "../services/salesforceApi";
import {
  annotateNotificationWithProject,
  type CustomerNotificationEntry,
} from "../utils/customerNotifications";
import "./DashboardPage.css";
import "./ProjectStatus.css";
import "./DocumentsReports.css";
import "./ExploreProject.css";
import "./SupportCases.css";
import "./Notifications.css";
import "./VendorTasks.css";

const staggerTransition = {
  staggerChildren: 0.08,
  delayChildren: 0.06,
};

const fadeUpItem = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0 },
};

// Centered placeholder shown when a tab has no data to display yet.
function projectStatusUpdateMessage(status: string) {
  if (status.trim().toLowerCase() === "in progress") {
    return "Your project is now in progress. Follow updates in Project Status.";
  }
  return `Your project status is now “${status}”.`;
}

function vendorAssignmentUpdateMessage(category: string, status: string) {
  if (status.trim().toLowerCase().replace(/[-\s]+/g, " ") === "in progress") {
    return `${category} work is underway. Follow updates in Vendor Tasks.`;
  }
  return `There's an update to your ${category} work. The status is now “${status}”.`;
}

function vendorTaskUpdateMessage(category: string, task: string, status: string) {
  const normalized = status.trim().toLowerCase().replace(/[-\s]+/g, " ");
  if (normalized === "in progress") {
    return `The ${category} team has started work on “${task}”. Follow updates in Vendor Tasks.`;
  }
  if (normalized === "completed") {
    return `The ${category} team has completed “${task}”.`;
  }
  return `The status of “${task}” under ${category} is now “${status}”.`;
}

function vendorProgressUpdateMessage(category: string, completion: number, taskUpdates: string[]) {
  const progress = completion >= 100
    ? `${category} work is complete.`
    : `${category} work is now ${completion}% complete.`;
  return [...taskUpdates, progress].join(" ");
}

function caseClosedMessage(subject: string) {
  return `Your support case "${subject}" has been resolved and closed.`;
}

function caseInProgressMessage(subject: string) {
  return `The Arelia team is now working on your support case "${subject}." We'll keep you updated on its progress.`;
}

function caseStatusUpdateMessage(subject: string, status: string) {
  switch (slugifyStatus(status.trim())) {
    case "in-progress":
      return caseInProgressMessage(subject);
    case "escalated":
      return `The Arelia team is giving your support case "${subject}" additional attention. We'll keep you updated.`;
    default:
      return undefined;
  }
}

const CASE_FOLLOW_UP_MESSAGE = "The Arelia team will contact you within 24 hours.";

function renderNotificationMessage(notification: PortalNotification) {
  if (notification.type === "cases") {
    const raisedMessage = /^(Your case "[\s\S]+" was successfully raised\.)(?: The Arelia team will contact you within 48 hours\.)?$/.exec(notification.message);
    if (raisedMessage) {
      return `${raisedMessage[1]} ${CASE_FOLLOW_UP_MESSAGE}`;
    }
    const legacyStatus = /^(\[[^\r\n]*?\]\s+)?Case "([\s\S]+)" status changed from "[^"]*" to "(Closed|Resolved|In Progress|Escalated)"\.$/i.exec(notification.message);
    if (legacyStatus) {
      const [, prefix, subject, status] = legacyStatus;
      const message = caseStatusUpdateMessage(subject, status) ?? caseClosedMessage(subject);
      return (prefix || "") + message;
    }
  }
  if (notification.type === "vendor") {
    const previousProgress = /^(\[[^\r\n]*?\]\s+)?(.+?) status changed from (?:Not started|In progress|Completed) to (?:Not started|In progress|Completed) \(\d+% to (\d+)%\)\.(?: Updated tasks?: (.+)\.)?$/.exec(notification.message);
    if (previousProgress) {
      const [, prefix, category, completion, details] = previousProgress;
      const updates = details
        ? [...details.matchAll(/"(.*?)" \(([^()]*)\)(?:; |$)/g)].map(([, task, status]) => vendorTaskUpdateMessage(category, task, status))
        : [];
      if (!details || updates.length > 0) {
        return (prefix || "") + vendorProgressUpdateMessage(category, Number(completion), updates);
      }
    }
    const previousTaskWording = /^(\[[^\r\n]*?\]\s+)?(.+?) task "(.*)" changed from ".*" to "(.*)"\.$/.exec(notification.message);
    if (previousTaskWording) {
      const [, prefix, category, task, status] = previousTaskWording;
      return (prefix || "") + vendorTaskUpdateMessage(category, task, status);
    }
    const previousWording = /^(\[[^\r\n]*?\]\s+)?(.+?) assignment status changed from ".*" to "(.*)"\.$/.exec(notification.message);
    if (previousWording) {
      return (previousWording[1] || "") + vendorAssignmentUpdateMessage(previousWording[2], previousWording[3]);
    }
  }
  if (!notification.id.startsWith(PAYMENT_APPROVAL_CONFIRMATION_PREFIX)) {
    const previousWording = notification.type === "status"
      ? /^(\[[^\r\n]*?\]\s+)?Project status changed from ".*" to "(.*)"\.$/.exec(notification.message)
      : null;
    return previousWording
      ? (previousWording[1] || "") + projectStatusUpdateMessage(previousWording[2])
      : notification.message;
  }
  const [before, after] = notification.message.split("Client Agreement");
  return <>{before}<strong>Client Agreement</strong>{after}</>;
}

function GlassEmptyState({ message }: { message: string }) {
  return <div className="dashboardEmptyState">{message}</div>;
}

function ProjectTrackingEmptyState({ message }: { message: string }) {
  return (
    <div className="dashboardProjectTrackingEmpty" role="status">
      <FiClock aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

// Derives up to two uppercase initials from a client's full name for avatar badges.
function getInitials(fullName?: string | null) {
  const parts = fullName?.trim().split(/\s+/).filter(Boolean) || [];
  if (!parts.length) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}


// Picks an icon representing a vendor's trade from its free-text category label.
function VendorCategoryIcon({ category }: { category?: string }) {
  const normalized = (category || "").toLowerCase();
  if (normalized.includes("electric")) return <FiZap />;
  if (normalized.includes("plumb") || normalized.includes("sanitary"))
    return <FiDroplet />;
  if (normalized.includes("carpentry") || normalized.includes("wood"))
    return <FiTool />;
  if (normalized.includes("paint")) return <FiEdit3 />;
  if (normalized.includes("floor") || normalized.includes("til"))
    return <FiGrid />;
  if (normalized.includes("ceiling") || normalized.includes("pop"))
    return <FiLayers />;
  return <FiBriefcase />;
}

// Normalizes a vendor task status into a CSS-safe modifier key (e.g. "In Progress" -> "in-progress").
function formatTaskStatusKey(status?: string) {
  return (status || "pending").toLowerCase().replace(/\s+/g, "-");
}

// Determines whether a file's type should render in the image gallery vs the document list.
function isImageFileType(fileType?: string) {
  if (!fileType) return false;
  const normalized = fileType.trim().toUpperCase();
  return ["PNG", "JPG", "JPEG", "WEBP", "GIF", "BMP"].includes(normalized);
}

function isVideoFileType(fileType?: string) {
  if (!fileType) return false;
  const normalized = fileType.trim().toUpperCase();
  return ["MP4", "MOV", "AVI", "WEBM", "M4V"].includes(normalized);
}

// Builds the "type • size" caption shown under a document card, falling back to formatFileMeta.
function formatReadableFileMeta(file: ProjectFile) {
  const legacyMeta = formatFileMeta(file);
  const parts: string[] = [];
  if (file.fileType) parts.push(file.fileType);
  if (file.fileSize && file.fileSize > 0) {
    const sizeInMb = file.fileSize / (1024 * 1024);
    parts.push(
      sizeInMb >= 1
        ? `${sizeInMb.toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.fileSize / 1024))} KB`,
    );
  }
  if (!parts.length) return legacyMeta;
  return parts.length > 0 ? parts.join(" • ") : "Secure project file";
}

// Original "type • size" caption formatter, kept as formatReadableFileMeta's fallback.
function formatFileMeta(file: ProjectFile) {
  const parts: string[] = [];
  if (file.fileType) parts.push(file.fileType);
  if (file.fileSize && file.fileSize > 0) {
    const sizeInMb = file.fileSize / (1024 * 1024);
    parts.push(
      sizeInMb >= 1
        ? `${sizeInMb.toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.fileSize / 1024))} KB`,
    );
  }
  return parts.join(" • ") || "Secure project file";
}

type PortalNotificationType = | "siteVisit"
  | "supervisor"
  | "approvals"
  | "projectDetails"
  | "status"
  | "vendor"
  | "payment"
  | "paymentDue"
  | "documents"
  | "cases";

type PortalNotification = {
  id: string;
  type: PortalNotificationType;
  message: string;
  timestamp: number;
  read: boolean;
  siteVisitLeadId?: string;
  documentUrl?: string;
  designId?: string;
  invoiceId?: string;
  budgetOpportunityId?: string;
  paymentOpportunityId?: string;
  caseId?: string;
  projectId?: string;
  projectName?: string;
};

type NotificationDocument = {
  key: string;
  title: string;
  downloadUrl: string;
};

type NotificationSnapshot = {
  projectStatus?: string;
  completionPercentage?: number;
  vendors: Record<string, number>;
  vendorCategories: Record<string, string>;
  vendorStatuses: Record<string, string>;
  vendorTasks: Record<string, { vendorName: string; taskName: string; status?: string }>;
  paymentTerms: Record<string, boolean>;
  documents: NotificationDocument[];
};

type NotificationVisibilityFilter = "unread" | "all";

const NOTIFICATION_POLL_INTERVAL_MS = 60 * 1000;
const MAX_STORED_NOTIFICATIONS = 30;
const NOTIFICATIONS_PER_PAGE = 5;
const SUPPORT_CASE_PROJECT_MAP_STORAGE_PREFIX = "supportCaseProjectMap";

// Builds the per-contact-per-project localStorage keys used to persist the
// last-seen snapshot (for diffing) and the notification list itself. Scoping
// by project keeps a multi-project contact's notifications from bleeding
// between projects when they switch.
function getNotificationStorageKeys(contactId: string, projectId: string) {
  return {
    snapshot: `portalNotifSnapshot:${contactId}:${projectId}`,
    list: `portalNotifications:${contactId}:${projectId}`,
  };
}

function getCustomerNotificationStorageKeys(contactId: string) {
  return {
    list: `portalNotifications:${contactId}:all`,
  };
}

const SELECTED_PROJECT_STORAGE_PREFIX = "dashboardSelectedProjectId";

// Reads the last project a contact had selected, so a reload doesn't silently
// snap the dashboard back to their first project.
function readStoredSelectedProjectId(contactId: string): string | null {
  try {
    return window.localStorage.getItem(
      `${SELECTED_PROJECT_STORAGE_PREFIX}:${contactId}`,
    );
  } catch {
    return null;
  }
}

function writeStoredSelectedProjectId(
  contactId: string,
  projectId: string | null,
) {
  try {
    const key = `${SELECTED_PROJECT_STORAGE_PREFIX}:${contactId}`;
    if (projectId) window.localStorage.setItem(key, projectId);
    else window.localStorage.removeItem(key);
  } catch {
    /* ignore storage errors (private browsing, quota, etc.) */
  }
}

// Reads the last-seen notification snapshot for a contact, if any.
function readNotificationSnapshot(key: string): NotificationSnapshot | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as NotificationSnapshot) : null;
  } catch {
    return null;
  }
}

// Persists the latest notification snapshot so the next poll can diff against it.
function writeNotificationSnapshot(
  key: string,
  snapshot: NotificationSnapshot,
) {
  window.localStorage.setItem(key, JSON.stringify(snapshot));
}

// Reads a contact's stored notification list from localStorage.
function readStoredNotifications(key: string): PortalNotification[] {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as PortalNotification[]).map(normalizeProjectCompletionNotification) : [];
  } catch {
    return [];
  }
}

// Persists a contact's notification list, capped to MAX_STORED_NOTIFICATIONS.
function writeStoredNotifications(
  key: string,
  notifications: PortalNotification[],
) {
  window.localStorage.setItem(
    key,
    JSON.stringify(notifications.slice(0, MAX_STORED_NOTIFICATIONS)),
  );
}

// Flattens the current project/vendor/payment/document state into a
// comparable snapshot; diffNotificationSnapshots compares two of these to
// decide which notifications to raise on the next poll.
function buildNotificationSnapshot(
  project: ProjectStatusRecord | undefined,
  vendorTasksByVendor: Record<string, ProjectVendorTask[]>,
  terms: PaymentTerm[],
  files: ProjectFile[],
): NotificationSnapshot {
  const vendors: Record<string, number> = {};
  const vendorCategories: Record<string, string> = {};
  const vendorStatuses: Record<string, string> = {};
  project?.vendors.forEach((vendor) => {
    vendors[vendor.vendorName] = Math.round(vendor.completionPercentage || 0);
    if (vendor.vendorCategory)
      vendorCategories[vendor.vendorName] = vendor.vendorCategory;
    if (vendor.status) vendorStatuses[vendor.vendorName] = vendor.status;
  });

  const vendorTasks: Record<
    string,
    { vendorName: string; taskName: string; status?: string }
  > = {};
  Object.entries(vendorTasksByVendor).forEach(([vendorName, tasks]) => {
    tasks.forEach((task) => {
      const taskKey = `${vendorName}::${task.taskName}`;
      vendorTasks[taskKey] = {
        vendorName,
        taskName: task.taskName,
        status: task.status,
      };
    });
  });

  const paymentTerms: Record<string, boolean> = {};
  terms.forEach((term) => {
    const key = term.label || term.name;
    if (key) paymentTerms[key] = Boolean(term.paymentReceived);
  });

  const documents: NotificationDocument[] = files
    .map((file) => {
      const key = file.documentId || file.title;
      if (!key) return undefined;
      return { key, title: file.title, downloadUrl: file.downloadUrl };
    })
    .filter(Boolean) as NotificationDocument[];

  return {
    projectStatus: project?.projectStatus,
    completionPercentage:
      project?.completionPercentage != null
        ? Math.round(project.completionPercentage)
        : undefined,
    vendors,
    vendorCategories,
    vendorStatuses,
    vendorTasks,
    paymentTerms,
    documents,
  };
}

// Unions two document lists by key, keeping every previously-seen document
// even if this poll's fetch didn't return it, so it can never look "new" again.
function mergeNotificationDocuments(
  previous: NotificationDocument[],
  fresh: NotificationDocument[],
): NotificationDocument[] {
  const byKey = new Map(previous.map((doc) => [doc.key, doc]));
  fresh.forEach((doc) => byKey.set(doc.key, doc));
  return Array.from(byKey.values());
}

type NotificationEntry = CustomerNotificationEntry & {
  projectId?: string;
  projectName?: string;
};

// Compares two notification snapshots and produces one notification entry
// per meaningful change: progress/status updates, vendor progress, payments
// received, and new documents.
function diffNotificationSnapshots(
  previous: NotificationSnapshot,
  next: NotificationSnapshot,
  projectName?: string,
): NotificationEntry[] {
  const entries: NotificationEntry[] = [];

  if (
    next.completionPercentage != null &&
    previous.completionPercentage != null &&
    next.completionPercentage !== previous.completionPercentage
  ) {
    entries.push({
      type: "status",
      message: `Project progress updated from ${previous.completionPercentage}% to ${next.completionPercentage}%.`,
    });
  }

  if (
    next.projectStatus &&
    previous.projectStatus &&
    next.projectStatus !== previous.projectStatus
  ) {
    entries.push({
      type: "status",
      message: projectStatusUpdateMessage(next.projectStatus),
    });
  }

  Object.entries(next.vendors).forEach(([vendorName, completion]) => {
    const prevCompletion = previous.vendors[vendorName];
    if (prevCompletion == null || prevCompletion === completion) return;
    const displayLabel =
      (next.vendorCategories ?? {})[vendorName] || vendorName;
    const changedTasks = Object.entries(next.vendorTasks)
      .filter(([taskKey, task]) => {
        const previousTask = previous.vendorTasks[taskKey];
        return (
          task.vendorName === vendorName &&
          previousTask &&
          task.status &&
          previousTask.status !== task.status
        );
      })
      .map(([, task]) => vendorTaskUpdateMessage(displayLabel, task.taskName, task.status!));
    entries.push({
      type: "vendor",
      message: vendorProgressUpdateMessage(displayLabel, completion, changedTasks),
    });
  });

  Object.entries(next.vendorStatuses).forEach(([vendorName, status]) => {
    const previousStatus = previous.vendorStatuses[vendorName];
    if (!status || previousStatus == null || previousStatus === status) return;
    const displayLabel =
      (next.vendorCategories ?? {})[vendorName] || vendorName;
    entries.push({
      type: "vendor",
      message: vendorAssignmentUpdateMessage(displayLabel, status),
    });
  });

  Object.entries(next.vendorTasks).forEach(([taskKey, taskInfo]) => {
    const previousTask = previous.vendorTasks[taskKey];
    if (!previousTask) return;
    if (!taskInfo.status || previousTask.status === taskInfo.status) return;
    const displayLabel =
      (next.vendorCategories ?? {})[taskInfo.vendorName] || taskInfo.vendorName;
    entries.push({
      type: "vendor",
      message: vendorTaskUpdateMessage(displayLabel, taskInfo.taskName, taskInfo.status),
    });
  });

  Object.entries(next.paymentTerms).forEach(([label, received]) => {
    const prevReceived = previous.paymentTerms[label];
    if (prevReceived === undefined || prevReceived === received || !received)
      return;
    entries.push({
      type: "payment",
      message: `Payment received for "${label}".`,
    });
  });

  const previousDocKeys = new Set(previous.documents.map((doc) => doc.key));
  const newDocs = next.documents.filter((doc) => !previousDocKeys.has(doc.key));
  if (newDocs.length === 1) {
    entries.push({
      type: "documents",
      message: `"${newDocs[0].title}" was added to Documents & Reports.`,
      documentUrl: newDocs[0].downloadUrl,
    });
  } else if (newDocs.length > 1) {
    entries.push({
      type: "documents",
      message: `${newDocs.length} new files were added to Documents & Reports: ${newDocs
        .map((doc) => doc.title)
        .join(", ")}.`,
    });
  }

  return entries.map((entry) =>
    annotateNotificationWithProject(entry, projectName),
  );
}

// Formats a timestamp as "Just now" / "Xm ago" / "Xh ago" / "Xd ago" for the notification list.
function formatRelativeTime(timestamp: number) {
  const diffMin = Math.round((Date.now() - timestamp) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  return `${diffDay}d ago`;
}

// Formats a timestamp into the local date string (e.g. "02 Jul 2026").
function formatTimestamp(timestamp: number) {
  try {
    return formatDate(new Date(timestamp).toISOString()) || undefined;
  } catch {
    return undefined;
  }
}

function readSupportCaseProjectMap(contactId: string) {
  try {
    const raw = window.localStorage.getItem(
      `${SUPPORT_CASE_PROJECT_MAP_STORAGE_PREFIX}:${contactId}`,
    );
    return raw
      ? (JSON.parse(raw) as Record<
          string,
          { projectId?: string; projectName?: string }
        >)
      : {};
  } catch {
    return {};
  }
}

function writeSupportCaseProjectMap(
  contactId: string,
  map: Record<string, { projectId?: string; projectName?: string }>,
) {
  try {
    window.localStorage.setItem(
      `${SUPPORT_CASE_PROJECT_MAP_STORAGE_PREFIX}:${contactId}`,
      JSON.stringify(map),
    );
  } catch {
    /* ignore storage errors */
  }
}

function formatNotificationCount(count: number) {
  if (count <= 0) return null;
  return count > 99 ? "99+" : String(count);
}

// Bell trigger + dropdown panel listing notifications, with mark-all-read and clear-all actions.
function NotificationBell({
  notifications,
  isOpen,
  onToggle,
  onClose,
  onNotificationClick,
  onMarkAllRead,
  onDeleteNotification,
  wrapperClassName = "dashboardWorkspace__notifications",
}: {
  notifications: PortalNotification[];
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onNotificationClick: (notification: PortalNotification) => void;
  onMarkAllRead: () => void;
  onDeleteNotification?: (id: string) => void;
  wrapperClassName?: string;
}) {
  const [activeFilter, setActiveFilter] =
    useState<NotificationVisibilityFilter>("unread");
  const unreadCount = notifications.filter(
    (notification) => !notification.read,
  ).length;
  const filteredNotifications =
    activeFilter === "unread"
      ? notifications.filter((notification) => !notification.read)
      : notifications;
  const hasUnreadNotifications = unreadCount > 0;
  const emptyMessage =
    activeFilter === "unread"
      ? "No unread notifications right now."
      : "You're all caught up.";

  return (
    <div className={wrapperClassName}>
      <button
        type="button"
        className="dashboardWorkspace__notificationsTrigger"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-label="Notifications"
      >
        <FiBell aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="dashboardWorkspace__notificationsBadge">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      <AnimatePresence>
        {isOpen ? (
          <>
            <motion.div
              className="dashboardWorkspace__accountBackdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
            />
            <motion.div
              className="dashboardWorkspace__notificationsMenu"
              role="menu"
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="dashboardWorkspace__notificationsHeader">
                <strong>Notifications</strong>
                {notifications.length > 0 ? (
                  <div className="dashboardWorkspace__notificationsActions">
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        className="dashboardWorkspace__notificationsMarkAll"
                        onClick={onMarkAllRead}
                      >
                        Mark all read
                      </button>
                    ) : null}
                    {onDeleteNotification ? null : null}
                  </div>
                ) : null}
              </div>

              {notifications.length > 0 ? (
                <div className="dashboardNotificationsFilter">
                  <button
                    type="button"
                    className={`dashboardNotificationsFilter__chip${
                      activeFilter === "unread" ? " is-active" : ""
                    }`}
                    onClick={() => setActiveFilter("unread")}
                  >
                    Unread
                    {hasUnreadNotifications ? (
                      <span className="dashboardNotificationsFilter__count">
                        {unreadCount}
                      </span>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    className={`dashboardNotificationsFilter__chip${
                      activeFilter === "all" ? " is-active" : ""
                    }`}
                    onClick={() => setActiveFilter("all")}
                  >
                    All notifications
                    <span className="dashboardNotificationsFilter__count">
                      {notifications.length}
                    </span>
                  </button>
                </div>
              ) : null}

              {filteredNotifications.length === 0 ? (
                <p className="dashboardWorkspace__notificationsEmpty">
                  {emptyMessage}
                </p>
              ) : (
                <ul className="dashboardWorkspace__notificationsList">
                  {filteredNotifications.map((notification) => (
                      <li key={notification.id} className="dashboardWorkspace__notificationRow">
                        <button
                          type="button"
                          className={`dashboardWorkspace__notificationItem${
                            notification.read ? "" : " is-unread"
                          }`}
                          onClick={() => onNotificationClick(notification)}
                        >
                          <span
                            className="dashboardWorkspace__notificationIcon"
                            aria-hidden="true"
                          >
                            <NotificationTypeIcon type={notification.type} />
                          </span>
                          <span className="dashboardWorkspace__notificationCopy">
                            <span>{renderNotificationMessage(notification)}</span>
                            <small>
                              {formatRelativeTime(notification.timestamp)}
                              {" \u00B7 "}
                              {formatTimestamp(notification.timestamp)}
                            </small>
                          </span>
                        </button>
                        {onDeleteNotification ? (
                          <button
                            type="button"
                            className="dashboardWorkspace__notificationDelete"
                            aria-label="Delete notification"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteNotification(notification.id);
                            }}
                          />
                        ) : null}
                      </li>
                    ))}
                </ul>
              )}
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

// Picks the icon shown next to a notification based on its type.
function NotificationTypeIcon({ type }: { type: PortalNotificationType }) {
  if (type === "supervisor") return <FiUserCheck />;
  if (type === "approvals") return <FiCheckCircle />;
  if (type === "vendor") return <FiBriefcase />;
  if (type === "payment") return <FiCreditCard />;
  if (type === "paymentDue") return <FiClock />;
  if (type === "documents") return <FiFileText />;
  if (type === "cases") return <FiHeadphones />;
  return <FiCalendar />;
}

// Avatar trigger + dropdown with client name/email and a logout action.
function AccountMenu({
  isOpen,
  onToggle,
  onClose,
  clientName,
  clientEmail,
  clientPhone,
  onLogoutRequest,
  wrapperClassName = "dashboardWorkspace__account",
}: {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  clientName?: string | null;
  clientEmail?: string | null;
  clientPhone?: string | null;
  onLogoutRequest: () => void;
  wrapperClassName?: string;
}) {
  const initials = getInitials(clientName);

  return (
    <div className={wrapperClassName}>
      <button
        type="button"
        className="dashboardWorkspace__accountTrigger"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-label="Account menu"
      >
        {initials}
      </button>

      <AnimatePresence>
        {isOpen ? (
          <>
            <motion.div
              className="dashboardWorkspace__accountBackdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
            />
            <motion.div
              className="dashboardWorkspace__accountMenu"
              role="menu"
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="dashboardWorkspace__accountInfo">
                <span
                  className="dashboardWorkspace__accountAvatar"
                  aria-hidden="true"
                >
                  {initials}
                </span>
                <div className="dashboardWorkspace__accountCopy">
                  <strong>{clientName || "Name unavailable"}</strong>
                  <span>{clientEmail || "Email unavailable"}</span>
                    <span>{clientPhone || "Phone unavailable"}</span>
                </div>
              </div>
              <button
                type="button"
                className="dashboardWorkspace__accountLogout"
                role="menuitem"
                onClick={onLogoutRequest}
              >
                <FiLogOut aria-hidden="true" />
                <span>Logout</span>
              </button>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

// Small icon + label/value tile used on the Profile & Overview tab.
function InfoCard({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value?: string | null;
}) {
  return (
    <motion.article
      className="dashboardInfoCard"
      variants={fadeUpItem}
      whileHover={{ y: -3, transition: { duration: 0.2 } }}
    >
      <div className="dashboardInfoCard__icon">{icon}</div>
      <div className="dashboardInfoCard__copy">
        <span className="dashboardInfoCard__label">{label}</span>
        <strong className="dashboardInfoCard__value">
          {value || "Not available"}
        </strong>
      </div>
    </motion.article>
  );
}

type QuickLinkTarget =
  | "profile"
  | "status"
  | "vendor"
  | "payment"
  | "documents"
  | "cases"
  | "notifications"
  | "approvals";

const quickLinkDirectory: Array<{
  target: QuickLinkTarget;
  icon: typeof FiCalendar;
  label: string;
  description: string;
}> = [
  {
    target: "profile",
    icon: FiUserCheck,
    label: "Profile & Overview",
    description: "Back to your account snapshot",
  },
  {
    target: "status",
    icon: FiCalendar,
    label: "Project Status",
    description: "Review phase progress and key milestones",
  },
  {
    target: "vendor",
    icon: FiBriefcase,
    label: "Vendor Tasks",
    description: "Track artisan and contractor progress",
  },
  {
    target: "approvals",
    icon: FiCheckCircle,
    label: "Review & Approvals",
    description: "Review project items awaiting approval",
  },
  {
    target: "payment",
    icon: FiCreditCard,
    label: "Payment Terms",
    description: "Review your milestone payment schedule",
  },
  {
    target: "documents",
    icon: FiFileText,
    label: "Documents & Reports",
    description: "Browse renders, floor plans, and files",
  },
  {
    target: "cases",
    icon: FiHeadphones,
    label: "Support Cases",
    description: "Track the status of requests you've raised",
  },
];

// Row of shortcut buttons to the other dashboard tabs, shown at the bottom of each tab (minus the current one).
function QuickLinks({
  exclude,
  onNavigate,
}: {
  exclude: QuickLinkTarget;
  onNavigate: (tab: QuickLinkTarget) => void;
}) {
  const gridLinks = quickLinkDirectory.filter(
    (link) => link.target !== exclude && link.target !== "profile" && (link.target !== "approvals" || exclude === "payment"),
  );
  const showProfileLink = exclude !== "profile" && exclude !== "payment";

  return (
    <div className="dashboardQuickLinksWrap">
      <div className="dashboardQuickLinks">
        {gridLinks.map(({ target, icon: Icon, label, description }) => (
          <motion.button
            key={target}
            type="button"
            className="dashboardQuickLinks__item"
            variants={fadeUpItem}
            whileHover={{ y: -2, transition: { duration: 0.2 } }}
            onClick={() => onNavigate(target)}
          >
            <span className="dashboardQuickLinks__icon" aria-hidden="true">
              <Icon />
            </span>
            <div className="dashboardQuickLinks__copy">
              <strong>{label}</strong>
              {exclude !== "payment" && <p>{description}</p>}
            </div>
            <FiArrowRight aria-hidden="true" />
          </motion.button>
        ))}
      </div>

      {showProfileLink ? (
        <motion.button
          type="button"
          className="dashboardQuickLinks__profileCta"
          variants={fadeUpItem}
          whileHover={{ y: -2, transition: { duration: 0.2 } }}
          onClick={() => onNavigate("profile")}
        >
          <span>View Profile &amp; Overview</span>
          <FiArrowRight aria-hidden="true" />
        </motion.button>
      ) : null}
    </div>
  );
}

// Project Status tab: phase timeline, completion percentage, and vendor summary for the active project.
function ExploreProject({
  exclude,
  onNavigate,
}: {
  exclude: "status" | "vendor" | "documents";
  onNavigate: (tab: QuickLinkTarget) => void;
}) {
  const headingId = `explore-project-${exclude}`;
  return (
    <section className="exploreProject" aria-labelledby={headingId}>
      <h3 id={headingId}>Explore Your Project</h3>
      <QuickLinks exclude={exclude} onNavigate={onNavigate} />
    </section>
  );
}

function getProjectProgress(percentage?: number) {
  return Math.min(100, Math.max(0, Math.round(percentage || 0)));
}

function ProjectStatusTab({
  contactId,
  projectId,
  projects,
  onNavigate,
}: {
  contactId: string;
  projectId?: string;
  projects: ProjectStatusRecord[];
  onNavigate: (tab: QuickLinkTarget) => void;
}) {
  const [statusData, setStatusData] = useState<ProjectStatusRecord | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadStatus() {
      setIsLoading(true);

      // The contact's full project list is already fetched once at the
      // dashboard level — match the selected project from it directly
      // rather than re-querying mobileProjectStatus, which doesn't
      // reliably filter by projectId and would otherwise always return
      // the same (first) project regardless of selection.
      const matched = projects.find(
        (project) => (project.id || project.projectName) === projectId,
      );
      if (matched) {
        setStatusData(matched);
        setIsLoading(false);
        return;
      }

      const res = await getProjectStatus(contactId, projectId);
      if (res?.success && res.projects.length > 0) {
        setStatusData(res.projects[0]);
      }
      setIsLoading(false);
    }
    void loadStatus();
  }, [contactId, projectId, projects]);

  if (isLoading)
    return <p className="dashboard-loading">Loading project status...</p>;
  if (!statusData)
    return <ProjectTrackingEmptyState message="Once your project is set up, you’ll be able to follow its progress here." />;

  const progress = getProjectProgress(statusData.completionPercentage);
  const totalProjectDays = getTotalProjectDays(
    statusData.startDate,
    statusData.endDate,
  );
  const remainingDaysLabel = getRemainingDaysLabel(
    statusData.endDate,
    progress >= 100,
  );

  const budget = statusData.budget == null
    ? "Not available"
    : `₹ ${statusData.budget.toLocaleString("en-IN")}`;
  const stage = getProjectStage(statusData.projectStatus).label;

  return (
    <motion.section
      className="projectStatus"
      aria-labelledby="project-status-heading"
      initial="hidden"
      animate="visible"
      variants={{ visible: staggerTransition }}
    >
      <header className="projectStatus__heading">
        <p className="projectStatus__breadcrumb">
          Project Tracking <FiChevronRight aria-hidden="true" /> Project Status
        </p>
        <h2 id="project-status-heading">Project Status</h2>
        <p>Track your project progress, key dates, budget, and important tasks at a glance.</p>
      </header>

      <div className="projectStatus__summary">
        <div className="projectStatus__project">
          <span className="projectStatus__icon"><FiHome aria-hidden="true" /></span>
          <div>
            <p>Project</p>
            <strong>{statusData.projectName}</strong>
            {statusData.projectType && <small>{statusData.projectType}</small>}
          </div>
        </div>
        <div>
          <p>Status</p>
          <strong className="projectStatus__badge">{statusData.projectStatus || "Active"}</strong>
        </div>
        <div>
          <p>Project Budget</p>
          <strong>{budget}</strong>
        </div>
      </div>

      <ProjectStagePath status={statusData.projectStatus} />

      <div className="projectStatus__metrics">
        <article className="projectStatus__progress">
          <div className="projectStatus__progressHeading">
            <h3 id="project-status-progress">Overall Project Progress</h3>
            <strong aria-hidden="true">{progress}%</strong>
          </div>
          <progress aria-labelledby="project-status-progress" value={progress} max={100} />
          <div className="projectStatus__progressMeta">
            <span><FiCreditCard aria-hidden="true" /> Budget {budget}</span>
            <span><FiInfo aria-hidden="true" /> Updated in real time</span>
          </div>
        </article>

        <div className="projectStatus__dates">
          <InfoCard icon={<FiCalendar aria-hidden="true" />} label="Start Date" value={formatDate(statusData.startDate)} />
          <InfoCard icon={<FiCalendar aria-hidden="true" />} label="Estimated End Date" value={formatDate(statusData.endDate)} />
          <InfoCard icon={<FiCalendar aria-hidden="true" />} label="Total Project Days" value={totalProjectDays} />
          <InfoCard icon={<FiClock aria-hidden="true" />} label="Remaining Days" value={remainingDaysLabel} />
        </div>
      </div>

      <aside className="projectStatus__next">
        <span className="projectStatus__icon"><FiZap aria-hidden="true" /></span>
        <div>
          <h3>What's next?</h3>
          <p>Your project is currently in the {stage} stage. We'll keep you updated on progress and key milestones.</p>
        </div>
      </aside>

      <ExploreProject exclude="status" onNavigate={onNavigate} />
    </motion.section>
  );
}

// Modal listing a single vendor's tasks and task-level media (photos/videos/files).
function VendorTaskModal({
  vendor,
  tasksInfo,
  onClose,
}: {
  vendor: ProjectVendor | null;
  tasksInfo:
    | { loading: boolean; data: ProjectVendorTasksResponse | null }
    | undefined;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!vendor) return undefined;

    const originalOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [vendor, onClose]);

  if (typeof document === "undefined") return null;

  const vendorCompletion = vendor
    ? Math.round(vendor.completionPercentage || 0)
    : 0;

  return createPortal(
    <AnimatePresence>
      {vendor ? (
        <motion.div
          className="vendorTaskModal__layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="vendorTaskModal__backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <div
            className="vendorTaskModal__viewport"
            onClick={(event) => {
              if (event.target === event.currentTarget) onClose();
            }}
          >
            <motion.div
              className="vendorTaskModal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="vendor-task-modal-title"
              initial={{ opacity: 0, scale: 0.95, y: 18, filter: "blur(8px)" }}
              animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.97, y: 10, filter: "blur(6px)" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="vendorTaskModal__glow" aria-hidden="true" />
              <button
                type="button"
                className="vendorTaskModal__close"
                aria-label="Close vendor tasks"
                onClick={onClose}
              >
                <FiX aria-hidden="true" />
              </button>

              <div className="vendorTaskModal__header">
                <span
                  className="dashboardVendorCard__avatar"
                  aria-hidden="true"
                >
                  <VendorCategoryIcon category={vendor.vendorCategory} />
                </span>
                <div className="vendorTaskModal__headerCopy">
                  <span className="dashboardVendorCard__badge">
                    {vendorCompletion >= 100
                      ? "Completed"
                      : vendorCompletion >= 60
                        ? "On Schedule"
                        : vendorCompletion > 0
                          ? "Active Phase"
                          : "Not Started"}
                  </span>
                  <h2
                    id="vendor-task-modal-title"
                    className="vendorTaskModal__title"
                  >
                    {vendor.vendorCategory || "Assigned Work"}
                  </h2>
                </div>
              </div>

              <div className="vendorTaskModal__progress">
                <div className="dashboardVendorCard__progressMeta">
                  <span>Progress</span>
                  <strong>{vendorCompletion}%</strong>
                </div>
                <div className="dashboardProgressBar dashboardProgressBar--thin">
                  <div
                    className="dashboardProgressBar__fill dashboardProgressBar__fill--neon"
                    style={{ width: `${vendorCompletion}%` }}
                  />
                </div>
              </div>

              <div className="vendorTaskModal__body">
                {tasksInfo?.loading ? (
                  <p className="dashboard-loading">Loading tasks...</p>
                ) : tasksInfo?.data?.tasks.length ? (
                  <>
                    {tasksInfo.data.summary ? (
                      <p className="dashboardVendorCard__tasksSummary">
                        {tasksInfo.data.summary.completedTasks} of{" "}
                        {tasksInfo.data.summary.totalTasks} tasks completed
                      </p>
                    ) : null}
                    <ul className="dashboardVendorTaskList">
                      {tasksInfo.data.tasks.map((task, taskIndex) => {
                        const statusKey = formatTaskStatusKey(task.status);
                        return (
                          <li
                            key={`${task.taskName}-${taskIndex}`}
                            className="dashboardVendorTaskList__item"
                          >
                            <div className="dashboardVendorTaskList__row">
                              <span
                                className={`dashboardVendorTaskList__status is-${statusKey}`}
                                aria-hidden="true"
                              />
                              <strong className="dashboardVendorTaskList__name">
                                {task.taskName}
                              </strong>
                            </div>
                            <div className="dashboardVendorTaskList__meta">
                              <span
                                className={`dashboardVendorTaskList__statusLabel is-${statusKey}`}
                              >
                                {task.status || "Not started"}
                              </span>
                              {task.dueDate ? (
                                <span className="dashboardVendorTaskList__date">
                                  Due {formatDate(task.dueDate)}
                                </span>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                ) : (
                  <p className="dashboardVendorCard__tasksEmpty">
                    No tasks recorded for this vendor yet.
                  </p>
                )}
              </div>
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

const VENDOR_TASKS_PER_PAGE = 4;

function VendorTasksTab({
  contactId,
  projectId,
  projectName,
  projects,
  onNavigate,
}: {
  contactId: string;
  projectId?: string;
  projectName?: string;
  projects: ProjectStatusRecord[];
  onNavigate: (tab: QuickLinkTarget) => void;
}) {
  const [project, setProject] = useState<ProjectStatusRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeVendor, setActiveVendor] = useState<string | null>(null);
  const [category, setCategory] = useState("");
  const [taskFilter, setTaskFilter] = useState<"recent" | "all" | "due">("recent");
  const [taskPage, setTaskPage] = useState(0);
  const [taskState, setTaskState] = useState<Record<string, ProjectVendorTasksResponse | null>>({});

  useEffect(() => {
    let cancelled = false;
    async function loadTasks() {
      const matched = projects.find((item) => (item.id || item.projectName) === projectId);
      const response = matched ? undefined : await getProjectStatus(contactId, projectId);
      const record = matched || (response?.success ? response.projects[0] : undefined);
      const id = record?.id || projectId;
      const names = [...new Set(record?.vendors.map((vendor) => vendor.vendorName) || [])];
      if (cancelled) return;
      const entries = id
        ? await Promise.all(names.map(async (name) => [name, await getVendorTasks(id, name)] as const))
        : [];
      if (cancelled) return;
      setProject(record || null);
      setTaskState(Object.fromEntries(entries));
      setIsLoading(false);
    }
    void loadTasks();
    return () => { cancelled = true; };
  }, [contactId, projectId, projects]);

  if (isLoading) return <p className="dashboard-loading">Loading vendor tracking...</p>;
  if (!project?.vendors.length) {
    return <ProjectTrackingEmptyState message="No vendors are currently assigned to this project." />;
  }

  const categories = [...new Set(project.vendors.flatMap((vendor) => vendor.vendorCategory ? [vendor.vendorCategory] : []))].sort();
  const selectedCategory = categories.includes(category) ? category : "";
  const vendors = project.vendors.filter((vendor) => !selectedCategory || vendor.vendorCategory === selectedCategory);
  const uniqueVendors = [...new Map(vendors.map((vendor) => [vendor.vendorName, vendor])).values()];
  const tasks = uniqueVendors.flatMap((vendor) => {
    const result = taskState[vendor.vendorName];
    return result?.success ? result.tasks.map((task, index) => ({ task, vendor, index })) : [];
  }).sort((a, b) => {
    const timestamp = ({ task }: typeof a) => Date.parse(task.completedDate || task.startDate || task.dueDate || "") || 0;
    return timestamp(b) - timestamp(a);
  });
  const hasUnavailableTasks = uniqueVendors.some((vendor) => !taskState[vendor.vendorName]?.success);
  const completed = tasks.filter(({ task }) => formatTaskStatusKey(task.status) === "completed").length;
  const inProgress = tasks.filter(({ task }) => formatTaskStatusKey(task.status) === "in-progress").length;
  const pending = tasks.length - completed - inProgress;
  const completedShare = tasks.length ? completed / tasks.length * 100 : 0;
  const activeShareEnd = tasks.length ? (completed + inProgress) / tasks.length * 100 : 0;
  const categoryProgressValues = vendors.flatMap(({ completionPercentage }) =>
    completionPercentage == null ? [] : [completionPercentage],
  );
  const categoryProgress = categoryProgressValues.length
    ? categoryProgressValues.reduce((sum, value) => sum + value, 0) / categoryProgressValues.length
    : completedShare;
  const chartProgress = getProjectProgress(
    selectedCategory ? categoryProgress : project.completionPercentage,
  );
  const chartBackground = tasks.length
    ? `conic-gradient(var(--vendor-completed) 0% ${completedShare}%, var(--design-gold) ${completedShare}% ${activeShareEnd}%, var(--vendor-pending) ${activeShareEnd}% 100%)`
    : undefined;
  const today = new Date();
  const startOfToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const dueSoon = tasks.filter(({ task }) => {
    const due = Date.parse(task.dueDate?.slice(0, 10) || "");
    return formatTaskStatusKey(task.status) !== "completed" &&
      due >= startOfToday && due < startOfToday + 7 * 86400000;
  });
  const pageCount = Math.max(1, Math.ceil(tasks.length / VENDOR_TASKS_PER_PAGE));
  const currentPage = Math.min(taskPage, pageCount - 1);
  const pageStart = currentPage * VENDOR_TASKS_PER_PAGE;
  const pageEnd = Math.min(pageStart + VENDOR_TASKS_PER_PAGE, tasks.length);
  const visibleTasks = taskFilter === "due"
    ? dueSoon
    : taskFilter === "all" ? tasks.slice(pageStart, pageEnd) : tasks.slice(0, 4);

  const changeTaskView = (view: typeof taskFilter) => {
    setTaskFilter(view);
    setTaskPage(0);
  };
  const stats = [
    { label: "Total Tasks", count: tasks.length, icon: FiBriefcase, tone: "total" },
    { label: "Completed", count: completed, icon: FiCheckCircle, tone: "completed" },
    { label: "In Progress", count: inProgress, icon: FiClock, tone: "in-progress" },
    { label: "Pending", count: pending, icon: FiCalendar, tone: "pending" },
  ];
  const modalVendor = project.vendors.find((vendor) => vendor.vendorName === activeVendor);

  return (
    <section className="vendorTasks" aria-labelledby="vendor-tasks-title">
      <header className="vendorTasks__header">
        <p className="vendorTasks__breadcrumb">Project Tracking <FiChevronRight aria-hidden="true" /> Vendor Tasks</p>
        <h2 id="vendor-tasks-title" className="dashboardSection__title">Vendor Tasks</h2>
        <p className="dashboardSection__lead">Track artisan and contractor progress for your project.</p>
      </header>

      <div className="vendorTasks__summary vendorTasks__panel">
        <div className="vendorTasks__project">
          <span className="vendorTasks__icon"><FiHome aria-hidden="true" /></span>
          <div><span>Project</span><strong>{projectName || project.projectName}</strong></div>
        </div>
        <div className="vendorTasks__status">
          <span>Status</span>
          <strong className="vendorTasks__badge is-in-progress">{project.projectStatus || "Not available"}</strong>
        </div>
        <FormSelect
          label="Vendor Task Category"
          value={selectedCategory}
          options={[{ value: "", label: "All Categories" }, ...categories.map((name) => ({ value: name, label: name }))]}
          onChange={(value) => { setCategory(value); changeTaskView("recent"); }}
          className="vendorTasks__category"
        />
      </div>

      <section className="vendorTasks__overview" aria-labelledby="vendor-overview-title">
        <div className="vendorTasks__sectionHeading">
          <h3 id="vendor-overview-title">Vendor Task Overview</h3>
          <button type="button" className="vendorTasks__button" onClick={() => changeTaskView(taskFilter === "all" ? "recent" : "all")}>
            {taskFilter === "all" ? "Show Recent Tasks" : "View All Tasks"} <FiArrowRight aria-hidden="true" />
          </button>
        </div>
        {hasUnavailableTasks && <p role="status">Some vendor tasks could not be loaded. Totals reflect available tasks.</p>}
        <div className="vendorTasks__stats">
          {stats.map(({ label, count, icon: Icon, tone }) => (
            <div className={`vendorTasks__panel vendorTasks__stat is-${tone}`} key={label}>
              <span className="vendorTasks__icon"><Icon aria-hidden="true" /></span>
              <div><strong>{count}</strong><span>{label}</span></div>
              <progress value={count} max={tasks.length || 1} aria-label={label} />
            </div>
          ))}
        </div>
      </section>

      <div className="vendorTasks__columns">
        <section className="vendorTasks__panel vendorTasks__content" aria-labelledby="vendor-task-list-title">
          <div className="vendorTasks__sectionHeading">
            <h3 id="vendor-task-list-title">{taskFilter === "due" ? "Tasks Due in the Next 7 Days" : taskFilter === "all" ? "All Vendor Tasks" : "Recent Vendor Tasks"}</h3>
            <button type="button" className="vendorTasks__textButton" onClick={() => changeTaskView(taskFilter === "recent" ? "all" : "recent")}>
              {taskFilter === "recent" ? "View All" : "Show Recent"} <FiArrowRight aria-hidden="true" />
            </button>
          </div>
          {visibleTasks.length ? (
            <ul className="vendorTasks__list">
              {visibleTasks.map(({ task, vendor, index }) => {
                const status = formatTaskStatusKey(task.status);
                return (
                  <li key={`${vendor.vendorName}-${index}`}>
                    <button type="button" aria-haspopup="dialog" onClick={() => setActiveVendor(vendor.vendorName)}>
                      <span className="vendorTasks__icon" aria-hidden="true"><VendorCategoryIcon category={vendor.vendorCategory} /></span>
                      <span className="vendorTasks__taskName"><strong>{task.taskName}</strong><small>{vendor.vendorName}</small></span>
                      <span className={`vendorTasks__badge is-${status}`}>{task.status || "Pending"}</span>
                      <span className="vendorTasks__date"><FiCalendar aria-hidden="true" /> {formatDate(task.dueDate) || "No due date"}</span>
                      <FiChevronRight className="vendorTasks__arrow" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="vendorTasks__empty">No tasks to show in this view.</p>}
          {taskFilter === "all" && pageCount > 1 && (
            <nav className="vendorTasks__pagination" aria-label="Vendor task pages">
              <span role="status">Showing {pageStart + 1}–{pageEnd} of {tasks.length} tasks</span>
              <div>
                <button type="button" className="vendorTasks__button" disabled={currentPage === 0} onClick={() => setTaskPage(currentPage - 1)}>
                  <FiChevronLeft aria-hidden="true" /> Previous
                </button>
                <button type="button" className="vendorTasks__button" disabled={currentPage === pageCount - 1} onClick={() => setTaskPage(currentPage + 1)}>
                  Next <FiChevronRight aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
        </section>

        <section className="vendorTasks__panel vendorTasks__content vendorTasks__breakdown" aria-labelledby="vendor-task-progress-title">
          <div className="vendorTasks__sectionHeading"><h3 id="vendor-task-progress-title">Vendor Task Breakdown</h3></div>
          <div className="vendorTasks__progress">
            <div className="vendorTasks__ring" style={{ background: chartBackground }}>
              <strong title={selectedCategory ? `${selectedCategory} progress` : "Overall project progress"}>{chartProgress}%</strong>
            </div>
            <dl className="vendorTasks__legend">
              {stats.slice(1).map(({ label, count, tone }) => (
                <div key={label} className={`is-${tone}`}><dt>{label}</dt><dd>{count}</dd></div>
              ))}
            </dl>
          </div>
        </section>
      </div>

      <aside className="vendorTasks__panel vendorTasks__next">
        <span className="vendorTasks__icon"><FiZap aria-hidden="true" /></span>
        <div>
          <h3>Next Update</h3>
          <p>{dueSoon.length === 1 ? "1 vendor task is" : `${dueSoon.length} vendor tasks are`} due in the next 7 days.</p>
        </div>
        {dueSoon.length > 0 && (
          <button type="button" className="vendorTasks__button" onClick={() => {
            changeTaskView("due");
            document.getElementById("vendor-task-list-title")?.scrollIntoView({ block: "nearest" });
          }}>
            View Details <FiArrowRight aria-hidden="true" />
          </button>
        )}
      </aside>

      <VendorTaskModal
        vendor={modalVendor || null}
        tasksInfo={modalVendor ? { loading: false, data: taskState[modalVendor.vendorName] } : undefined}
        onClose={() => setActiveVendor(null)}
      />
      <ExploreProject exclude="vendor" onNavigate={onNavigate} />
    </section>
  );
}

function PaymentTermsTab({
  projectName,
  fallbackProjectName,
  contractBudget,
  onNavigate,
}: {
  projectName?: string;
  fallbackProjectName?: string;
  contractBudget?: number;
  onNavigate: (tab: QuickLinkTarget) => void;
}) {
  const [terms, setTerms] = useState<PaymentTerm[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { client } = useAuth();

  useEffect(() => {
    let cancelled = false;
    async function loadTerms() {
      if (!projectName) {
        setTerms([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setTerms([]);
      try {
        let result = await getPaymentTerms(projectName);
        if (cancelled) return;
        // Retry the dashboard's alternate spelling of the same project.
        if ((!Array.isArray(result) || result.length === 0) &&
            fallbackProjectName && fallbackProjectName !== projectName) {
          result = await getPaymentTerms(fallbackProjectName);
        }
        if (!cancelled) setTerms(Array.isArray(result) ? result : []);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadTerms();
    return () => { cancelled = true; };
  }, [projectName, fallbackProjectName]);

  if (isLoading)
    return <p className="dashboard-loading">Loading payment terms...</p>;
  if (!projectName || terms.length === 0) {
    return (
      <ProjectTrackingEmptyState message="Once your project’s payment terms are available, you’ll be able to review them here." />
    );
  }

  return (
    <div className="dashboardPayments">
      <PaymentTermsPanel
        terms={terms}
        projectName={projectName}
        contractBudget={contractBudget}
        customerName={client?.name}
        contactId={client?.contactId || client?.leadId}
        onSupport={() => onNavigate("cases")}
      />
      <section className="dashboardPayments__explore" aria-labelledby="payments-explore">
        <h3 id="payments-explore">Explore Your Project</h3>
        <QuickLinks exclude="payment" onNavigate={onNavigate} />
      </section>
    </div>
  );
}

// Documents & Reports tab: project photo gallery and document list, with
// support for scrolling to and highlighting a specific file (from a
// "new document" notification click).
type ProjectArchiveTab = "photos" | "videos" | "documents" | "externalLinks";

function ArchiveImage({
  src,
  fallbackSrc,
  alt,
  loading,
}: {
  src: string;
  fallbackSrc?: string;
  alt: string;
  loading?: "lazy";
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const usingFallback = failedSrc === src;
  const canRetry = fallbackSrc && fallbackSrc !== src;

  if (usingFallback && (!canRetry || fallbackFailed)) {
    return (
      <span className="documentsReports__imageFallback">
        <FiImage aria-hidden="true" /> Image preview unavailable
      </span>
    );
  }

  return (
    <img
      src={usingFallback ? fallbackSrc : src}
      alt={alt}
      loading={loading}
      onError={() => {
        if (usingFallback) setFallbackFailed(true);
        else setFailedSrc(src);
      }}
    />
  );
}

function DocumentsTab({
  projectId,
  projectName,
  projectStatus,
  weeklyUpdateExternalLink,
  onNavigate,
  highlightDocumentUrl,
  onHighlightHandled,
}: {
  projectId?: string;
  projectName?: string;
  projectStatus?: string;
  weeklyUpdateExternalLink?: string;
  onNavigate: (tab: QuickLinkTarget) => void;
  highlightDocumentUrl?: string | null;
  onHighlightHandled?: () => void;
}) {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [images, setImages] = useState<ProjectImage[]>([]);
  const [videos, setVideos] = useState<ProjectFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeMediaTab, setActiveMediaTab] = useState<ProjectArchiveTab>("photos");
  const [selectedPreview, setSelectedPreview] = useState<{
    title: string;
    subtitle?: string;
    href: string;
    fallbackImageHref?: string;
    openHref?: string;
    downloadHref?: string;
    meta?: string;
    mediaType: "image" | "video";
  } | null>(null);
  const [videoPlaybackFailed, setVideoPlaybackFailed] = useState(false);
  const documentCardRefs = useRef<Record<string, HTMLElement | null>>({});
  const highlightedDocKey =
    highlightDocumentUrl &&
    files.some((file) => file.downloadUrl === highlightDocumentUrl)
      ? highlightDocumentUrl
      : null;
  const openPreview = (preview: {
    title: string;
    subtitle?: string;
    href: string;
    fallbackImageHref?: string;
    openHref?: string;
    downloadHref?: string;
    meta?: string;
    mediaType: "image" | "video";
  }) => {
    setVideoPlaybackFailed(false);
    setSelectedPreview(preview);
  };
  const closePreview = () => {
    setVideoPlaybackFailed(false);
    setSelectedPreview(null);
  };

  useEffect(() => {
    async function loadMedia() {
      if (!projectId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);

      const filesRes = await getProjectFiles(projectId);

      if (Array.isArray(filesRes)) {
        setFiles(
          filesRes.filter(
            (file) =>
              !isImageFileType(file.fileType) && !isVideoFileType(file.fileType),
          ),
        );
        setImages(
          filesRes
            .filter((file) => isImageFileType(file.fileType))
            .map((file) => ({
              documentId: file.documentId,
              versionId: file.versionId,
              title: file.title,
              imageUrl: file.downloadUrl,
              previewUrl: file.previewUrl || file.downloadUrl,
            })),
        );
        setVideos(
          filesRes.filter((file) => isVideoFileType(file.fileType)),
        );
      } else {
        setFiles([]);
        setImages([]);
        setVideos([]);
      }

      setIsLoading(false);
    }
    void loadMedia();
  }, [projectId]);

  // Tell the parent we've consumed this highlight request so it clears the
  // prop; this is the legitimate effect part - notifying an external owner.
  useEffect(() => {
    if (highlightDocumentUrl && files.length > 0) {
      onHighlightHandled?.();
    }
  }, [highlightDocumentUrl, files, onHighlightHandled]);

  useEffect(() => {
    if (!highlightedDocKey) return undefined;
    const node = documentCardRefs.current[highlightedDocKey];
    node?.scrollIntoView({ behavior: "smooth", block: "center" });
    return undefined;
  }, [highlightedDocKey]);

  useEffect(() => {
    if (!selectedPreview) return undefined;

    const originalOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePreview();
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedPreview]);

  if (isLoading)
    return <p className="dashboard-loading">Loading project media...</p>;
  let externalLink: URL | undefined;
  if (weeklyUpdateExternalLink) {
    try {
      const url = new URL(weeklyUpdateExternalLink.trim());
      if (url.protocol === "https:" || url.protocol === "http:") externalLink = url;
    } catch {
      // Ignore values that are not URLs.
    }
  }

  if (!externalLink && files.length === 0 && images.length === 0 && videos.length === 0) {
    return (
      <ProjectTrackingEmptyState message="Once your project is set up, you’ll find its documents and reports here as they become available." />
    );
  }

  const hasPhotos = images.length > 0;
  const hasVideos = videos.length > 0;
  const hasDocuments = files.length > 0;
  const mediaTabs = [
    hasPhotos ? "photos" : null,
    hasVideos ? "videos" : null,
    hasDocuments ? "documents" : null,
    externalLink ? "externalLinks" : null,
  ].filter(Boolean) as ProjectArchiveTab[];
  const effectiveTab = highlightedDocKey
    ? "documents"
    : mediaTabs.includes(activeMediaTab) ? activeMediaTab : mediaTabs[0];

  return (
    <>
      <motion.section
        className="documentsReports"
        aria-labelledby="documents-reports-heading"
        initial="hidden"
        animate="visible"
        variants={{ visible: staggerTransition }}
      >
        <header className="documentsReports__heading">
          <p className="documentsReports__breadcrumb">
            Project Tracking <FiChevronRight aria-hidden="true" /> Documents &amp; Reports
          </p>
          <h2 className="dashboardSection__title" id="documents-reports-heading">Documents, Reports, and Visual References</h2>
          <p className="dashboardSection__lead">Secure access to current-phase renders, floor plans, material studies, and client documentation.</p>
        </header>

        <div className="documentsReports__summary">
          <div className="documentsReports__project">
            <FiHome className="documentsReports__projectIcon" aria-hidden="true" />
            <dl>
              <dt>Project</dt>
              <dd>{projectName || "Current project"}</dd>
            </dl>
          </div>
          <dl className="documentsReports__status">
            <dt>Status</dt>
            <dd>{projectStatus || "Not available"}</dd>
          </dl>
        </div>

        <div className="documentsReports__toolbar">
          <div className="dashboardMediaToggle" role="tablist" aria-label="Project media">
            {hasPhotos ? (
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === "photos"}
                className={`dashboardMediaToggle__btn${effectiveTab === "photos" ? " is-active" : ""}`}
                onClick={() => setActiveMediaTab("photos")}
              >
                <span>Project Photos</span>
                <span className="dashboardMediaToggle__count">
                  {images.length}
                </span>
              </button>
            ) : null}
            {hasVideos ? (
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === "videos"}
                className={`dashboardMediaToggle__btn${effectiveTab === "videos" ? " is-active" : ""}`}
                onClick={() => setActiveMediaTab("videos")}
              >
                <span>Project Videos</span>
                <span className="dashboardMediaToggle__count">
                  {videos.length}
                </span>
              </button>
            ) : null}
            {hasDocuments ? (
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === "documents"}
                className={`dashboardMediaToggle__btn${effectiveTab === "documents" ? " is-active" : ""}`}
                onClick={() => setActiveMediaTab("documents")}
              >
                <span>Project Documents</span>
                <span className="dashboardMediaToggle__count">
                  {files.length}
                </span>
              </button>
            ) : null}
            {externalLink ? (
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === "externalLinks"}
                className={`dashboardMediaToggle__btn${effectiveTab === "externalLinks" ? " is-active" : ""}`}
                onClick={() => setActiveMediaTab("externalLinks")}
              >
                <span>Project External Links</span>
                <span className="dashboardMediaToggle__count">1</span>
              </button>
            ) : null}
          </div>
        </div>

        {effectiveTab === "photos" ? (
          <div className="dashboardImageGrid">
            {images.map((img, index) => (
              <motion.button
                key={`${img.imageUrl}-${index}`}
                type="button"
                className="dashboardImageCard"
                variants={fadeUpItem}
                whileHover={{ y: -3, transition: { duration: 0.2 } }}
                onClick={() =>
                  openPreview({
                    title: img.title,
                    href: img.imageUrl,
                    fallbackImageHref: img.previewUrl,
                    openHref: img.imageUrl,
                    downloadHref: img.imageUrl,
                    subtitle: "Project image",
                    meta: "Private archive image",
                    mediaType: "image",
                  })
                }
              >
                <div className="dashboardImageCard__preview">
                  <ArchiveImage src={img.imageUrl} fallbackSrc={img.previewUrl} alt="" loading="lazy" />
                  <div className="dashboardImageCard__overlay">
                    <strong>{img.title}</strong>
                  </div>
                </div>
                <div className="dashboardImageCard__body">
                  <span className="dashboardImageCard__icon">
                    <FiImage aria-hidden="true" />
                  </span>
                  <p>Click to preview</p>
                </div>
              </motion.button>
            ))}
          </div>
        ) : effectiveTab === "videos" ? (
          <div className="dashboardVideoGrid">
            {videos.map((video, index) => (
              <motion.article
                key={`${video.downloadUrl}-${index}`}
                className="dashboardDocumentCard dashboardVideoCard"
                variants={fadeUpItem}
                whileHover={{ y: -3, transition: { duration: 0.2 } }}
              >
                <div className="dashboardVideoCard__preview">
                  <video
                    src={video.previewUrl || video.downloadUrl}
                    controls
                    playsInline
                    preload="metadata"
                    controlsList="nodownload"
                  />
                </div>
                <div className="dashboardVideoCard__body">
                  <div className="dashboardDocumentCard__body dashboardVideoCard__copy">
                    <strong>{video.title}</strong>
                    <p>{formatReadableFileMeta(video)}</p>
                  </div>
                </div>
                <div className="dashboardVideoCard__actions">
                  <a
                    href={video.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={video.title}
                    className="dashboardDocumentCard__download"
                  >
                    <FiDownload aria-hidden="true" />
                    <span>Download</span>
                  </a>
                </div>
              </motion.article>
            ))}
          </div>
        ) : effectiveTab === "externalLinks" && externalLink ? (
          <div className="dashboardDocumentGrid">
            <article className="dashboardDocumentCard">
              <div className="dashboardDocumentCard__body">
                <strong>Weekly Project Update</strong>
                <p>{externalLink.hostname}</p>
              </div>
              <a
                href={externalLink.href}
                target="_blank"
                rel="noopener noreferrer"
                className="dashboardDocumentCard__download"
              >
                Open link
              </a>
            </article>
          </div>
        ) : (
          <div className="dashboardDocumentGrid">
            {files.map((file, index) => (
              <motion.article
                key={`${file.downloadUrl}-${index}`}
                ref={(node: HTMLElement | null) => {
                  documentCardRefs.current[file.downloadUrl] = node;
                }}
                className={`dashboardDocumentCard${
                  highlightedDocKey === file.downloadUrl
                    ? " dashboardDocumentCard--highlighted"
                    : ""
                }`}
                variants={fadeUpItem}
                whileHover={{ y: -3, transition: { duration: 0.2 } }}
              >
                <div className="dashboardDocumentCard__icon">
                  <FiFileText />
                </div>
                <div className="dashboardDocumentCard__body">
                  <strong>{file.title}</strong>
                  <p>{formatReadableFileMeta(file)}</p>
                </div>
                <a
                  href={file.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={file.title}
                  className="dashboardDocumentCard__download"
                >
                  <FiDownload aria-hidden="true" />
                  <span>Download</span>
                </a>
              </motion.article>
            ))}
          </div>
        )}

        <ExploreProject exclude="documents" onNavigate={onNavigate} />
      </motion.section>

      {typeof document !== "undefined"
        ? createPortal(
            <AnimatePresence>
              {selectedPreview ? (
                <motion.div
                  className="dashboardPreviewLayer"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <motion.div
                    className="dashboardPreview__backdrop"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={closePreview}
                  />
                  <motion.div
                    className="dashboardPreview__shell"
                    initial={{ opacity: 0, y: 16, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.985 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div
                      className="dashboardPreview"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="dashboard-preview-title"
                      aria-describedby="dashboard-preview-subtitle"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <div className="dashboardPreview__header">
                        <div className="dashboardPreview__headerCopy">
                          <p className="dashboardPreview__eyebrow">
                            {selectedPreview.mediaType === "video"
                              ? "Video Preview"
                              : "Image Preview"}
                          </p>
                          <h3 id="dashboard-preview-title">
                            {selectedPreview.title}
                          </h3>
                          <p id="dashboard-preview-subtitle">
                            {selectedPreview.subtitle}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="dashboardPreview__close"
                          aria-label="Close preview"
                          onClick={closePreview}
                        >
                          <FiX aria-hidden="true" />
                        </button>
                      </div>

                      <div className="dashboardPreview__stage dashboardPreview__stage--image">
                        <div className="dashboardPreview__metaBar">
                          <span>{selectedPreview.title}</span>
                          <span>
                            {selectedPreview.meta ||
                              (selectedPreview.mediaType === "video"
                                ? "Private archive video"
                                : "Private archive image")}
                          </span>
                        </div>
                        <div className="dashboardPreview__image">
                          {selectedPreview.mediaType === "video" ? (
                            <>
                              <video
                                className="dashboardPreview__video"
                                controls
                                autoPlay
                                playsInline
                                preload="metadata"
                                onError={() => setVideoPlaybackFailed(true)}
                              >
                                <source
                                  src={selectedPreview.href}
                                  type="video/mp4"
                                />
                                <source src={selectedPreview.href} />
                              </video>
                              {videoPlaybackFailed ? (
                                <div className="dashboardPreview__videoFallback">
                                  <strong>Inline playback is not available for this video.</strong>
                                  <p>
                                    You can still open it in a new tab or download it directly.
                                  </p>
                                </div>
                              ) : null}
                            </>
                          ) : (
                            <ArchiveImage
                              key={selectedPreview.href}
                              src={selectedPreview.href}
                              fallbackSrc={selectedPreview.fallbackImageHref}
                              alt={selectedPreview.title}
                            />
                          )}
                        </div>
                      </div>

                      <div className="dashboardPreview__footer">
                        <div>
                          <strong>{selectedPreview.title}</strong>
                          <p>{selectedPreview.meta}</p>
                        </div>
                        <a
                          href={
                            selectedPreview.mediaType === "video"
                              ? selectedPreview.openHref || selectedPreview.href
                              : selectedPreview.downloadHref || selectedPreview.href
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="dashboardPreview__cta"
                        >
                          {selectedPreview.mediaType === "video"
                            ? "Open Video"
                            : "Download"}
                        </a>
                        {selectedPreview.mediaType === "video" ? (
                          <a
                            href={selectedPreview.downloadHref || selectedPreview.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={selectedPreview.title}
                            className="dashboardPreview__cta"
                          >
                            Download Video
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </>
  );
}

// Normalizes a case status into a CSS-safe modifier key (e.g. "In Progress" -> "in-progress").
function slugifyStatus(value?: string) {
  return (value || "unknown").toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

const notificationCategoryByType = {
  approvals: "approvals",
  payment: "payments",
  paymentDue: "payments",
  cases: "support",
  siteVisit: "project",
  supervisor: "project",
  projectDetails: "project",
  status: "project",
  vendor: "project",
  documents: "project",
} as const satisfies Record<PortalNotificationType, string>;

type NotificationCategory = typeof notificationCategoryByType[PortalNotificationType];

const notificationFilters = [
  { key: "all", label: "All", icon: null },
  { key: "approvals", label: "Approvals", icon: FiCheckCircle },
  { key: "project", label: "Project & Vendor Task Updates", icon: FiLayers },
  { key: "payments", label: "Payments", icon: FiCreditCard },
  { key: "support", label: "Support", icon: FiHeadphones },
  { key: "unread", label: "Unread", icon: FiBell },
] as const;

type NotificationPageFilter = NotificationCategory | NotificationVisibilityFilter;

function NotificationsTab({
  notifications,
  projectName,
  onNotificationClick,
  onMarkAllRead,
  onDeleteNotification,
}: {
  notifications: PortalNotification[];
  projectName?: string;
  onNotificationClick: (n: PortalNotification) => void;
  onMarkAllRead: () => void;
  onDeleteNotification?: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [activeFilter, setActiveFilter] = useState<NotificationPageFilter>("all");
  const counts: Record<NotificationPageFilter, number> = {
    all: notifications.length, approvals: 0, project: 0, payments: 0, support: 0, unread: 0,
  };
  for (const notification of notifications) {
    counts[notificationCategoryByType[notification.type]]++;
    if (!notification.read) counts.unread++;
  }

  const search = query.trim().toLowerCase();
  const filtered = notifications.filter((notification) => {
    const category = notificationCategoryByType[notification.type];
    const matchesFilter = activeFilter === "all" ||
      activeFilter === category ||
      (activeFilter === "unread" && !notification.read);
    const text = [notification.message, notification.projectName, notification.caseId, notification.type];
    return matchesFilter && (!search || text.some((part) => part?.toLowerCase().includes(search)));
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / NOTIFICATIONS_PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);
  const first = safePage * NOTIFICATIONS_PER_PAGE;
  const last = Math.min(first + NOTIFICATIONS_PER_PAGE, filtered.length);
  const firstPageButton = Math.max(0, Math.min(safePage - 2, totalPages - 5));

  return (
    <motion.section
      className="notificationsPage"
      aria-labelledby="notifications-title"
      initial="hidden"
      animate="visible"
      variants={{ visible: staggerTransition }}
    >
      <header className="notificationsPage__header">
        <p className="notificationsPage__breadcrumb">
          Project Tracking <FiChevronRight aria-hidden="true" /> Notifications
        </p>
        <h2 id="notifications-title" className="dashboardSection__title">Recent Activity</h2>
        <p className="dashboardSection__lead">
          Get updates on your project, approvals, tasks, and key milestones.
        </p>
      </header>

      <div className="notificationsPage__project">
        <span className="notificationsPage__icon notificationsPage__projectIcon"><FiHome aria-hidden="true" /></span>
        <div className="notificationsPage__projectCopy">
          <span>Project</span>
          <strong>{projectName || "Your projects"}</strong>
        </div>
        <button type="button" className="notificationsPage__mark" onClick={onMarkAllRead} disabled={!counts.unread}>
          <FiCheck aria-hidden="true" /> Mark all read
        </button>
      </div>

      <div className="notificationsPage__toolbar">
        <div className="notificationsPage__filters" role="group" aria-label="Filter notifications">
          {notificationFilters.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeFilter === key}
              onClick={() => { setActiveFilter(key); setPage(0); }}
            >
              {Icon && <Icon aria-hidden="true" />}
              <span>{label} ({counts[key]})</span>
            </button>
          ))}
        </div>
        <label className="notificationsPage__search">
          <FiSearch aria-hidden="true" />
          <input
            type="search"
            aria-label="Search notifications"
            placeholder="Search notifications"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(0); }}
          />
        </label>
      </div>

      <div className="notificationsPage__panel">
        {filtered.length === 0 ? (
          <p className="notificationsPage__empty" role="status">
            {search ? "No notifications match your search." : activeFilter === "unread" ? "You're caught up. No unread notifications." : "No notifications in this view."}
          </p>
        ) : (
          <>
            <ul className="notificationsPage__list">
              {filtered.slice(first, last).map((notification) => (
                <li key={notification.id} className={notification.read ? undefined : "is-unread"}>
                  <button type="button" className="notificationsPage__row" onClick={() => onNotificationClick(notification)}>
                    <span className="notificationsPage__icon" aria-hidden="true">
                      <NotificationTypeIcon type={notification.type} />
                    </span>
                    <span className="notificationsPage__message">
                      {!notification.read && <span className="sr-only">Unread. </span>}
                      {renderNotificationMessage(notification)}
                    </span>
                    <span className="notificationsPage__time" title={formatTimestamp(notification.timestamp)}>
                      {formatTimestamp(notification.timestamp)} · {formatRelativeTime(notification.timestamp)}
                    </span>
                  </button>
                  {onDeleteNotification && (
                    <button
                      type="button"
                      className="notificationsPage__delete"
                      aria-label="Delete notification"
                      onClick={() => onDeleteNotification(notification.id)}
                    >
                      <FiTrash2 aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>

            <footer className="notificationsPage__footer">
              <span role="status">Showing {first + 1}–{last} of {filtered.length}</span>
              {totalPages > 1 && (
                <nav className="notificationsPage__pagination" aria-label="Notification pages">
                  <button type="button" aria-label="Previous page" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>
                    <FiChevronLeft aria-hidden="true" />
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, index) => firstPageButton + index).map((number) => (
                    <button
                      key={number}
                      type="button"
                      aria-label={`Page ${number + 1}`}
                      aria-current={safePage === number ? "page" : undefined}
                      onClick={() => setPage(number)}
                    >
                      {number + 1}
                    </button>
                  ))}
                  <button type="button" aria-label="Next page" disabled={safePage === totalPages - 1} onClick={() => setPage(safePage + 1)}>
                    <FiChevronRight aria-hidden="true" />
                  </button>
                </nav>
              )}
            </footer>
          </>
        )}
      </div>
    </motion.section>
  );
}

// Buckets a case's granular Salesforce status (New, In Progress, Escalated, ...)
// into the simple Open/Closed view customers filter by.
function isClosedCase({ isClosed, status }: Pick<SupportCaseRecord, "isClosed" | "status">) {
  const statusKey = slugifyStatus(status?.trim());
  return isClosed === true || statusKey === "closed" ||
    (isClosed == null && statusKey === "resolved");
}

function caseRaisedNotification(subject: string, caseId?: string): PortalNotification {
  return {
    id: caseId ? `case-raised:${caseId}` : `case-raised:${Date.now()}`,
    type: "cases",
    message: `Your case "${subject}" was successfully raised. ${CASE_FOLLOW_UP_MESSAGE}`,
    caseId,
    timestamp: Date.now(),
    read: false,
  };
}

type CaseNotificationSnapshot = Record<string, Pick<SupportCaseRecord, "isClosed" | "status">>;

function caseNotificationSnapshotKey(contactId: string) {
  return `portalCaseNotificationSnapshot:${contactId}`;
}

function readCaseNotificationSnapshot(key: string): CaseNotificationSnapshot | null {
  try {
    return JSON.parse(window.localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

// Seed on the first successful load, then retain the last state of every seen Case.
function collectCaseNotifications(contactId: string, cases: SupportCaseRecord[]): PortalNotification[] {
  const key = caseNotificationSnapshotKey(contactId);
  const previous = readCaseNotificationSnapshot(key);
  const next = { ...previous };
  const notifications: PortalNotification[] = [];
  for (const item of cases) {
    const oldCase = previous?.[item.caseId];
    const closed = isClosedCase(item);
    next[item.caseId] = { isClosed: closed, status: item.status };
    if (!previous) continue;

    if (!oldCase) {
      notifications.push(caseRaisedNotification(item.subject, item.caseId));
    } else if (closed && !isClosedCase(oldCase)) {
      notifications.push({
        id: `case-closed:${item.caseId}:${Date.now()}`,
        type: "cases",
        message: caseClosedMessage(item.subject),
        caseId: item.caseId,
        timestamp: Date.now(),
        read: false,
      });
    } else if (oldCase.status && item.status && oldCase.status !== item.status && !(closed && isClosedCase(oldCase))) {
      notifications.push({
        id: `case-status:${item.caseId}:${Date.now()}`,
        type: "cases",
        message: caseStatusUpdateMessage(item.subject, item.status) ??
          `Case "${item.subject}" status changed from "${oldCase.status}" to "${item.status}".`,
        caseId: item.caseId,
        timestamp: Date.now(),
        read: false,
      });
    }
  }
  window.localStorage.setItem(key, JSON.stringify(next));
  return notifications;
}

type CaseStatusFilter = "All" | "Open" | "Closed";

// Support Cases tab: lists the client's cases with a status filter, and
// supports scrolling to and highlighting a specific case (from a case
// notification click).
function CasesTab({
  contactId,
  projects,
  projectName,
  projectStatus,
  onNavigate,
  highlightCaseId,
  onHighlightHandled,
  onOpenSupportModal,
  refreshKey,
}: {
  contactId: string;
  projects: SupportCaseOption[];
  projectName?: string;
  projectStatus?: string;
  onNavigate: (tab: QuickLinkTarget) => void;
  highlightCaseId?: string | null;
  onHighlightHandled?: () => void;
  onOpenSupportModal: () => void;
  refreshKey: number;
}) {
  const [cases, setCases] = useState<SupportCaseRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<CaseStatusFilter>("All");
  const [projectFilter, setProjectFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);
  const caseCardRefs = useRef<Record<string, HTMLElement | null>>({});
  const effectiveHighlightedCaseId =
    highlightCaseId && cases.some((item) => item.caseId === highlightCaseId)
      ? highlightCaseId
      : null;

  useEffect(() => {
    async function loadCases() {
      if (!contactId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      const result = await getSupportCases(contactId);
      const storedProjectMap = readSupportCaseProjectMap(contactId);
      const list = (result || [])
        .map((item) => {
          const storedProject = storedProjectMap[item.caseId];
          return {
            ...item,
            projectId: item.projectId || storedProject?.projectId,
            projectName: item.projectName || storedProject?.projectName,
          };
        })
        .slice()
        .sort((left, right) => {
        const leftTime = left.createdDate
          ? new Date(left.createdDate).getTime()
          : 0;
        const rightTime = right.createdDate
          ? new Date(right.createdDate).getTime()
          : 0;
        return rightTime - leftTime;
        });

      const nextStoredProjectMap = { ...storedProjectMap };
      list.forEach((item) => {
        if (item.caseId && (item.projectId || item.projectName)) {
          nextStoredProjectMap[item.caseId] = {
            projectId: item.projectId,
            projectName: item.projectName,
          };
        }
      });
      writeSupportCaseProjectMap(contactId, nextStoredProjectMap);
      setCases(list);
      setIsLoading(false);
    }
    void loadCases();
  }, [contactId, refreshKey]);

  // Tell the parent we've consumed this highlight request so it clears the
  // prop; this is the legitimate effect part - notifying an external owner.
  useEffect(() => {
    if (highlightCaseId && cases.length > 0) {
      onHighlightHandled?.();
    }
  }, [highlightCaseId, cases, onHighlightHandled]);

  useEffect(() => {
    if (!effectiveHighlightedCaseId) return undefined;
    const node = caseCardRefs.current[effectiveHighlightedCaseId];
    node?.scrollIntoView({ behavior: "smooth", block: "center" });
    return undefined;
  }, [effectiveHighlightedCaseId]);

  if (isLoading)
    return <p className="dashboard-loading">Loading your cases...</p>;

  const openCases = cases.filter((item) => !isClosedCase(item));
  const closedCases = cases.filter(isClosedCase);
  const statusOptions: Array<{ key: CaseStatusFilter; count: number }> = [
    { key: "All", count: cases.length },
    { key: "Open", count: openCases.length },
    { key: "Closed", count: closedCases.length },
  ];
  const visibleCasesByStatus =
    statusFilter === "All" ? cases : statusFilter === "Open" ? openCases : closedCases;
  const findMatchingProject = (item: SupportCaseRecord) =>
    findCaseProject(projects, item.projectId, item.projectName);
  const effectiveProjectFilter = findSupportCaseOption(projects, projectFilter)?.id || "all";
  const resolvedProjectName = (item: SupportCaseRecord) =>
    item.projectName ||
    findMatchingProject(item)?.name ||
    "Project not assigned";
  const projectOptions = [
    { id: "all", name: "All Projects" },
    ...projects.map((project) => ({ id: project.id, name: project.name })),
  ];
  const query = search.trim().toLowerCase();
  const visibleCases = visibleCasesByStatus.filter((item) => {
    const matchesProject = effectiveProjectFilter === "all" ||
      findMatchingProject(item)?.id === effectiveProjectFilter;
    return matchesProject && (!query || [
      `Case #${item.caseNumber || ""}`,
      item.subject,
      item.description,
      item.category,
      item.priority,
      item.status,
      resolvedProjectName(item),
    ].some((value) => value?.toLowerCase().includes(query)));
  });

  return (
    <motion.section
      className="supportCases"
      aria-labelledby="support-cases-title"
      initial="hidden"
      animate="visible"
      variants={{ visible: staggerTransition }}
    >
      <header className="supportCases__header">
        <div>
          <p className="supportCases__breadcrumb">
            Project Tracking <FiChevronRight aria-hidden="true" /> Support Cases
          </p>
          <h2 id="support-cases-title" className="dashboardSection__title">Your Support Cases</h2>
          <p className="dashboardSection__lead">
            Track every request you&apos;ve raised with our team, along with its current status, category, and priority.
          </p>
        </div>
        <button type="button" className="supportCases__button" onClick={onOpenSupportModal}>
          <FiHeadphones aria-hidden="true" /> New Case
        </button>
      </header>

      {projectName && (
        <div className="supportCases__project">
          <div>
            <span className="supportCases__icon"><FiHome aria-hidden="true" /></span>
            <dl className="supportCases__projectName">
              <dt>Project</dt>
              <dd>{projectName}</dd>
            </dl>
          </div>
          <dl className="supportCases__projectStatus">
            <dt>Status</dt>
            <dd className="supportCases__pill">{projectStatus || "Not available"}</dd>
          </dl>
        </div>
      )}

      <div className="supportCases__stats">
        {[
          { label: "Total Cases", count: cases.length, icon: FiLayers },
          { label: "Open", count: openCases.length, icon: FiClock },
          { label: "Closed", count: closedCases.length, icon: FiCheckCircle },
        ].map(({ label, count, icon: Icon }) => (
          <div key={label}>
            <span className="supportCases__icon"><Icon aria-hidden="true" /></span>
            <span className="supportCases__statLabel">{label}</span>
            <strong className="supportCases__statCount">{count}</strong>
          </div>
        ))}
      </div>

      <div className="supportCases__toolbar">
        <div className="dashboardMediaToggle" role="group" aria-label="Filter by case status">
          {statusOptions.map(({ key, count }) => (
            <button
              key={key}
              type="button"
              aria-pressed={statusFilter === key}
              className={`dashboardMediaToggle__btn${statusFilter === key ? " is-active" : ""}`}
              onClick={() => setStatusFilter(key)}
            >
              <span>{key === "All" ? "All Cases" : key}</span>
              <span className="dashboardMediaToggle__count">{count}</span>
            </button>
          ))}
        </div>
        <div className="supportCases__filters">
          <label className="supportCases__search">
            <FiSearch aria-hidden="true" />
            <input
              type="search"
              aria-label="Search support cases"
              placeholder="Search by case number, title or keyword"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <FormSelect
            label="Filter cases by project"
            hideLabel
            value={effectiveProjectFilter}
            options={projectOptions.map(({ id, name }) => ({ value: id, label: name }))}
            onChange={setProjectFilter}
            className="supportCases__projectFilter"
          />
        </div>
      </div>

      {visibleCases.length === 0 ? (
        <GlassEmptyState message={cases.length ? "No support cases match your filters." : "You haven't raised any support cases yet."} />
      ) : (
        <table className="supportCases__table" role="table" aria-label="Support cases">
          <thead role="rowgroup">
            <tr role="row">
              {["Case Number", "Title", "Category", "Priority", "Raised On", "Status", "Action"].map((label) => (
                <th key={label} role="columnheader" scope="col">{label}</th>
              ))}
            </tr>
          </thead>
          {visibleCases.map((item) => {
            const expanded = expandedCaseId === item.caseId;
            const detailsId = `support-case-details-${item.caseId}`;
            return (
              <tbody key={item.caseId} role="rowgroup">
                <tr
                  role="row"
                  ref={(node) => { caseCardRefs.current[item.caseId] = node; }}
                  className={effectiveHighlightedCaseId === item.caseId ? "dashboardCaseCard--highlighted" : undefined}
                >
                  <td role="cell" data-label="Case Number"><span className="supportCases__pill">Case #{item.caseNumber || "—"}</span></td>
                  <td role="cell" data-label="Title"><strong>{item.subject}</strong></td>
                  <td role="cell" data-label="Category">{item.category || "—"}</td>
                  <td role="cell" data-label="Priority">
                    <span className={`supportCases__pill supportCases__priority--${slugifyStatus(item.priority)}`}>
                      {item.priority || "—"}
                    </span>
                  </td>
                  <td role="cell" data-label="Raised On">{formatDate(item.createdDate) || "—"}</td>
                  <td role="cell" data-label="Status">
                    <span className={`supportCases__pill supportCases__caseStatus is-${isClosedCase(item) ? "closed" : "open"}`}>
                      {item.status || "Unknown"}
                    </span>
                  </td>
                  <td role="cell" className="supportCases__action">
                    <button
                      type="button"
                      className="supportCases__button"
                      aria-expanded={expanded}
                      aria-controls={detailsId}
                      onClick={() => setExpandedCaseId(expanded ? null : item.caseId)}
                    >
                      {expanded ? "Hide Details" : "View Details"} <FiArrowRight aria-hidden="true" />
                    </button>
                  </td>
                </tr>
                <tr role="row" className="supportCases__details" id={detailsId} hidden={!expanded}>
                  <td role="cell" colSpan={7}>
                    <strong>{resolvedProjectName(item)}</strong>
                    <p>{item.description || "No description provided."}</p>
                  </td>
                </tr>
              </tbody>
            );
          })}
        </table>
      )}

      <section className="supportCases__explore" aria-labelledby="support-cases-explore">
        <h3 id="support-cases-explore">Explore Your Project</h3>
        <QuickLinks exclude="cases" onNavigate={onNavigate} />
      </section>
    </motion.section>
  );
}

// Top-level client portal page: loads the client's profile/projects, polls
// for changes to surface notifications, and renders the active tab
// (profile, status, vendor, payment, documents, cases) inside the shared
// nav/notification/account chrome.
export function DashboardPage() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { client: authClient, logout } = useAuth();
  const { tab: activeDashboardTab, approval: selectedApproval } = readDashboardSection(search);
  const [trackingExpanded, setTrackingExpanded] = useState(isProjectTrackingTab(activeDashboardTab));
  const [approvalsExpanded, setApprovalsExpanded] = useState(activeDashboardTab === "approvals");
  const [journeyDesignProjectId, setJourneyDesignProjectId] = useState<string>();
  const [highlightDesignId, setHighlightDesignId] = useState<string | null>(null);
  const designApprovals = useDesignApprovals(authClient?.contactId || "");
  const designHistory = useDesignNotifications(authClient?.contactId || "", designApprovals.result);
  const [journeyInvoiceProjectId, setJourneyInvoiceProjectId] = useState<string>();
  const [highlightInvoiceId, setHighlightInvoiceId] = useState<string | null>(null);
  const [journeyPaymentProjectId, setJourneyPaymentProjectId] = useState<string>();
  const [highlightPaymentId, setHighlightPaymentId] = useState<string | null>(null);
  const [journeyBudgetProjectId, setJourneyBudgetProjectId] = useState<string>();
  const [highlightBudgetId, setHighlightBudgetId] = useState<string | null>(null);
  const leadId = authClient?.leadId;
  const projectDetails = useProjectDetails(leadId);
  const [addingProject, setAddingProject] = useState(false);
  const [selectedSupervisorLeadId, setSelectedSupervisorLeadId] = useState<string>();
  const [selectedProjectDetailsLeadId, setSelectedProjectDetailsLeadId] = useState<string>();
  const needsProjectDetails = Boolean(leadId && !projectDetails.loading && projectDetails.result?.success && projectDetails.result.projectSubmitted === false);
  const [selectedSiteVisitLeadId, setSelectedSiteVisitLeadId] = useState<string>();
  const supervisor = useSupervisor(leadId);
  const approvedProjects = useApprovalProjects(leadId);
  const proformaProjectIds = (approvedProjects || projectDetails.result)?.projects?.flatMap(project => project.leadId ? [project.leadId] : []);
  const agreementHistory = useAgreementNotifications(leadId || "", proformaProjectIds);
  const proformaApprovals = useProformaApprovals(leadId || "", proformaProjectIds);
  const budgetReview = useBudgetReview(leadId || "", proformaProjectIds);
  const paymentReview = usePaymentReview(leadId || "", proformaProjectIds);
  const paymentHistory = usePaymentNotifications(leadId || "", paymentReview.result);
  const budgetHistory = useBudgetNotifications(leadId || "", budgetReview.result);
  const proformaHistory = useProformaNotifications(leadId || "", proformaApprovals.result);
  const projectSiteVisits = useProjectSiteVisits(leadId, approvedProjects || projectDetails.result);
  const siteVisitHistory = useProjectSiteVisitNotifications(projectSiteVisits);
  const supervisorHistory = useSupervisorNotifications(leadId, approvedProjects || projectDetails.result, supervisor.result);
  const conversionHistory = useProjectConversionNotifications(leadId, approvedProjects);
  const approvalHistory = useProjectApprovalNotifications(leadId, approvedProjects);
  const projectReminderHistory = useProjectReminder(leadId, needsProjectDetails);
  const deferredSearch = useDeferredValue(search);
  const { tab: deferredDashboardTab, approval: deferredApproval } = readDashboardSection(deferredSearch);
  const [portalData, setPortalData] = useState<ClientPortalResponse | null>(
    null,
  );
  const [resolvedProject, setResolvedProject] =
    useState<ContactProjectLookup | null>(null);
  const [contactProjects, setContactProjects] = useState<ProjectStatusRecord[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);
  const [supportCasesRefreshKey, setSupportCasesRefreshKey] = useState(0);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const sidebarToggleLabel = isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar";
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isNotificationPanelOpen, setIsNotificationPanelOpen] = useState(false);
  const [highlightDocumentUrl, setHighlightDocumentUrl] = useState<
    string | null
  >(null);
  const [highlightCaseId, setHighlightCaseId] = useState<string | null>(null);
  const [completionCelebration, setCompletionCelebration] = useState(0);
  const [notifications, setNotifications] = useState<PortalNotification[]>(
    () => {
      const initialContactId =
        authClient?.contactId || localStorage.getItem("contactId") || "";
      if (!initialContactId) return [];
      return readStoredNotifications(
        getCustomerNotificationStorageKeys(initialContactId).list,
      );
    },
  );
  const [selectedProjectId, setSelectedProjectIdState] = useState<
    string | null
  >(() => {
    const initialContactId =
      authClient?.contactId || localStorage.getItem("contactId") || "";
    return initialContactId
      ? readStoredSelectedProjectId(initialContactId)
      : null;
  });
  // Persists the chosen project so a page reload keeps showing it instead of
  // silently falling back to the contact's first project.
  const setSelectedProjectId = (projectId: string | null) => {
    setSelectedProjectIdState(projectId);
    const currentContactId =
      authClient?.contactId || localStorage.getItem("contactId") || "";
    if (currentContactId) {
      writeStoredSelectedProjectId(currentContactId, projectId);
    }
  };

  const [selectedLeadJourneyId, setSelectedLeadJourneyId] = useState<string | null>(null);
  const [journeyTracking, setJourneyTracking] = useState<{
    contactId: string;
    projects: ProjectStatusRecord[];
    firstInstallmentPaid: Set<string>;
  }>();

  function selectProject(projectId: string) {
    setSelectedLeadJourneyId(null);
    setSelectedProjectId(projectId);
  }

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 768) setIsMobileMenuOpen(false);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!isProfileMenuOpen && !isNotificationPanelOpen) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsProfileMenuOpen(false);
        setIsNotificationPanelOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isProfileMenuOpen, isNotificationPanelOpen]);

  useEffect(() => {
    async function loadDashboard() {
      const contactId =
        authClient?.contactId || localStorage.getItem("contactId");
      const leadId = authClient?.leadId || localStorage.getItem("leadId");
      const email = authClient?.email || null;
      const lookupTargetId = contactId || leadId;

      const [response, projectLookup, statusRes] = await Promise.all([
        getClientPortalDetails({ contactId, leadId, email }),
        lookupTargetId
          ? getProjectByContact(lookupTargetId, email)
          : Promise.resolve(null),
        // Projects list must come from the contact's own record only — a
        // leadId/email lookup can't be trusted to return the full set.
        contactId ? getProjectStatus(contactId) : Promise.resolve(null),
      ]);

      setResolvedProject(projectLookup);
      setContactProjects(statusRes?.success ? statusRes.projects : []);

      if (response.success) {
        setPortalData(response);
        setError("");
      } else {
        console.error("Dashboard load failed:", response.message);
        setError(
          "We couldn't load your dashboard right now. Please refresh the page or contact support if this continues.",
        );
      }
      setIsLoading(false);
    }

    void loadDashboard();
  }, [authClient?.contactId, authClient?.email, authClient?.leadId]);

  const client = {
    ...portalData?.client,
    name: authClient?.name || portalData?.client?.name,
    email: portalData?.client?.email || authClient?.email,
    phone: portalData?.client?.phone || authClient?.phone,
  };
  const contactId =
    authClient?.contactId || localStorage.getItem("contactId") || "";
  const tracking = journeyTracking?.contactId === contactId ? journeyTracking : undefined;
  const latestContactProjects = tracking?.projects.length ? tracking.projects : contactProjects;
  const projects =
    latestContactProjects.length > 0
      ? latestContactProjects.map((project) => ({
          id: project.id || project.projectName,
          name: project.projectName,
          status: project.projectStatus,
          startDate: project.startDate,
          endDate: project.endDate,
          completionPercentage: project.completionPercentage,
          leadId: project.leadId,
          opportunityId: project.opportunityId,
        }))
      : portalData?.projects || [];
  const pendingOverview = buildPendingApprovals({
    projectDetails: approvedProjects || projectDetails.result,
    leadIds: proformaProjectIds?.length ? proformaProjectIds : leadId ? [leadId] : [],
    projects,
    visits: projectSiteVisits,
    designs: designApprovals.result,
    invoices: proformaApprovals.result,
    budgets: budgetReview.result,
    payments: paymentReview.result,
  });
  const activeProject =
    projects.find((project) => project.id === selectedProjectId) || projects[0];
  const activeProjectId = activeProject?.id || resolvedProject?.id;
  const activeProjectName = activeProject?.name || resolvedProject?.name;
  const activeProjectRecord = latestContactProjects.find(
    (project) => (project.id || project.projectName) === activeProjectId,
  );
  const supportOptions = buildSupportCaseOptions(
    [
      ...projects,
      ...(resolvedProject?.id ? [{ ...resolvedProject, name: resolvedProject.name || "Project" }] : []),
      ...(designApprovals.result?.supportProjects || []),
    ],
    designApprovals.result?.projects || [],
  );
  // mobileProjectStatus and the /mobile/dashboard summary can format the
  // same project's name slightly differently in Salesforce. Payment terms
  // are matched by exact name, so keep the dashboard summary's version
  // around as a fallback candidate if the primary name finds nothing.
  const dashboardProjectName = portalData?.projects?.find(project => project.id === activeProjectId)?.name
    || (projects.length === 1 ? portalData?.projects?.[0]?.name : undefined);
  const activeProjectBudget = contactProjects.find(
    (project) => (project.id || project.projectName) === activeProjectId,
  )?.budget;

  // Announce each available project once, retaining dismissal across reloads.
  const availableProjectsKey = JSON.stringify(
    (projects.length > 0 ? projects : resolvedProject ? [resolvedProject] : [])
      .filter((project) => project.id && project.name?.trim())
      .map((project) => ({ id: project.id, name: project.name })),
  );
  useEffect(() => {
    if (isLoading || !contactId) return;
    const availableProjects = JSON.parse(availableProjectsKey) as { id: string; name: string }[];
    const storageKey = getCustomerNotificationStorageKeys(contactId).list;
    const newEntries: PortalNotification[] = [];
    for (const project of availableProjects) {
      const seenKey = `portalProjectAvailableSeen:${contactId}:${project.id}`;
      if (localStorage.getItem(seenKey)) continue;
      newEntries.push({
        id: `project-available:${project.id}`,
        type: "status",
        message: "Your project is scheduled to begin shortly. Stay tuned for further updates as we prepare to get started.",
        projectId: project.id,
        projectName: project.name,
        timestamp: Date.now(),
        read: false,
      });
      localStorage.setItem(seenKey, "true");
    }
    if (!newEntries.length) return;
    setNotifications((previous) => {
      const merged = [...newEntries, ...previous].slice(0, MAX_STORED_NOTIFICATIONS);
      writeStoredNotifications(storageKey, merged);
      return merged;
    });
  }, [isLoading, contactId, availableProjectsKey]);

  // Polls the same data the individual tabs already fetch on their own, so a
  // status/vendor/payment/document change is surfaced as a notification even
  // if the client never visits that tab during this session.
  const notificationProjectKey = useMemo(
    () => contactProjects.map((project) => project.id || project.projectName).join("|"),
    [contactProjects],
  );

  useEffect(() => {
    if (!contactId || isLoading) return undefined;

    let active = true;
    let polling = false;
    async function checkForUpdates() {
      if (polling) return;
      polling = true;
      try {
        await poll();
      } finally {
        polling = false;
      }
    }

    async function poll() {
      const [statusRes, supportCases] = await Promise.all([
        getProjectStatus(contactId),
        getSupportCases(contactId),
      ]);

      if (!active) return;
      const projectsList = statusRes?.success ? statusRes.projects : [];
      const firstInstallmentPaid = new Set<string>();
      const completedProjects = projectsList.filter((project) =>
        claimProjectCompletion(contactId, project),
      );
      if (completedProjects.length > 0) {
        setCompletionCelebration((previous) => previous + 1);
      }
      const allEntries: NotificationEntry[] = completedProjects.map((project) => ({
        type: "status",
        message: projectCompletionMessage(project.projectName),
        projectId: project.id,
        projectName: project.projectName,
      }));

      await Promise.all(
        (statusRes?.success ? projectsList : contactProjects).map(async (project) => {
          const projectId = project.id || project.projectName;
          const projectName = project.projectName;
          const keys = getNotificationStorageKeys(contactId, projectId);

          const [terms, files] = await Promise.all([
            projectName ? getPaymentTerms(projectName) : Promise.resolve(null),
            projectId ? getProjectFiles(projectId) : Promise.resolve(null),
          ]);

          const matchingProject = projectsList.find(
            (candidate) =>
              (candidate.id || candidate.projectName) === projectId,
          );

          const termsList = Array.isArray(terms) ? terms : [];
          if (!active) return;
          const firstInstallment = /^(?:(?:first|1st)\s+instal{1,2}ment|instal{1,2}ment\s+1)$/i;
          if (termsList.some(term => term.paymentReceived === true &&
            [term.label, term.name].some(label => label && firstInstallment.test(label.trim())))) {
            firstInstallmentPaid.add(projectId);
          }
          const filesList = Array.isArray(files) ? files : [];
          const vendorTasksByVendor: Record<string, ProjectVendorTask[]> = {};

          if (projectId && matchingProject?.vendors?.length) {
            const vendorTaskResults = await Promise.all(
              matchingProject.vendors.map(async (vendor) => {
                const vendorResponse = await getVendorTasks(
                  projectId,
                  vendor.vendorName,
                );
                return [
                  vendor.vendorName,
                  Array.isArray(vendorResponse?.tasks)
                    ? vendorResponse.tasks
                    : [],
                ] as const;
              }),
            );

            vendorTaskResults.forEach(([vendorName, tasks]) => {
              vendorTasksByVendor[vendorName] = tasks;
            });
          }

          if (!active) return;
          const previousSnapshot = readNotificationSnapshot(keys.snapshot);
          const freshSnapshot = buildNotificationSnapshot(
            matchingProject,
            vendorTasksByVendor,
            termsList,
            filesList,
          );

          // Salesforce's related list endpoints can return an incomplete
          // result for a single poll (a slow related-list query, a flaky
          // endpoint, a project still resolving) even though nothing actually
          // changed. If we replaced the snapshot outright with that poll's
          // fetch, an entry missing from just one poll would vanish from the
          // baseline and then look brand new the next time the API returned it
          // — reviving notifications the client had already cleared. Instead we
          // merge each poll's fresh data into the running baseline: fresh values
          // win when present, but nothing already seen is ever dropped, so a
          // vendor/payment/document can only be flagged "new" once, ever.
          const nextSnapshot: NotificationSnapshot = {
            projectStatus:
              freshSnapshot.projectStatus ?? previousSnapshot?.projectStatus,
            completionPercentage:
              freshSnapshot.completionPercentage ??
              previousSnapshot?.completionPercentage,
            vendors: {
              ...(previousSnapshot?.vendors || {}),
              ...freshSnapshot.vendors,
            },
            vendorCategories: {
              ...(previousSnapshot?.vendorCategories || {}),
              ...freshSnapshot.vendorCategories,
            },
            vendorStatuses: {
              ...(previousSnapshot?.vendorStatuses || {}),
              ...freshSnapshot.vendorStatuses,
            },
            vendorTasks: {
              ...(previousSnapshot?.vendorTasks || {}),
              ...freshSnapshot.vendorTasks,
            },
            paymentTerms: {
              ...(previousSnapshot?.paymentTerms || {}),
              ...freshSnapshot.paymentTerms,
            },
            documents: mergeNotificationDocuments(
              previousSnapshot?.documents || [],
              freshSnapshot.documents,
            ),
          };
          writeNotificationSnapshot(keys.snapshot, nextSnapshot);

          const diffs = previousSnapshot
            ? diffNotificationSnapshots(
                previousSnapshot,
                nextSnapshot,
                projectName,
              ).map((entry) => ({
                ...entry,
                projectId,
                projectName,
              }))
            : [];

          const now = new Date();
          const today = paymentReminderDate(now);
          const paymentDueSeenKey = `portalPaymentDueSeen:${contactId}:${projectId}`;
          let seenData: { date: string; seen: string[] } = { date: "", seen: [] };
          try {
            const raw = window.localStorage.getItem(paymentDueSeenKey);
            if (raw) seenData = JSON.parse(raw) as { date: string; seen: string[] };
          } catch {
            /* ignore parse errors */
          }
          const seenToday = seenData.date === today ? seenData.seen : [];
          const paymentDueEntries: NotificationEntry[] = [];

          termsList.forEach((term) => {
            const message = getPaymentReminder(term, now);
            if (!message) return;
            const alertKey = `${term.id || term.label || term.name}:${term.dueDate}`;
            if (seenToday.includes(alertKey)) return;
            seenToday.push(alertKey);
            paymentDueEntries.push(
              {
                ...annotateNotificationWithProject(
                  { type: "paymentDue", message },
                  projectName,
                ),
                projectId,
                projectName,
              },
            );
          });

          if (paymentDueEntries.length > 0) {
            window.localStorage.setItem(
              paymentDueSeenKey,
              JSON.stringify({ date: today, seen: seenToday }),
            );
          }

          allEntries.push(...diffs, ...paymentDueEntries);
        }),
      );

      if (!active) return;
      setJourneyTracking(previous => ({
        contactId,
        projects: statusRes?.success ? projectsList : previous?.contactId === contactId ? previous.projects : [],
        firstInstallmentPaid: new Set([...(previous?.contactId === contactId ? previous.firstInstallmentPaid : []), ...firstInstallmentPaid]),
      }));
      const caseNotifications = supportCases ? collectCaseNotifications(contactId, supportCases) : [];
      if (allEntries.length === 0 && caseNotifications.length === 0) return;

      setNotifications((prev) => {
        const newEntries: PortalNotification[] = allEntries.map(
          (entry, index) => ({
            id: `${Date.now()}-${index}`,
            type: entry.type,
            message: entry.message,
            documentUrl: entry.documentUrl,
            caseId: entry.caseId,
            projectId: entry.projectId,
            projectName: entry.projectName,
            timestamp: Date.now(),
            read: false,
          }),
        );
        const existingIds = new Set(prev.map((item) => item.id));
        const newCaseNotifications = caseNotifications.filter((item) => !existingIds.has(item.id));
        const merged = [...newCaseNotifications, ...newEntries, ...prev].slice(0, MAX_STORED_NOTIFICATIONS);
        writeStoredNotifications(
          getCustomerNotificationStorageKeys(contactId).list,
          merged,
        );
        return merged;
      });
    }

    void checkForUpdates();
    const interval = window.setInterval(() => {
      void checkForUpdates();
    }, NOTIFICATION_POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [contactId, contactProjects, isLoading, notificationProjectKey]);

  const tabIcons = {
    profile: FiUserCheck,
    siteVisit: FiCalendar,
    projectDetails: FiHome,
    supervisor: FiUserCheck,
    approvals: FiCheckCircle,
    notifications: FiBell,
    status: FiCalendar,
    vendor: FiBriefcase,
    payment: FiCreditCard,
    documents: FiFileText,
    cases: FiHeadphones,
  };
  const desktopNavItems = dashboardTabs.map(tab => ({ ...tab, icon: tabIcons[tab.id] }));

  const handleLogout = () => {
    setShowLogoutConfirm(false);
    logout();
    navigate("/login", { replace: true });
  };

  const projectReminder: PortalNotification = {
    id: "project-details-reminder",
    type: "projectDetails",
    message: "Please fill in your project details form.",
    timestamp: projectReminderHistory.reminder?.timestamp || 0,
    read: projectReminderHistory.reminder?.read || false,
  };
  const reminderNotifications = projectReminderHistory.reminder && !projectReminderHistory.reminder.dismissed
    ? [projectReminder, ...notifications] : notifications;
  const approvalNotifications: PortalNotification[] = [...conversionHistory.notifications, ...approvalHistory.notifications, ...reminderNotifications];
  const supervisorNotifications: PortalNotification[] = [...supervisorHistory.notifications, ...approvalNotifications];
  const visibleNotifications: PortalNotification[] = [...agreementHistory.notifications, ...paymentHistory.notifications, ...budgetHistory.notifications, ...proformaHistory.notifications, ...designHistory.notifications, ...siteVisitHistory.notifications, ...supervisorNotifications].sort((a, b) => b.timestamp - a.timestamp);
  const unreadNotificationCount = visibleNotifications.filter(
    (notification) => !notification.read,
  ).length;
  const unreadNotificationLabel = formatNotificationCount(
    unreadNotificationCount,
  );

  const handleTabChange = (tabId: DashboardTabId, approval?: ApprovalCategory) => {
    if (isProjectTrackingTab(tabId)) setTrackingExpanded(true);
    if (tabId === "approvals") setApprovalsExpanded(true);
    if (tabId !== activeDashboardTab || (approval && approval !== selectedApproval)) {
      void navigate(dashboardSectionPath(tabId, approval));
    }
    setIsMobileMenuOpen(false);
  };

  const [showProjectDetailsHelp, setShowProjectDetailsHelp] = useState(false);
  const hasSubmittedProject = projectDetails.result?.projectSubmitted === true;
  const projectDetailsAction = leadId ? (
    <button
      type="button"
      className="projectDetails__submit"
      aria-describedby="project-details-action-help"
      disabled={projectDetails.loading || !projectDetails.result?.success || typeof projectDetails.result.projectSubmitted !== "boolean"}
      onClick={() => {
        setAddingProject(projectDetails.result?.projectSubmitted === true);
        if (needsProjectDetails) projectReminderHistory.markRead();
        handleTabChange("projectDetails");
      }}
    >
      {hasSubmittedProject ? "Add Additional Project" : "Complete Project Details"}
    </button>
  ) : null;

  const handleNotificationClick = (notification: PortalNotification) => {
    if (notification.id.startsWith("client-agreement:") || notification.id.startsWith("client-agreement-signed:")) { agreementHistory.markRead(notification.id); setIsNotificationPanelOpen(false); return; }
    if (notification.paymentOpportunityId) {
      setHighlightPaymentId(notification.paymentOpportunityId);
      paymentHistory.markRead(notification.id);
      setIsNotificationPanelOpen(false);
      handleTabChange("approvals", "Payment Terms Approvals");
      return;
    }
    if (notification.budgetOpportunityId) {
      setHighlightBudgetId(notification.budgetOpportunityId);
      budgetHistory.markRead(notification.id);
      setIsNotificationPanelOpen(false);
      handleTabChange("approvals", "Budget Review Approvals");
      return;
    }
    if (notification.invoiceId) {
      proformaHistory.markRead(notification.id);
      setHighlightInvoiceId(notification.invoiceId);
      setIsNotificationPanelOpen(false);
      handleTabChange("approvals", "Proforma Invoice Approvals");
      return;
    }
    if (notification.designId) {
      designHistory.markRead(notification.id);
      setHighlightDesignId(notification.designId);
      setIsNotificationPanelOpen(false);
      handleTabChange("approvals", "3D Design Approvals");
      return;
    }
    if (notification.type === "siteVisit") { setSelectedSiteVisitLeadId(notification.siteVisitLeadId); siteVisitHistory.markRead(notification.id); setIsNotificationPanelOpen(false); handleTabChange("siteVisit"); return; }
    if (notification.id.startsWith("supervisor-assigned:")) {
      setSelectedSupervisorLeadId(notification.id.slice("supervisor-assigned:".length));
      supervisorHistory.markRead(notification.id);
      setIsNotificationPanelOpen(false);
      handleTabChange("supervisor");
      return;
    }
    if (notification.id.startsWith("project-converted:")) {
      conversionHistory.markRead(notification.id);
      setIsNotificationPanelOpen(false);
      handleTabChange("approvals", "3D Design Approvals");
      return;
    }
    if (notification.id.startsWith("project-details-approved:")) {
      setAddingProject(false);
      setSelectedProjectDetailsLeadId(notification.id.slice("project-details-approved:".length));
      handleTabChange("projectDetails");
      approvalHistory.markRead(notification.id);
      setIsNotificationPanelOpen(false);
      return;
    }
    if (notification.type === "projectDetails") {
      setAddingProject(false);
      projectReminderHistory.markRead();
      setIsNotificationPanelOpen(false);
      handleTabChange("projectDetails");
      return;
    }
    setNotifications((prev) => {
      const updated = prev.map((item) =>
        item.id === notification.id ? { ...item, read: true } : item,
      );
      if (contactId) {
        writeStoredNotifications(
          getCustomerNotificationStorageKeys(contactId).list,
          updated,
        );
      }
      return updated;
    });
    if (notification.projectId) {
      setSelectedProjectId(notification.projectId);
    }
    setIsNotificationPanelOpen(false);
    if (notification.type === "documents" && notification.documentUrl) {
      setHighlightDocumentUrl(notification.documentUrl);
      handleTabChange("documents");
      return;
    }
    if (notification.type === "cases" && notification.caseId) {
      setHighlightCaseId(notification.caseId);
      handleTabChange("cases");
      return;
    }
    handleTabChange(
      notification.type === "paymentDue" ? "payment" : notification.type,
    );
  };

  const handleDeleteNotification = (notificationId: string) => {
    if (notificationId.startsWith("client-agreement:") || notificationId.startsWith("client-agreement-signed:")) { agreementHistory.dismiss(notificationId); return; }
    if (notificationId.startsWith("payment-approval:")) { paymentHistory.dismiss(notificationId); return; }
    if (notificationId.startsWith("budget-approval:")) { budgetHistory.dismiss(notificationId); return; }
    if (notificationId.startsWith("proforma-approval:")) { proformaHistory.dismiss(notificationId); return; }
    if (notificationId.startsWith("design-approval:")) { designHistory.dismiss(notificationId); return; }
    if (notificationId.startsWith("site-visit:")) { siteVisitHistory.dismiss(notificationId); return; }
    if (notificationId.startsWith("supervisor-assigned:")) { supervisorHistory.dismiss(notificationId); return; }
    if (notificationId.startsWith("project-converted:")) { conversionHistory.dismiss(notificationId); return; }
    if (notificationId.startsWith("project-details-approved:")) { approvalHistory.dismiss(notificationId); return; }
    if (notificationId === "project-details-reminder") { projectReminderHistory.dismiss(); return; }
    setNotifications((prev) => {
      const updated = prev.filter((n) => n.id !== notificationId);
      if (contactId) {
        writeStoredNotifications(
          getCustomerNotificationStorageKeys(contactId).list,
          updated,
        );
      }
      return updated;
    });
  };

  const handleMarkAllNotificationsRead = () => {
    agreementHistory.markAllRead();
    paymentHistory.markAllRead();
    budgetHistory.markAllRead();
    proformaHistory.markAllRead();
    designHistory.markAllRead();
    siteVisitHistory.markAllRead();
    supervisorHistory.markAllRead();
    conversionHistory.markAllRead();
    approvalHistory.markAllRead();
    projectReminderHistory.markRead();
    setNotifications((prev) => {
      const updated = prev.map((item) => ({ ...item, read: true }));
      if (contactId) {
        writeStoredNotifications(
          getCustomerNotificationStorageKeys(contactId).list,
          updated,
        );
      }
      return updated;
    });
  };

  const reviewPendingItem = (item: PendingItem) => {
    if (item.kind === "siteVisit") {
      setSelectedSiteVisitLeadId(item.targetId);
      handleTabChange("siteVisit");
      return;
    }
    const categories: Record<Exclude<PendingItem['kind'], 'siteVisit'>, ApprovalCategory> = {
      design: "3D Design Approvals",
      invoice: "Proforma Invoice Approvals",
      budget: "Budget Review Approvals",
      payment: "Payment Terms Approvals",
    };
    setHighlightDesignId(item.kind === "design" ? item.targetId : null);
    setHighlightInvoiceId(item.kind === "invoice" ? item.targetId : null);
    setHighlightBudgetId(item.kind === "budget" ? item.targetId : null);
    setHighlightPaymentId(item.kind === "payment" ? item.targetId : null);
    handleTabChange("approvals", categories[item.kind]);
  };
  const pendingApprovalsPanel = <PendingApprovals overview={pendingOverview} onReview={reviewPendingItem} />;

  const journeyProjects = buildProjectJourneys({
    projects,
    details: approvedProjects || projectDetails.result,
    leadId,
    visits: projectSiteVisits,
    opportunityProjects: designApprovals.result?.success ? designApprovals.result.projects : undefined,
    designs: designApprovals.result?.success ? designApprovals.result.designs : undefined,
    invoices: proformaApprovals.result?.success ? proformaApprovals.result.invoices : undefined,
    budgets: budgetReview.result,
    payments: paymentReview.result,
    agreements: agreementHistory.milestones,
    assignedSupervisorLeadIds: supervisorHistory.assignedLeadIds,
    firstInstallmentPaid: tracking?.firstInstallmentPaid,
    pending: pendingOverview,
  });

  const selectedLeadJourney = selectedLeadJourneyId
    ? journeyProjects.find(project => project.id === selectedLeadJourneyId || project.siteVisitLeadId === selectedLeadJourneyId)
    : undefined;

  function selectJourneyProject(id: string) {
    if (projects.some(project => project.id === id)) {
      selectProject(id);
    } else {
      setSelectedLeadJourneyId(id);
    }
  }
  function openProjectTimeline(projectId: string) {
    const timelineProject = journeyProjects.find(project => project.id === projectId || project.siteVisitLeadId === projectId);
    if (timelineProject) selectJourneyProject(timelineProject.id);
    handleTabChange("profile");
  }

  return (
    <main className="dashboardPage">
      <ProjectCompletionConfetti celebration={completionCelebration} />
      <LogoutModal
        isOpen={showLogoutConfirm}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={handleLogout}
      />

      <SupportCaseModal
        isOpen={isSupportModalOpen}
        contactId={contactId}
        projectId={activeProjectId}
        projects={supportOptions}
        onCaseCreated={(subject, caseId) => {
          setSupportCasesRefreshKey((current) => current + 1);
          const notification = caseRaisedNotification(subject, caseId);
          if (caseId) {
            const key = caseNotificationSnapshotKey(contactId);
            const snapshot = readCaseNotificationSnapshot(key);
            if (snapshot && !snapshot[caseId]) {
              snapshot[caseId] = { isClosed: false };
              window.localStorage.setItem(key, JSON.stringify(snapshot));
            }
          }
          setNotifications((previous) => {
            if (previous.some((item) => item.id === notification.id)) return previous;
            const updated = [notification, ...previous].slice(0, MAX_STORED_NOTIFICATIONS);
            writeStoredNotifications(getCustomerNotificationStorageKeys(contactId).list, updated);
            return updated;
          });
        }}
        onClose={() => setIsSupportModalOpen(false)}
      />

      <div className="dashboardPage__ambient" aria-hidden="true">
        <span className="dashboardPage__orb dashboardPage__orb--gold" />
        <span className="dashboardPage__orb dashboardPage__orb--blue" />
        <span className="dashboardPage__grid" />
      </div>

      <section className={`dashboardShell${isSidebarCollapsed ? " dashboardShell--sidebarCollapsed" : ""}`}>
        <header className="dashboardMobileBar">
          <button
            type="button"
            className="dashboardMobileBar__menuToggle"
            onClick={() => setIsMobileMenuOpen((value) => !value)}
            aria-expanded={isMobileMenuOpen}
            aria-label="Toggle navigation menu"
          >
            {isMobileMenuOpen ? <FiX /> : <FiMenu />}
          </button>

          <button
            type="button"
            className="dashboardMobileBar__brand"
            onClick={() => handleTabChange("profile")}
          >
            <img
              src="/images/Logos/Arelia.png"
              alt="Arelia logo"
              className="dashboardMobileBar__brandLogo"
            />
            <span className="dashboardMobileBar__brandText">
              <strong>ARELIA</strong>
              <small>Client Portal</small>
            </span>
          </button>

          <div className="dashboardMobileBar__actions">
              <NotificationBell
                wrapperClassName="dashboardMobileBar__notifications"
                notifications={visibleNotifications}
                isOpen={isNotificationPanelOpen}
                onToggle={() => setIsNotificationPanelOpen((value) => !value)}
                onClose={() => setIsNotificationPanelOpen(false)}
                onNotificationClick={handleNotificationClick}
                onMarkAllRead={handleMarkAllNotificationsRead}
                onDeleteNotification={handleDeleteNotification}
              />

            <AccountMenu
              wrapperClassName="dashboardMobileBar__account"
              isOpen={isProfileMenuOpen}
              onToggle={() => setIsProfileMenuOpen((value) => !value)}
              onClose={() => setIsProfileMenuOpen(false)}
              clientName={client?.name}
              clientEmail={client?.email}
                clientPhone={client?.phone}
              onLogoutRequest={() => {
                setIsProfileMenuOpen(false);
                setShowLogoutConfirm(true);
              }}
            />
          </div>
        </header>

        <AnimatePresence>
          {isMobileMenuOpen ? (
            <>
              <motion.div
                className="dashboardMobileDrawer__backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileMenuOpen(false)}
              />
              <motion.nav
                className="dashboardMobileDrawer"
                aria-label="Client portal sections"
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {desktopNavItems.map((item) => {
                  if (item.id === "status") return <ProjectTrackingNavigation key="projectTracking" mobile
                    activeTab={activeDashboardTab} expanded={trackingExpanded}
                    onToggle={() => setTrackingExpanded(value => !value)} onSelect={handleTabChange} />;
                  if (isProjectTrackingTab(item.id)) return null;
                  if (item.id === "approvals") return <ApprovalNavigation key={item.id} mobile
                    active={activeDashboardTab === "approvals"} expanded={approvalsExpanded} selected={selectedApproval}
                    onToggle={() => setApprovalsExpanded(value => !value)}
                    onSelect={category => handleTabChange("approvals", category)} />;
                  const Icon = item.icon;
                  const isActive = activeDashboardTab === item.id;
                  const notificationBadge =
                    item.id === "notifications" ? unreadNotificationLabel : null;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`dashboardMobileDrawer__link${isActive ? " is-active" : ""}`}
                      onClick={() => handleTabChange(item.id)}
                    >
                      <Icon />
                      <span className="dashboardMobileDrawer__linkLabel">
                        {item.label}
                      </span>
                      {notificationBadge ? (
                        <span className="dashboardNavBadge">
                          {notificationBadge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="dashboardMobileDrawer__link dashboardMobileDrawer__link--support"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsSupportModalOpen(true);
                  }}
                >
                  <FiPhone />
                  <span>Contact Support</span>
                </button>
                <button
                  type="button"
                  className="dashboardMobileDrawer__link dashboardMobileDrawer__link--logout"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setShowLogoutConfirm(true);
                  }}
                >
                  <FiLogOut />
                  <span>Logout</span>
                </button>
              </motion.nav>
            </>
          ) : null}
        </AnimatePresence>

        <aside id="dashboard-sidebar" className="dashboardRail">
          <div className="dashboardRail__brandWrap">
            <button
              type="button"
              className="dashboardRail__brand"
              aria-label="Arelia Client Portal"
              title="Arelia Client Portal"
              onClick={() => handleTabChange("profile")}
            >
              <img
                src="/images/Logos/Arelia.png"
                alt="Arelia logo"
                className="dashboardRail__brandLogo"
              />
              <span className="dashboardRail__brandText">
                <strong className="dashboardRail__brandTitle">ARELIA</strong>
                <span className="dashboardRail__brandSubtitle">
                  Client Portal
                </span>
              </span>
            </button>
          </div>

          <button
            type="button"
            className="dashboardRail__toggle"
            aria-label={sidebarToggleLabel}
            aria-expanded={!isSidebarCollapsed}
            aria-controls="dashboard-sidebar"
            title={sidebarToggleLabel}
            onClick={() => setIsSidebarCollapsed(value => !value)}
          >
            {isSidebarCollapsed ? <FiChevronRight aria-hidden="true" /> : <FiChevronLeft aria-hidden="true" />}
          </button>

          <nav
            className="dashboardRail__nav"
            aria-label="Client portal sections"
          >
            {desktopNavItems.map((item) => {
              if (item.id === "status") return <ProjectTrackingNavigation key="projectTracking"
                activeTab={activeDashboardTab} expanded={trackingExpanded}
                onToggle={() => setTrackingExpanded(value => !value)} onSelect={handleTabChange} />;
              if (isProjectTrackingTab(item.id)) return null;
              if (item.id === "approvals") return <ApprovalNavigation key={item.id}
                active={activeDashboardTab === "approvals"} expanded={approvalsExpanded} selected={selectedApproval}
                onToggle={() => setApprovalsExpanded(value => !value)}
                onSelect={category => handleTabChange("approvals", category)} />;
              const Icon = item.icon;
              const isActive = activeDashboardTab === item.id;
              const notificationBadge =
                item.id === "notifications" ? unreadNotificationLabel : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`dashboardRail__link${isActive ? " is-active" : ""}`}
                  title={item.label}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => handleTabChange(item.id)}
                >
                  <Icon />
                  <span className="dashboardRail__linkLabel">{item.label}</span>
                  {notificationBadge ? (
                    <span className="dashboardNavBadge">
                      {notificationBadge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            className="dashboardRail__support"
            title="Contact Support"
            aria-label="Contact Support"
            onClick={() => setIsSupportModalOpen(true)}
          >
            <span className="dashboardRail__supportIcon" aria-hidden="true">
              <FiHeadphones />
            </span>
            <strong>Need help?</strong>
            <p>Our team is here to assist</p>
            <span className="dashboardRail__supportCta">Contact Support</span>
          </button>
        </aside>

        <div className="dashboardWorkspace">
          <header className={deferredDashboardTab === "profile" ? "dashboardWorkspace__topbar dashboardWorkspace__topbar--profile" : "dashboardWorkspace__topbar"}>
            <div className="dashboardWorkspace__topbarCopy">
              <p className="dashboardWorkspace__eyebrow">
                {dashboardTabs.find((tab) => tab.id === deferredDashboardTab)
                  ?.label || "Client Portal"}
              </p>
            </div>

            <div className="dashboardWorkspace__topbarActions">
              <NotificationBell
                notifications={visibleNotifications}
                isOpen={isNotificationPanelOpen}
                onToggle={() => setIsNotificationPanelOpen((value) => !value)}
                onClose={() => setIsNotificationPanelOpen(false)}
                onNotificationClick={handleNotificationClick}
                onMarkAllRead={handleMarkAllNotificationsRead}
                onDeleteNotification={handleDeleteNotification}
              />

              <AccountMenu
                isOpen={isProfileMenuOpen}
                onToggle={() => setIsProfileMenuOpen((value) => !value)}
                onClose={() => setIsProfileMenuOpen(false)}
                clientName={client?.name}
                clientEmail={client?.email}
                clientPhone={client?.phone}
                onLogoutRequest={() => {
                  setIsProfileMenuOpen(false);
                  setShowLogoutConfirm(true);
                }}
              />
            </div>
          </header>

          {needsProjectDetails && activeDashboardTab !== "projectDetails" && activeDashboardTab !== "profile" ? (
            <button type="button" className="projectDetailsReminder" onClick={() => handleNotificationClick(projectReminder)}>
              Please fill in your project details form. <span aria-hidden="true">→</span>
            </button>
          ) : null}
          {isLoading && (deferredDashboardTab !== "projectDetails" && deferredDashboardTab !== "supervisor" && deferredDashboardTab !== "siteVisit" && deferredDashboardTab !== "notifications" && deferredDashboardTab !== "approvals") ? (
            <div className="dashboardState">Loading your portal...</div>
          ) : null}
          {!isLoading && error && (deferredDashboardTab !== "projectDetails" && deferredDashboardTab !== "supervisor" && deferredDashboardTab !== "siteVisit" && deferredDashboardTab !== "notifications" && deferredDashboardTab !== "approvals") ? (
            <div className="dashboardError">{error}</div>
          ) : null}
          {!isLoading && !error && deferredSearch !== search ? (
            <div className="dashboardState">Loading section...</div>
          ) : null}

          {((!isLoading && !error) || deferredDashboardTab === "projectDetails" || deferredDashboardTab === "supervisor" || deferredDashboardTab === "siteVisit" || deferredDashboardTab === "notifications" || deferredDashboardTab === "approvals") ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={deferredDashboardTab}
                className={`dashboardContent${(deferredDashboardTab === "profile" || deferredDashboardTab === "status" || deferredDashboardTab === "documents" || deferredDashboardTab === "cases" || deferredDashboardTab === "notifications" || deferredDashboardTab === "payment" || deferredDashboardTab === "vendor" || deferredDashboardTab === "projectDetails" || deferredDashboardTab === "supervisor" || deferredDashboardTab === "siteVisit" || (deferredDashboardTab === "approvals" && (deferredApproval === "3D Design Approvals" || deferredApproval === "Proforma Invoice Approvals" || deferredApproval === "Budget Review Approvals" || deferredApproval === "Payment Terms Approvals"))) ? " dashboardContent--wide" : ""}`}
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                {deferredDashboardTab === "profile" ? (
                  <>
                    <motion.header
                      className="dashboardHero dashboardHero--profile"
                      initial={{ opacity: 0, y: 24 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <div
                        className="dashboardHero__lighting"
                        aria-hidden="true"
                      />
                      <span
                        className="dashboardHero__streak dashboardHero__streak--one"
                        aria-hidden="true"
                      />
                      <span
                        className="dashboardHero__streak dashboardHero__streak--two"
                        aria-hidden="true"
                      />
                      <span
                        className="dashboardHero__streak dashboardHero__streak--three"
                        aria-hidden="true"
                      />

                      <div className="dashboardHero__identity">
                        <span
                          className="dashboardHero__avatar"
                          aria-hidden="true"
                        >
                          {getInitials(client?.name)}
                        </span>
                        <div className="dashboardHero__copy dashboardHero__copy--minimal">
                          <p className="dashboardHero__eyebrow">
                            Client Portal
                          </p>
                          <h1 className="dashboardHero__title">
                            Welcome back
                            {client?.name ? (
                              <>
                                ,
                                <span className="dashboardHero__titleName">
                                  {client.name}
                                </span>
                              </>
                            ) : null}
                          </h1>
                          <p className="dashboardHero__subtitle">
                            Your private Arelia workspace for refined project
                            oversight, milestones, and concierge-level project
                            communication.
                          </p>
                        </div>
                      </div>

                      {client ? (
                        <div className="dashboardHero__contactRow">
                          <div className="dashboardHero__contactItem">
                            <FiBriefcase aria-hidden="true" />
                            <div>
                              <span>Full Name</span>
                              <strong>
                                {client.name || "Not available"}
                              </strong>
                            </div>
                          </div>
                          <div className="dashboardHero__contactItem">
                            <FiMail aria-hidden="true" />
                            <div>
                              <span>Email</span>
                              <strong>{client.email || "Not available"}</strong>
                            </div>
                          </div>
                          <div className="dashboardHero__contactItem">
                            <FiPhone aria-hidden="true" />
                            <div>
                              <span>Phone</span>
                              <strong>{client.phone || "Not available"}</strong>
                            </div>
                          </div>
                          {leadId && (
                            <div
                              className="dashboardHero__projectAction"
                              onPointerEnter={event => {
                                if (event.pointerType === "mouse") setShowProjectDetailsHelp(true);
                              }}
                              onPointerLeave={event => {
                                if (event.pointerType === "mouse") setShowProjectDetailsHelp(false);
                              }}
                              onFocus={event => {
                                if (event.target.matches(":focus-visible")) setShowProjectDetailsHelp(true);
                              }}
                              onBlur={() => setShowProjectDetailsHelp(false)}
                              onKeyDown={event => {
                                if (event.key === "Escape") setShowProjectDetailsHelp(false);
                              }}
                            >
                              {projectDetailsAction}
                              <p id="project-details-action-help" className="dashboardHero__projectActionHelp" role="tooltip" hidden={!showProjectDetailsHelp}>
                                {hasSubmittedProject
                                  ? "Planning another space? Add a project to share its details."
                                  : "Share your project details so we can help create your perfect space."}
                              </p>
                            </div>
                          )}
                        </div>
                      ) : null}
                    </motion.header>

                    <ProjectJourney projects={journeyProjects} selectedId={selectedLeadJourney?.id || activeProjectId}
                      onSelect={selectJourneyProject}
                      onOpenProjectDetails={() => handleTabChange("projectDetails")}
                      onOpenSupervisor={projectLeadId => {
                        setSelectedSupervisorLeadId(projectLeadId);
                        handleTabChange("supervisor");
                      }}
                      onOpenSiteVisit={projectLeadId => {
                        setSelectedSiteVisitLeadId(projectLeadId);
                        handleTabChange("siteVisit");
                      }}
                      onOpenDesignApprovals={projectId => {
                        setJourneyDesignProjectId(projectId);
                        setHighlightDesignId(null);
                        handleTabChange("approvals", "3D Design Approvals");
                      }}
                      onOpenProformaApprovals={projectId => {
                        setJourneyInvoiceProjectId(projectId);
                        setHighlightInvoiceId(null);
                        handleTabChange("approvals", "Proforma Invoice Approvals");
                      }}
                      onOpenBudgetApprovals={projectId => {
                        setJourneyBudgetProjectId(projectId);
                        setHighlightBudgetId(null);
                        handleTabChange("approvals", "Budget Review Approvals");
                      }}
                      onOpenPaymentApprovals={projectId => {
                        setJourneyPaymentProjectId(projectId);
                        setHighlightPaymentId(null);
                        handleTabChange("approvals", "Payment Terms Approvals");
                      }}
                      onOpenPaymentSchedule={projectId => {
                        selectJourneyProject(projectId);
                        handleTabChange("payment");
                      }}
                      onOpenProjectStatus={projectId => {
                        selectJourneyProject(projectId);
                        handleTabChange("status");
                      }} />

                    {(projects.length > 0 || pendingOverview.count > 0) && <motion.section
                      className="dashboardSection dashboardSection--profile"
                      initial="hidden"
                      animate="visible"
                      variants={{ visible: staggerTransition }}
                    >
                      {projects.length > 0 ? (<>
                      <div className="dashboardSection__heading dashboardSection__heading--profile">
                        <div>
                          <p className="dashboardSection__eyebrow">
                            Project Snapshot
                          </p>
                          <h2 className="dashboardSection__title dashboardSection__title--profile">
                            {projects.length > 1
                              ? "Your projects"
                              : "Your current project"}
                          </h2>
                        </div>
                        {projects.length > 1 ? (
                          <span className="dashboardSection__chip">
                            {projects.length} active projects
                          </span>
                        ) : null}
                      </div>

                      <div className="dashboardProjectRow">
                        <div className="dashboardProjectList">
                          {projects.length > 0 ? (
                            projects.map((project) => {
                              const isActive = project.id === activeProjectId;
                              const completion =
                                project.completionPercentage != null
                                  ? Math.round(project.completionPercentage)
                                  : null;
                              return (
                                <motion.button
                                  key={project.id}
                                  type="button"
                                  className={`dashboardProjectSpotlight${
                                    isActive ? " is-active" : ""
                                  }`}
                                  variants={fadeUpItem}
                                  whileHover={{
                                    x: 3,
                                    transition: { duration: 0.2 },
                                  }}
                                  onClick={() => {
                                    selectProject(project.id);
                                    handleTabChange("status");
                                  }}
                                >
                                  <span
                                    className="dashboardProjectSpotlight__icon"
                                    aria-hidden="true"
                                  >
                                    <FiHome />
                                  </span>
                                  <div className="dashboardProjectSpotlight__copy">
                                    <div className="dashboardSection__ruleHeading dashboardSection__ruleHeading--inverse">
                                      <p>Project Overview</p>
                                      <span />
                                    </div>
                                    <div className="dashboardProjectSpotlight__titleRow">
                                      <h3>{project.name}</h3>
                                      <span className="dashboardProjectSpotlight__badge">
                                        {isActive
                                          ? "Selected"
                                          : project.status || "Active"}
                                      </span>
                                    </div>
                                    <p className="dashboardProjectSpotlight__description">
                                      Access live progress, budget checkpoints,
                                      milestone updates, and the private project
                                      archive.
                                    </p>
                                    {completion != null ? (
                                      <div className="dashboardProjectSpotlight__progress">
                                        <span>Completion</span>
                                        <strong>
                                          {completion >= 100
                                            ? "Completed"
                                            : "Ongoing"}
                                        </strong>
                                        <div className="dashboardProjectSpotlight__progressBarRow">
                                          <div className="dashboardProgressBar">
                                            <motion.div
                                              className="dashboardProgressBar__fill"
                                              initial={{ width: 0 }}
                                              animate={{
                                                width: `${completion}%`,
                                              }}
                                              transition={{
                                                duration: 1,
                                                ease: [0.22, 1, 0.36, 1],
                                              }}
                                            />
                                          </div>
                                          <span className="dashboardProjectSpotlight__percent">
                                            {completion}%
                                          </span>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="dashboardProjectSpotlight__meta">
                                        <span>Completion</span>
                                        <strong>Ongoing</strong>
                                      </div>
                                    )}
                                  </div>
                                </motion.button>
                              );
                            })
                          ) : (
                            <motion.button
                              type="button"
                              className="dashboardProjectSpotlight"
                              variants={fadeUpItem}
                              whileHover={{
                                x: 3,
                                transition: { duration: 0.2 },
                              }}
                              onClick={() => handleTabChange("status")}
                            >
                              <span
                                className="dashboardProjectSpotlight__icon"
                                aria-hidden="true"
                              >
                                <FiHome />
                              </span>
                              <div className="dashboardProjectSpotlight__copy">
                                <div className="dashboardSection__ruleHeading dashboardSection__ruleHeading--inverse">
                                  <p>Project Access</p>
                                  <span />
                                </div>
                                <div className="dashboardProjectSpotlight__titleRow">
                                  <h3>
                                    {resolvedProject?.name ||
                                      "View Project Status"}
                                  </h3>
                                  <span className="dashboardProjectSpotlight__badge">
                                    Active Phase
                                  </span>
                                </div>
                                <p className="dashboardProjectSpotlight__description">
                                  Access live progress, budget checkpoints,
                                  milestone updates, and the private project
                                  archive.
                                </p>
                                <div className="dashboardProjectSpotlight__meta">
                                  <span>Completion</span>
                                  <strong>
                                    {resolvedProject?.id
                                      ? "Ongoing"
                                      : "No project"}
                                  </strong>
                                </div>
                              </div>
                            </motion.button>
                          )}
                        </div>

                        <motion.div
                          className="dashboardProjectAside"
                          variants={fadeUpItem}
                        >
                          <div className="dashboardProjectAside__card">
                            <div className="dashboardProjectAside__row">
                              <span
                                className="dashboardProjectAside__icon"
                                aria-hidden="true"
                              >
                                <FiHome />
                              </span>
                              <div className="dashboardProjectAside__copy">
                                <strong>Stay informed</strong>
                                <p>Real-time document access in one place.</p>
                                {activeProjectName ? (
                                  <span className="dashboardProjectAside__scope">
                                    For {activeProjectName}
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            <button
                              type="button"
                              className="dashboardProjectAside__link"
                              onClick={() => handleTabChange("documents")}
                            >
                              <span>View all Documents</span>
                              <FiArrowRight aria-hidden="true" />
                            </button>

                            <div
                              className="dashboardProjectAside__divider"
                              aria-hidden="true"
                            />

                            <button
                              type="button"
                              className="dashboardProjectSpotlight__cta"
                              onClick={() => handleTabChange("status")}
                            >
                              <span>View Project Status</span>
                              <FiArrowRight aria-hidden="true" />
                            </button>
                          </div>
                        </motion.div>
                      </div>
                      {pendingOverview.count > 0 && <div className="dashboardSnapshotApprovals">{pendingApprovalsPanel}</div>}
                      </>) : pendingApprovalsPanel}
                    </motion.section>}
                  </>
                ) : null}

                {deferredDashboardTab === "supervisor" ? (
                  <ProjectSupervisorsPanel leadId={leadId} projects={projectDetails.result}
                    selectedLeadId={selectedSupervisorLeadId} onSelectProject={setSelectedSupervisorLeadId}
                    loading={projectDetails.loading} reload={projectDetails.reload}
                    supervisor={supervisor} />
                ) : null}
                {deferredDashboardTab === "projectDetails" ? (
                  !leadId ? <section className="dashboardSection">
                      <h2 className="dashboardSection__title">Project Details</h2>
                      {projects.length ? projects.map(project => (
                        <article key={project.id} className="dashboardInfoCard">
                          <h3>{project.name}</h3>
                          {"description" in project && project.description && <p>{project.description}</p>}
                          {project.status && <p>Status: {project.status}</p>}
                          {project.startDate && <p>Start date: {project.startDate}</p>}
                          {project.endDate && <p>End date: {project.endDate}</p>}
                        </article>
                      )) : <div className="dashboardEmptyState">Project details are not available yet.</div>}
                    </section>
                    : projectDetails.loading ? <p role="status">Loading project details…</p>
                    : !projectDetails.result?.success ? <div className="dashboardEmptyState">
                      <p role="alert">{projectDetails.result?.message || "Unable to load project details."}</p>
                      <button type="button" onClick={projectDetails.reload}>Retry</button>
                    </div>
                    : <ProjectDetailsPanel key={leadId} leadId={leadId} result={projectDetails.result}
                        selectedLeadId={selectedProjectDetailsLeadId} onSelectProject={setSelectedProjectDetailsLeadId}
                        addingProject={addingProject} onCancel={() => setAddingProject(false)}
                        onSaved={() => { setAddingProject(false); projectDetails.reload(); }} reload={projectDetails.reload} />
                ) : null}
                {deferredDashboardTab === "siteVisit" ? <ProjectSiteVisitCarousel visits={projectSiteVisits} selectedLeadId={selectedSiteVisitLeadId}
                    onSelect={setSelectedSiteVisitLeadId} loading={Boolean(leadId && projectDetails.loading && !approvedProjects)}
                    error={leadId && !approvedProjects && !projectDetails.loading && !projectDetails.result?.success ? projectDetails.result?.message || "Unable to load projects." : undefined}
                    retry={projectDetails.reload} /> : null}
                  {deferredDashboardTab === "approvals" ? (
                    <ReviewApprovals selected={deferredApproval}>
                      {deferredApproval === "3D Design Approvals" && <ProjectDesignApprovals clientName={client?.name} onOpenTimeline={openProjectTimeline} key={authClient?.contactId || "no-contact"} contactId={authClient?.contactId || ""} projectLeadIds={proformaProjectIds} accountProjects={(approvedProjects || projectDetails.result)?.projects} state={designApprovals} requestedProjectId={journeyDesignProjectId} highlightId={highlightDesignId} onProjectChange={() => setHighlightDesignId(null)} />}
                      {deferredApproval === "Payment Terms Approvals" && <ProjectPaymentTermsApprovals onOpenTimeline={openProjectTimeline} clientName={client?.name} key={authClient?.leadId || "no-lead"} leadId={authClient?.leadId || ""} state={paymentReview} requestedProjectId={journeyPaymentProjectId} highlightId={highlightPaymentId} onProjectChange={() => setHighlightPaymentId(null)} />}
                      {deferredApproval === "Budget Review Approvals" && <ProjectBudgetReviewApprovals onOpenTimeline={openProjectTimeline} clientName={client?.name} key={authClient?.leadId || "no-lead"} leadId={authClient?.leadId || ""} state={budgetReview} requestedProjectId={journeyBudgetProjectId} highlightId={highlightBudgetId} onProjectChange={() => setHighlightBudgetId(null)} />}
                      {deferredApproval === "Proforma Invoice Approvals" && <ProjectProformaApprovals clientName={client?.name} onOpenTimeline={openProjectTimeline} key={authClient?.leadId || "no-lead"} leadId={authClient?.leadId || ""} state={proformaApprovals} requestedProjectId={journeyInvoiceProjectId} highlightId={highlightInvoiceId} onProjectChange={() => setHighlightInvoiceId(null)} />}
                    </ReviewApprovals>
                  ) : null}
                  {deferredDashboardTab === "status" ? (
                  selectedLeadJourney && !projects.some(project => project.id === selectedLeadJourney.id)
                    ? <ProjectTrackingEmptyState message="Project status will appear here when tracking is available." />
                    : <ProjectStatusTab
                    contactId={contactId}
                    projectId={selectedLeadJourney?.id || activeProjectId}
                    projects={latestContactProjects}
                    onNavigate={handleTabChange}
                  />
                ) : null}
                {deferredDashboardTab === "vendor" ? (
                  <VendorTasksTab
                    key={selectedLeadJourney?.id || activeProjectId || activeProjectName}
                    contactId={contactId}
                    projectId={selectedLeadJourney?.id || activeProjectId}
                    projectName={selectedLeadJourney?.name || activeProjectName}
                    projects={latestContactProjects}
                    onNavigate={handleTabChange}
                  />
                ) : null}
                {deferredDashboardTab === "payment" ? (
                  <PaymentTermsTab
                    key={selectedLeadJourney?.id || activeProjectId || activeProjectName}
                    projectName={selectedLeadJourney ? selectedLeadJourney.name : activeProjectName}
                    fallbackProjectName={selectedLeadJourney ? undefined : dashboardProjectName}
                    contractBudget={selectedLeadJourney ? undefined : activeProjectBudget}
                    onNavigate={handleTabChange}
                  />
                ) : null}
                {deferredDashboardTab === "documents" ? (
                  <DocumentsTab
                    key={activeProjectId}
                    projectId={activeProjectId}
                    projectName={activeProjectName}
                    projectStatus={activeProjectRecord?.projectStatus || activeProject?.status}
                    weeklyUpdateExternalLink={activeProjectRecord?.weeklyUpdateExternalLink}
                    onNavigate={handleTabChange}
                    highlightDocumentUrl={highlightDocumentUrl}
                    onHighlightHandled={() => setHighlightDocumentUrl(null)}
                  />
                ) : null}
                {deferredDashboardTab === "notifications" ? (
                  <NotificationsTab
                    notifications={visibleNotifications}
                    projectName={activeProjectName}
                    onNotificationClick={handleNotificationClick}
                    onMarkAllRead={handleMarkAllNotificationsRead}
                    onDeleteNotification={handleDeleteNotification}
                  />
                ) : null}
                {deferredDashboardTab === "cases" ? (
                  <CasesTab
                    contactId={contactId}
                    projects={supportOptions}
                    projectName={activeProjectName}
                    projectStatus={activeProjectRecord?.projectStatus || activeProject?.status}
                    onNavigate={handleTabChange}
                    highlightCaseId={highlightCaseId}
                    onHighlightHandled={() => setHighlightCaseId(null)}
                    onOpenSupportModal={() => setIsSupportModalOpen(true)}
                    refreshKey={supportCasesRefreshKey}
                  />
                ) : null}
              </motion.div>
            </AnimatePresence>
          ) : null}
        </div>
      </section>
    </main>
  );
}

// Labeled select control used in the support case form (category/priority).
function FormSelect({
  label,
  value,
  options,
  onChange,
  placeholder,
  hideLabel = false,
  className,
}: {
  label: string;
  value: string;
  options: Array<string | { label: string; value: string }>;
  onChange: (value: string) => void;
  placeholder?: string;
  hideLabel?: boolean;
  className?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const normalizedOptions = options.map((option) =>
    typeof option === "string"
      ? { label: option, value: option }
      : option,
  );
  const selectedOption = normalizedOptions.find(
    (option) => option.value === value,
  );

  return (
    <div
      className={`dashboardSupportForm__field dashboardSupportForm__select${
        className ? ` ${className}` : ""
      }`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          event.stopPropagation();
          setIsOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      {!hideLabel && <span>{label}</span>}
      <button
        type="button"
        ref={triggerRef}
        className="dashboardSupportForm__selectTrigger"
        aria-label={hideLabel ? `${label}: ${selectedOption?.label || placeholder || "Select"}` : undefined}
        onClick={() => setIsOpen((current) => !current)}
        aria-expanded={isOpen}
      >
        <span>{selectedOption?.label || placeholder || "Select"}</span>
        <FiChevronDown aria-hidden="true" className={isOpen ? "is-open" : ""} />
      </button>

      <AnimatePresence>
        {isOpen ? (
          <>
            <motion.div
              className="dashboardSupportForm__selectBackdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              className="dashboardSupportForm__selectMenu"
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              {normalizedOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`dashboardSupportForm__selectOption${
                    option.value === value ? " is-active" : ""
                  }`}
                  onClick={() => {
                    onChange(option.value);
                    triggerRef.current?.focus();
                    setIsOpen(false);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

// "Contact Support" modal: form to submit a new support case, then shows the returned case reference number.
function SupportCaseModal({
  isOpen,
  contactId,
  projectId,
  projects,
  onCaseCreated,
  onClose,
}: {
  isOpen: boolean;
  contactId: string;
  projectId?: string;
  projects: SupportCaseOption[];
  onCaseCreated?: (subject: string, caseId?: string) => void;
  onClose: () => void;
}) {
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [category, setCategory] = useState("General");
  const [otherCategory, setOtherCategory] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedCase, setSubmittedCase] = useState<{ caseNumber?: string } | null>(null);
  const selectedProject = selectedProjectId
    ? findSupportCaseOption(projects, selectedProjectId)
    : findSupportCaseOption(projects, projectId) || projects[0];
  const effectiveSelectedProjectId = selectedProject?.id || "";

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const resetAndClose = () => {
    setSubject("");
    setDescription("");
    setPriority("Medium");
    setCategory("General");
    setOtherCategory("");
    setSelectedProjectId("");
    setError("");
    setSubmittedCase(null);
    onClose();
  };

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!subject.trim() || !description.trim()) {
      setError("Please fill in both subject and description.");
      return;
    }
    if (category === "Other" && !otherCategory.trim()) {
      setError("Please describe the category.");
      return;
    }
    if (!selectedProject) {
      setError("Please select a project or opportunity for this support case.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    const res = await createSupportCase({
      contactId,
      projectId: selectedProject.kind === "project" ? selectedProject.id : undefined,
      opportunityId: selectedProject.kind === "opportunity" ? selectedProject.id : undefined,
      subject: subject.trim(),
      description: description.trim(),
      priority,
      category,
      otherCategory: category === "Other" ? otherCategory.trim() : undefined,
    });

    setIsSubmitting(false);

    if (res.success) {
      setSubmittedCase({ caseNumber: res.caseNumber });
      if (contactId && res.caseId) {
        const storedProjectMap = readSupportCaseProjectMap(contactId);
        writeSupportCaseProjectMap(contactId, {
          ...storedProjectMap,
          [res.caseId]: {
            projectId: effectiveSelectedProjectId,
            projectName: selectedProject.name,
          },
        });
      }
      onCaseCreated?.(subject.trim(), res.caseId);
    } else {
      console.error("Support case submission failed:", res.message);
      setError(
        "We couldn't submit your request right now. Please try again, or email us directly if this continues.",
      );
    }
  };

  return typeof document !== "undefined"
    ? createPortal(
        <AnimatePresence>
          {isOpen ? (
            <motion.div
              className="dashboardPreviewLayer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.div
                className="dashboardPreview__backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={resetAndClose}
              />
              <motion.div
                className="dashboardPreview__shell"
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.985 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <div
                  className="dashboardPreview dashboardSupportModal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="support-modal-title"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="dashboardPreview__header">
                    <div className="dashboardPreview__headerCopy">
                      <p className="dashboardPreview__eyebrow">
                        Client Support
                      </p>
                      <h3 id="support-modal-title">Contact Support</h3>
                    </div>
                    <button
                      type="button"
                      className="dashboardPreview__close"
                      aria-label="Close"
                      onClick={resetAndClose}
                    >
                      <FiX aria-hidden="true" />
                    </button>
                  </div>

                  <div className="dashboardSupportModal__body">
                    {submittedCase ? (
                      <div className="dashboardSupportModal__success">
                        <span
                          className="dashboardSupportModal__successIcon"
                          aria-hidden="true"
                        >
                          <FiCheckCircle />
                        </span>
                        <h4>Request submitted</h4>
                        <p>
                          Check your email for confirmation - our team will
                          contact you soon.
                        </p>
                        <p className="dashboardSupportModal__successMeta">
                          {selectedProject?.name || "Selected project"}
                          {submittedCase.caseNumber && ` · Case #${submittedCase.caseNumber}`}
                        </p>
                        <button
                          type="button"
                          className="dashboardProjectSpotlight__cta"
                          onClick={resetAndClose}
                        >
                          <span>Done</span>
                        </button>
                      </div>
                    ) : (
                      <form
                        className="dashboardSupportForm"
                        onSubmit={handleSubmit}
                      >
                        <FormSelect
                          label="Project"
                          value={effectiveSelectedProjectId}
                          options={projects.map((project) => ({
                            label: project.name,
                            value: project.id,
                          }))}
                          onChange={setSelectedProjectId}
                          placeholder="Select a project or opportunity"
                        />

                        <label className="dashboardSupportForm__field">
                          <span>Subject</span>
                          <input
                            type="text"
                            value={subject}
                            onChange={(event) => setSubject(event.target.value)}
                            placeholder="Briefly describe your issue"
                            required
                          />
                        </label>

                        <div className="dashboardSupportForm__row">
                          <FormSelect
                            label="Category"
                            value={category}
                            options={[
                              "General",
                              "Billing",
                              "Technical",
                              "Project",
                              "Other",
                            ]}
                            onChange={setCategory}
                          />

                          <FormSelect
                            label="Priority"
                            value={priority}
                            options={["Low", "Medium", "High"]}
                            onChange={setPriority}
                          />
                        </div>

                        {category === "Other" ? (
                          <label className="dashboardSupportForm__field">
                            <span>Please specify</span>
                            <input
                              type="text"
                              value={otherCategory}
                              onChange={(event) =>
                                setOtherCategory(event.target.value)
                              }
                              placeholder="What is this about?"
                            />
                          </label>
                        ) : null}

                        <label className="dashboardSupportForm__field">
                          <span>Description</span>
                          <textarea
                            value={description}
                            onChange={(event) =>
                              setDescription(event.target.value)
                            }
                            placeholder="Tell us more about how we can help"
                            rows={4}
                            required
                          />
                        </label>

                        {error ? (
                          <p className="dashboardSupportForm__error">{error}</p>
                        ) : null}

                        <button
                          type="submit"
                          className="dashboardProjectSpotlight__cta"
                          disabled={isSubmitting}
                        >
                          <span>
                            {isSubmitting ? "Submitting..." : "Submit Request"}
                          </span>
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          ) : null}
        </AnimatePresence>,
        document.body,
      )
    : null;
}

// Formats an ISO/date string as "DD Mon YYYY"; returns the raw value if it can't be parsed.
function formatDate(value?: string) {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Pluralizes a day count ("1 day" vs "5 days").
function pluralizeDays(count: number) {
  return `${count} day${count === 1 ? "" : "s"}`;
}

// Computes the total span of a project's start/end dates as a "N days" label.
function getTotalProjectDays(startDate?: string, endDate?: string) {
  if (!startDate || !endDate) return undefined;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
    return undefined;
  return pluralizeDays(
    Math.max(0, Math.round((end.getTime() - start.getTime()) / MS_PER_DAY)),
  );
}

// Labels the time left until a project's end date ("Completed", "Due today", "N days left", etc.).
function getRemainingDaysLabel(endDate?: string, isCompleted?: boolean) {
  if (isCompleted) return "Completed";
  if (!endDate) return undefined;
  const end = new Date(endDate);
  if (Number.isNaN(end.getTime())) return undefined;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);

  const diffDays = Math.round((end.getTime() - today.getTime()) / MS_PER_DAY);
  if (diffDays < 0) return `Overdue by ${pluralizeDays(Math.abs(diffDays))}`;
  if (diffDays === 0) return "Due today";
  return `${pluralizeDays(diffDays)} left`;
}
