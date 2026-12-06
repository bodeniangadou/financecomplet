import { z } from 'zod';
import { ACCOUNT_TYPES, SPACES, STATUSES, type Data, type Debt } from './types';
import { debtRemaining } from './finance';
import { today } from './format';

export type Field = { adv?: boolean; name: string; label: string; type?: 'text' | 'number' | 'date' | 'time' | 'select' | 'checkbox' | 'textarea' | 'color'; options?: [string, string][] };
export type FormDef = { fields: Field[]; schema: z.ZodType; defaults: Record<string, unknown> };

const text = z.string().trim().min(1, 'Obligatoire').max(120);
const opt = z.string().max(2000).nullish().transform((v) => v || null);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date obligatoire');
const optDate = z.string().nullish().transform((v) => v || null);
// FCFA : montants entiers uniquement, aucune erreur d'arrondi
const int = z.coerce.number({ error: 'Montant invalide' }).int('Pas de décimales en FCFA').max(1e15);
const amount = int.positive('Doit être supérieur à 0');
const zeroPlus = int.min(0, 'Ne peut pas être négatif');
const entries = (o: Record<string, string>) => Object.entries(o);
const F = (name: string, label: string, type: Field['type'] = 'text', options?: [string, string][]): Field => ({ name, label, type, options });
const none: [string, string] = ['', '—'];
const A = (f: Field): Field => ({ ...f, adv: true });
const accountsOpt = (d: Data): [string, string][] => d.accounts.filter((a) => !a.archived).map((a) => [a.id, a.name]);

export function accountForm(firstOperation?: string): FormDef {
  return {
    fields: [F('name', 'Nom'), F('type', 'Type', 'select', entries(ACCOUNT_TYPES)), F('initial_balance', 'Solde actuel (solde initial)', 'number'), A(F('space', 'Espace', 'select', entries(SPACES))), A(F('initial_date', 'Date du solde initial', 'date')), A(F('low_balance', 'Alerte solde faible sous', 'number')), A(F('color', 'Couleur', 'color')), A(F('description', 'Description', 'textarea')), A(F('protected', 'Capital protégé / réserve d’urgence', 'checkbox')), A(F('archived', 'Archivé', 'checkbox'))],
    schema: z.object({ name: text, type: z.string(), space: z.enum(['personal', 'activity']), initial_balance: int, initial_date: date, low_balance: zeroPlus, color: z.string(), description: opt, protected: z.boolean(), archived: z.boolean() })
      .refine((v) => !firstOperation || v.initial_date <= firstOperation, { path: ['initial_date'], message: `Des opérations existent dès le ${firstOperation} : choisissez une date antérieure ou égale` }),
    defaults: { type: 'cash', space: 'personal', initial_date: today(), initial_balance: 0, low_balance: 0, color: '#047857', protected: false, archived: false },
  };
}

export function transactionForm(d: Data, kind: string): FormDef {
  const isFlow = kind === 'income' || kind === 'expense';
  const isTransfer = kind === 'transfer';
  const isRepay = kind === 'repay_in' || kind === 'repay_out';
  const cats = d.transaction_categories.filter((c) => c.kind === kind).map((c) => [c.name, c.name] as [string, string]);
  const debts = d.debts.filter((x) => x.direction === (kind === 'repay_out' ? 'i_owe' : 'owed_to_me'));
  const fields = [
    F('amount', kind === 'adjustment' ? 'Montant (+ ou -)' : 'Montant', 'number'),
    F('account_id', isTransfer ? 'Compte source' : 'Compte', 'select', [none, ...accountsOpt(d)]),
    ...(isTransfer ? [F('to_account_id', 'Compte destination', 'select', [none, ...accountsOpt(d)])] : []),
    ...(isRepay ? [F('debt_id', 'Dette / créance', 'select', [none, ...debts.map((x) => [x.id, `${x.person} (reste ${debtRemaining(d, x)})`] as [string, string])])] : []),
    ...(isFlow ? [F('category', 'Catégorie', 'select', [none, ...cats])] : []),
    F('description', kind === 'adjustment' ? 'Justification' : 'Description'),
    A(F('date', 'Date (aujourd’hui par défaut)', 'date')), A(F('time', 'Heure', 'time')),
    ...(isTransfer ? [A(F('goal_id', "Objectif d'épargne", 'select', [none, ...d.savings_goals.map((g) => [g.id, g.name] as [string, string])]))] : []),
    ...(isTransfer || isFlow ? [A(F('fee', 'Frais de transaction', 'number'))] : []),
    ...(isFlow ? [A(F('subcategory', 'Sous-catégorie')), A(F('status', 'Statut', 'select', entries(STATUSES))), A(F('source_id', kind === 'income' ? 'Source / origine' : 'Activité associée', 'select', [none, ...d.income_sources.map((s) => [s.id, s.name] as [string, string])]))] : []),
    A(F('reference', 'Référence')), A(F('notes', 'Notes', 'textarea')),
  ];
  const schema = z.object({
    amount: kind === 'adjustment' ? int.refine((v) => v !== 0, 'Ne peut pas être nul') : amount,
    date, time: opt, account_id: z.string().min(1, 'Choisissez un compte'), to_account_id: opt, goal_id: opt, debt_id: opt,
    fee: zeroPlus.default(0), category: opt, subcategory: opt, status: z.enum(['realized', 'planned']).default('realized'),
    source_id: opt, description: kind === 'adjustment' ? text : opt, reference: opt, notes: opt,
  }).superRefine((v, ctx) => {
    const bad = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (isTransfer && !v.to_account_id) bad('to_account_id', 'Choisissez la destination');
    if (isTransfer && v.to_account_id === v.account_id) bad('to_account_id', 'Doit être différent du compte source');
    if (isFlow && !v.category) bad('category', 'Choisissez une catégorie');
    if (isRepay) {
      const debt = d.debts.find((x) => x.id === v.debt_id) as Debt | undefined;
      if (!debt) bad('debt_id', 'Obligatoire');
      else if (v.amount > debtRemaining(d, debt)) bad('amount', 'Dépasse le solde restant');
    }
    for (const [path, accId] of [['account_id', v.account_id], ['to_account_id', v.to_account_id]] as const) {
      const a = d.accounts.find((x) => x.id === accId);
      if (a && v.date < a.initial_date) bad('date', `Antérieure au solde initial de ${a.name} (${a.initial_date})`);
      if (a && path === 'account_id' && v.date > today() && v.status === 'realized') bad('date', 'Date future : choisissez le statut « Prévu »');
    }
  });
  return { fields, schema, defaults: { kind, date: today(), fee: 0, status: 'realized', account_id: '' } };
}

export const categoryForm = (): FormDef => ({ fields: [F('name', 'Nom'), F('kind', 'Type', 'select', [['income', 'Revenu'], ['expense', 'Dépense']])], schema: z.object({ name: text, kind: z.enum(['income', 'expense']) }), defaults: { kind: 'expense' } });
export const sourceForm = (): FormDef => ({ fields: [F('name', 'Nom de la source'), F('description', 'Description', 'textarea')], schema: z.object({ name: text, description: opt }), defaults: {} });
export const goalForm = (): FormDef => ({ fields: [F('name', 'Objectif'), F('target', 'Montant cible', 'number'), A(F('deadline', 'Date limite', 'date'))], schema: z.object({ name: text, target: amount, deadline: optDate }), defaults: {} });
export const debtForm = (d: Data, editing: boolean): FormDef => ({
  fields: [F('direction', 'Sens', 'select', [['i_owe', "J'ai emprunté (je dois)"], ['owed_to_me', "J'ai prêté (on me doit)"]]), F('person', 'Personne ou organisme'), F('principal', 'Montant', 'number'),
    ...(editing ? [] : [F('account_id', 'Compte concerné (vide si dette déjà existante)', 'select', [none, ...accountsOpt(d)])]), A(F('date', 'Date', 'date')), A(F('due_date', 'Échéance de remboursement', 'date')), A(F('notes', 'Notes', 'textarea'))],
  schema: z.object({ direction: z.enum(['i_owe', 'owed_to_me']), person: text, principal: amount, date, due_date: optDate, account_id: z.string().optional(), notes: opt })
    .refine((v) => !v.account_id || v.date >= (d.accounts.find((a) => a.id === v.account_id)?.initial_date || ''), { path: ['date'], message: 'Antérieure au solde initial du compte' }),
  defaults: { direction: 'i_owe', date: today(), account_id: '' },
});
export const budgetForm = (d: Data): FormDef => ({
  fields: [F('name', 'Nom'), F('period', 'Période', 'select', [['day', 'Quotidien'], ['week', 'Hebdomadaire'], ['month', 'Mensuel'], ['year', 'Annuel']]), F('amount', 'Plafond', 'number'),
    F('category', 'Catégorie', 'select', [['', 'Toutes'], ...d.transaction_categories.filter((c) => c.kind === 'expense').map((c) => [c.name, c.name] as [string, string])]), A(F('space', 'Espace', 'select', [['', 'Tous'], ...entries(SPACES)])), A(F('thresholds', "Seuils d'alerte en % (séparés par des virgules)"))],
  schema: z.object({ name: text, period: z.enum(['day', 'week', 'month', 'year']), amount, category: opt, space: opt, thresholds: z.string().regex(/^\s*\d+(\s*,\s*\d+)*\s*$/, 'Exemple : 50,75,90,100') }),
  defaults: { period: 'month', thresholds: '50,75,90,100', category: '', space: '' },
});
export const recurringForm = (d: Data): FormDef => ({
  fields: [F('name', 'Nom (abonnement, facture, loyer…)'), F('kind', 'Type', 'select', [['expense', 'Dépense'], ['income', 'Revenu']]), F('amount', 'Montant', 'number'), F('account_id', 'Compte', 'select', [none, ...accountsOpt(d)]),
    F('frequency', 'Fréquence', 'select', [['daily', 'Quotidienne'], ['weekly', 'Hebdomadaire'], ['monthly', 'Mensuelle'], ['quarterly', 'Trimestrielle'], ['yearly', 'Annuelle'], ['custom', 'Personnalisée']]),
    A(F('category', 'Catégorie', 'select', [none, ...d.transaction_categories.map((c) => [c.name, c.name] as [string, string])])), A(F('interval_days', 'Tous les N jours (si personnalisée)', 'number')), A(F('start_date', 'Première échéance', 'date')), A(F('end_date', 'Fin', 'date')), A(F('active', 'Active', 'checkbox'))],
  schema: z.object({ name: text, kind: z.enum(['income', 'expense']), amount, account_id: z.string().min(1, 'Choisissez un compte'), category: opt, frequency: z.enum(['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom']), interval_days: z.preprocess((v) => (v === '' || v == null || Number.isNaN(v) ? null : v), z.coerce.number().int().positive().nullable()), start_date: date, end_date: optDate, active: z.boolean() }),
  defaults: { kind: 'expense', frequency: 'monthly', active: true, account_id: '', start_date: today() },
});
