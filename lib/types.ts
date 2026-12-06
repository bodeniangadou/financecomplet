export type Space = 'personal' | 'activity';
export type TxKind = 'income' | 'expense' | 'transfer' | 'adjustment' | 'loan_in' | 'loan_out' | 'repay_in' | 'repay_out' | 'capital_in' | 'capital_out';
export type TxStatus = 'realized' | 'planned';

type Base = { id: string; created_at?: string; updated_at?: string };
export type Account = Base & { name: string; type: string; space: Space; initial_balance: number; initial_date: string; color: string; description?: string | null; protected: boolean; archived: boolean; low_balance: number };
export type Transaction = Base & {
  kind: TxKind; amount: number; fee: number; date: string; time?: string | null; account_id: string; to_account_id?: string | null;
  category?: string | null; subcategory?: string | null; source_id?: string | null; space: Space; status: TxStatus;
  description?: string | null; notes?: string | null; reference?: string | null; debt_id?: string | null; goal_id?: string | null;
  recurring_id?: string | null; attachment_path?: string | null; deleted_at?: string | null;
};
export type Category = Base & { name: string; kind: 'income' | 'expense' };
export type IncomeSource = Base & { name: string; description?: string | null };
export type Budget = Base & { name: string; period: 'day' | 'week' | 'month' | 'year'; amount: number; category?: string | null; space?: Space | null; thresholds: string };
export type Goal = Base & { name: string; target: number; deadline?: string | null };
export type Debt = Base & { direction: 'i_owe' | 'owed_to_me'; person: string; principal: number; date: string; due_date?: string | null; notes?: string | null };
export type Frequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'custom';
export type Recurring = Base & { name: string; kind: 'income' | 'expense'; amount: number; account_id: string; category?: string | null; frequency: Frequency; interval_days?: number | null; start_date: string; end_date?: string | null; active: boolean };
export type Closing = Base & { month: string; snapshot: Record<string, unknown> };

export type Data = {
  accounts: Account[]; transactions: Transaction[]; transaction_categories: Category[]; income_sources: IncomeSource[];
  budgets: Budget[]; savings_goals: Goal[]; debts: Debt[]; recurring_operations: Recurring[]; monthly_closings: Closing[];
};
export type TableName = keyof Data;
// ordre compatible avec les clés étrangères
export const TABLES: TableName[] = ['accounts', 'transaction_categories', 'income_sources', 'savings_goals', 'debts', 'recurring_operations', 'budgets', 'transactions', 'monthly_closings'];
export const emptyData = (): Data => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Data;

export const ACCOUNT_TYPES: Record<string, string> = { cash: 'Espèces', wave: 'Wave', orange: 'Orange Money', mobile: 'Autre Mobile Money', bank: 'Banque', savings: 'Épargne', custom: 'Portefeuille personnalisé' };
export const SPACES: Record<Space, string> = { personal: 'Personnel', activity: 'Activités' };
export const KINDS: Record<TxKind, string> = { income: 'Revenu', expense: 'Dépense', transfer: 'Transfert', adjustment: 'Ajustement', loan_in: 'Emprunt reçu', loan_out: 'Prêt accordé', repay_in: 'Remboursement reçu', repay_out: 'Remboursement payé', capital_in: 'Apport de capital', capital_out: 'Retrait de capital' };
export const STATUSES: Record<TxStatus, string> = { realized: 'Réalisé', planned: 'Prévu' };
export const INCOME_CATEGORIES = ['Revenus professionnels', "Revenus d'activités", 'Salaire', 'Prestations', 'Bénéfices reçus', 'Aides', 'Cadeaux', 'Remboursements reçus', 'Revenus exceptionnels', 'Autres revenus'];
export const EXPENSE_CATEGORIES = ['Alimentation', 'Transport', 'Santé', 'Logement', 'Communication', 'Habillement', 'Famille', 'Éducation', 'Loisirs', 'Voyages', 'Dons', 'Religion', 'Achats personnels', 'Abonnements', 'Factures', 'Impôts et taxes', 'Frais financiers', 'Autres'];
