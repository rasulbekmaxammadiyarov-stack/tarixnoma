// Edge Function "telegram-webhook" (deploy with --no-verify-jwt: Telegram calls it). Button presses from the
// admin chat approve / reject the account and update the message. Logic: ../_shared/telegram.ts
import { handleWebhook } from '../_shared/telegram.ts';
import { serve } from '../_shared/runtime.ts';

serve(handleWebhook);
