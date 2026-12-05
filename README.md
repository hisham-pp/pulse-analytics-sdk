# pulse-analytics-sdk

Lightweight React & Next.js telemetry component for **Pulse Analytics** — drop-in `<Analytics />` component similar to `@vercel/analytics`.

## Installation via GitHub

```bash
pnpm add github:hisham-pp/pulse-analytics-sdk
# or
npm install github:hisham-pp/pulse-analytics-sdk
```

## Usage (Next.js App Router)

```tsx
import { Analytics } from "pulse-analytics-sdk";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Analytics
          appId="gi-helper"
          endpoint="https://your-analytics-deployment.vercel.app/api/collect"
        />
      </body>
    </html>
  );
}
```

## Custom Events & User Identification

```ts
import { trackEvent, identifyUser } from "pulse-analytics-sdk";

identifyUser("user_123", { email: "user@example.com", plan: "pro" });
trackEvent("scanner_completed", { itemsFound: 42 });
```
