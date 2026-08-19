export type ContactStatus = 'SUBSCRIBED' | 'UNSUBSCRIBED' | 'BOUNCED';

export type Tag = { id: string; name: string; color: string; contactCount?: number };
export type List = { id: string; name: string; description?: string | null; contactCount?: number; createdAt: string };

export type Contact = {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  company?: string | null;
  industry?: string | null;
  phone?: string | null;
  website?: string | null;
  city?: string | null;
  country?: string | null;
  notes?: string | null;
  status: ContactStatus;
  attributes: Record<string, string>;
  tags: Tag[];
  lists: { id: string; name: string }[];
  createdAt: string;
};

export type CampaignStatus = 'DRAFT' | 'SENDING' | 'COMPLETED' | 'FAILED';

export type Campaign = {
  id: string;
  name: string;
  subject: string;
  previewText?: string | null;
  fromName: string;
  fromEmail: string;
  replyTo?: string | null;
  htmlContent: string;
  textContent?: string | null;
  status: CampaignStatus;
  error?: string | null;
  sentCount: number;
  failedCount: number;
  templateId?: string | null;
  recipientCount?: number;
  createdAt: string;
  sentAt?: string | null;
  recipients?: Recipient[];
};

export type Recipient = {
  id: string;
  email: string;
  status: 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
  messageId?: string | null;
  error?: string | null;
  sentAt?: string | null;
  contact?: { id: string; firstName?: string | null; lastName?: string | null; company?: string | null };
};

export type Progress = {
  id: string;
  status: CampaignStatus;
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  remaining: number;
  error?: string | null;
};

export type Template = {
  id: string;
  name: string;
  description?: string | null;
  subject: string;
  previewText?: string | null;
  htmlContent: string;
  textContent?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Stats = {
  contacts: number;
  subscribed: number;
  campaigns: number;
  lists: number;
  templates: number;
  emailsSent: number;
  emailsFailed: number;
  successRate: number;
  recentCampaigns: Campaign[];
  recentContacts: Contact[];
};

export type BrevoStatus = {
  connected: boolean;
  configured: boolean;
  error?: string;
  account?: { email: string; company: string | null; plan: { type: string; credits?: number }[] };
  sender: { name: string; email: string };
  replyTo: string | null;
  senderVerified?: boolean;
  domain?: { name: string; authenticated: boolean; verified: boolean };
};

export type PreviewResult = {
  from: string;
  replyTo: string | null;
  subject: string;
  previewText: string;
  html: string;
  text: string;
  variables: string[];
};
