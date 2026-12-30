export type IssueCategory =
  | 'Road and pothole'
  | 'Garbage and sanitation'
  | 'Water leakage'
  | 'Streetlight malfunction'
  | 'Drainage'
  | 'Public infrastructure'
  | 'Environmental concerns'
  | 'Other';

export type IssueSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export type IssueStatus =
  | 'Pending'
  | 'Submitted'
  | 'Under Review'
  | 'In Progress'
  | 'Resolved'
  | 'Rejected';

export type UserRole = 'citizen' | 'admin';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  isDemo?: boolean;
}

export interface AIAnalysisResult {
  suggestedCategory: IssueCategory;
  shortSummary: string;
  visibleProblem: string;
  suggestedSeverity: IssueSeverity;
  severityReasoning: string;
  confidence: number;
  recommendedAction: string;
  uncertaintyNote: string;
  analyzedAt: string;
}

export interface IssueRecord {
  id: string;
  reportCode: string;
  title: string;
  description: string;
  category: IssueCategory;
  severity: IssueSeverity;
  aiSummary: string;
  aiConfidence: number;
  aiReasoning?: string;
  aiRecommendedAction?: string;
  imageUrl?: string;
  latitude: number;
  longitude: number;
  address: string;
  area: string;
  status: IssueStatus;
  submittedBy: string;
  submittedByName: string;
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
  storageSource: 'firestore' | 'demo' | 'local';
}

export interface IssueHistoryRecord {
  id: string;
  issueId: string;
  previousStatus: IssueStatus | 'None';
  newStatus: IssueStatus;
  note: string;
  updatedBy: string;
  updatedByName: string;
  createdAt: string;
}

export interface AdminNoteRecord {
  id: string;
  issueId: string;
  note: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface DuplicateMatch {
  id: string;
  reportCode: string;
  title: string;
  category: IssueCategory;
  area: string;
  distanceKm: number;
  similarityScore: number;
  reason: string;
}

export const ISSUE_CATEGORIES: IssueCategory[] = [
  'Road and pothole',
  'Garbage and sanitation',
  'Water leakage',
  'Streetlight malfunction',
  'Drainage',
  'Public infrastructure',
  'Environmental concerns',
  'Other',
];

export const ISSUE_SEVERITIES: IssueSeverity[] = [
  'Critical',
  'High',
  'Medium',
  'Low',
];

export const ISSUE_STATUSES: IssueStatus[] = [
  'Pending',
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
  'Rejected',
];

export const CATEGORY_COLORS: Record<IssueCategory, string> = {
  'Road and pothole': '#F06B75',
  'Garbage and sanitation': '#F5B94C',
  'Water leakage': '#39D5F2',
  'Streetlight malfunction': '#8872FF',
  Drainage: '#438BFF',
  'Public infrastructure': '#60A5FA',
  'Environmental concerns': '#32C98B',
  Other: '#91A0B8',
};

export const SEVERITY_COLORS: Record<IssueSeverity, string> = {
  Critical: '#F06B75',
  High: '#F5B94C',
  Medium: '#438BFF',
  Low: '#32C98B',
};

export const STATUS_COLORS: Record<IssueStatus, string> = {
  Pending: '#F5B94C',
  Submitted: '#91A0B8',
  'Under Review': '#8872FF',
  'In Progress': '#39D5F2',
  Resolved: '#32C98B',
  Rejected: '#F06B75',
};

export const HYDERABAD_CENTER: [number, number] = [17.4326, 78.4071];
