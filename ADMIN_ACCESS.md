# Administrator lockdown and Sell Model Photos

Approved account identities supplied by the owner: Harsh Vasistha (`harsh.vasistha@gmail.com`, phone ending 7266) and Lakshya Gupta (`scorpiontraders007@gmail.com`, phone ending 2655). Use these two email sign-ins to obtain their Firebase UIDs. No account is approved merely because its profile lists one of these emails.

## Deploy immediately

The code denies admin and agent UI access until Firebase confirms an approved UID. Firestore rules also deny anonymous access to customer/order data and restrict customer reads to documents whose `ownerUid` matches the authenticated UID. Local storage, profile roles, token email and the old `admin` custom claim cannot grant privileges.

1. Merge this branch to `main` and let Amplify publish the frontend. Confirm Amplify uses main and completes successfully.
2. From the checked-out main branch, run:
   ```powershell
   npm ci
   npm --prefix functions ci
   firebase deploy --only firestore:rules,storage,functions --project recell-new
   ```
   Storage must be initialized in Firebase Console if it is not already enabled. Approve the Firebase prompt connecting Storage rules to Firestore; upload authorization reads the private allowlist. No PayU key belongs in Amplify.
3. In Firebase Console → Authentication → Users, locate the two intended accounts and copy their exact Firebase UIDs. Sign in once first if either account does not exist. Do not use profile document IDs or manually supplied phone/email fields as UIDs.
4. In Firestore Console, create document `private/adminAccess`, with one field `uids` of type array containing exactly those two UID strings. This document is managed only by trusted Console/Admin SDK operators, never from the public app. A missing document or more than two entries denies every admin.
5. Sign out and back in. Verify `/admin` and `/agent` in a private browser deny access, an ordinary customer cannot access them, and each approved account can. Verify a direct Firestore read of another customer's order is denied. Test logout and removal of one UID from the allowlist.
6. Open **Sell Model Photos** in admin. Filter/search all existing sell models, select a JPEG/PNG/WebP under 10 MB and upload. The photo is converted to JPEG and used immediately on the matching Sell Your Phone model card. Restore default removes the override. Images contain no customer data and remain publicly viewable; replaced image objects are retained.

For scripted configuration with trusted Google Application Default Credentials available, `node scripts/configure-admins.cjs --email harsh.vasistha@gmail.com --email scorpiontraders007@gmail.com` resolves existing accounts and installs exactly two distinct active UIDs. It also supports `--phone +91NUMBER` for existing custom OTP accounts or `--uid UID`. Firebase CLI login alone does not configure Application Default Credentials. Never share credentials in chat.

## Existing records

Existing order/request documents without `ownerUid` and old phone/email-keyed profiles are visible only to approved admins. Customers create UID-keyed profiles on next login. Do not infer historical order ownership from a submitted phone number. An operator can attach a verified UID to specific historical records after checking ownership.

## Verification

`npm run lint`, `npm run build`, `npm --prefix functions run build`, and `npm run test:security`. Security tests use a demo project and emulators, with no production writes. They verify public/customer/admin/revoked/forged-claim access, profile isolation, owner queries, and image upload restrictions.

A frontend deployment alone does not close existing public database rules. Deploy Firestore rules urgently. Confirm both Firebase and Amplify deployment success before declaring the live incident resolved.
