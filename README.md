# Nepal Legal Adviser

An Expo and React Native app for legal information in Nepal. It uses Clerk sign-in, category-based consultations, saved conversations and a directory of approved lawyers.

## Run locally without Supabase

Use Node 22 and npm. Install dependencies on the target computer so Metro gets the right native packages. The existing lockfile includes legacy peer dependencies.

```sh
npm ci --legacy-peer-deps
```

Create a git-ignored .env.local with a Clerk development publishable key for your own test account.

```dotenv
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_development_publishable_key
EXPO_PUBLIC_LOCAL_MODE=true
```

Run `npm run clear` after changing environment variables. Open the app on an Expo SDK 53 compatible client. Look for the yellow demo banner before testing.

- Clerk sign-in and account changes still use the configured Clerk project. Use a development account.
- Demo questions, replies, bookmarks and history live in memory. Sign-out, reload and Clear Local Data erase them. The demo skips Supabase and AI calls and returns a fixed reply.
- Live uploads, directory data and lawyer registration require Supabase. Push notifications, biometric login, account export, case updates and client messaging are unavailable.
- The flag is ignored in production builds. Do not put private credentials in EXPO_PUBLIC variables.

## Live integration

Remove the local mode flag and configure Clerk, Supabase and the existing AI integration in a development environment. Live chat requires chat_sessions, chat_messages, saved_consultations and a populated match_legal_documents RPC. The vector example at the end of supabase-schema.sql is commented out. Review migrations against a test project before use. Keep real personal documents and production keys out of test builds.

## Consultation behavior

- New Chat starts a separate conversation. Quick Exit clears the current screen and returns home. Neither deletes cloud history.
- History and Saved reload when focused. Retry resumes at the last confirmed step. If a request times out after the server commits it, exact deduplication requires server-side idempotency.
- The topic lock uses keywords and filters retrieved excerpts. It can miss unfamiliar wording. A short follow-up includes prior questions in the search.
- Numbered source markers are checked against retrieved excerpts. This cannot prove that a claim is correct. AI language selection affects generated replies. The menus and fixed notices are in English.
- Settings can clear app preferences without deleting downloads, Clerk accounts or cloud history.

## Checks

```sh
npm run typecheck
npm test
npx expo export --platform android --dev --no-bytecode
```

For manual testing, ask two questions, bookmark the chat, open a new conversation in the same category, reopen the first from History, then use Quick Exit. Verify that the saved chat remains available. In a live test project, check failed requests, application review status and duplicate submissions before release.

## Legal disclaimer

This app provides general information for educational purposes. Consult a qualified lawyer for advice about a specific case.

## License

MIT
