// Edge Function "telegram-notify" (deploy with --no-verify-jwt: the register form calls it before the new
// account may sign in). A new sign-up → message to the admin chat with ✅ Tasdiqlaş / ❌ Rad etiş buttons.
// Also the admin panel's status / setup (admin sign-in checked inside). Logic: ../_shared/telegram.ts
import { handleNotify } from '../_shared/telegram.ts';
import { serve } from '../_shared/runtime.ts';

serve(handleNotify);
