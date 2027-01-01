# Setting up Google sign-in

Champions signs people in with Google through Better Auth. This page sets it up for running the site on your own computer. A hosted site needs a second Google Cloud project of its own, as [Deploying Champions](deployment.md#5-let-google-sign-people-in-there) describes. You need a Google Cloud project with an OAuth client. It's free, and it takes about 10 minutes.

While the app stays in Google's **Testing** mode, only the Google accounts you list as test users can sign in.

## 1. Create a project

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and sign in.
2. Open the project picker at the top, choose **New project**, name it something like `Champions` and create it. Make sure it's selected afterwards.

## 2. Set up the consent screen

1. Open the menu and go to **Google Auth Platform**. If you see **APIs & Services → OAuth consent screen** instead, it leads to the same place.
2. Choose **Get started** and fill in:
   - **App name:** `Champions`
   - **User support email:** your email
   - **Audience:** External
   - **Contact information:** your email
3. Agree to the user data policy and choose **Create**.

There's no need to add scopes under **Data access**. Champions asks only for the basic ones (`openid`, `email` and `profile`), which need no review by Google.

## 3. Add test users

1. Go to **Audience**. Leave the publishing status as **Testing**.
2. Under **Test users**, choose **Add users** and add your own Google account, plus anyone else you want to let in. Up to 100 are allowed.

Anyone not on this list is stopped by Google before they reach Champions.

## 4. Create the OAuth client

1. Go to **Clients** and choose **Create client**.
2. **Application type:** Web application. **Name:** `Champions local`.
3. Under **Authorized JavaScript origins**, add `http://localhost:3100`.
4. Under **Authorized redirect URIs**, add `http://localhost:3100/api/auth/callback/google`.
5. Choose **Create**. Copy the **Client ID** and **Client secret** straight away, or download the JSON. Google may not show the secret again.

## 5. Add the keys to Champions

Open `apps/web/.env.local`, which git ignores, and fill in the two empty lines that are already there:

```
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
```

Don't paste the secret into a chat or a commit. Then rebuild and restart the site. Profile pages are built ahead of time, so they only notice the new keys after a rebuild.

## 6. Try it

Open `http://localhost:3100`, choose **Sign in** and pick one of your test accounts. Google shows a "Google hasn't verified this app" screen for apps in Testing mode. That's expected: choose **Continue**.

## Known limits

- **Phones over the Cloudflare tunnel can't sign in yet.** Google only returns people to addresses registered on the client, and each quick tunnel gets a new random address. Sign-in on a phone needs a fixed address first, such as a named tunnel on a domain you own (added to your local client), or a deployment.
- **Signing in from another machine on your network** needs that address added to the client in the same way.
- **Don't publish this project.** Leave it in Testing mode. The live site uses a [separate project](deployment.md#5-let-google-sign-people-in-there), which is the one published to **In production**.
