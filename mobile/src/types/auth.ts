export type ReviewerEligibility = {
  eligible: boolean;
  reason: string;
  disabled: boolean;
  reputation: number;
  reputation_required: number;
  submissions: number;
  submissions_required: number;
  declined_submissions: number;
  declined_percent: number;
  max_declined_percent: number;
};

export type AccountUser = {
  id: string;
  email: string;
  display_name: string;
  reputation: number;
  role: string;
  is_email_verified: boolean;
  can_moderate: boolean;
  reviewer_disabled: boolean;
  reviewer_eligibility: ReviewerEligibility;
};

export type AuthTokens = {
  access: string;
  refresh: string;
};

export type AuthResponse = AuthTokens & {
  user: AccountUser;
};
