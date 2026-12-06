# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/eb3e7bbd-1a26-4e27-8234-c2a2a6105fb5

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/eb3e7bbd-1a26-4e27-8234-c2a2a6105fb5) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## Backend setup (Supabase)

Sign-in, profiles, the contact form and profile photos use Supabase. After pulling these
changes, do the following once in your Supabase project:

1. **Apply the database migrations** in `supabase/migrations/`, in filename order. With the
   Supabase CLI run `supabase db push`, or paste each file into the dashboard's SQL editor.
   They add the `contact_messages` table, the profile `bio` and `preferences` columns, the
   `avatars` storage bucket, and a safer sign-up trigger.
2. **Allow the redirect URLs** under Authentication → URL Configuration. Set the Site URL to
   your deployed address and add `<your-site>/dashboard`, `<your-site>/reset-password` and
   `<your-site>/profile` (plus `http://localhost:8080/...` for local development).
3. **Turn on GitHub and Google** under Authentication → Providers if you want the
   "Continue with GitHub/Google" buttons to work. Each needs an OAuth app created with that
   provider.
4. **2-step verification** uses Supabase's built-in TOTP support, which is on by default.

Contact form messages are stored in the `contact_messages` table. Only users with the `admin`
role can read them through the API; you can also view them in the Supabase table editor.

## Scripts

```sh
npm run dev     # start the dev server on http://localhost:8080
npm run build   # type-check and build for production
npm test        # run the Jest test suite
npm run lint    # run ESLint
```

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/eb3e7bbd-1a26-4e27-8234-c2a2a6105fb5) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/tips-tricks/custom-domain#step-by-step-guide)
