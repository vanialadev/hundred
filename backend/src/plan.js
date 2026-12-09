export const TRIAL_DAYS = 7;
const DAY = 86_400_000;

/**
 * Plano da pessoa: "premium" (assinatura ativa), "trial" (7 dias grátis desde o cadastro) ou "free" (com anúncios).
 * daysLeft só existe no premium e no teste.
 */
export function planOf({ created_at, premium_until }, now = new Date()) {
  const until = premium_until ? new Date(premium_until) : null;
  if (until && until > now) return { type: 'premium', daysLeft: Math.ceil((until - now) / DAY) };
  const trialEnds = new Date(new Date(created_at).getTime() + TRIAL_DAYS * DAY);
  if (trialEnds > now) return { type: 'trial', daysLeft: Math.ceil((trialEnds - now) / DAY) };
  return { type: 'free', daysLeft: 0 };
}

export const unlimited = (plan) => plan.type !== 'free';
