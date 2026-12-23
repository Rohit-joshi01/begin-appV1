# @begin/web

Reserved for the React SSR frontend. Not implemented yet.

When it is built, it should:

- call the API through the typed client in `@begin/api` (`createApiClient(API_URL)`);
- authenticate through `@begin/auth/client` (`createBeginAuthClient(API_URL)`), which uses the
  Better Auth session cookie;
- reuse request schemas from `@begin/validators` for form validation;
- be added to `CORS_ORIGINS` on the server so credentialed requests are allowed.
