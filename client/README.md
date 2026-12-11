# ZayroFinder Client

Next.js 14+ frontend application for ZayroFinder.

## Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (auth)/            # Authentication pages
│   ├── (user)/            # User panel pages (protected)
│   └── (superadmin)/      # SuperAdmin panel pages (protected)
├── shared/                # Shared code used by both panels
│   ├── constants/
│   ├── types/
│   ├── services/
│   ├── hooks/
│   └── components/
└── features/              # Feature-specific code
    ├── auth/
    ├── landing/
    ├── user-panel/
    └── superadmin-panel/
```

## Development

Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `client/.env.local` or `client/.env` for local development. Next.js loads both automatically. Enable the Google Maps JavaScript API and billing for the Google Cloud project. This browser key is public; restrict it to your app's HTTP referrers and the Maps JavaScript API.

Advanced markers use `DEMO_MAP_ID` when `NEXT_PUBLIC_GOOGLE_MAP_ID` is unset. Create a map ID in Google Cloud and set this variable for your own map styling or production deployment.

```bash
npm install
npm run dev
```
