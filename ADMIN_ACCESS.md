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

## Profile editing and password settings

All signed-in customers, including the two admins, can edit their own name, contact email, address, pincode and profile photo. These fields never grant admin access. Phone login identifiers cannot be edited through the profile form. Profile photos use `profile-photos/{authenticatedUid}/...`; Storage rules deny other users' uploads, direct SDK reads, deletes, non-JPEG content and files of 5 MB or more. The app converts JPEG/PNG/WebP uploads to JPEG before storing them. Avatar URLs contain download tokens and can be viewed by anyone they are shared with; do not use profile photos for sensitive documents.

Contact email and sign-in email are distinct. For phone-only accounts, a verified email-link credential is linked to the existing account in the same browser using Complete email linking; ordinary sign-in handling is bypassed for this linking flow. Existing sign-in email changes use verification before applying the new address. Both flows preserve the existing UID. An address already tied to a different account is not merged automatically. After verifying the email, return to Profile and click Refresh verification. Users can set/change a password, reauthenticate with the current password where available, or request a reset email. Firebase may require a fresh OTP/email-link sign-in for sensitive operations. The login modal now offers email/password for every account that has set a password; passwordless email links remain available.

Deploy the updated Storage rules before using profile uploads: `npx firebase deploy --only "storage" --project recell-new`. No Cloud Functions update is required for these profile features. Deploy the frontend from main through Amplify. Verify photo save/reload, edit save/reload, email verification, password login with the same UID, and customer denial at /admin. Emulator regression command: `npm run test:account`.
