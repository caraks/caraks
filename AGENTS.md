# Architecture
- Shareable Turing tests use separate test, guest-participant, and message tables with capability-token RPC access; guest links never bypass account protection on other pages.
- Turing administration is validated in database functions against user_roles; browser state is not an authorization source.
- Test invitation QR codes are generated locally with qrcode.react and fixed high-contrast scan tokens to avoid exposing links to third-party services.
- The Turing message limit (counted per participant, not per conversation) and each participant's bot/human guess live on the test and guest rows and are written only through the turing_* database functions; human chats enforce the limit there, chatbot chats (kept in the browser) enforce it client-side. Why: guests have no account, so the token RPC is their only write path.
